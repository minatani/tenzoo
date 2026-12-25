// @ts-check
// 立体コピー（カプセルペーパー）の描画モード：図形を、点ではなく黒い線・面・点（インク）にする
// 用紙に立体コピー用紙（PAPERS の swell）を選ぶと、表示・書き出し（PDF・SVG・PNG）・検査がこのインクを使う。
// 決まりは Polly Edman『Tactile Graphics』（AFB, 1992。立体コピーと 1 段の高さの触図を主に扱う）による：
//   ・実線と実面（塗りつぶし）が基本。線は太さを 25% 以上変えると触り分けられる。二重線より 1 本の線がよい
//   ・破線は 6〜9mm の線と、その半分ほどの間。点線は点の間隔で見分け、細い補助の線（情報の矢印・引き出し線）に使う
//   ・二重線は 5〜6.3mm の幅の「溝」にすると分かりやすい
//   ・模様の面は輪郭で囲み、輪郭の内側に 3mm の余白をとる
//   ・記号は 1 辺 5.1mm 以上。矢じりは塗った、底の広い形
//   ・優先する線：交わる線は手前で止める（ここでは、周りの余白 clear を白で抜く）
import { outlineOf, brailleDots, maskContains, bboxOf, markerDots, tableLines } from './model.js'
import { samplePolyline, dashPolyline, offsetPolyline, pointInRings, distToPolyline, polylineLength } from './geometry.js'
import { generatePattern } from './patterns.js'
import { hiddenIds } from './groups.js'
import { arrowHeads, ARROW_HEADS, FILLED_HEADS, clearZone, knockoutOf } from './raster.js'
/** @import { TzDocument, Shape, MarkerShape, Style, Fill, Point, BBox } from '../types/tenzoo.js' */

/**
 * インク（立体コピーの黒い線・面・点）の要素
 * @typedef {{ part?: 'line' | 'fill' | 'mark' | string, white?: boolean, obj?: string, layer?: string, h?: number }} InkCommon
 * @typedef {InkCommon & { t: 'line', pts: Point[], closed: boolean, w: number }} InkLine
 * @typedef {InkCommon & { t: 'area', rings: Point[][] }} InkArea
 * @typedef {InkCommon & { t: 'dot', x: number, y: number, r: number }} InkDot
 * @typedef {InkCommon & { t: 'clip', rings: Point[][], items: Ink[] }} InkClip
 * @typedef {InkLine | InkArea | InkDot | InkClip} Ink
 * @typedef {{ x: number, y: number, r: number, obj?: string, part?: string, h?: number }} InkSample
 */

// 点の直径（mm）。点字の点は 1.5mm 前後
/** @type {Record<string, number>} */
export const SWELL_DOT = { S: 1.0, M: 1.5, L: 2.0 }
// 線の太さ（mm）。隣どうしで 25% 以上違う（Edman：触り分けられる太さの差）
export const SWELL_WIDTHS = [[0.6, '細い'], [1, '中'], [1.5, '太い'], [2.2, '極太']]
/** @type {Record<string, number>} */
const WIDTH_BY_DOT = { S: 0.6, M: 1, L: 1.5 }
export const SWELL = {
  dash: 6, // 破線の線の長さ（見える長さ。丸い端を含む）
  gap: 3, // 破線の間
  doubleWidth: 5, // 二重線の幅（2 本の線の中心の間）
  inset: 3, // 模様の面の、輪郭の内側の余白
  textureWidth: 0.5, // 模様の線の太さ
  minSymbol: 5.1, // 記号の大きさの目安
  clearance: 3, // 線・記号・模様の間
  parallelGap: 6, // これより近い平行な線は 1 本の太い線に感じる
  parallelLen: 10,
  widthRatio: 1.25 // 線の太さの差の目安
}
// 線の模様（面の表現のうち、線で描くもの）と点の模様
/** @type {Set<string | undefined>} */
const LINE_TEXTURES = new Set(['hlines', 'vlines', 'diag', 'diag2', 'cross', 'xcross', 'wave', 'zigzag', 'dashed', 'brick', 'circles', 'radial'])
/** @type {Set<string | undefined>} */
const SOLID_TEXTURES = new Set(['solid', 'dense'])

