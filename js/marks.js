// @ts-check
// Marks drawn at a corner between two lines: the right-angle mark and the angle mark (stage 2, C2),
// and the angle lists used by "rotate copy with a list of angles" (B2).
import { DOT_MM, applyRole } from './roles.js'
import { defaultStyle, outlineOf } from './model.js'
import { rectPoints } from './geometry.js'
/** @import { Point, Shape, LooseShape, Style } from '../types/tenzoo.js' */

/** @param {Point} a @param {Point} b */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]]
/** @param {Point} a @param {Point} b */
const add = (a, b) => [a[0] + b[0], a[1] + b[1]]
/** @param {Point} a @param {number} k */
const mul = (a, k) => [a[0] * k, a[1] * k]
const len = (/** @type {Point} */ a) => Math.hypot(a[0], a[1])
const unit = (/** @type {Point} */ a) => { const l = len(a); return l > 1e-12 ? [a[0] / l, a[1] / l] : [1, 0] }
/** @param {Point} a @param {Point} b */
const dot = (a, b) => a[0] * b[0] + a[1] * b[1]

/** Style of a corner mark: the second outline role (outline2), as in the Edel primer. */
export const markStyle = () => applyRole(defaultStyle(), 'outline2')

/**
 * Right-angle mark at corner c between directions u and v (vectors pointing along the two lines).
 * As in the primer (p31): the L's corner is gap + length dots from each line, and each leg is `length`
 * dots long, stopping `gap` dots short of the line, so its dots do not run into the lines' dots.
 * Returns the three points of the L.
 * @param {Point} c
 * @param {Point} u
 * @param {Point} v
 */
export function rightAnglePoints (c, u, v, { gap = 5, length = 15 } = {}) {
  const U = unit(u); const V = unit(v)
  const g = gap * DOT_MM; const s = (gap + length) * DOT_MM
  return [add(c, add(mul(V, s), mul(U, g))), add(c, add(mul(U, s), mul(V, s))), add(c, add(mul(U, s), mul(V, g)))]
}

/**
 * Angle mark: an arc of `radius` dots around corner c between directions u and v (the smaller angle),
 * stopping `gap` dots short of each line. Returns the three points of an arc object (start, end, a point on it).
 * @param {Point} c
 * @param {Point} u
 * @param {Point} v
 */
export function angleMarkPoints (c, u, v, { radius = 20, gap = 5 } = {}) {
  const rad = radius > 0 ? radius : 20
  const r = rad * DOT_MM
  let a1 = Math.atan2(u[1], u[0]); let a2 = Math.atan2(v[1], v[0])
  let d = a2 - a1
  while (d > Math.PI) d -= 2 * Math.PI
  while (d < -Math.PI) d += 2 * Math.PI
  const inset = Math.min(Math.abs(d) * 0.3, Math.max(0, gap) / rad) * Math.sign(d)
  a1 += inset; a2 = a1 - inset + d - inset
  const at = (/** @type {number} */ a) => [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]
  return [at(a1), at(a2), at((a1 + a2) / 2)]
}

/**
 * Make a corner-mark object: kind 'right' or 'angle', corner c, points p and q on the two lines, sizes in dots.
 * The object keeps `mark` (corner, the two points, sizes) so it can be written back as rightAngle()/angleMark().
 * @param {'right' | 'angle' | string} kind
 * @param {Point} c
 * @param {Point} p
 * @param {Point} q
 * @param {{ gap?: number | null, length?: number | null, radius?: number | null }} [size]
 * @param {Style} [style]
 */
export function cornerMarkObject (kind, c, p, q, size = {}, style = markStyle()) {
  const u = sub(p, c); const v = sub(q, c)
  if (kind === 'right') {
    const d = { gap: size.gap != null ? size.gap : 5, length: size.length != null ? size.length : 15 }
    return { type: 'path', closed: false, points: rightAnglePoints(c, u, v, d), style, mark: { type: 'right', corner: c, toward: [p, q], ...d } }
  }
  const d = { gap: size.gap != null ? size.gap : 5, radius: size.radius != null ? size.radius : 20 }
  return { type: 'arc', points: angleMarkPoints(c, u, v, d), style, mark: { type: 'angle', corner: c, toward: [p, q], ...d } }
}

/**
 * The straight segments of a shape (paths, rectangles, tables), as [[a, b], ...].
 * @param {Shape} o
 * @returns {Point[][]}
 */
