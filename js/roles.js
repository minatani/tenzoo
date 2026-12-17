// @ts-check
// Line roles (用途スタイル): choosing what a line is for decides its dot size and spacing.
// Values follow the standard table of 『まねて覚える点図入門』 (Edel primer), in Edel dots.
// Diagonal lines and curves are one dot tighter than vertical/horizontal lines.
import { EDL_UNIT_X } from './io/edl.js'
/** @import { Point, Style, Fill, Shape, DotSize } from '../types/tenzoo.js' */
/** @typedef {{ label: string, note: string, dot: DotSize, straight: number, diagonal: number, curve: number, line?: string, width?: number }} Role */
/** @typedef {{ label: string, note: string, pattern: string, dot: DotSize, spacing: number, pitch: number, back?: boolean }} FillRole */

/** One Edel dot along a line, in mm (the horizontal step of ESA721). */
export const DOT_MM = EDL_UNIT_X
export const dotsToMm = (/** @type {number} */ n) => n * DOT_MM
export const mmToDots = (/** @type {number} */ mm) => mm / DOT_MM

/** Segments within this many degrees of horizontal/vertical count as straight (not diagonal). */
export const AXIS_TOLERANCE = 5

// straight / diagonal / curve: dot spacing in dots. width: gap between the two lines of a double line, in dots.
/** @type {Record<string, Role>} */
export const ROLES = {
  outline1: { label: '第1輪郭線', note: '第1グラフ線・表の外枠・棒グラフの輪郭・円グラフの外周', dot: 'M', straight: 6, diagonal: 5, curve: 5 },
  outline2: { label: '第2輪郭線', note: 'グラフの軸・矢印・表の内側の格子線・塗りの輪郭・直角記号・河川や角の記号', dot: 'S', straight: 5, diagonal: 4, curve: 4 },
  arrowStrong: { label: '強調矢印', note: '大点で密に打つ矢印', dot: 'L', straight: 7, diagonal: 6, curve: 6 },
  aux: { label: '補助線', note: '引き出し線・第2グラフ線・寸法の弓線・国境・県境', dot: 'S', straight: 10, diagonal: 9, curve: 9 },
  hidden: { label: '隠れた輪郭線', note: '見えない所の輪郭・第2グラフ線', dot: 'M', straight: 11, diagonal: 10, curve: 10 },
  graph3: { label: '第3グラフ線', note: '特定の領域を囲む線・粗い強調矢印', dot: 'L', straight: 12, diagonal: 11, curve: 11 },
  double1: { label: '第1二重線', note: '川・道・中抜き矢印（2 本の間 7〜14 ドット）', dot: 'S', straight: 5, diagonal: 4, curve: 4, line: 'double', width: 10 },
  double2: { label: '第2二重線', note: '山脈・強調（2 本の間 9〜16 ドット）', dot: 'L', straight: 7, diagonal: 6, curve: 6, line: 'double', width: 12 }
}
export const ROLE_IDS = Object.keys(ROLES)
/** @type {('dot' | 'straight' | 'diagonal' | 'curve' | 'width')[]} */
const ROLE_KEYS = ['dot', 'straight', 'diagonal', 'curve', 'width']

/**
 * The role table of a document: the defaults with doc.settings.roles laid over them.
 * @param {any} doc
 * @returns {typeof ROLES}
 */
export function roleTable (doc) {
  const over = (doc && doc.settings && doc.settings.roles) || {}
  /** @type {any} */
  const t = {}
  for (const id of ROLE_IDS) {
    const o = over[id] || {}
    t[id] = { ...ROLES[id] }
    for (const k of ROLE_KEYS) if (o[k] != null && (k !== 'width' || ROLES[id].width != null)) t[id][k] = o[k]
  }
  return t
}

/**
 * Clean an override table: keep only values that differ from the defaults.
 * @param {Record<string, Partial<Role>>} table
 */
