// @ts-check
// 図面データのモデル
// 図形はすべてベクトル（mm 単位）で持ち、点への変換は出力・表示のときに行う（raster.js）。
import {
  catmullRom, ellipsePoints, rectPoints, bboxOfPoints, apply, isSimilarity, mMul, mTranslate, arcPolyline,
  distToPolyline, pointInRings, unionBox
} from './geometry.js'
import { kanaToBraille, cellsToDots, DEFAULT_BRAILLE_METRICS } from './braille.js'
import { PAPERS, clampAdjustable, paperDefaultSize } from './profiles.js'
import { APP_VERSION } from './version.js'
/** @import { TzDocument, Layer, Shape, Style, Fill, BBox, Point, SizedPoint, MaskShape, MarkerShape, BrailleShape, TableShape, GraphShape, BrailleMetrics } from '../types/tenzoo.js' */

export const FORMAT = 'tenzoo'
// 2：下絵を、文書の underlays から、下絵レイヤ（role 'underlay'、画像は images）に移した（0.28.0）。1 の文書は読むときに移す
export const FORMAT_VERSION = 2

/**
 * 保存するときの版の番号。この tenzoo より新しい版のファイルを開いて保存し直しても、番号は下げない
 * （下げると、新しい版の tenzoo が、古い版のファイルとして移し替えをやり直してしまう）
 * @param {unknown} v 読んだファイルの version
 * @returns {number}
 */
export function savedVersion (v) {
  const n = Number(v)
  return Number.isInteger(n) && n > FORMAT_VERSION ? n : FORMAT_VERSION
}

/**
 * 保存する文書に、形式・版・保存したソフト（meta.app・meta.appVersion）を書く（d を書き換える）
 * @param {any} d
 * @param {{ modified?: boolean }} [opts] modified：最後に保存した日時も今にする
 */
export function stampDocument (d, { modified = false } = {}) {
  d.format = FORMAT
  d.version = savedVersion(d.version)
  d.meta = { ...(d.meta || {}), ...(modified ? { modified: new Date().toISOString() } : {}), app: 'tenzoo', appVersion: APP_VERSION }
  return d
}

let seq = 0
/** @type {(prefix?: string) => string} 新しい id（prefix の後に時刻と通し番号） */
export const newId = (p = 'o') => p + Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 5)

export const LAYER_COLORS = ['#1d4ed8', '#c2410c', '#15803d', '#7e22ce', '#be123c', '#0e7490', '#a16207', '#334155']

/** @returns {Style} */
export function defaultStyle () {
  return {
    stroke: true,
    dot: 'M',
    spacing: 2.0,
    line: 'solid',
    arrow: 'none',
    fill: null
  }
}

/** @returns {Fill} */
export function defaultFill () {
  return { pattern: 'grid', spacing: 3.0, pitch: 1.6, angle: 0, dot: 'S', inset: 1.5 }
}

/**
 * @param {string} name
 * @param {number} [i] 何番目のレイヤか（色を決める）
 * @returns {Layer}
 */
export function newLayer (name, i = 0) {
  return { id: newId('L'), name, visible: true, locked: false, side: 'front', color: LAYER_COLORS[i % LAYER_COLORS.length], objects: [] }
}

// ---- 下絵レイヤ：なぞるための画像（写真・スキャン・図）を敷くレイヤ。role 'underlay'
// 画像は images に持ち、objects はいつも空にする。図形のレイヤを回る処理（書き出し・検査・点の数・スクリプトへの変換）には、
// 何も入らない（印刷・書き出しされないことを、形で守る）。ページごとに持て、レイヤの並びでは、いつもいちばん奥（配列の先頭）に置く。
// 作業中のレイヤ（図形を描くレイヤ）にはならない
export const UNDERLAY_COLOR = '#94a3b8'
/** @type {(l: Layer | null | undefined) => boolean} */
export const isUnderlayLayer = l => !!l && l.role === 'underlay'
/** 図形を描くレイヤ（下絵レイヤでないもの） */
/** @type {(doc: TzDocument) => Layer[]} */
export const drawingLayers = doc => doc.layers.filter(l => !isUnderlayLayer(l))
/**
 * @param {number} [page]
 * @param {string} [name]
 * @returns {Layer}
 */
