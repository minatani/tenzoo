// @ts-check
// 図形の大きさを測る（tenzoo スクリプトの measure* 関数の中身）。JSCAD の measurements と同じ考え方の 2 次元版。
// 長方形・楕円・円弧は式で正確に、ほかの図形は輪郭の折れ線で求める（単位は mm、mm²）。
import { outlineOf, brailleDots, markerDots, bboxOf } from '../model.js'
import { rectPoints, arcGeometry, unionBox, rng } from '../geometry.js'
import { DEFAULT_BRAILLE_METRICS } from '../braille.js'
/** @import { Shape, Point, BBox } from '../../types/tenzoo.js' */
/** @typedef {{ area: number, areaCenter: number[] | null, length: number, lineMoment: number[], points: number[][] }} ShapeGeometry */
/** @typedef {{ c: number[], r: number }} Circle */

const docLike = { settings: { braille: { ...DEFAULT_BRAILLE_METRICS } } }
/** @param {Point} a @param {Point} b */
const seglen = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1])

// 多角形の符号付き面積と重心（頂点の向きによらず、面積は絶対値で使う）
/** @param {Point[]} ring */
function ringAreaCentroid (ring) {
  let a = 0; let cx = 0; let cy = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x0, y0] = ring[j]; const [x1, y1] = ring[i]
    const c = x0 * y1 - x1 * y0
    a += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c
  }
  a /= 2
  if (Math.abs(a) < 1e-12) return { area: 0, c: null }
  return { area: a, c: [cx / (6 * a), cy / (6 * a)] }
}

/**
 * 1 つの図形の測る材料。
 * 戻り値: { area, areaCenter, length, lineMoment: [Σ中点×長さ], points: [輪郭の頂点・点の位置] }
 * @param {Shape} o
 * @returns {ShapeGeometry}
 */
export function shapeGeometry (o) {
  /** @type {ShapeGeometry} */
  const g = { area: 0, areaCenter: null, length: 0, lineMoment: [0, 0], points: [] }
  /** @param {Point[]} path @param {boolean} closed */
  const addLine = (path, closed) => {
    const n = path.length
    for (let i = 1; i < n + (closed && n > 2 ? 1 : 0); i++) {
      const a = path[i - 1]; const b = path[i % n]; const L = seglen(a, b)
      g.length += L; g.lineMoment[0] += (a[0] + b[0]) / 2 * L; g.lineMoment[1] += (a[1] + b[1]) / 2 * L
    }
    for (const p of path) g.points.push([p[0], p[1]])
  }
  switch (o.type) {
    case 'dots': for (const p of o.points) g.points.push([p[0], p[1]]); return g
    case 'braille': for (const p of brailleDots(o, docLike.settings.braille)) g.points.push([p[0], p[1]]); return g
    case 'marker': for (const p of markerDots(o)) g.points.push([p[0], p[1]]); return g
    case 'rect': {
      const w = Math.abs(o.w); const h = Math.abs(o.h)
      const ring = rectPoints(o.x, o.y, o.w, o.h, o.rot || 0)
      addLine(ring, true)
      g.length = 2 * (w + h) // 式で正確に
      g.area = w * h; g.areaCenter = [o.x + o.w / 2, o.y + o.h / 2]
      return g
    }
    case 'ellipse': {
      const a = Math.abs(o.rx); const b = Math.abs(o.ry)
      const { paths } = outlineOf(o)
      addLine(paths[0], true)
      const hh = ((a - b) / (a + b || 1)) ** 2
      g.length = Math.PI * (a + b) * (1 + 3 * hh / (10 + Math.sqrt(4 - 3 * hh))) // 楕円の周の長さ（Ramanujan の近似。円なら正確に 2πr）
      g.lineMoment = [o.cx * g.length, o.cy * g.length]
      g.area = Math.PI * a * b; g.areaCenter = [o.cx, o.cy]
      return g
    }
    case 'arc': {
      const { paths } = outlineOf(o)
      addLine(paths[0], false)
      const ag = arcGeometry(o.points[0], o.points[1], o.points[2])
      if (ag) { const k = Math.abs(ag.d) * ag.R / (g.length || 1); g.lineMoment = g.lineMoment.map(v => v * k); g.length = Math.abs(ag.d) * ag.R }
      return g
    }
    case 'mask': {
      const { paths } = outlineOf(o)
      for (const p of paths) addLine(p, true)
      let cells = 0; let sx = 0; let sy = 0
      o.rows.forEach((/** @type {number[]} */ r, /** @type {number} */ j) => { for (let k = 0; k < r.length; k += 2) { const n = r[k + 1]; cells += n; sx += n * (o.x + (r[k] + n / 2) * o.cell); sy += n * (o.y + (j + 0.5) * o.cell) } })
      g.area = cells * o.cell * o.cell
      g.areaCenter = cells ? [sx / cells, sy / cells] : null
      return g
    }
    default: {
      const { paths, closed } = outlineOf(o)
      for (const p of paths) addLine(p, closed)
      if (closed) {
        // 輪郭が複数（穴のある図形）のときは、向き付きの面積を足す
        let A = 0; let mx = 0; let my = 0
        for (const p of paths) { const r = ringAreaCentroid(p); if (r.c) { A += r.area; mx += r.c[0] * r.area; my += r.c[1] * r.area } }
        if (Math.abs(A) > 1e-12) { g.area = Math.abs(A); g.areaCenter = [mx / A, my / A] }
      }
      return g
    }
  }
}