/** 線の太さ（mm）：style.lineWidth、なければ点の大きさから（小 0.6・中 1・大 1.5） @param {Style} st */
export function lineWidthOf (st) {
  return +(/** @type {number} */ (st.lineWidth)) > 0 ? +(/** @type {number} */ (st.lineWidth)) : (WIDTH_BY_DOT[/** @type {string} */ (st.dot)] || 1)
}

/** @type {WeakMap<Shape, { key: string, ink: Ink[] }>} */
const cache = new WeakMap()

/**
 * 1 つの図形のインク。戻り値はインクの並び（描く順）：
 *   { t: 'line', pts, closed, w }  線（丸い端・丸い角）
 *   { t: 'area', rings }           面（偶奇規則で塗る）
 *   { t: 'dot', x, y, r }          点
 * 各要素の part は 'line'（輪郭線・矢じり）| 'fill'（面）| 'mark'（点字・記号・点）
 * @param {Shape} o
 * @param {TzDocument} doc
 * @returns {Ink[]}
 */
export function objectInk (o, doc) {
  const key = o.type === 'braille' ? JSON.stringify(doc.settings.braille) : ''
  const hit = cache.get(o)
  if (hit && hit.key === key) return hit.ink
  const ink = computeInk(o, doc)
  cache.set(o, { key, ink })
  return ink
}

/** @param {Shape} o @param {TzDocument} doc @returns {Ink[]} */
function computeInk (o, doc) {
  /** @type {Style} */
  const st = o.style || {}
  /** @type {Ink[]} */
  const out = []
  if (o.type === 'dots') {
    for (const p of o.points) {
      const s = p[2] || st.dot || 'M'
      if (s !== 'A') out.push({ t: 'dot', x: p[0], y: p[1], r: (SWELL_DOT[s] || SWELL_DOT.M) / 2, part: 'mark' })
    }
    return out
  }
  if (o.type === 'braille') {
    const r = (SWELL_DOT[/** @type {string} */ (o.dot)] || SWELL_DOT.M) / 2
    for (const p of brailleDots(o, doc.settings.braille)) out.push({ t: 'dot', x: p[0], y: p[1], r, part: 'mark' })
    return out
  }
  if (o.type === 'marker') return markerInk(o)
  if (st.dot === 'A') return out // 補点の線：作図の目印なので印刷しない
  const { paths, closed } = outlineOf(o)
  if (closed && st.fill) out.push(...fillInk(o, paths, st, doc))
  if (st.stroke === false) return out
  const w = lineWidthOf(st)
  if (o.type === 'table') { // 枠線は実線（線の種類は外枠と中の線で同じ）
    const { xs, ys } = tableLines(o)
    for (const y of ys) out.push(...strokeInk([[xs[0], y], [xs[xs.length - 1], y]], false, st, w))
    for (const x of xs) out.push(...strokeInk([[x, ys[0]], [x, ys[ys.length - 1]]], false, st, w))
    return out
  }
  for (const path of paths) {
    if (path.length < 2) continue
    const arrow = !closed && st.arrow && st.arrow !== 'none' ? st.arrow : null
    if (!arrow) { out.push(...strokeInk(path, closed, st, w)); continue }
    const kind = ARROW_HEADS[/** @type {string} */ (st.arrowHead)] ? /** @type {string} */ (st.arrowHead) : 'narrow'
    const len = (4 + 2 * w) * (kind === 'slim' ? 1.25 : 1) // 矢じりの羽根の長さ（線 1mm で 6mm。細長い矢じりは 7.5mm）
    /** @type {Point[][]} */
    const heads = []
    arrowHeads(path, arrow, len, ARROW_HEADS[kind], heads)
    // 塗った矢じりでは、線の丸い端が先から出ないよう、線を矢じりの中で止める
    const cut = FILLED_HEADS.has(kind) ? len * 0.5 : 0
    const p = cut ? trimPath(path, arrow === 'start' || arrow === 'both' ? cut : 0, arrow === 'end' || arrow === 'both' ? cut : 0) : path
    if (p.length >= 2) out.push(...strokeInk(p, false, st, w))
    for (const [tip, e1, e2] of heads) {
      if (FILLED_HEADS.has(kind)) out.push({ t: 'area', rings: [[tip, e1, e2]], part: 'line' }, { t: 'line', pts: [tip, e1, e2], closed: true, w: Math.min(w, 0.6), part: 'line' })
      else out.push({ t: 'line', pts: [e1, tip, e2], closed: false, w, part: 'line' })
    }
  }
  return out
}