export function newUnderlayLayer (page = 1, name = '下絵') {
  /** @type {Layer} */
  const l = { id: newId('L'), name, role: 'underlay', visible: true, locked: false, side: 'front', color: UNDERLAY_COLOR, objects: [], images: [] }
  if (page > 1) l.page = page
  return l
}
/** ページの下絵レイヤ（いちばん手前のもの）。create なら、無いときに作って、いちばん奥に置く */
/**
 * @param {TzDocument} doc
 * @param {number} [page]
 * @param {boolean} [create]
 * @returns {Layer | null}
 */
export function pageUnderlay (doc, page = 1, create = false) {
  const ls = doc.layers.filter(l => isUnderlayLayer(l) && (l.page || 1) === page)
  if (ls.length) return ls[ls.length - 1]
  if (!create) return null
  const l = newUnderlayLayer(page)
  doc.layers.unshift(l)
  return l
}
/** 文書の下絵の画像（ページを指定すると、そのページだけ）。[{ layer, image }] */
/**
 * @param {TzDocument} doc
 * @param {number | null} [page]
 * @returns {{ layer: Layer, image: import('../types/tenzoo.js').UnderlayImage }[]}
 */
export function underlayImages (doc, page = null) {
  const out = []
  for (const l of doc.layers) if (isUnderlayLayer(l) && (page == null || (l.page || 1) === page)) for (const image of l.images || []) out.push({ layer: l, image })
  return out
}
/**
 * 下絵画像の URL が安全な data: URL か（外部への自動通信や不正な型の src を防ぐ）
 * @param {unknown} s
 * @returns {s is string}
 */
export function isSafeUnderlaySrc (s) {
  return typeof s === 'string' && /^data:(?:image\/[a-z0-9.+-]+(?:;[a-z0-9=+-]+)*,|,?$)/i.test(s)
}

/**
 * 下絵レイヤの形を整える：objects は空、表の面、切り抜き（clip）なし。下絵レイヤをいちばん奥（配列の先頭）へ。
 * 前の版（1）の文書の underlays は、1 ページ目の下絵レイヤに移す
 */
/**
 * @param {TzDocument} doc
 * @returns {TzDocument}
 */
export function settleUnderlays (doc) {
  if (Array.isArray(doc.underlays)) {
    const valid = doc.underlays.filter(u => u && typeof u === 'object' && isSafeUnderlaySrc(u.src))
    if (valid.length) {
      const l = pageUnderlay(doc, 1, true)
      if (l) {
        const have = new Set((l.images || []).map(u => u.id))
        l.images = [...(l.images || []), ...valid.filter(u => !have.has(u.id))]
      }
    }
    delete doc.underlays
  }
  for (const l of doc.layers) {
    if (!isUnderlayLayer(l)) continue
    l.objects = []
    l.images = Array.isArray(l.images) ? l.images.filter(u => u && typeof u === 'object' && isSafeUnderlaySrc(u.src)).map(u => ({ ...u, id: u.id || newId('u') })) : []
    l.side = 'front'
    delete l.clip
  }
  doc.layers = [...doc.layers.filter(isUnderlayLayer), ...doc.layers.filter(l => !isUnderlayLayer(l))]
  if (!doc.layers.some(l => !isUnderlayLayer(l))) doc.layers.push(newLayer('レイヤ 1'))
  const act = doc.layers.find(l => l.id === doc.activeLayer)
  if (!act || isUnderlayLayer(act)) {
    const next = doc.layers.find(l => !isUnderlayLayer(l) && (l.page || 1) === ((act && act.page) || 1)) || doc.layers.find(l => !isUnderlayLayer(l))
    if (next) doc.activeLayer = next.id
  }
  return doc
}

/**
 * @param {string} [paper] 用紙（PAPERS の名前）
 * @returns {TzDocument}
 */
