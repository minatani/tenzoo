// @ts-check
// ベクトル図形 → 点 への変換
import {
  samplePolyline, dashPolyline, pointInRings, distToPolyline, mergeClose, bboxOfPoints, offsetPolyline
} from './geometry.js'
import { outlineOf, brailleDots, maskContains, bboxOf, markerDots, tableLines } from './model.js'
import { generatePattern } from './patterns.js'
import { hiddenIds } from './groups.js'
import { edelObjectDots, edelSupports } from './io/ezi.js'
import { getProfile, mapSize, snapToGrid, SIZE_ORDER, isLandscape, toPortrait } from './profiles.js'
import { CURVE_TYPES, curveSpacing, segmentSpacing } from './roles.js'
/** @import { Point, Shape, Style, Dot, PlacedDot, BBox, TzDocument } from '../types/tenzoo.js' */
/** @typedef {{ profileId?: string, snap?: boolean, merge?: boolean, layerIds?: string[], aux?: boolean, page?: number, clear?: boolean }} DotsOptions */
/** @typedef {((x: number, y: number) => number[]) | null} SnapFn */

/** @type {WeakMap<Shape, { key: string, dots: Dot[] }>} */
const cache = new WeakMap()

// 矢印の羽根（開いた線の端）。heads に各矢じりの [先端, 羽根の端, 羽根の端] を入れる
// 開き角 deg は線と羽根の角度：28° は細い矢じり、45° は先が直角の広い矢じり（Edman『Tactile Graphics』：
// 矢じりは底の広い・塗った形が分かりやすく、例では 45° に広げている）
// 20° は BANA『Guidelines and Standards for Tactile Graphics』（2022）§3.4.3.7 の、塗った細長い二等辺三角形（先の角 30〜45° → 40°）
/** @type {Record<string, number>} */
export const ARROW_HEADS = { narrow: 28, wide: 45, solid: 45, slim: 20 }
/** 塗る矢じり（三角形の中も埋める） */
export const FILLED_HEADS = new Set(['solid', 'slim'])
/** 点図の矢じりの羽根の長さの倍率：塗る矢じりは中に点が入るよう大きく */
/** @type {Record<string, number>} */
const HEAD_SCALE = { solid: 1.5, slim: 2 }
/**
 * @param {Point[]} path
 * @param {string} which 'start'・'end'・'both'
 * @param {number} [len]
 * @param {number} [deg]
 * @param {Point[][] | null} [heads]
 * @returns {Point[][]}
 */
export function arrowHeads (path, which, len = 4, deg = 28, heads = null) {
  /** @type {Point[][]} */
  const out = []
  /** @param {Point} tip @param {Point} from */
  const head = (tip, from) => {
    const a = Math.atan2(tip[1] - from[1], tip[0] - from[0])
    /** @type {Point[]} */
    const ends = []
    for (const s of [-1, 1]) {
      const b = a + Math.PI + s * (deg * Math.PI) / 180
      const e = [tip[0] + len * Math.cos(b), tip[1] + len * Math.sin(b)]
      out.push([tip, e]); ends.push(e)
    }
    if (heads) heads.push([tip, ...ends])
  }
  const n = path.length
  if (n < 2) return out
  // 端の向きは少し離れた点から取る（フリーハンドの細かいぶれ対策）
  /** @param {number} i @param {number} dir */
  const back = (i, dir) => {
    let j = i
    while (j + dir >= 0 && j + dir < n && Math.hypot(path[j][0] - path[i][0], path[j][1] - path[i][1]) < 2) j += dir
    return path[j]
  }
  if (which === 'end' || which === 'both') head(path[n - 1], back(n - 1, -1))
  if (which === 'start' || which === 'both') head(path[0], back(0, 1))
  return out
}

/**
 * The tips of an object's arrows ([[x, y]...]): the ends of its open lines that have an arrow.
 * @param {Shape} o
 * @returns {Point[]}
 */
export function arrowTips (o) {
  const st = o.style || {}
  if (!st.arrow || st.arrow === 'none' || st.stroke === false) return []
  const { paths, closed } = outlineOf(o)
  if (closed) return []
  const out = []
  for (const p of paths) {
    if (p.length < 2) continue
    if (st.arrow === 'end' || st.arrow === 'both') out.push(p[p.length - 1])
    if (st.arrow === 'start' || st.arrow === 'both') out.push(p[0])
  }
  return out
}