export function roleOverrides (table) {
  /** @type {Record<string, Record<string, unknown>>} */
  const out = {}
  for (const id of ROLE_IDS) {
    /** @type {Record<string, unknown>} */
    const d = {}
    for (const k of ROLE_KEYS) if (table[id] && table[id][k] != null && table[id][k] !== ROLES[id][k]) d[k] = table[id][k]
    if (Object.keys(d).length) out[id] = d
  }
  return out
}

/**
 * A short description of a role: "中点・縦横 6／斜め 5／曲線 5 ドット".
 * @param {Role} r
 */
export function roleSummary (r) {
  const size = /** @type {Record<string, string>} */ ({ L: '大点', M: '中点', S: '小点' })[r.dot] || r.dot
  return `${size}・縦横 ${r.straight}／斜め ${r.diagonal}／曲線 ${r.curve} ドット${r.width != null ? `・2 本の間 ${r.width} ドット` : ''}`
}

const round = (/** @type {number} */ v) => Math.round(v * 1e4) / 1e4

/**
 * Apply role `id` to a style. Explicit values the caller sets afterwards win over the role.
 * With style.tighten === false the diagonal and curve spacing stay the same as straight lines.
 * @param {Style} style
 * @param {string} id
 */
export function applyRole (style, id, table = ROLES) {
  const r = table[id]
  if (!r) throw new Error(`unknown role: ${id}`)
  const s = { ...style, role: id, dot: r.dot, spacing: round(dotsToMm(r.straight)) }
  delete s.spacingDiagonal; delete s.spacingCurve
  if (s.tighten !== false) {
    if (r.diagonal !== r.straight) s.spacingDiagonal = round(dotsToMm(r.diagonal))
    if (r.curve !== r.straight) s.spacingCurve = round(dotsToMm(r.curve))
  }
  if (r.line) { s.line = r.line; s.width = round(dotsToMm(/** @type {number} */ (r.width))) } else if (s.line === 'double') { s.line = 'solid'; delete s.width }
  return s
}

/**
 * Drop the role and the per-direction spacing (the style becomes "free").
 * @param {Style} style
 */
export function clearRole (style) {
  const s = { ...style }
  delete s.role; delete s.spacingDiagonal; delete s.spacingCurve; delete s.tighten
  return s
}

// Shapes whose outline is a curve: the whole outline uses the curve spacing.
export const CURVE_TYPES = new Set(['curve', 'ellipse', 'arc', 'freehand', 'graph'])

/**
 * Is the segment a→b diagonal (more than AXIS_TOLERANCE degrees away from horizontal and vertical)?
 * @param {Point} a
 * @param {Point} b
 */
export function isDiagonal (a, b, tol = AXIS_TOLERANCE) {
  const dx = Math.abs(b[0] - a[0]); const dy = Math.abs(b[1] - a[1])
  if (dx < 1e-9 && dy < 1e-9) return false
  const deg = Math.atan2(dy, dx) * 180 / Math.PI // 0..90
  return deg > tol && deg < 90 - tol
}

/** Spacing (mm) for a whole outline of a curve-type shape, or for one straight segment. */
export const curveSpacing = (/** @type {Style} */ st) => +(/** @type {number} */ (st.spacingCurve)) || +(/** @type {number} */ (st.spacing)) || 2
/** @param {Style} st @param {Point} a @param {Point} b */
export const segmentSpacing = (st, a, b) => (isDiagonal(a, b) && +(/** @type {number} */ (st.spacingDiagonal))) || +(/** @type {number} */ (st.spacing)) || 2

/**
 * The one spacing (mm) that a shape's whole outline uses, or null when it mixes spacings
 * (a polyline with both straight and diagonal segments). Used to keep Edel-derived shapes,
 * which carry a single spacing, in step with their style.
 * @param {Shape} o
 * @param {Style} st
 * @returns {number | null}
 */