export function newDocument (paper = 'EB5') {
  const p = paperDefaultSize(PAPERS[paper] ? paper : 'EB5')
  const layer = newLayer('レイヤ 1')
  return {
    format: FORMAT,
    version: FORMAT_VERSION,
    meta: { title: '無題', created: new Date().toISOString(), modified: new Date().toISOString(), app: 'tenzoo' }, // appVersion は保存するときに書く（stampDocument）
    page: { paper, width: p.w, height: p.h },
    profile: 'esa721',
    settings: { minDist: null, braille: { ...DEFAULT_BRAILLE_METRICS } },
    layers: [layer],
    activeLayer: layer.id,
    groups: []
  }
}

// 記号（地図の目印など）。点の位置はエーデルの目盛り単位（navimap-assistant / edlprt の形に合わせる）
/** @param {number} r @param {number} n */
const ring = (r, n, a0 = -90) => Array.from({ length: n }, (_, i) => [Math.round(r * Math.cos((a0 + 360 * i / n) * Math.PI / 180)), Math.round(r * Math.sin((a0 + 360 * i / n) * Math.PI / 180))])
const tri = ring(8, 3)
/** @type {Record<string, { label: string, pts: (number[] | SizedPoint)[] }>} */
export const MARKERS = {
  star: { label: '星', pts: ring(8, 5) },
  cross: { label: '十字', pts: [[0, -7], [-7, 0], [0, 0], [7, 0], [0, 7]] },
  square: { label: '四角', pts: [[-4, -4], [4, -4], [-4, 4], [4, 4]] },
  diamond: { label: 'ひし形', pts: [[0, -7], [7, 0], [0, 7], [-7, 0]] },
  circle: { label: '丸', pts: ring(7, 6, 0) },
  triangle: { label: '三角', pts: [...tri, ...tri.map((a, i) => { const b = tri[(i + 1) % 3]; return [Math.round((a[0] + b[0]) / 2), Math.round((a[1] + b[1]) / 2)] })] },
  dot: { label: '1点', pts: [[0, 0]] },
  // 第1地点記号（『まねて覚える点図入門』）：小点の小円。半径 8 ドット、点の間隔 約 4 ドット。点の大きさは小点に決まっている
  spot: { label: '地点（小点の小円）', pts: Array.from({ length: 13 }, (_, i) => [8 * Math.cos(2 * Math.PI * i / 13 - Math.PI / 2), 8 * Math.sin(2 * Math.PI * i / 13 - Math.PI / 2), 'S']) }
}
export const MARKER_UNIT = [0.3454, 0.3175 * 1.0571] // エーデルの1目盛り（mm）
// 点図記号（.tzk から取り込んだもの）は o.pts に [dx, dy, 大きさ] を持つ
/**
 * @param {MarkerShape} o
 * @returns {any[][]} [x, y, 大きさ]（mm）
 */
export function markerDots (o) {
  const s = Array.isArray(o.pts) ? o.pts : (MARKERS[o.shape] || MARKERS.star).pts
  const k = o.scale || 1
  return s.map(([dx, dy, size]) => [o.x + dx * k * MARKER_UNIT[0], o.y + dy * k * MARKER_UNIT[1], size])
}

// 枠線（表・方眼）：長方形を rows 行 × cols 列に等分する線。交点には必ず点が来る
/**
 * @param {TableShape} o
 * @returns {{ xs: number[], ys: number[] }}
 */
export function tableLines (o) {
  const cols = Math.max(1, Math.round(o.cols || 1))
  const rows = Math.max(1, Math.round(o.rows || 1))
  const xs = []; const ys = []
  for (let i = 0; i <= cols; i++) xs.push(o.x + o.w * i / cols)
  for (let j = 0; j <= rows; j++) ys.push(o.y + o.h * j / rows)
  return { xs, ys }
}
// 関数のグラフ。原点 (x, y) mm、1 目盛り = sx mm（横）・sy mm（縦）、y は上向き、定義域 [x0, x1]（目盛り）
/** @type {Record<string, { label: string, f: (x: number) => number, x0: number, x1: number }>} */
export const GRAPH_FUNCS = {
  parabola: { label: '放物線 y = x²', f: x => x * x, x0: -2, x1: 2 },
  hyperbola: { label: '双曲線 y = 1/x', f: x => 1 / x, x0: -4, x1: 4 },
  sqrt: { label: '無理関数 y = √x', f: x => Math.sqrt(x), x0: 0, x1: 4 },
  sin: { label: 'y = sin x', f: Math.sin, x0: -2 * Math.PI, x1: 2 * Math.PI },
  cos: { label: 'y = cos x', f: Math.cos, x0: -2 * Math.PI, x1: 2 * Math.PI },
  tan: { label: 'y = tan x', f: Math.tan, x0: -1.45 * Math.PI, x1: 1.45 * Math.PI }
}
/**
 * @param {GraphShape} o
 * @returns {Point[][]}
 */