// Sample a polyline whose segments may each want a different spacing (diagonal lines are tighter).
// Runs of segments with the same spacing are sampled together; the point where two runs meet is shared.
/**
 * @param {Point[]} pts
 * @param {(a: Point, b: Point) => number} spOf
 * @param {boolean} closed
 * @returns {Point[]}
 */
function sampleVarying (pts, spOf, closed, mult = 1) {
  const n = pts.length
  if (!n) return []
  const m = closed ? n : n - 1
  if (m < 1) return samplePolyline(pts, spOf(pts[0], pts[0]) * mult, { closed })
  /** @type {number[]} */
  const segs = []
  for (let i = 0; i < m; i++) segs.push(spOf(pts[i], pts[(i + 1) % n]) * mult)
  if (segs.every(s => s === segs[0])) return samplePolyline(pts, segs[0], { closed })
  const start = closed ? segs.findIndex((s, i) => s !== segs[(i - 1 + m) % m]) : 0
  /** @type {Point[]} */
  const out = []
  let run = [pts[start]]; let cur = segs[start]
  const flush = () => { const s = samplePolyline(run, cur); if (out.length) s.shift(); out.push(...s) }
  for (let k = 0; k < m; k++) {
    const i = (start + k) % m
    if (segs[i] !== cur) { flush(); run = [run[run.length - 1]]; cur = segs[i] }
    run.push(pts[(i + 1) % n])
  }
  flush()
  if (closed) out.pop() // the last point is the first one again
  return out
}

// 塗った矢じり：三角形の中の線の点を除き、底辺と中を点で埋める（点どうしは間隔の 0.8 倍、1.6mm 以上離す）
/** @param {Point[]} head [先端, 羽根の端, 羽根の端] @param {Style} st @param {Dot[]} out */
function solidHead ([tip, e1, e2], st, out) {
  const sp = Math.max(1.6, (+(/** @type {number} */ (st.spacing)) || 2) * 0.8)
  const tri = [tip, e1, e2]
  const edge = (/** @type {Point} */ q) => Math.min(distToPolyline(q, tri, true), Math.hypot(q[0] - tip[0], q[1] - tip[1]))
  const inside = (/** @type {Point} */ q) => pointInRings(q, [tri]) && edge(q) > 0.3
  for (let i = out.length - 1; i >= 0; i--) if (inside([out[i].x, out[i].y])) out.splice(i, 1)
  const box = bboxOfPoints(tri)
  const near = out.filter(d => d.x >= box.minX - sp && d.x <= box.maxX + sp && d.y >= box.minY - sp && d.y <= box.maxY + sp)
  const far = (/** @type {Point} */ q) => near.every(d => Math.hypot(d.x - q[0], d.y - q[1]) >= sp * 0.95)
  const put = (/** @type {Point} */ q) => { const d = { x: q[0], y: q[1], size: st.dot || 'M' }; out.push(d); near.push(d) }
  const base = samplePolyline([e1, e2], segmentSpacing(st, e1, e2))
  base.shift(); base.pop() // 両端は羽根の端
  for (const q of base) if (far(q)) put(q)
  // 中：底辺に平行な列を、底辺から先端へ
  const mid = [(e1[0] + e2[0]) / 2, (e1[1] + e2[1]) / 2]
  const hgt = Math.hypot(tip[0] - mid[0], tip[1] - mid[1])
  if (hgt < 1e-6) return
  const u = [(tip[0] - mid[0]) / hgt, (tip[1] - mid[1]) / hgt]; const v = [-u[1], u[0]]
  const half = Math.hypot(e1[0] - mid[0], e1[1] - mid[1])
  for (let t = sp * 0.87; t < hgt - 0.3; t += sp * 0.87) {
    const w = half * (1 - t / hgt) // この列の半分の幅
    for (let k = -Math.floor(w / sp); k <= Math.floor(w / sp); k++) {
      const q = [mid[0] + u[0] * t + v[0] * k * sp, mid[1] + u[1] * t + v[1] * k * sp]
      if (inside(q) && far(q)) put(q)
    }
  }
}