export function segmentsOf (o) {
  if (o.type === 'path') {
    const p = o.points
    /** @type {Point[][]} */
    const out = []
    for (let i = 1; i < p.length; i++) out.push([p[i - 1], p[i]])
    if (o.closed && p.length > 2) out.push([p[p.length - 1], p[0]])
    return out
  }
  if (o.type === 'rect') { const p = rectPoints(o.x, o.y, o.w, o.h, o.rot || 0); return p.map((q, i) => [q, p[(i + 1) % p.length]]) }
  if (o.type === 'table') return outlineOf(o).paths.map(p => [p[0], p[1]])
  return []
}

/** @param {Point[]} s1 @param {Point[]} s2 */
function intersect (s1, s2) {
  const d1 = sub(s1[1], s1[0]); const d2 = sub(s2[1], s2[0])
  const den = d1[0] * d2[1] - d1[1] * d2[0]
  if (Math.abs(den) < 1e-9) return null
  const w = sub(s2[0], s1[0])
  const t = (w[0] * d2[1] - w[1] * d2[0]) / den
  const k = (w[0] * d1[1] - w[1] * d1[0]) / den
  return { p: add(s1[0], mul(d1, t)), t, k }
}

// Direction along segment s away from corner c: towards the side the point p lies on, if the segment
// reaches out that way; otherwise towards the longer side.
/** @param {Point[]} s @param {Point} c @param {Point} p */
function sideOf (s, c, p) {
  const sides = [sub(s[0], c), sub(s[1], c)].filter(v => len(v) > 0.8)
  if (!sides.length) return null
  if (sides.length === 1) return unit(sides[0])
  const q = sub(p, c)
  const [a, b] = sides
  const da = dot(q, unit(a)); const db = dot(q, unit(b))
  if (Math.abs(da - db) < 1e-6) return unit(len(a) >= len(b) ? a : b)
  return unit(da > db ? a : b)
}

/**
 * Find the corner nearest to p where two straight lines of the given objects meet or cross
 * (within `tol` mm of p; the lines must differ in direction by at least 10°).
 * Returns { corner, u, v } with u, v pointing along the two lines into the angle that p is in, or null.
 * @param {LooseShape[]} objects
 * @param {Point} p
 */
export function findCorner (objects, p, tol = 6) {
  /** @type {Point[][]} */
  const segs = []
  for (const o of objects) {
    if (o.mark) continue // 直角マーク自身の L の角などは、角として扱わない
    for (const s of segmentsOf(o)) if (len(sub(s[1], s[0])) > 0.5) segs.push(s)
  }
  const ext = 0.6 // mm: lines that almost meet still count
  /** @type {{ d: number, corner: number[], u: number[], v: number[] } | null} */
  let best = null
  for (let i = 0; i < segs.length; i++) {
    for (let j = i + 1; j < segs.length; j++) {
      const a = segs[i]; const b = segs[j]
      const cos = Math.abs(dot(unit(sub(a[1], a[0])), unit(sub(b[1], b[0]))))
      if (cos > Math.cos(10 * Math.PI / 180)) continue
      const x = intersect(a, b)
      if (!x) continue
      const la = len(sub(a[1], a[0])); const lb = len(sub(b[1], b[0]))
      if (x.t < -ext / la || x.t > 1 + ext / la || x.k < -ext / lb || x.k > 1 + ext / lb) continue
      const d = len(sub(x.p, p))
      if (d > tol || (best && d >= best.d)) continue
      const u = sideOf(a, x.p, p); const v = sideOf(b, x.p, p)
      if (u && v) best = { d, corner: x.p, u, v }
    }
  }
  return best && { corner: best.corner, u: best.u, v: best.v }
}

/** Angle between u and v in degrees (0–180). */
/** @param {Point} u @param {Point} v */
export const angleBetween = (u, v) => Math.acos(Math.max(-1, Math.min(1, dot(unit(u), unit(v))))) * 180 / Math.PI

/**
 * Read a list of angles: "90, 162, 270" (degrees) or "25%, 45%, 75%" (shares of a full turn, as in a pie
 * chart). Separators: comma, space, ideographic comma. Full-width characters are accepted.
 * Returns an array of degrees, or null when an item cannot be read.
 * @param {unknown} text
 */
export function parseAngleList (text) {
  const items = String(text).normalize('NFKC').split(/[\s,、]+/).filter(Boolean)
  if (!items.length) return null
  /** @type {number[]} */
  const out = []
  for (const it of items) {
    const m = /^([+-]?(?:\d+\.?\d*|\.\d+))(%|°|度)?$/.exec(it)
    if (!m) return null
    out.push(m[2] === '%' ? parseFloat(m[1]) * 3.6 : parseFloat(m[1]))
  }
  return out
}