export function graphPaths (o) {
  const g = GRAPH_FUNCS[o.fn] || GRAPH_FUNCS.parabola
  const x0 = o.x0 != null ? o.x0 : g.x0; const x1 = o.x1 != null ? o.x1 : g.x1
  const ymax = o.ymax != null ? o.ymax : 4 // これより大きい値（漸近線の近く）は描かない
  const n = Math.max(40, Math.ceil(Math.abs(x1 - x0) * Math.abs(o.sx) / 0.5))
  const paths = []; let cur = []
  /** @type {number | null} */
  let prevV = null
  for (let i = 0; i <= n; i++) {
    const u = x0 + (x1 - x0) * i / n
    const v = g.f(u)
    if (!isFinite(v) || Math.abs(v) > ymax) { if (cur.length > 1) paths.push(cur); cur = []; prevV = null; continue }
    if (prevV !== null && Math.sign(v) !== Math.sign(prevV) && Math.abs(v - prevV) > ymax) {
      if (cur.length > 1) paths.push(cur)
      cur = []
    }
    cur.push([o.x + u * o.sx, o.y - v * o.sy])
    prevV = v
  }
  if (cur.length > 1) paths.push(cur)
  return paths
}

export const CLOSABLE = new Set(['rect', 'ellipse', 'path', 'curve', 'freehand', 'mask'])
/** @type {(o: Shape) => boolean} */
export const isClosed = o => o.type === 'rect' || o.type === 'ellipse' || o.type === 'mask' || ('closed' in o && !!o.closed)

/**
 * 図形の輪郭を折れ線の配列で返す。
 * 戻り値: { paths: [[x,y]...][], closed: boolean }
 * @param {Shape} o
 * @returns {{ paths: Point[][], closed: boolean }}
 */
export function outlineOf (o) {
  switch (o.type) {
    case 'path': return { paths: [o.points], closed: !!o.closed }
    case 'freehand': return { paths: [o.points], closed: !!o.closed }
    case 'curve': return { paths: [catmullRom(o.points, !!o.closed, 10)], closed: !!o.closed }
    case 'arc': return { paths: [arcPolyline(o.points[0], o.points[1], o.points[2], 0.5)], closed: false }
    case 'rect': return { paths: [rectPoints(o.x, o.y, o.w, o.h, o.rot || 0)], closed: true }
    case 'table': { const { xs, ys } = tableLines(o); return { paths: [...ys.map(y => [[xs[0], y], [xs[xs.length - 1], y]]), ...xs.map(x => [[x, ys[0]], [x, ys[ys.length - 1]]])], closed: false } }
    case 'graph': return { paths: graphPaths(o), closed: false }
    case 'ellipse': return { paths: [ellipsePoints(o.cx, o.cy, Math.abs(o.rx), Math.abs(o.ry), o.rot || 0)], closed: true }
    case 'mask': return { paths: maskOutline(o), closed: true }
    default: return { paths: [], closed: false }
  }
}

// 点字図形の点（mm）
/**
 * @param {BrailleLike} o
 * @returns {number[]}
 */
export function brailleCells (o) {
  if (Array.isArray(o.cells) && o.cells.length && !o.text) return o.cells
  return kanaToBraille(o.text || '').cells
}
/**
 * @typedef {Pick<BrailleShape, 'x' | 'y' | 'text' | 'cells' | 'metrics'> & { type?: 'braille' }} BrailleLike 点字の図形（id などが無くてもよい）
 * @param {BrailleLike} o
 * @param {BrailleMetrics} [docMetrics]
 */