/**
 * @param {Point[]} path
 * @param {boolean} closed
 * @param {Style} st
 * @returns {Point[]}
 */
function strokeDots (path, closed, st, curve = false) {
  const base = Math.max(0.5, +(/** @type {number} */ (st.spacing)) || 2)
  const sp = curve ? Math.max(0.5, curveSpacing(st)) : base
  // 斜めの線分を詰める（用途スタイル）：直線の図形で、斜めの間隔が縦横と違うとき
  /** @type {((a: Point, b: Point) => number) | null} */
  const spOf = !curve && +(/** @type {number} */ (st.spacingDiagonal)) > 0 && +(/** @type {number} */ (st.spacingDiagonal)) !== base ? (a, b) => Math.max(0.5, segmentSpacing(st, a, b)) : null
  /** @type {{ p: Point[], c: boolean, mult?: number }[]} */
  let parts
  if (st.line === 'dashed') parts = dashPolyline(path, sp * 3.01, sp * 2, closed).map(p => ({ p, c: false }))
  else if (st.line === 'dotted') parts = [{ p: path, c: closed, mult: 2 }]
  else if (st.line === 'double') { // 二重線：線の幅 width の両側に1本ずつ
    const w = Math.max(1, +(/** @type {number} */ (st.width)) || 2.8) / 2
    parts = [{ p: offsetPolyline(path, w, closed), c: closed }, { p: offsetPolyline(path, -w, closed), c: closed }]
  }
  else parts = [{ p: path, c: closed }]
  /** @type {Point[]} */
  const out = []
  // エーデルの破線：k 点打つごとに1点省く（2点おき・3点おき・4点おき）
  const k = /** @type {Record<string, number>} */ ({ dash2: 2, dash3: 3, dash4: 4 })[/** @type {string} */ (st.line)]
  for (const part of parts) {
    const mult = part.mult || 1
    const q = spOf ? sampleVarying(part.p, spOf, part.c, mult) : samplePolyline(part.p, sp * mult, { closed: part.c })
    q.forEach((p, i) => { if (!k || i % (k + 1) !== k) out.push(p) })
  }
  return out
}

/**
 * 1つの図形を点の並び [{x, y, size}] にする（格子合わせ前）
 * @param {Shape} o
 * @param {TzDocument} doc
 * @returns {Dot[]}
 */
export function objectDots (o, doc) {
  const key = o.type === 'braille' ? JSON.stringify(doc.settings.braille) : ''
  const hit = cache.get(o)
  if (hit && hit.key === key) return hit.dots
  const dots = computeDots(o, doc)
  cache.set(o, { key, dots })
  return dots
}