export function uniformSpacing (o, st) {
  if (CURVE_TYPES.has(o.type)) return curveSpacing(st)
  if (o.type === 'rect') return o.rot ? null : (+(/** @type {number} */ (st.spacing)) || 2)
  if (o.type !== 'path') return +(/** @type {number} */ (st.spacing)) || 2
  const p = o.points; const n = p.length
  const set = new Set()
  for (let i = 1; i < n; i++) set.add(segmentSpacing(st, p[i - 1], p[i]))
  if (o.closed && n > 2) set.add(segmentSpacing(st, p[n - 1], p[0]))
  return set.size <= 1 ? [...set][0] || (+(/** @type {number} */ (st.spacing)) || 2) : null
}

/**
 * Read a length typed by the user: "7.6" or "7.6mm" is mm, "22d", "22dot" or "22ドット" is dots.
 * Full-width digits are accepted. Returns mm, or NaN when the text is not a length.
 * @param {unknown} text
 */
export function parseLength (text) {
  const m = /^\s*([+-]?(?:\d+\.?\d*|\.\d+))\s*(mm|ミリ|d|dots?|ドット)?\s*$/i.exec(String(text).normalize('NFKC'))
  if (!m) return NaN
  const v = parseFloat(m[1])
  return m[2] && /^(d|dots?|ドット)$/i.test(m[2]) ? dotsToMm(v) : v
}

// ---- 面の用途（領域記号）。『まねて覚える点図入門』の表の名前と模様。点の間隔（ドット）は本に数がないので推定
/** @type {Record<string, FillRole>} */
export const FILL_ROLES = {
  region1: { label: '第1領域記号', note: '小点のベタ塗り（密）。棒グラフの棒、イラスト地図の道・河川の幅など', pattern: 'grid', dot: 'S', spacing: 5, pitch: 5 },
  region2: { label: '第2領域記号', note: '小点のベタ塗り（フリーハンド）。砂漠地・山地・畑地など', pattern: 'random', dot: 'S', spacing: 5, pitch: 5 },
  region3: { label: '第3領域記号', note: '小点の V 字千鳥（本では大点の縦縞・横縞・斜め模様も使う）。広めの山地・畑地など', pattern: 'vchidori', dot: 'S', spacing: 13, pitch: 5 },
  water: { label: '水', note: '小点の横点千鳥。ビーカーの中の水など、水がある所', pattern: 'hchidori', dot: 'S', spacing: 13, pitch: 5 },
  // 裏点使用モードの裏のレイヤで使う。edlprt の両面の地図（川の面：大点、約 1 cm の三角格子）にならう。本にはない
  backDots: { label: '裏の大点の面（凹面）', note: '裏のレイヤで使う、大点をまばらに打つ面。表から触るとへこみの面になり、表の線・点・点字と触り分けられる（川・池・海など）。裏点使用モードでだけ選べる。edlprt の両面の地図にならい約 1 cm 間隔', pattern: 'hex', dot: 'L', spacing: 29, pitch: 29, back: true }
}
/** 裏点使用モードでだけ選べる面の用途 */
export const BACK_FILL_ROLE_IDS = Object.keys(FILL_ROLES).filter(id => FILL_ROLES[id].back)
export const FILL_ROLE_IDS = Object.keys(FILL_ROLES)

/**
 * Apply area role `id` to a fill: pattern, dot size and spacing (dots → mm). Explicit values set afterwards win.
 * @param {Partial<Fill>} fill
 * @param {string} id
 */
export function applyFillRole (fill, id) {
  const r = FILL_ROLES[id]
  if (!r) throw new Error(`unknown fill role: ${id}`)
  return { ...fill, role: id, pattern: r.pattern, dot: r.dot, spacing: round(dotsToMm(r.spacing)), pitch: round(dotsToMm(r.pitch)), angle: 0 }
}
/**
 * Drop the area role of a fill (it becomes "free").
 * @param {Partial<Fill>} fill
 */
export function clearFillRole (fill) { const f = { ...fill }; delete f.role; return f }
export const fillRoleSummary = (/** @type {FillRole} */ r) => `${/** @type {Record<string, string>} */ ({ L: '大点', M: '中点', S: '小点' })[r.dot]}・間隔 ${r.spacing} ドット（推定）`