/** 図形の並びの外接する長方形 { minX, minY, maxX, maxY } @param {Shape[]} shapes */
export function boundingBox (shapes) {
  /** @type {BBox | null} */
  let b = null
  for (const o of shapes) b = unionBox(b, bboxOf(o, docLike))
  return b
}

/** @param {Shape[]} shapes */
export function totalArea (shapes) { return shapes.reduce((s, o) => s + shapeGeometry(o).area, 0) }
/** @param {Shape[]} shapes */
export function totalLength (shapes) { return shapes.reduce((s, o) => s + shapeGeometry(o).length, 0) }

/**
 * 重心。閉じた図形があれば面積で、なければ線の長さで、それもなければ点の位置の平均で重みを付ける
 * @param {Shape[]} shapes
 */
export function centerOfMass (shapes) {
  const gs = shapes.map(shapeGeometry)
  const A = gs.reduce((s, g) => s + g.area, 0)
  if (A > 1e-12) {
    const m = gs.reduce((s, g) => g.areaCenter ? [s[0] + g.areaCenter[0] * g.area, s[1] + g.areaCenter[1] * g.area] : s, [0, 0])
    return [m[0] / A, m[1] / A]
  }
  const L = gs.reduce((s, g) => s + g.length, 0)
  if (L > 1e-12) {
    const m = gs.reduce((s, g) => [s[0] + g.lineMoment[0], s[1] + g.lineMoment[1]], [0, 0])
    return [m[0] / L, m[1] / L]
  }
  const pts = gs.flatMap(g => g.points)
  if (!pts.length) return null
  return [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length]
}

// ---- いちばん小さい外接円（Welzl のアルゴリズム、点の順は決まった乱数で混ぜる）
/** @param {Point} a @param {Point} b @returns {Circle} */
function circle2 (a, b) { const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return { c, r: seglen(a, b) / 2 } }
/** @param {Point} a @param {Point} b @param {Point} c @returns {Circle} */
function circle3 (a, b, c) {
  const bx = b[0] - a[0]; const by = b[1] - a[1]; const cx = c[0] - a[0]; const cy = c[1] - a[1]
  const d = 2 * (bx * cy - by * cx)
  if (Math.abs(d) < 1e-12) { // 一直線：いちばん離れた 2 点
    const cs = [circle2(a, b), circle2(a, c), circle2(b, c)]
    return cs.reduce((m, x) => x.r > m.r ? x : m)
  }
  const ux = (cy * (bx * bx + by * by) - by * (cx * cx + cy * cy)) / d
  const uy = (bx * (cx * cx + cy * cy) - cx * (bx * bx + by * by)) / d
  return { c: [a[0] + ux, a[1] + uy], r: Math.hypot(ux, uy) }
}
/** @param {Circle} circ @param {Point} p */
const inside = (circ, p) => seglen(circ.c, p) <= circ.r * (1 + 1e-12) + 1e-9
/** @param {Shape[]} shapes */
export function boundingCircle (shapes) {
  const pts = shapes.flatMap(o => shapeGeometry(o).points)
  if (!pts.length) return null
  const rand = rng(12345)
  for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]] }
  let c = { c: pts[0].slice(), r: 0 }
  for (let i = 1; i < pts.length; i++) {
    if (inside(c, pts[i])) continue
    c = { c: pts[i].slice(), r: 0 }
    for (let j = 0; j < i; j++) {
      if (inside(c, pts[j])) continue
      c = circle2(pts[i], pts[j])
      for (let k = 0; k < j; k++) if (!inside(c, pts[k])) c = circle3(pts[i], pts[j], pts[k])
    }
  }
  return { center: c.c, radius: c.r }
}