/** @param {Shape} o @param {TzDocument} doc @returns {Dot[]} */
function computeDots (o, doc) {
  const st = o.style || {}
  /** @type {Dot[]} */
  const out = []
  if (o.type === 'dots') {
    for (const p of o.points) out.push({ x: p[0], y: p[1], size: p[2] || st.dot || 'M' })
    return out
  }
  if (o.type === 'braille') {
    for (const p of brailleDots(o, doc.settings.braille)) out.push({ x: p[0], y: p[1], size: o.dot || 'M' })
    return out
  }
  if (o.type === 'marker') {
    for (const p of markerDots(o)) out.push({ x: p[0], y: p[1], size: p[2] || st.dot || 'L' })
    return out
  }
  const { paths, closed } = outlineOf(o)
  // 面
  if (closed && st.fill) {
    const f = st.fill
    const box = bboxOf(o, doc)
    if (box) {
      const inset = st.stroke ? Math.max(0, +(/** @type {number} */ (f.inset)) || 0) : 0
      /** @type {(p: Point) => boolean} */
      const inside = o.type === 'mask' ? (p) => maskContains(o, p) : (p) => pointInRings(p, paths)
      for (const p of generatePattern(f.pattern, box, f)) {
        if (!inside(p)) continue
        if (inset > 0) {
          let d = Infinity
          for (const path of paths) d = Math.min(d, distToPolyline(p, path, true))
          if (d < inset) continue
        }
        out.push({ x: p[0], y: p[1], size: f.dot || 'S' })
      }
    }
  }
  // エーデル由来の線・円弧は、エーデルと同じ方法で点を置く（.edl と同じ点になる）
  if (edelSupports(o) && st.stroke !== false && (!st.line || st.line === 'solid')) {
    for (const q of edelObjectDots(o)) out.push({ x: q[0], y: q[1], size: st.dot || 'M' })
    return out
  }
  // 枠線：交点と交点の間ごとに点を置く（交点には必ず点が来る）
  if (o.type === 'table' && st.stroke !== false) {
    const { xs, ys } = tableLines(o)
    const seen = new Set()
    const put = (/** @type {Point} */ q) => { const k = q[0].toFixed(3) + ',' + q[1].toFixed(3); if (!seen.has(k)) { seen.add(k); out.push({ x: q[0], y: q[1], size: st.dot || 'M' }) } }
    for (const y of ys) for (let i = 1; i < xs.length; i++) samplePolyline([[xs[i - 1], y], [xs[i], y]], +(/** @type {number} */ (st.spacing)) || 2).forEach(put)
    for (const x of xs) for (let j = 1; j < ys.length; j++) samplePolyline([[x, ys[j - 1]], [x, ys[j]]], +(/** @type {number} */ (st.spacing)) || 2).forEach(put)
    return out
  }
  // 輪郭線（曲線の図形は、曲線の間隔で全体を割る）
  const curve = CURVE_TYPES.has(o.type)
  if (st.stroke !== false) {
    for (const path of paths) {
      for (const q of strokeDots(path, closed, st, curve)) out.push({ x: q[0], y: q[1], size: st.dot || 'M' })
      if (!closed && st.arrow && st.arrow !== 'none') {
        /** @type {Point[][]} */
        const heads = []
        const kind = ARROW_HEADS[/** @type {string} */ (st.arrowHead)] ? /** @type {string} */ (st.arrowHead) : 'narrow'
        const len = Math.max(3, (+(/** @type {number} */ (st.spacing)) || 2) * 2) * (HEAD_SCALE[kind] || 1) // 塗る矢じりは中に点が入るよう大きく
        for (const seg of arrowHeads(path, st.arrow, len, ARROW_HEADS[kind], heads)) {
          const s = samplePolyline(seg, segmentSpacing(st, seg[0], seg[1]))
          s.shift() // 先端は線の端と同じなので重ねない
          for (const q of s) out.push({ x: q[0], y: q[1], size: st.dot || 'M' })
        }
        if (FILLED_HEADS.has(kind)) for (const h of heads) solidHead(h, st, out)
      }
    }
  }
  return out
}

/** @param {PlacedDot[]} dots @param {number} minDist @param {SnapFn} snapFn */
function mergeByPageSide (dots, minDist, snapFn) {
  const groups = new Map()
  for (const d of dots) {
    const k = `${d.page || 1}\0${d.side}`
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k).push(d)
  }
  /** @type {PlacedDot[]} */
  const out = []
  for (const ds of groups.values()) out.push(...mergeNear(/** @type {PlacedDot[]} */ (ds), minDist, snapFn))
  return out
}

/**
 * 文書全体の点を求める。
 * opts: { profileId, snap (格子に合わせる), merge (近い点をまとめる), layerIds (対象のレイヤ) }
 * 戻り値の各点には layer（レイヤ id）が付く。
 * @param {TzDocument} doc
 * @param {DotsOptions} [opts]
 * @returns {PlacedDot[]}
 */