// 線の種類ごとのインク
/** @param {Point[]} path @param {boolean} closed @param {Style} st @param {number} w @returns {Ink[]} */
function strokeInk (path, closed, st, w) {
  const line = st.line || 'solid'
  if (line === 'dotted') { // 点線：補助の線。点の間隔（style.spacing の 2 倍、点図の点線と同じ）で見分ける
    const sp = Math.max(2, (+(/** @type {number} */ (st.spacing)) || 2) * 2)
    const r = Math.max(0.5, w * 0.7)
    return samplePolyline(path, sp, { closed }).map(q => ({ t: 'dot', x: q[0], y: q[1], r, part: 'line' }))
  }
  if (line === 'double') {
    const d = (+(/** @type {number} */ (st.width)) || SWELL.doubleWidth) / 2
    return [offsetPolyline(path, d, closed), offsetPolyline(path, -d, closed)].map(pts => ({ t: 'line', pts, closed, w, part: 'line' }))
  }
  if (line === 'dashed' || line === 'dash2' || line === 'dash3' || line === 'dash4') {
    // 線の丸い端の分（w）だけ短く切り、見える線を 6mm・間を 3mm にする
    return dashPolyline(path, Math.max(0.5, SWELL.dash - w), SWELL.gap + w, closed).map(pts => ({ t: 'line', pts, closed: false, w, part: 'line' }))
  }
  return [{ t: 'line', pts: path, closed, w, part: 'line' }]
}

// 折れ線の両端を a・b mm ずつ短くする
/** @param {Point[]} path @param {number} a @param {number} b @returns {Point[]} */
function trimPath (path, a, b) {
  const L = polylineLength(path)
  if (a + b >= L - 0.5) return []
  const at = (/** @type {number} */ t) => { // 始点から t mm の点と、その区間
    let s = 0
    for (let i = 1; i < path.length; i++) {
      const d = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])
      if (s + d >= t) { const u = d ? (t - s) / d : 0; return { i, p: [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * u, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * u] } }
      s += d
    }
    return { i: path.length - 1, p: path[path.length - 1] }
  }
  const s = at(a); const e = at(L - b)
  return [s.p, ...path.slice(s.i, e.i), e.p]
}

// 記号：塗った形（Edman：記号は塗った形・1 辺 5.1mm 以上）。点の並びの凸包を塗り、点の大きさの分だけ太らせる
/** @param {MarkerShape} o @returns {Ink[]} */
function markerInk (o) {
  /** @type {Style} */
  const st = o.style || {}
  const pts = markerDots(o)
  const size = st.dot && st.dot !== 'A' ? st.dot : 'L'
  const d = SWELL_DOT[size] || SWELL_DOT.L
  if (Array.isArray(o.pts) || o.shape === 'dot') return pts.filter(p => p[2] !== 'A').map(p => ({ t: 'dot', x: p[0], y: p[1], r: (SWELL_DOT[p[2]] || d) / 2, part: 'mark' }))
  if (o.shape === 'cross') { // 十字：2 本の太い線
    const [t, l, , r, b] = pts
    return [{ t: 'line', pts: [t, b], closed: false, w: d, part: 'mark' }, { t: 'line', pts: [l, r], closed: false, w: d, part: 'mark' }]
  }
  if (o.shape === 'spot') return [{ t: 'line', pts: pts.map(p => [p[0], p[1]]), closed: true, w: SWELL_DOT.S * 0.6, part: 'mark' }] // 地点：小さな輪
  const hull = convexHull(pts.map(p => [p[0], p[1]]))
  return [{ t: 'area', rings: [hull], part: 'mark' }, { t: 'line', pts: hull, closed: true, w: d, part: 'mark' }]
}