export function brailleDots (o, docMetrics) {
  const m = { ...DEFAULT_BRAILLE_METRICS, ...(docMetrics || {}), ...(o.metrics || {}) }
  return cellsToDots(brailleCells(o), o.x, o.y, m)
}

/**
 * @param {Shape} o
 * @param {Pick<TzDocument, 'settings'>} [doc] 点字の点の間隔（settings.braille）を見る
 * @returns {BBox | null}
 */
export function bboxOf (o, doc) {
  if (o.type === 'dots') {
    if (!o.points.length) return null
    return bboxOfPoints(o.points)
  }
  if (o.type === 'marker') return bboxOfPoints(markerDots(o))
  if (o.type === 'braille') {
    const pts = brailleDots(o, doc && doc.settings && doc.settings.braille)
    if (!pts.length) return { minX: o.x, minY: o.y, maxX: o.x + 6, maxY: o.y + 6 }
    return bboxOfPoints(pts)
  }
  if (o.type === 'mask') return { minX: o.x, minY: o.y, maxX: o.x + o.w * o.cell, maxY: o.y + o.h * o.cell }
  const { paths } = outlineOf(o)
  /** @type {BBox | null} */
  let b = null
  for (const p of paths) if (p.length) b = unionBox(b, bboxOfPoints(p))
  return b
}

// 図形の当たり判定（距離 tol mm 以内か、塗りのある閉図形の内側）
/**
 * @param {Shape} o
 * @param {Point} p
 * @param {number} tol
 * @param {Pick<TzDocument, 'settings'>} [doc]
 * @returns {boolean}
 */
export function hitTest (o, p, tol, doc) {
  if (o.type === 'dots') return o.points.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) <= tol + 0.6)
  if (o.type === 'marker') {
    const b = bboxOf(o, doc)
    return !!b && p[0] >= b.minX - tol - 0.5 && p[0] <= b.maxX + tol + 0.5 && p[1] >= b.minY - tol - 0.5 && p[1] <= b.maxY + tol + 0.5
  }
  if (o.type === 'braille') {
    const b = bboxOf(o, doc)
    return !!b && p[0] >= b.minX - tol && p[0] <= b.maxX + tol && p[1] >= b.minY - tol && p[1] <= b.maxY + tol
  }
  if (o.type === 'mask') return maskContains(o, p)
  const { paths, closed } = outlineOf(o)
  for (const path of paths) if (distToPolyline(p, path, closed) <= tol) return true
  if (closed && o.style && o.style.fill && pointInRings(p, paths)) return true
  return false
}

// ---- 変換
/**
 * @param {Shape} o
 * @param {number[]} m アフィン変換 [a, b, c, d, e, f]
 * @returns {Shape}
 */