export function documentDots (doc, opts = {}) {
  const profile = getProfile(opts.profileId || doc.profile)
  const snap = opts.snap !== false && !!profile.grid
  /** @type {PlacedDot[]} */
  let all = []
  /** @type {PlacedDot[]} */
  const aux = [] // 補点（opts.aux のときだけ返す。印刷・書き出しには含めない）
  /** @type {(BBox & { id: string, side: string, page: number })[]} */
  const zones = [] // 周りの点を消す範囲（点字・記号の余白）
  /** @type {{ id: string, side: string, page: number, r: number, pts: Point[], order: number }[]} */
  const near = [] // 線などの図形の「周りの点を消す」：その図形の点から clear mm 以内の、下に描いた図形の点を消す
  const hidden = hiddenIds(doc) // 隠したグループの図形
  /** @type {Map<string, number>} */
  const order = new Map() // 描く順（レイヤの順、レイヤの中の順）
  let seq = 0
  for (const layer of doc.layers) {
    if (opts.layerIds ? !opts.layerIds.includes(layer.id) : (!layer.visible || (opts.page && (layer.page || 1) !== opts.page))) continue
    const side = layer.side === 'back' ? 'back' : 'front'
    const page = layer.page || 1
    const clip = layer.clip // 分図：このレイヤはこの長方形の中の点だけを打つ
    /** @type {((x: number, y: number) => boolean) | null} */
    const inClip = clip ? (x, y) => x >= clip.x - 1e-6 && x <= clip.x + clip.w + 1e-6 && y >= clip.y - 1e-6 && y <= clip.y + clip.h + 1e-6 : null
    for (const o of layer.objects) {
      if (hidden.has(o.id)) continue
      order.set(o.id, seq++)
      const z = clearZone(o, doc)
      if (z) zones.push({ ...z, id: o.id, side, page })
      const kz = knockoutOf(o)
      /** @type {Point[]} */
      const ownPts = []
      for (const d of objectDots(o, doc)) {
        let { x, y } = d
        if (inClip && !inClip(d.x, d.y)) continue
        if (snap) [x, y] = snapToGrid(profile, x, y)
        if (d.size === 'A') { if (opts.aux) aux.push({ x, y, size: 'A', layer: layer.id, side, page, obj: o.id }); continue }
        all.push({ x, y, size: mapSize(profile, d.size), layer: layer.id, side, page, obj: o.id })
        if (kz) ownPts.push([x, y])
      }
      if (kz && ownPts.length) near.push({ id: o.id, side, page, r: kz, pts: ownPts, order: /** @type {number} */ (order.get(o.id)) })
    }
  }
  if (zones.length && opts.clear !== false) {
    all = all.filter(d => !zones.some(z => z.id !== d.obj && z.side === d.side && z.page === d.page && d.x >= z.minX && d.x <= z.maxX && d.y >= z.minY && d.y <= z.maxY))
  }
  if (near.length && opts.clear !== false) all = knockOut(all, near, order)
  const minDist = doc.settings.minDist != null ? +doc.settings.minDist : profile.minDist
  if (opts.merge === false || !(minDist > 0)) return [...all, ...aux]
  return [...mergeByPageSide(all, minDist, snap ? (x, y) => snapToGrid(profile, x, y) : null), ...aux]
}

/**
 * プリンタに送る向きの点。縦置きの図は documentDots と同じ。横置きの図は、格子に合わせる前の点を 90° 回してから
 * プリンタの格子に合わせ、近い点をまとめる（点字も、紙に対して正しい向きのまま回る）
 * @param {TzDocument} doc
 * @param {DotsOptions} [opts]
 * @returns {PlacedDot[]}
 */
export function deviceDots (doc, opts = {}) {
  if (!isLandscape(doc.page)) return documentDots(doc, opts)
  const profile = getProfile(opts.profileId || doc.profile)
  const snap = opts.snap !== false && !!profile.grid
  const f = toPortrait(doc.page)
  const turned = documentDots(doc, { ...opts, snap: false, merge: false }).map(d => {
    let [x, y] = f(d.x, d.y)
    if (snap) [x, y] = snapToGrid(profile, x, y)
    return { ...d, x, y }
  })
  const minDist = doc.settings.minDist != null ? +doc.settings.minDist : profile.minDist
  if (opts.merge === false || !(minDist > 0)) return turned
  const aux = turned.filter(d => d.size === 'A'); const rest = turned.filter(d => d.size !== 'A')
  return [...mergeByPageSide(rest, minDist, snap ? (x, y) => snapToGrid(profile, x, y) : null), ...aux]
}

/**
 * 近すぎる点をまとめる（エーデルの「異常接近点の処理」と同じ考え方）：
 * 同じ大きさの2点は中間に1点、違う大きさなら大きい方を残す。
 * @template {Dot & { obj?: string, layer?: string }} T
 * @param {T[]} dots
 * @param {number} minDist
 * @param {SnapFn} [snapFn]
 * @returns {T[]}
 */