/** @param {Point[]} pts @returns {Point[]} */
export function convexHull (pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  if (p.length < 3) return p
  /** @param {Point} o @param {Point} a @param {Point} b */
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  /** @type {Point[]} */
  const lo = []
  /** @type {Point[]} */
  const up = []
  for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q) }
  for (const q of p.slice().reverse()) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q) }
  return [...lo.slice(0, -1), ...up.slice(0, -1)]
}

// ---- 面
/** @param {Shape} o @param {Point[][]} paths @param {Style} st @param {TzDocument} doc @returns {Ink[]} */
function fillInk (o, paths, st, doc) {
  const f = /** @type {Fill} */ (st.fill)
  const box = bboxOf(o, doc)
  if (!box) return []
  if (SOLID_TEXTURES.has(f.pattern)) return [{ t: 'area', rings: paths, part: 'fill' }] // 実面（塗りつぶし）
  const inside = o.type === 'mask' ? (/** @type {Point} */ p) => maskContains(o, p) : (/** @type {Point} */ p) => pointInRings(p, paths)
  // 輪郭線があるときだけ、輪郭の内側に余白（Edman：模様の面は輪郭で囲み、内側に 3mm あける）
  const inset = st.stroke !== false ? Math.max(0, f.inset != null ? +f.inset : SWELL.inset) : 0
  const edge = (/** @type {Point} */ p) => { let d = Infinity; for (const path of paths) d = Math.min(d, distToPolyline(p, path, true)); return d }
  if (LINE_TEXTURES.has(f.pattern)) {
    const tw = +(/** @type {number} */ (f.lineWidth)) > 0 ? +(/** @type {number} */ (f.lineWidth)) : SWELL.textureWidth
    const keep = (/** @type {Point} */ p) => inside(p) && (inset <= 0 || edge(p) >= inset + tw / 2)
    /** @type {Point[][]} */
    const out = []
    for (const line of textureLines(f, box)) {
      /** @type {Point[]} */
      let run = []
      for (const p of line) {
        if (keep(p)) run.push(p)
        else { if (run.length > 1) out.push(run); run = [] }
      }
      if (run.length > 1) out.push(run)
    }
    return out.map(pts => ({ t: 'line', pts, closed: false, w: tw, part: 'fill' }))
  }
  if (f.pattern === 'checker') { // 市松：塗った正方形（輪郭の余白の内側に入るものだけ）
    const blk = Math.max(1, +(/** @type {number} */ (f.spacing)) || 3) * 2
    /** @type {Ink[]} */
    const out = []
    const a = (+(/** @type {number} */ (f.angle)) || 0) * Math.PI / 180; const c = Math.cos(a); const s = Math.sin(a)
    const cx = (box.minX + box.maxX) / 2; const cy = (box.minY + box.maxY) / 2
    const R = Math.hypot(box.maxX - box.minX, box.maxY - box.minY) / 2 + blk
    /** @param {number} u @param {number} v @returns {Point} */
    const W = (u, v) => [cx + u * c - v * s, cy + u * s + v * c]
    for (let i = Math.floor(-R / blk); i * blk <= R; i++) {
      for (let j = Math.floor(-R / blk); j * blk <= R; j++) {
        if (((i + j) % 2 + 2) % 2) continue
        const q = [W(i * blk, j * blk), W((i + 1) * blk, j * blk), W((i + 1) * blk, (j + 1) * blk), W(i * blk, (j + 1) * blk)]
        if (q.every(p => inside(p) && (inset <= 0 || edge(p) >= inset))) out.push({ t: 'area', rings: [q], part: 'fill' })
      }
    }
    return out
  }
  // 点の模様（格子点・千鳥・砂目など）
  const r = (SWELL_DOT[/** @type {string} */ (f.dot)] || SWELL_DOT.S) / 2
  /** @type {Ink[]} */
  const out = []
  for (const p of generatePattern(f.pattern, box, f)) {
    if (!inside(p)) continue
    if (edge(p) < (inset > 0 ? inset + r : r)) continue
    out.push({ t: 'dot', x: p[0], y: p[1], r, part: 'fill' })
  }
  return out
}