export function transformObject (o, m) {
  const t = structuredClone(o)
  /** @param {any} q 点（[x, y] か [x, y, 大きさ]） @returns {any} */
  const tp = q => { const r = apply(m, q); return q.length > 2 ? [r[0], r[1], ...q.slice(2)] : r }
  switch (t.type) {
    case 'dots': case 'path': case 'freehand': case 'curve': case 'arc':
      t.points = t.points.map(tp)
      if ('mark' in t && t.mark && t.mark.corner) t.mark = { ...t.mark, corner: tp(t.mark.corner), toward: t.mark.toward.map(tp) } // 直角・角度マーク
      return t
    case 'marker': case 'braille': {
      const [x, y] = apply(m, [t.x, t.y])
      t.x = x; t.y = y
      return t
    }
    case 'mask': {
      // 平行移動だけ受け付ける（拡大・回転は点図の格子とずれるため）
      const [x, y] = apply(m, [t.x, t.y])
      t.x = x; t.y = y
      return t
    }
    case 'table': { // 縦横の拡大縮小と移動だけ（回転は受け付けない）
      const a = apply(m, [t.x, t.y]); const b = apply(m, [t.x + t.w, t.y + t.h])
      t.x = Math.min(a[0], b[0]); t.y = Math.min(a[1], b[1]); t.w = Math.abs(b[0] - a[0]); t.h = Math.abs(b[1] - a[1])
      return t
    }
    case 'graph': {
      const [x, y] = apply(m, [t.x, t.y])
      t.x = x; t.y = y; t.sx *= Math.sign(m[0] || 1) * Math.hypot(m[0], m[1]); t.sy *= Math.sign(m[3] || 1) * Math.hypot(m[2], m[3])
      return t
    }
    case 'rect': case 'ellipse': {
      const rot = t.rot || 0
      const axisAligned = Math.abs(m[1]) < 1e-9 && Math.abs(m[2]) < 1e-9 && Math.abs(Math.sin(rot * 2)) < 1e-9
      if (isSimilarity(m) || axisAligned) {
        // 図形の局所 x 軸・y 軸がどう写るかで、新しい大きさと向きを決める（長方形・楕円は鏡映に対して対称）
        const ux = [Math.cos(rot), Math.sin(rot)]; const uy = [-Math.sin(rot), Math.cos(rot)]
        const vx = [m[0] * ux[0] + m[2] * ux[1], m[1] * ux[0] + m[3] * ux[1]]
        const vy = [m[0] * uy[0] + m[2] * uy[1], m[1] * uy[0] + m[3] * uy[1]]
        const kx = Math.hypot(...vx); const ky = Math.hypot(...vy)
        const nr = axisAligned ? rot : normAngle(Math.atan2(vx[1], vx[0]))
        if (t.type === 'rect') {
          const c = apply(m, [t.x + t.w / 2, t.y + t.h / 2])
          const w = Math.abs(t.w) * kx; const h = Math.abs(t.h) * ky
          t.x = c[0] - w / 2; t.y = c[1] - h / 2; t.w = w; t.h = h; t.rot = nr
        } else {
          const c = apply(m, [t.cx, t.cy])
          t.cx = c[0]; t.cy = c[1]; t.rx = Math.abs(t.rx) * kx; t.ry = Math.abs(t.ry) * ky; t.rot = nr
        }
        return t
      }
      // それ以外（回転した図形の縦横別拡大など）は折れ線に置き換える
      const pts = outlineOf(o).paths[0].map(q => apply(m, q))
      return { id: t.id, type: 'path', closed: true, points: pts, style: t.style }
    }
  }
  return t
}
const normAngle = (/** @type {number} */ a) => { const T = Math.PI * 2; a %= T; return Math.abs(a) < 1e-12 ? 0 : a }

/**
 * @param {Shape} o
 * @param {number} dx
 * @param {number} dy
 * @returns {Shape}
 */
export function translateObject (o, dx, dy) { return transformObject(o, mTranslate(dx, dy)) }
export { mMul }

// ---- 範囲塗り用のマスク（ビットマップ領域）
// rows: 各行のラン [開始, 長さ, 開始, 長さ, ...]
/**
 * @param {ArrayLike<number | boolean>} grid
 * @param {number} w
 * @param {number} h
 * @param {number} x
 * @param {number} y
 * @param {number} cell
 * @returns {Omit<MaskShape, 'id'>}
 */
export function maskFromGrid (grid, w, h, x, y, cell) {
  const rows = []
  for (let j = 0; j < h; j++) {
    const r = []; let i = 0
    while (i < w) {
      if (grid[j * w + i]) {
        const s = i
        while (i < w && grid[j * w + i]) i++
        r.push(s, i - s)
      } else i++
    }
    rows.push(r)
  }
  return { type: 'mask', x, y, w, h, cell, rows }
}
/**
 * @param {MaskShape} o
 * @param {Point} p
 */
export function maskContains (o, p) {
  if (!(o.cell > 0) || !Array.isArray(o.rows)) return false
  const i = Math.floor((p[0] - o.x) / o.cell); const j = Math.floor((p[1] - o.y) / o.cell)
  if (!(j >= 0 && j < o.h && i >= 0 && i < o.w)) return false
  const r = o.rows[j]
  if (!r) return false
  for (let k = 0; k < r.length; k += 2) if (i >= r[k] && i < r[k] + r[k + 1]) return true
  return false
}
// マスクの境界を、セルの縁をたどった輪にする（輪郭線の表示・点打ちに使う）
/**
 * @param {MaskShape} o
 * @returns {Point[][]}
 */