export function mergeNear (dots, minDist, snapFn) {
  if (!(minDist > 0)) return dots.map(d => ({ ...d }))
  const cell = minDist
  const grid = new Map()
  /** @type {T[]} */
  const out = []
  /** @param {number} i @param {number} j */
  const key = (i, j) => i + ',' + j
  for (const d0 of dots) {
    const d = { ...d0 }
    const i = Math.floor(d.x / cell); const j = Math.floor(d.y / cell)
    /** @type {any} */
    let hit = null
    for (let a = -1; a <= 1 && !hit; a++) {
      for (let b = -1; b <= 1 && !hit; b++) {
        for (const o of grid.get(key(i + a, j + b)) || []) if (Math.hypot(o.x - d.x, o.y - d.y) < minDist) { hit = o; break }
      }
    }
    if (!hit) {
      out.push(d)
      const k = key(i, j)
      if (!grid.has(k)) grid.set(k, [])
      grid.get(k).push(d)
      continue
    }
    if (hit.size === d.size) {
      const oldI = Math.floor(hit.x / cell); const oldJ = Math.floor(hit.y / cell)
      let x = (hit.x + d.x) / 2; let y = (hit.y + d.y) / 2
      if (snapFn) [x, y] = snapFn(x, y)
      hit.x = x; hit.y = y
      const newI = Math.floor(hit.x / cell); const newJ = Math.floor(hit.y / cell)
      if (newI !== oldI || newJ !== oldJ) {
        const oldBucket = grid.get(key(oldI, oldJ))
        if (oldBucket) { const idx = oldBucket.indexOf(hit); if (idx >= 0) oldBucket.splice(idx, 1) }
        const nk = key(newI, newJ)
        if (!grid.has(nk)) grid.set(nk, [])
        grid.get(nk).push(hit)
      }
    } else if (SIZE_ORDER[d.size] > SIZE_ORDER[hit.size]) {
      hit.size = d.size; hit.obj = d.obj; hit.layer = d.layer
    }
  }
  return out
}

// 線・面などの図形の「周りの点を消す」余白（style.clear mm）。点字・記号は外接矩形の余白（clearZone）
/** @param {Shape} o */
export function knockoutOf (o) {
  const c = /** @type {number} */ (o.style && +(/** @type {number} */ (o.style.clear)))
  return c > 0 && o.type !== 'braille' && o.type !== 'marker' ? c : 0
}
// 図形の点から r mm 以内にある、それより前（下）に描いた図形の点を除く
/**
 * @param {PlacedDot[]} dots
 * @param {{ id: string, side: string, page: number, r: number, pts: Point[], order: number }[]} near
 * @param {Map<string, number>} order
 */
function knockOut (dots, near, order) {
  const cell = Math.max(...near.map(n => n.r))
  const grid = new Map()
  for (const n of near) for (const p of n.pts) {
    const k = `${n.page}|${Math.floor(p[0] / cell)},${Math.floor(p[1] / cell)}`
    if (!grid.has(k)) grid.set(k, [])
    grid.get(k).push({ p, n })
  }
  return dots.filter(d => {
    const gx = Math.floor(d.x / cell); const gy = Math.floor(d.y / cell)
    const od = order.get(d.obj)
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      for (const { p, n } of grid.get(`${d.page}|${gx + a},${gy + b}`) || []) {
        if (n.id !== d.obj && n.side === d.side && n.page === d.page && n.order > /** @type {number} */ (od) && Math.hypot(p[0] - d.x, p[1] - d.y) < n.r) return false
      }
    }
    return true
  })
}

// 点字・記号の「周りの点を消す」範囲（style.clear mm の余白を付けた外接矩形）
/** @param {Shape} o @param {TzDocument} doc @returns {BBox | null} */
export function clearZone (o, doc) {
  const c = /** @type {number} */ (o.style && +(/** @type {number} */ (o.style.clear)))
  if (!(c > 0) || (o.type !== 'braille' && o.type !== 'marker')) return null
  const b = bboxOf(o, doc)
  if (!b) return null
  return { minX: b.minX - c, minY: b.minY - c, maxX: b.maxX + c, maxY: b.maxY + c }
}

/** @param {Dot[]} dots */
export function dotsBox (dots) {
  if (!dots.length) return null
  return bboxOfPoints(dots.map(d => [d.x, d.y]))
}