// 線の模様の線（折れ線の配列）。外接矩形を覆う長さで作り、0.5mm ごとに区切る（面の外・余白の分は呼び出し側で切る）
const STEP = 0.5
/** @param {Fill} f @param {BBox} box @returns {Point[][]} */
export function textureLines (f, box) {
  const sp = Math.max(1.5, +(/** @type {number} */ (f.spacing)) || 3)
  const ang = +(/** @type {number} */ (f.angle)) || 0
  const cx = (box.minX + box.maxX) / 2; const cy = (box.minY + box.maxY) / 2
  const R = Math.hypot(box.maxX - box.minX, box.maxY - box.minY) / 2 + 1
  /** @param {number} deg @param {((u: number) => number) | null} [off] @param {number[] | null} [dash] @param {boolean} [stagger] */
  const family = (deg, off = null, dash = null, stagger = false) => {
    const a = deg * Math.PI / 180; const c = Math.cos(a); const s = Math.sin(a)
    /** @param {number} u @param {number} v @returns {Point} */
    const W = (u, v) => [cx + u * c - v * s, cy + u * s + v * c]
    /** @type {Point[][]} */
    const out = []
    let k = 0
    for (let v = -Math.floor(R / sp) * sp; v <= R; v += sp, k++) {
      /** @type {Point[]} */
      let cur = []
      for (let u = -R; u <= R; u += STEP) {
        if (dash) {
          const T = dash[0] + dash[1]; const t = (((u + (stagger && k % 2 ? T / 2 : 0)) % T) + T) % T
          if (t >= dash[0]) { if (cur.length > 1) out.push(cur); cur = []; continue }
        }
        cur.push(W(u, v + (off ? off(u) : 0)))
      }
      if (cur.length > 1) out.push(cur)
    }
    return out
  }
  switch (f.pattern) {
    case 'hlines': return family(ang)
    case 'vlines': return family(ang + 90)
    case 'diag': return family(ang - 45)
    case 'diag2': return family(ang + 45)
    case 'cross': return [...family(ang), ...family(ang + 90)]
    case 'xcross': return [...family(ang + 45), ...family(ang - 45)]
    case 'wave': return family(ang, u => Math.sin((u / (sp * 2)) * Math.PI * 2) * sp * 0.3)
    case 'zigzag': return family(ang, u => { const T = sp * 1.5; const t = ((u % T) + T) % T / T; return (t < 0.5 ? t * 2 - 0.5 : 1.5 - t * 2) * sp * 0.5 })
    case 'dashed': { const on = Math.max(2, sp); return family(ang, null, [on, on * 0.6], true) }
    case 'brick': {
      const out = family(ang)
      const a = ang * Math.PI / 180; const c = Math.cos(a); const s = Math.sin(a)
      /** @param {number} u @param {number} v @returns {Point} */
      const W = (u, v) => [cx + u * c - v * s, cy + u * s + v * c]
      const w = sp * 2
      let row = 0
      for (let v = -Math.floor(R / sp) * sp; v <= R; v += sp, row++) {
        for (let u = -Math.ceil(R / w) * w + (row % 2) * w / 2; u <= R; u += w) {
          /** @type {Point[]} */
          const seg = []
          for (let t = 0; t <= sp + 1e-9; t += STEP) seg.push(W(u, v + t))
          out.push(seg)
        }
      }
      return out
    }
    case 'circles': {
      /** @type {Point[][]} */
      const out = []
      for (let r = sp; r <= R; r += sp) {
        const n = Math.max(12, Math.ceil(2 * Math.PI * r / STEP))
        out.push(Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos(2 * Math.PI * i / n), cy + r * Math.sin(2 * Math.PI * i / n)]))
      }
      return out
    }
    case 'radial': {
      const n = Math.max(6, Math.round(360 / Math.max(5, sp * 3)))
      /** @type {Point[][]} */
      const out = []
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * Math.PI + ang * Math.PI / 180
        /** @type {Point[]} */
        const seg = []
        for (let r = sp; r <= R; r += STEP) seg.push([cx + r * Math.cos(a), cy + r * Math.sin(a)])
        out.push(seg)
      }
      return out
    }
    default: return []
  }
}