export function maskOutline (o) {
  const W = o.w; const H = o.h
  if (!(W > 0) || !(H > 0) || !(o.cell > 0) || !Array.isArray(o.rows)) return []
  const grid = new Uint8Array(W * H)
  for (let j = 0; j < H; j++) {
    const r = o.rows[j]
    if (!r) continue
    const base = j * W
    for (let k = 0; k < r.length; k += 2) {
      const s = Math.max(0, r[k] | 0); const e = Math.min(W, s + (r[k + 1] | 0))
      for (let i = s; i < e; i++) grid[base + i] = 1
    }
  }
  /** @param {number} i @param {number} j */
  const inside = (i, j) => i >= 0 && j >= 0 && i < W && j < H && grid[j * W + i] === 1
  // 縁の辺を集める（向き付き：内側を右に見る。鞍点では 2 本の出辺を持つ）
  /** @type {Map<string, [number, number][]>} */
  const edges = new Map()
  /** @param {number} x1 @param {number} y1 @param {number} x2 @param {number} y2 */
  const add = (x1, y1, x2, y2) => {
    const k = x1 + ',' + y1
    let list = edges.get(k)
    if (!list) { list = []; edges.set(k, list) }
    list.push([x2, y2])
  }
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      if (!inside(i, j)) continue
      if (!inside(i, j - 1)) add(i, j, i + 1, j)
      if (!inside(i + 1, j)) add(i + 1, j, i + 1, j + 1)
      if (!inside(i, j + 1)) add(i + 1, j + 1, i, j + 1)
      if (!inside(i - 1, j)) add(i, j + 1, i, j)
    }
  }
  /** @type {Point[][]} */
  const rings = []
  while (edges.size) {
    const [startKey] = edges.keys()
    const [sx, sy] = startKey.split(',').map(Number)
    let x = sx; let y = sy; let dx = 0; let dy = 0
    /** @type {Point[]} */
    const ring = []
    let guard = 0
    while (guard++ < 1e6) {
      const k = x + ',' + y
      const list = edges.get(k)
      if (!list || !list.length) break
      let pick = 0
      if (list.length > 1 && (dx || dy)) {
        const idx = list.findIndex(([nx, ny]) => nx - x === -dy && ny - y === dx)
        if (idx >= 0) pick = idx
      }
      const nxt = list.splice(pick, 1)[0]
      if (!list.length) edges.delete(k)
      ring.push([o.x + x * o.cell, o.y + y * o.cell])
      dx = nxt[0] - x; dy = nxt[1] - y
      ;[x, y] = nxt
      if (x === sx && y === sy) break
    }
    // 一直線上の頂点を省く
    const simp = ring.filter((p, i) => {
      const a = ring[(i - 1 + ring.length) % ring.length]; const b = ring[(i + 1) % ring.length]
      return Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) > 1e-9
    })
    if (simp.length >= 3) rings.push(simp)
  }
  return rings
}

// ---- 文書の操作補助
/**
 * @param {TzDocument} doc
 * @param {string} id
 * @returns {Layer | undefined}
 */
export function findLayer (doc, id) { return doc.layers.find(l => l.id === id) }
/**
 * @param {TzDocument} doc
 * @returns {Layer}
 */
export function activeLayer (doc) {
  const l = doc.activeLayer ? findLayer(doc, doc.activeLayer) : undefined
  return l && !isUnderlayLayer(l) ? l : (doc.layers.find(x => !isUnderlayLayer(x)) || doc.layers[0])
}
/**
 * @param {TzDocument} doc
 * @param {string} id
 * @returns {{ layer: Layer, object: Shape } | null}
 */
export function findObject (doc, id) {
  for (const l of doc.layers) {
    const o = l.objects.find(x => x.id === id)
    if (o) return { layer: l, object: o }
  }
  return null
}