// ---- 文書全体
/** 周りの余白（clear）の白：この図形の下に描いた図形のインクを、この形の周り clear mm まで白で抜く */
/** @param {Shape} o @param {Ink[]} ink @param {TzDocument} doc @returns {Ink[]} */
function haloOf (o, ink, doc) {
  const z = clearZone(o, doc) // 点字・記号：外接矩形の余白
  if (z) return [{ t: 'area', rings: [[[z.minX, z.minY], [z.maxX, z.minY], [z.maxX, z.maxY], [z.minX, z.maxY]]], white: true }]
  const c = knockoutOf(o)
  if (!c) return []
  return ink.flatMap(/** @returns {Ink[]} */ it => it.t === 'line' ? [{ ...it, w: it.w + 2 * c, white: true }]
    : it.t === 'dot' ? [{ ...it, r: it.r + c, white: true }]
      : [{ ...it, white: true }, ...it.rings.map(pts => (/** @type {Ink} */ ({ t: 'line', pts, closed: true, w: 2 * c, white: true })))])
}

/**
 * 文書のインク（描く順）。各要素に obj（図形の id）が付く。白（white: true）は下のインクを抜く余白。
 * 分図のレイヤは { t: 'clip', rings, items } に入れる。裏の面のレイヤ（立体コピーにはない）・隠した図形・補点は除く。
 * opts: { page（ページ番号）, layerIds（対象のレイヤ） }
 * @param {TzDocument} doc
 * @param {{ page?: number, layerIds?: string[] }} [opts]
 * @returns {Ink[]}
 */
export function documentInk (doc, opts = {}) {
  const hidden = hiddenIds(doc)
  /** @type {Ink[]} */
  const out = []
  for (const layer of doc.layers) {
    if (opts.layerIds ? !opts.layerIds.includes(layer.id) : (!layer.visible || (opts.page && (layer.page || 1) !== opts.page))) continue
    if (layer.side === 'back') continue
    /** @type {Ink[]} */
    const items = []
    for (const o of layer.objects) {
      if (hidden.has(o.id)) continue
      const ink = objectInk(o, doc)
      for (const it of haloOf(o, ink, doc)) items.push({ ...it, obj: o.id })
      for (const it of ink) items.push({ ...it, obj: o.id, layer: layer.id })
    }
    const c = layer.clip
    if (c) out.push({ t: 'clip', rings: [[[c.x, c.y], [c.x + c.w, c.y], [c.x + c.w, c.y + c.h], [c.x, c.y + c.h]]], items })
    else out.push(...items)
  }
  return out
}

/** クリップを外した、黒のインクだけの並び（検査用） @param {Ink[]} items @returns {Ink[]} */
export function flatInk (items) {
  /** @type {Ink[]} */
  const out = []
  for (const it of items) {
    if (it.t === 'clip') out.push(...flatInk(it.items))
    else if (!it.white) out.push(it)
  }
  return out
}

/**
 * インクの縁の点：[{x, y, r, obj, part, h}]（r は線の太さの半分・点の半径。面は縁を 0 で。h はサーモフォームの原型の高さ）。step mm ごと
 * @param {Ink[]} items
 * @param {number} [step]
 * @returns {InkSample[]}
 */
export function inkSamples (items, step = 0.5) {
  /** @type {InkSample[]} */
  const out = []
  for (const it of flatInk(items)) {
    if (it.t === 'dot') out.push({ x: it.x, y: it.y, r: it.r, obj: it.obj, part: it.part, h: it.h })
    else if (it.t === 'line') for (const q of samplePolyline(it.pts, step, { closed: it.closed })) out.push({ x: q[0], y: q[1], r: it.w / 2, obj: it.obj, part: it.part, h: it.h })
    else if (it.t === 'area') for (const ring of it.rings) for (const q of samplePolyline(ring, step, { closed: true })) out.push({ x: q[0], y: q[1], r: 0, obj: it.obj, part: it.part, h: it.h })
  }
  return out
}