// 読み込んだ文書の検証と補完（古い版・壊れたデータへの備え）
/**
 * @param {any} d 読み込んだ JSON
 * @returns {TzDocument}
 */
export function normalizeDocument (d) {
  if (!d || typeof d !== 'object' || d.format !== FORMAT) throw new Error('tenzoo 形式のファイルではありません。')
  if (d.version > FORMAT_VERSION) console.warn('新しい版の tenzoo 形式です。一部の情報が失われる可能性があります。')
  // 前の版のファイルの移し替え（下絵など）は、版の番号ではなく、項目のあるなしで行う（番号を信じて二重に移さない）
  const pageIn = d.page && typeof d.page === 'object' ? d.page : {}
  const base = newDocument(pageIn.paper)
  const doc = { ...base, ...d }
  doc.meta = { ...base.meta, ...(d.meta && typeof d.meta === 'object' ? d.meta : {}) }
  doc.page = { ...base.page, ...pageIn }
  const pw = Number(doc.page.width); const ph = Number(doc.page.height)
  doc.page.width = Number.isFinite(pw) && pw > 0 ? pw : base.page.width
  doc.page.height = Number.isFinite(ph) && ph > 0 ? ph : base.page.height
  // 大きさを変えられる用紙（サーモフォームの原型）：用紙の大きさ以下に。向きは変えない
  if (PAPERS[doc.page.paper] && PAPERS[doc.page.paper].adjustable) { Object.assign(doc.page, clampAdjustable(doc.page.paper, doc.page.width, doc.page.height)); delete doc.page.orientation; delete doc.page.topTo }
  const settingsIn = d.settings && typeof d.settings === 'object' ? d.settings : {}
  const brailleIn = settingsIn.braille && typeof settingsIn.braille === 'object' ? settingsIn.braille : {}
  doc.settings = { ...base.settings, ...settingsIn, braille: { ...(base.settings && base.settings.braille), ...brailleIn } }
  /** @type {any[]} */
  const rawLayers = Array.isArray(d.layers) ? d.layers.filter((/** @type {any} */ l) => l && typeof l === 'object') : []
  doc.layers = (rawLayers.length ? rawLayers : base.layers).map((l, i) => ({
    ...newLayer(l.name || `レイヤ ${i + 1}`, i),
    ...l,
    id: l.id || newId('L'),
    name: l.name || `レイヤ ${i + 1}`,
    objects: (Array.isArray(l.objects) ? l.objects : []).filter((/** @type {any} */ o) => o && typeof o === 'object').map((/** @type {any} */ o) => ({
      ...o,
      id: o.id || newId(),
      style: { ...defaultStyle(), ...(o.style && typeof o.style === 'object' ? o.style : {}) }
    }))
  }))
  if (!doc.layers.find((/** @type {Layer} */ l) => l.id === doc.activeLayer)) doc.activeLayer = doc.layers[0].id
  doc.underlays = d.underlays // 前の版（1）の下絵。settleUnderlays で下絵レイヤに移す
  settleUnderlays(doc)
  doc.groups = Array.isArray(d.groups) ? d.groups : [] // 中身の検査は groups.js の normalizeGroups（store の loadDocument）
  // 裏点使用モード（両面印刷）。前の版で裏の面のレイヤに図形があれば、そのモードだったとみなす
  if (doc.page.duplex === undefined && doc.layers.some((/** @type {Layer} */ l) => l.side === 'back' && l.objects.length)) doc.page.duplex = true
  if (doc.page.duplex) doc.page.duplex = true; else delete doc.page.duplex
  return doc
}

/** 裏点使用モード（両面印刷：裏の面のレイヤの点を、紙を裏返して裏から打つ）か */
/** @type {(doc: TzDocument | null | undefined) => boolean} */
export const isDuplex = doc => !!(doc && doc.page && doc.page.duplex)
/** 裏の面のレイヤにある図形の数 */
/** @type {(doc: TzDocument) => number} */
export const backObjectCount = doc => doc.layers.filter(l => l.side === 'back').reduce((n, l) => n + l.objects.length, 0)
