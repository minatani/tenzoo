// @ts-check
// Charts (stage 3, B1): bar, line, scatter and pie charts laid out by the rules of the Edel primer
// 『まねて覚える点図入門』. The same builder serves the chart wizard of the app and the chart functions of scripts.
//
// Rules used (in Edel dots, one dot = 0.3454 mm):
// - axes: second outline; bar outlines and the pie's rim: first outline; graph lines: first, second, third graph line.
// - scale: tick width = (usable length ÷ number of ticks), rounded down to a multiple of the axis dot spacing
//   (candlesticks, which have no x ticks: to a whole dot, so the width is used up).
// - tick dots 6 dots from the axis, on the side where the numbers are; numbers of the vertical axis right-aligned
//   (their ones digits line up); braille 22 dots away from the lines.
// - grid: dots at the crossings of the ticks (no grid lines). Whether to use a grid or guide lines depends on the
//   chart type: on a scatter plot, grid dots cannot be told apart from the data points by touch.
// - pie: from 12 o'clock clockwise by running shares; dividers stop 5 dots short of the rim.
// - candle (candlestick): rising bodies hollow (first outline), falling bodies outlined with large dots and filled
//   with the first area symbol when there is room (small bodies still differ by the dot size),
//   wicks in the second outline; laid out like a bar chart (one slot per period). Not from the book.
import { DOT_MM, ROLES, applyRole } from './roles.js'
import { defaultStyle, defaultFill, brailleDots } from './model.js'
import { kanaToBraille, DEFAULT_BRAILLE_METRICS as BM } from './braille.js'
import { FULL } from './edition.js'
/** @import { ChartSpec, Point, Style, Fill, NewShape } from '../types/tenzoo.js' */
/** @import { Role } from './roles.js' */

/**
 * @typedef {{ level: 'ok' | 'caution' | 'warn', text: string }} GuideAdvice
 * @typedef {{ shapes: NewShape[], back: NewShape[], warnings: string[], advice: GuideAdvice, info: Record<string, any>, spec: ChartSpec }} ChartResult
 * @typedef {{ x0: number, x1: number, y0: number, y1: number }} Extent 点字の点の範囲
 * @typedef {Record<string, Role>} RoleTable
 * @typedef {ChartSpec & { series: { name?: string, values: any[] }[], categories: string[] }} FullChartSpec 既定の値を入れたグラフの元の値
 */

// ろうそく足は、すべての機能を出す版（js/edition.js の FULL）だけ
/** @type {Record<string, string>} */
export const CHART_TYPES = { bar: '棒グラフ', line: '折れ線グラフ', scatter: '散布図', pie: '円グラフ', function: '関数のグラフ', ...(FULL ? { candle: 'ろうそく足' } : {}) }
/** @type {Record<string, string>} */
export const GUIDES = { none: 'なし', grid: '格子点方眼（目盛りの交点に小点）', hlines: '横の補助線', vlines: '縦の補助線', both: '縦と横の補助線', back: '凹線方眼（裏から打つ線。両面印刷）' }
// The guides each chart type offers, the recommended one first
/** @type {Record<string, string[]>} */
export const GUIDE_CHOICES = { bar: ['hlines', 'none', 'grid', 'back'], line: ['grid', 'hlines', 'none', 'both', 'back'], scatter: ['none', 'hlines', 'vlines', 'both', 'back', 'grid'], pie: ['none'], function: ['grid', 'back', 'none', 'hlines'], candle: ['hlines', 'none', 'grid', 'back'] }
/**
 * The guides offered for a chart type, the recommended one first.
 * In double-sided (duplex) mode the guide lines are recessed lines embossed from the back ('back'), so 'back' comes first:
 * horizontal lines for bar charts (and candlesticks), a grid of vertical and horizontal lines for line, scatter and
 * function graphs. Without duplex mode 'back' is not offered (it needs the back side).
 * @param {string} type
 * @param {boolean} [duplex]
 */
export function guideChoices (type, duplex = false) {
  const list = GUIDE_CHOICES[type] || ['none']
  if (!duplex || !list.includes('back')) return list.filter(g => g !== 'back')
  return ['back', ...list.filter(g => g !== 'back')]
}
/** The default guide for a chart type ('back' in duplex mode, see guideChoices) */
/** @param {string} type @param {boolean} [duplex] */
export const defaultGuide = (type, duplex = false) => guideChoices(type, duplex)[0]

/**
 * How suitable a guide is for a chart type: { level: 'ok' | 'caution' | 'warn', text }.
 * 'warn' means the chart becomes hard to read by touch.
 * @param {string} type
 * @param {string} [guide]
 * @returns {GuideAdvice}
 */
export function guideAdvice (type, guide) {
  const g = guide || 'none'
  // 凹線方眼：裏から打ち出した線（へこんだ線）の方眼。本のコラムでは、格子点方眼と読みやすさに差がなかった
  if (g === 'back' && type !== 'pie') {
    if (type === 'bar' || type === 'candle') return { level: 'ok', text: `凹線（裏から打つ横の線）：目盛りの高さに横の線を裏から打ちます（両面印刷が要る）。${FULL ? '棒・ろうそく足' : '棒'}の輪郭と紛れないよう、縦の線は打ちません。裏点使用モードのおすすめです。` }
    if (type === 'scatter') return { level: 'ok', text: '凹線方眼（裏から打つ縦と横の線）：へこんだ線なので、データの点（出っ張り）と触って区別できます（両面印刷が要る）。データの点の近くでは線を切ります。裏点使用モードのおすすめです。' }
    return { level: 'ok', text: '凹線方眼（裏から打つ縦と横の線。両面印刷が要る）。本のコラムでは、格子点方眼と読みやすさに差はなかったとあります。点字教科書のグラフで標準の表し方で、裏点使用モードのおすすめです。' }
  }
  if (type === 'function') {
    if (g === 'grid') return { level: 'ok', text: '本のおすすめ：方眼は、目盛りの交点の小点（格子点方眼）にします。グラフ線と点字の近くの点は打ちません。' }
    if (g === 'hlines') return { level: 'caution', text: '横の補助線だけでは、x の値を読み取りにくいことがあります。格子点方眼がおすすめです。' }
    return { level: 'ok', text: '方眼なし。軸の目盛りの数字で値を読みます。' }
  }
  if (type === 'pie') return g === 'none' ? { level: 'ok', text: '円グラフには方眼も補助線も付けません。' } : { level: 'warn', text: '円グラフには方眼・補助線を付けません。区切り線と見分けにくくなります。' }
  if (type === 'scatter') {
    if (g === 'grid') return { level: 'warn', text: '散布図に格子点方眼を付けると、データの点と方眼の点を触って見分けられず、散布図がとても分かりにくくなります。方眼は付けない（なし）のがおすすめです。目安が要るときは、横か縦の補助線を少しだけにしてください。' }
    if (g === 'both') return { level: 'caution', text: '縦と横の補助線は点が多く、データの点を探しにくくなります。必要な向きだけにするのがおすすめです。' }
    if (g === 'hlines' || g === 'vlines') return { level: 'caution', text: '補助線は小点のまばらな線（補助線の用途）、データの点は大点や記号にして区別しています。データの点が補助線に重なっていないか、点図の検査で確かめてください。' }
    return { level: 'ok', text: '散布図は、方眼も補助線もないのがいちばん読み取りやすい形です。' }
  }
  if (type === 'candle') {
    if (g === 'grid') return { level: 'caution', text: '格子点は、ろうそく足から離れた所だけに打ちます。値を目盛りと比べるには、横の補助線のほうが分かりやすいことが多いです。' }
    if (g === 'hlines') return { level: 'ok', text: '横の補助線で、高値・安値を目盛りと比べられます。ろうそく足の所では線を切ります。' }
    if (g === 'none') return { level: 'ok', text: '補助線なし。目盛りの数字と目盛り点で値を読みます。' }
  }
  if (type === 'bar') {
    if (g === 'grid') return { level: 'caution', text: '格子点は棒と棒の間に打ちます。棒の高さを読み取るには、横の補助線のほうが分かりやすいことが多いです。' }
    if (g === 'vlines' || g === 'both') return { level: 'caution', text: '棒グラフの縦の補助線は、棒の輪郭と紛れます。横の補助線だけにするのがおすすめです。' }
    if (g === 'hlines') return { level: 'ok', text: '横の補助線で、棒の高さを目盛りと比べられます。' }
    return { level: 'ok', text: '補助線なし。目盛りの数字と目盛り点で高さを読みます。' }
  }
  // line
  if (g === 'grid') return { level: 'ok', text: '本のおすすめ：方眼は線ではなく、目盛りの交点の小点（格子点方眼）にします。' }
  if (g === 'both') return { level: 'caution', text: '縦と横の補助線は、グラフ線と交わる所が多くなり、グラフ線をたどりにくくなります。格子点方眼か横の補助線がおすすめです。' }
  if (g === 'vlines') return { level: 'caution', text: '縦の補助線だけでは値を読み取りにくいことがあります。横の補助線か格子点方眼がおすすめです。' }
  if (g === 'hlines') return { level: 'ok', text: '横の補助線で、値を目盛りと比べられます。' }
  return { level: 'ok', text: '方眼なし。目盛りの数字と目盛り点で値を読みます。' }
}

// BANA『Guidelines and Standards for Tactile Graphics』（2022）の目安（mm）
const BANA_BAR = [10, 25] // §6.6.6.7 棒の幅
const BANA_GRID = 10 // §3.4.3.9 方眼の線の間
/** @type {string[]} */
const LINE_ROLES = ['outline1', 'aux', 'graph3'] // 第1・第2・第3グラフ線（中 6・小 10・大 12 ドット）
/** @type {Fill[]} */
const FILLS = [ // 棒の中の領域記号（系列ごと）。点が密集しすぎず、輪郭の点と離れるように
  { pattern: 'grid', spacing: 9 * DOT_MM, dot: 'S' },
  { pattern: 'hlines', spacing: 12 * DOT_MM, pitch: 6 * DOT_MM, dot: 'S' },
  { pattern: 'hex', spacing: 11 * DOT_MM, dot: 'S' }
]
/** @type {{ shape: string, dot?: 'S' | 'M' | 'L' }[]} */
const SCATTER_MARKERS = [{ shape: 'dot', dot: 'L' }, { shape: 'spot' }, { shape: 'cross', dot: 'M' }]
const SERIES_NAMES = ['第1', '第2', '第3']
export const CANDLE_NAMES = ['はじめね', 'たかね', 'やすね', 'おわりね'] // 始値・高値・安値・終値
/** @returns {Fill} */
const CANDLE_FILL = () => ({ ...defaultFill(), role: 'region1', pattern: 'grid', dot: 'S', spacing: 5 * DOT_MM, pitch: 5 * DOT_MM, angle: 0, inset: 5 * DOT_MM }) // 陰線の中：第1領域記号（輪郭から 5 ドット）

// 線分 a→b のうち、区間 cuts（0〜1 の [t0, t1] の並び）を除いた部分。補助線が棒やグラフ線と重ならないように
/** @param {Point} a @param {Point} b @param {number[][]} cuts @returns {Point[][]} */
function clipSegment (a, b, cuts) {
  const iv = cuts.map(([t0, t1]) => [Math.max(0, Math.min(t0, t1)), Math.min(1, Math.max(t0, t1))]).filter(([t0, t1]) => t1 > t0).sort((x, y) => x[0] - y[0])
  /** @type {number[][]} */
  const out = []
  let t = 0
  for (const [t0, t1] of iv) { if (t0 > t) out.push([t, t0]); t = Math.max(t, t1) }
  if (t < 1) out.push([t, 1])
  const at = (/** @type {number} */ u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]
  const L = Math.hypot(b[0] - a[0], b[1] - a[1])
  return out.filter(([u0, u1]) => (u1 - u0) * L > 2.5).map(([u0, u1]) => [at(u0), at(u1)])
}
// 点 p と折れ線 path の距離
/** @param {Point} p @param {Point[]} path */
function distToPath (p, path) {
  let d = Infinity
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]; const b = path[i]; const vx = b[0] - a[0]; const vy = b[1] - a[1]; const L2 = vx * vx + vy * vy
    const t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L2)) : 0
    d = Math.min(d, Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy))
  }
  return d
}

const brailleWidth = (/** @type {any} */ text) => { const n = kanaToBraille(String(text)).cells.filter(c => c !== -1).length; return n ? (n - 1) * BM.cellPitch + BM.dotPitchX : 0 }
const BH = 2 * BM.dotPitchY // 点字 1 行の点の高さ（1 の点から 3 の点まで）

/** A "nice" step (1, 2, 2.5, 5 × 10^k) so that max / step is close to `ticks`. */
/** @param {number} max @param {number} [ticks] */
export function niceStep (max, ticks = 5) {
  if (!(max > 0)) return 1
  const raw = max / Math.max(1, ticks)
  const p = 10 ** Math.floor(Math.log10(raw))
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= raw - 1e-12) return m * p
  return 10 * p
}
const fmtNum = (/** @type {number} */ v) => String(Math.round(v * 1e6) / 1e6)

/**
 * Fill in the defaults of a chart spec and check it. Throws Error with a Japanese message on bad input.
 * @param {ChartSpec} spec
 * @returns {FullChartSpec}
 */
export function normalizeChart (spec) {
  const s = /** @type {FullChartSpec} */ ({ ...spec })
  if (!CHART_TYPES[s.type]) throw new Error(`グラフの種類は ${Object.keys(CHART_TYPES).join('・')} のどれかにしてください`)
  if (!s.box || !(s.box.w > 0) || !(s.box.h > 0)) throw new Error('グラフを置く範囲（box）がありません')
  if (s.type === 'function') {
    if (typeof s.fnImpl !== 'function') {
      if (typeof s.fn !== 'string' || !s.fn.trim()) throw new Error('関数の式（例 2x + 1）がありません')
      parseFunction(s.fn) // 読めない式は、ここで知らせる
    }
    for (const [k, d] of [['xMin', -5], ['xMax', 5], ['yMin', -5], ['yMax', 5], ['step', 1]]) { s[k] = s[k] == null || s[k] === '' ? d : +s[k]; if (!isFinite(s[k])) throw new Error(`${k} は数にしてください`) }
    if (!(s.xMax > s.xMin) || !(s.yMax > s.yMin)) throw new Error('範囲は、最小より最大を大きくしてください')
    if (!(s.step > 0)) throw new Error('目盛りの刻みは 0 より大きくしてください')
    if ((s.xMax - s.xMin) / s.step > 40 || (s.yMax - s.yMin) / s.step > 40) throw new Error('目盛りが多すぎます（40 まで）。刻みを大きくしてください')
    s.labels = s.labels === 'all' ? 'all' : 'ends'
    s.arrows = s.arrows !== false
    s.guide = GUIDE_CHOICES.function.includes(/** @type {string} */ (s.guide)) ? s.guide : 'grid'
    s.series = []
    return s
  }
  s.series = (s.series || []).map((v, i) => ({ name: v.name != null ? String(v.name) : `${SERIES_NAMES[i] || i + 1}系列`, values: v.values }))
  if (!s.series.length) throw new Error('データがありません')
  if (s.type === 'scatter') {
    for (const se of s.series) if (!Array.isArray(se.values) || !se.values.length || !se.values.every(p => Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]))) throw new Error('散布図のデータは [x, y] の並びにしてください')
  } else {
    s.categories = (s.categories || []).map(String)
    if (!s.categories.length) throw new Error('項目がありません')
    for (const se of s.series) {
      if (!Array.isArray(se.values) || se.values.length !== s.categories.length) throw new Error(`「${se.name}」の値の数（${(se.values || []).length}）が、項目の数（${s.categories.length}）と違います`)
      if (!se.values.every(v => isFinite(v) && v >= 0)) throw new Error(`「${se.name}」の値は 0 以上の数にしてください`)
    }
  }
  if (s.type === 'candle') {
    if (s.series.length !== 4) throw new Error('ろうそく足は、1 行に「名前, 始値, 高値, 安値, 終値」の 4 つの値にしてください')
    s.series = s.series.map((se, j) => ({ ...se, name: /** @type {any[]} */ (spec.series)[j] && /** @type {any[]} */ (spec.series)[j].name != null ? se.name : CANDLE_NAMES[j] }))
    s.categories.forEach((c, i) => {
      const [o, hi, lo, cl] = s.series.map(se => se.values[i])
      if (hi < Math.max(o, cl) - 1e-9 || lo > Math.min(o, cl) + 1e-9) throw new Error(`「${c}」の高値・安値が、始値・終値の外側になっていません（${o}, ${hi}, ${lo}, ${cl}）`)
    })
    // 出来高（ろうそく足の下の段）：項目ごとに 0 以上の数
    if (s.volume != null) {
      if (!Array.isArray(s.volume) || s.volume.length !== s.categories.length || !s.volume.every(v => isFinite(v) && v >= 0)) throw new Error(`出来高（volume）は、項目の数（${s.categories.length}）だけの 0 以上の数にしてください`)
      s.volume = s.volume.map(Number)
      s.volumeTicks = Math.max(1, Math.min(5, Math.round(s.volumeTicks || 2)))
    }
  } else if (s.series.length > 3 && s.type !== 'pie') throw new Error('系列は 3 つまでにしてください（触って区別できる線・記号が 3 種類のため）')
  if (s.type === 'pie') {
    s.series = [s.series[0]]
    if (s.series[0].values.reduce((a, b) => a + b, 0) <= 0) throw new Error('円グラフの値の合計が 0 です')
  }
  // 折れ線の系列ごとの用途（既定は第1・第2・第3グラフ線）。大点の印をほかに使うときなどに変える
  if (s.lineRoles !== undefined) {
    if (!Array.isArray(s.lineRoles) || s.lineRoles.length < s.series.length || !s.lineRoles.every(r => ROLES[r])) throw new Error(`roles は系列の数だけ、線の用途の名前を並べてください（${Object.keys(ROLES).join('・')}）`)
    s.lineRoles = s.lineRoles.slice(0, s.series.length)
  }
  // 凡例の行送りの倍率（既定 1。2 で 1 行おき）
  if (s.legendSpacing !== undefined) {
    if (!(+s.legendSpacing >= 1 && +s.legendSpacing <= 3)) throw new Error('legendSpacing（凡例の行の間の倍率）は 1 から 3 までの数にしてください')
    s.legendSpacing = +s.legendSpacing
  }
  s.ticks = Math.max(2, Math.min(12, Math.round(s.ticks || 5)))
  s.guide = GUIDE_CHOICES[s.type].includes(/** @type {string} */ (s.guide)) ? s.guide : GUIDE_CHOICES[s.type][0]
  return s
}

/**
 * Build a chart. spec: { type, box: {x, y, w, h}, title?, yLabel?, categories, series: [{ name, values }],
 * ticks?, yMax?, yStep?, xMax?, xStep?, guide? }. roles: the role table (doc settings) to draw with.
 * Returns { shapes, warnings: [text], advice: { level, text }, info } — shapes are tenzoo objects without ids.
 * @param {ChartSpec} spec
 * @param {RoleTable} [roles]
 * @returns {ChartResult}
 */
export function buildChart (spec, roles = ROLES) {
  const s = normalizeChart(spec)
  if (s.type === 'function') return buildFunction(s, roles)
  const st = (/** @type {string} */ id) => applyRole(defaultStyle(), id, roles)
  const G = 22 * DOT_MM // 点字と線の間
  const TICK = 6 * DOT_MM // 目盛り点と軸の間
  const sp = (roles.outline2 || ROLES.outline2).straight * DOT_MM // 軸の点の間隔（目盛りの幅はこの倍数）
  /** @type {NewShape[]} */
  const shapes = []
  /** @type {string[]} */
  const warnings = []
  /** @type {NewShape[]} */
  const back = [] // back：裏に打つ図形（凹線方眼）
  /** @param {any} text @param {number} x @param {number} y @param {Record<string, any>} [extra] */
  const braille = (text, x, y, extra = {}) => shapes.push({ type: 'braille', x, y, text: String(text), dot: 'M', style: {}, ...extra })
  /** @param {Point[]} pts @param {'S' | 'M' | 'L'} [size] */
  const dots = (pts, size = 'S') => pts.length && shapes.push({ type: 'dots', points: pts.map(p => [p[0], p[1], size]), style: { ...defaultStyle(), dot: size } })
  /** @param {Point} a @param {Point} b @param {string} role */
  const line = (a, b, role) => shapes.push({ type: 'path', closed: false, points: [a, b], style: st(role) })
  /** @param {Point} a @param {Point} b */
  const backLine = (a, b) => back.push({ type: 'path', closed: false, points: [a, b], style: BACK_STYLE() })
  const { box } = s
  /** @returns {Style} */
  const CANDLE_DOWN = () => ({ ...st('outline1'), dot: 'L', fill: CANDLE_FILL() }) // 陰線：大点の輪郭と、中の第1領域記号
  const xlw = s.xLabel && s.type !== 'pie' ? brailleWidth(s.xLabel) + G : 0 // 横軸の右端の名前（本：x 軸の右に「x」、22 ドット離す）
  let top = box.y
  if (s.title) { braille(s.title, box.x, top, { checkSpacing: false }); top += BH + G } // 題は、文字と線の間の検査から外す
  // 凡例（系列が 2 つ以上）：見本と名前を 1 行ずつ
  const multi = s.series.length > 1 && s.type !== 'pie' && s.type !== 'candle'
  if (multi) {
    s.series.forEach((se, i) => {
      const y = top + BH / 2
      if (s.type === 'bar') shapes.push({ type: 'rect', x: box.x, y: y - 4, w: 10, h: 8, rot: 0, style: { ...st('outline1'), fill: { ...defaultFill(), ...FILLS[i], inset: 7 * DOT_MM } } })
      else if (s.type === 'line') line([box.x, y], [box.x + 14, y], (s.lineRoles || LINE_ROLES)[i])
      else shapes.push(markerAt(SCATTER_MARKERS[i], box.x + 5, y))
      braille(se.name, box.x + (s.type === 'line' ? 14 : 10) + G - brailleExtent(se.name).x0, top) // 見本から、名前のいちばん左の点まで G
      top += (BH + 6) * (i < s.series.length - 1 ? s.legendSpacing || 1 : 1) // 最後の行の下は広げない
    })
    top += G - 6
  }
  if (s.type === 'pie') return finish(pie())
  if (s.type === 'candle' && s.legend !== false) { // 凡例：陽線（中が空き）・陰線（大点の輪郭、中を塗る）
    const lw = 4 * sp; const lh = 10 * sp
    ;[['よーせん', false], ['いんせん', true]].forEach(([name, filled], i) => {
      const x = box.x + i * (lw + G + brailleWidth('よーせん') + 2 * G)
      shapes.push({ type: 'rect', x, y: top, w: lw, h: lh, rot: 0, style: filled ? CANDLE_DOWN() : st('outline1') })
      braille(name, x + lw + G, top + (lh - BH) / 2)
    })
    top += lh + G
  }
  if (s.yLabel) top += BH + G // 縦軸の名前の場所をあけておく（置くのは軸を決めたあと、軸の上）

  // 縦の目盛り
  const allY = s.type === 'scatter' ? s.series.flatMap(se => se.values.map(p => p[1])) : s.series.flatMap(se => se.values)
  // 目盛り：散布図は、データが 0 から離れていれば、途中の値から始める（yMin・xMin で指定もできる）
  /** @param {number[]} vals @param {number | undefined} min @param {number | undefined} max @param {number | undefined} step */
  const scale = (vals, min, max, step) => {
    const vmax = Math.max(...vals); const vmin = Math.min(...vals)
    const hi = max != null && max !== 0 ? max : vmax // 0 は「自動」（グラフの画面の「縦の最大値（0 で自動）」）
    let lo = min != null ? min : (vmin < 0 ? vmin : 0)
    if (min == null && (s.type === 'scatter' || s.type === 'candle') && vmin > 0 && vmin > hi * 0.4) lo = vmin
    const span = hi - lo > 0 ? hi - lo : (Math.abs(hi) || 1)
    const st0 = /** @type {number} */ (step) > 0 ? /** @type {number} */ (step) : niceStep(span, s.ticks)
    lo = Math.floor(lo / st0 + 1e-9) * st0
    // データの点が軸の上に来ないように、いちばん小さい値より 1 目盛り下から始める（0 から始めるときは別）
    if (min == null && (s.type === 'scatter' || s.type === 'candle') && lo !== 0 && lo >= vmin - 1e-9) lo = lo > 0 ? Math.max(0, lo - st0) : lo - st0
    const n = Math.max(1, Math.ceil((Math.max(hi, lo + st0) - lo) / st0 - 1e-9))
    return { lo, step: st0, n }
  }
  const ys = scale(allY, s.yMin, s.yMax, s.yStep)
  const yStep = ys.step; const nY = ys.n; const yLo = ys.lo
  const yLabels = Array.from({ length: nY + 1 }, (_, k) => fmtNum(yLo + k * yStep))
  // 出来高の段（ろうそく足）：目盛りは 0 から。数字の幅は価格の数字とそろえる
  const vol = s.type === 'candle' && s.volume ? (() => {
    const mx = Math.max(...s.volume); const st0 = niceStep(mx || 1, s.volumeTicks)
    const n = Math.max(1, Math.ceil(mx / st0 - 1e-9))
    return { step: st0, n, labels: Array.from({ length: n + 1 }, (_, k) => fmtNum(k * st0)) }
  })() : null
  const numW = Math.max(...yLabels.map(brailleWidth), ...(vol ? vol.labels.map(brailleWidth) : []))
  const LG = TICK + 17 * DOT_MM // 軸から数字まで：目盛り点（6 ドット）から 17 ドット（格子に合わせても 16 ドット以上）
  const axisX = box.x + numW + LG
  const hasXTicks = s.type !== 'bar' && s.type !== 'candle'
  const bottomY = box.y + box.h - BH - (hasXTicks ? LG : G) // いちばん下の横軸。その下に項目名・数字
  // 出来高の段：下の 2 割ほど。上の段（価格）の横軸との間に、出来高の名前の行と、点字と線の間を 2 つ
  let vAxisY = bottomY; let vTop = bottomY; let vTick = 0
  if (vol) {
    vTick = Math.floor((bottomY - (top + BH / 2)) * 0.22 / vol.n / sp + 1e-9) * sp
    if (vTick < sp) throw new Error('縦の長さが足りません（出来高の段が入りません）。範囲を大きくしてください')
    vAxisY = bottomY; vTop = vAxisY - vol.n * vTick
  }
  const axisY = vol ? vTop - 2 * G - BH : bottomY // 横軸（価格の段）
  const availH = axisY - (top + BH / 2)
  const tickH = Math.floor(availH / nY / sp + 1e-9) * sp
  if (tickH < sp) throw new Error('縦の長さが足りません。範囲を大きくするか、目盛りの数を減らしてください')
  const yAt = (/** @type {number} */ v) => axisY - (v - yLo) / yStep * tickH
  const yTop = axisY - nY * tickH
  // 横の目盛り（項目、または散布図の x の数）
  /** @type {number[]} */
  let xs
  /** @type {number} */
  let xEnd
  /** @type {string[]} */
  let xLabels
  /** @type {number | null} */
  let xStep = null
  let slot = 0; let xLo = 0
  if (s.type === 'scatter') {
    const allX = s.series.flatMap(se => se.values.map(p => p[0]))
    const xsc = scale(allX, s.xMin, s.xMax, s.xStep)
    const stepX = xsc.step
    xStep = stepX; xLo = xsc.lo
    const nX = xsc.n
    xLabels = Array.from({ length: nX }, (_, k) => fmtNum(xLo + (k + 1) * stepX))
    const availW = box.x + box.w - axisX - Math.max(brailleWidth(xLabels[nX - 1]) / 2, xlw) // 最後の数字・横軸の名前が範囲に入るように
    const tickW = Math.floor(availW / nX / sp + 1e-9) * sp
    if (tickW < sp) throw new Error('横の長さが足りません。範囲を大きくするか、目盛りの数を減らしてください')
    xs = Array.from({ length: nX }, (_, k) => axisX + (k + 1) * tickW)
    xEnd = axisX + nX * tickW
    slot = tickW
  } else {
    const n = s.categories.length
    const lastW = brailleWidth(s.categories[n - 1]) / 2
    const availW = box.x + box.w - axisX - Math.max(s.type === 'line' ? Math.max(0, lastW - sp) : 0, xlw + (s.type === 'line' ? sp : 0))
    // 目盛りの幅は軸の点の間隔の倍数。ろうそく足は横の目盛り点がないので、1 ドット単位（幅を余らせない）
    const unit = s.type === 'candle' ? DOT_MM : sp
    slot = Math.floor(availW / (s.type === 'line' ? n + 0.5 : n) / unit + 1e-9) * unit
    if (slot < 2 * sp) throw new Error('横の長さが足りません。範囲を大きくするか、項目を減らしてください')
    const slotted = s.type === 'bar' || s.type === 'candle' // 項目ごとの枠の中央に置く
    xs = slotted ? s.categories.map((_, i) => axisX + (i + 0.5) * slot) : s.categories.map((_, i) => axisX + (i + 1) * slot)
    xLabels = s.categories
    xEnd = slotted ? axisX + n * slot : axisX + n * slot + slot / 2
  }
  // 項目名・数字が隣と重ならないか
  // 項目名が隣の名前と近すぎないか（空の名前は書かないので、次に書く名前と比べる。月の初めだけに名前を付けるときなど）
  { let prev = -1
    xLabels.forEach((t, i) => {
      if (!t) return
      if (prev < 0) { prev = i; return } // 最初の名前は、比べる相手がない
      const room = (i - prev) * slot
      const need = (brailleWidth(xLabels[prev]) + brailleWidth(t)) / 2 + 6 * DOT_MM
      if (need > room) warnings.push(`横の項目名「${t}」が長く、隣の名前と近すぎます（${Math.round(brailleWidth(t) / DOT_MM)} ドット、名前の間 ${Math.round(room / DOT_MM)} ドット）。短くするか、間引くか、記号と凡例にしてください。`)
      prev = i
    }) }

  // データの形（補助線・方眼がデータに重ならないように、先に求める）
  /** @type {NewShape[]} */
  const data = []
  /** @type {number[][]} */
  const bars = [] // 棒・ろうそく足の [x0, x1, 上端 y, 下端 y]
  let bw = 0 // ろうそく足の実体の幅（出来高の棒も同じ幅）
  if (s.type === 'bar') {
    // 棒の左右の端を横軸の点にそろえる（棒の下の角が軸の点に重なり、近すぎる点ができない）。下の辺は横軸
    const m = s.series.length
    const gap = 2 * sp
    const bw = Math.floor(((slot * 0.7) - (m - 1) * gap) / m / sp + 1e-9) * sp
    if (bw < 2 * sp) throw new Error('棒が細すぎます。横の範囲を大きくするか、項目・系列を減らしてください')
    // BANA『Guidelines and Standards for Tactile Graphics』（2022）§6.6.6.7：棒の幅は 10mm（3/8 インチ）〜25mm（1 インチ）
    if (bw < BANA_BAR[0] - 1e-6) warnings.push(`棒の幅が ${Math.round(bw * 10) / 10}mm です。BANA の目安では、棒の幅は ${BANA_BAR[0]}mm 以上にします。横の範囲を大きくするか、項目・系列を減らしてください。`)
    else if (bw > BANA_BAR[1] + 1e-6) warnings.push(`棒の幅が ${Math.round(bw * 10) / 10}mm です。BANA の目安では、棒の幅は ${BANA_BAR[1]}mm までにします（太すぎると、棒の長さを比べにくい）。横の範囲を小さくしてください。`)
    const ins = 7 * DOT_MM // 領域記号と輪郭の間
    s.categories.forEach((_, i) => {
      const x0 = axisX + i * slot + Math.round((slot - (m * bw + (m - 1) * gap)) / 2 / sp) * sp
      s.series.forEach((se, j) => {
        const v = se.values[i]
        if (!(v > yLo)) return
        const h = (v - yLo) / yStep * tickH
        const xa = x0 + j * (bw + gap); const xb = xa + bw; const yt = axisY - h
        bars.push([xa, xb, yt, axisY])
        data.push({ type: 'path', closed: false, points: [[xa, axisY], [xa, yt], [xb, yt], [xb, axisY]], style: st('outline1') })
        if (m > 1 && bw > 2 * ins + 1 && h > 2 * ins + 1) data.push({ type: 'rect', x: xa + ins, y: yt + ins, w: bw - 2 * ins, h: h - 2 * ins, rot: 0, style: { ...st('outline1'), stroke: false, fill: { ...defaultFill(), ...FILLS[j], inset: 0 } } })
      })
    })
  } else if (s.type === 'candle') {
    // 実体の幅：枠の 6 割ほど、軸の点の間隔の倍数。ひげは実体の中央
    bw = Math.floor(Math.min(slot * 0.6, slot - 10 * DOT_MM) / sp + 1e-9) * sp // 枠の端（隣・縦軸）から 5 ドット以上
    if (bw < 2 * sp) throw new Error('ろうそく足が細すぎます。横の範囲を大きくするか、期間を減らしてください')
    const [O, H, L, C] = s.series.map(se => se.values)
    s.categories.forEach((_, i) => {
      const xc = xs[i]; const xa = xc - bw / 2; const xb = xc + bw / 2
      const yh = yAt(H[i]); const yl = yAt(L[i]); const yt = yAt(Math.max(O[i], C[i])); const yb = yAt(Math.min(O[i], C[i]))
      bars.push([xa, xb, yh, yl])
      const doji = yb - yt < sp // 寄引同事線：横の線
      const ym = (yt + yb) / 2; const top0 = doji ? ym : yt; const bot0 = doji ? ym : yb
      // ひげ：実体（横の線）から 5 ドット離して始める（実体の輪郭の点と近すぎないように）
      const off = 5 * DOT_MM
      if (top0 - off - yh >= sp) data.push({ type: 'path', closed: false, points: [[xc, yh], [xc, top0 - off]], style: st('outline2') })
      if (yl - (bot0 + off) >= sp) data.push({ type: 'path', closed: false, points: [[xc, bot0 + off], [xc, yl]], style: st('outline2') })
      if (doji) data.push({ type: 'path', closed: false, points: [[xa, ym], [xb, ym]], style: st('outline1') })
      else data.push({ type: 'rect', x: xa, y: yt, w: bw, h: yb - yt, rot: 0, style: C[i] < O[i] ? CANDLE_DOWN() : st('outline1') })
    })
  } else if (s.type === 'line') {
    s.series.forEach((se, j) => data.push({ type: 'path', closed: false, points: se.values.map((v, i) => [xs[i], yAt(v)]), style: st((s.lineRoles || LINE_ROLES)[j]) }))
  } else {
    const stepX = /** @type {number} */ (xStep)
    const xAt = (/** @type {number} */ v) => axisX + (v - xLo) / stepX * slot
    s.series.forEach((se, j) => { for (const p of se.values) data.push(markerAt(SCATTER_MARKERS[j], xAt(p[0]), yAt(p[1]))) })
    const onAxis = s.series.flatMap(se => se.values).filter(p => Math.abs(p[0] - xLo) < stepX * 0.05 || Math.abs(p[1] - yLo) < yStep * 0.05)
    if (onAxis.length) warnings.push(`軸の上か、すぐ近くにあるデータの点が ${onAxis.length} 個あります（例：${onAxis[0][0]}, ${onAxis[0][1]}）。軸の点と紛れるので、目盛りの始まり（xMin・yMin）を小さくしてください。`)
  }
  const paths = /** @type {Point[][]} */ (data.filter(o => o.type === 'path').map(o => /** @type {any} */ (o).points))
  const pointsOf = /** @type {Point[]} */ (data.filter(o => o.type === 'marker').map(o => [/** @type {any} */ (o).x, /** @type {any} */ (o).y]))
  const KEEP0 = 7 * DOT_MM // 補助線・方眼の点を、データからこれだけ離す
  const KEEP = KEEP0
  // 補助線を、棒・グラフ線・データの点の所で切る
  /** @param {Point} a @param {Point} b @param {boolean} [isBack] */
  const guideLine = (a, b, isBack = false) => {
    // 凹線（裏）は 1 ドット多く離す：格子に合わせると点が少し寄るので、裏の点が表の点から 7 ドット（検査の backGap）を割らないように
    const KEEP = isBack ? KEEP0 + DOT_MM : KEEP0
    const ext = isBack ? 1 : 0.5 // 切る所の端：凹線は、離れた最初の所まで切る
    const L = Math.hypot(b[0] - a[0], b[1] - a[1])
    /** @type {number[][]} */
    const cuts = []
    const horiz = Math.abs(a[1] - b[1]) < 1e-9
    for (const [x0, x1, yb, yd] of bars) {
      if (horiz && a[1] >= yb - KEEP && a[1] <= yd + KEEP) cuts.push([(x0 - KEEP - a[0]) / (b[0] - a[0]), (x1 + KEEP - a[0]) / (b[0] - a[0])])
      if (!horiz && a[0] > x0 - KEEP && a[0] < x1 + KEEP) cuts.push([(a[1] - (yb - KEEP)) / (a[1] - b[1]), (a[1] - (yd + KEEP)) / (a[1] - b[1])])
    }
    const N = Math.max(2, Math.ceil(L / 0.5))
    /** @type {[number, number] | null} */
    let run = null
    const near = (/** @type {Point} */ q) => paths.some(pth => distToPath(q, pth) < KEEP) || pointsOf.some(p => Math.hypot(p[0] - q[0], p[1] - q[1]) < KEEP + 1.5)
    for (let i = 0; i <= N; i++) {
      const t = i / N; const q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
      if (near(q)) { if (!run) run = [t, t]; run[1] = t } else if (run) { cuts.push([run[0] - ext / N, run[1] + ext / N]); run = null }
    }
    if (run) cuts.push([run[0] - ext / N, 1])
    for (const [p, q] of clipSegment(a, b, cuts)) isBack ? backLine(p, q) : line(p, q, 'aux')
  }
  const g = s.guide
  // BANA『Guidelines and Standards for Tactile Graphics』（2022）§3.4.3.9・§6.6.1.1：方眼の線の間は 10mm（3/8 インチ）以上。狭いと面の模様に感じる
  if ((g === 'hlines' || g === 'both') && nY > 1 && tickH < BANA_GRID - 1e-6) warnings.push(`横の補助線の間が ${Math.round(tickH * 10) / 10}mm です。BANA の目安では、方眼の線の間は ${BANA_GRID}mm 以上にします（狭いと面の模様に感じる）。目盛りの数を減らすか、縦の長さを大きくしてください。`)
  if (g === 'hlines' || g === 'both') for (let k = 1; k <= nY; k++) guideLine([axisX + G / 2, yAt(yLo + k * yStep)], [xEnd, yAt(yLo + k * yStep)])
  // 折れ線の縦の線：名前を書いた項目だけ（項目の多い折れ線で、月の初めだけに名前を付けたときなど、点ごとに線を引くと詰まりすぎる）
  const lineVx = s.type === 'line' && xLabels.some(t => !t) ? xs.filter((_, i) => xLabels[i]) : xs
  if (g === 'vlines' || g === 'both') { const vx = s.type === 'bar' || s.type === 'candle' ? s.categories.map((_, i) => axisX + (i + 1) * slot) : lineVx; for (const x of vx) guideLine([x, axisY - G / 2], [x, yTop]) }
  if (g === 'back') { // 凹線方眼：裏から打つ線。棒グラフは横の線だけ
    for (let k = 1; k <= nY; k++) guideLine([axisX + G / 2, yAt(yLo + k * yStep)], [xEnd, yAt(yLo + k * yStep)], true)
    if (s.type !== 'bar' && s.type !== 'candle') for (const x of lineVx) guideLine([x, axisY - G / 2], [x, yTop], true)
  }
  if (g === 'grid') {
    const gx = s.type === 'bar' || s.type === 'candle' ? s.categories.map((_, i) => axisX + (i + 1) * slot) : xs
    /** @type {Point[]} */
    const pts = []
    let dropped = 0
    for (const x of gx) for (let k = 1; k <= nY; k++) {
      const q = [x, yAt(yLo + k * yStep)]
      const inBar = bars.some(([x0, x1, yb, yd]) => q[0] > x0 - KEEP && q[0] < x1 + KEEP && q[1] > yb - KEEP && q[1] < yd + KEEP)
      if (inBar || paths.some(pth => distToPath(q, pth) < KEEP) || pointsOf.some(p => Math.hypot(p[0] - q[0], p[1] - q[1]) < KEEP + 1.5)) { dropped++; continue }
      pts.push(q)
    }
    dots(pts, 'S')
    if (dropped) warnings.push(`方眼の点のうち、データに近い ${dropped} 個を省きました（触ってデータの点・線と紛れないように）。`)
  }
  // 軸と目盛り
  line([axisX, axisY], [axisX, yTop], 'outline2')
  line([axisX, axisY], [xEnd, axisY], 'outline2')
  dots(Array.from({ length: nY }, (_, k) => [axisX - TICK, yAt(yLo + (k + 1) * yStep)]), 'M')
  if (hasXTicks) dots(xs.map(x => [x, axisY + TICK]), 'M')
  // 縦軸の名前：縦軸の上の端の上、点で 22 ドット（左の数字の列にかからないよう、軸の上に中央をそろえる）
  if (s.yLabel) { const e = brailleExtent(s.yLabel); braille(s.yLabel, Math.max(box.x - e.x0, axisX - (e.x0 + e.x1) / 2), yTop - G - e.y1) }
  // 縦軸の数字：右（1 の位）をそろえる。一番下は原点の値
  yLabels.forEach((t, k) => braille(t, axisX - LG - brailleWidth(t), yAt(yLo + k * yStep) - BH / 2))
  // 横の名前・数字：目盛りの下、中央をそろえる
  if (vol) { // 出来高の段：縦軸・横軸・目盛り・数字・名前と、実体と同じ幅の棒（下の辺は横軸）
    const vAt = (/** @type {number} */ v) => vAxisY - v / vol.step * vTick
    line([axisX, vAxisY], [axisX, vTop], 'outline2')
    line([axisX, vAxisY], [xEnd, vAxisY], 'outline2')
    dots(Array.from({ length: vol.n }, (_, k) => [axisX - TICK, vAt((k + 1) * vol.step)]), 'M')
    vol.labels.forEach((t, k) => braille(t, axisX - LG - brailleWidth(t), vAt(k * vol.step) - BH / 2))
    if (s.volumeLabel) { const e = brailleExtent(s.volumeLabel); braille(s.volumeLabel, Math.max(box.x - e.x0, axisX - (e.x0 + e.x1) / 2), vTop - G - e.y1) }
    s.volume.forEach((/** @type {number} */ v, /** @type {number} */ i) => {
      const yt = vAt(v); if (vAxisY - yt < sp) return // ほとんど 0 の棒は描かない
      // 棒の左右の端を横軸の点にそろえる（下の角が軸の点と近すぎないように。ろうそくの中央から軸の点の間隔の半分以内）
      const xa = axisX + Math.round((xs[i] - bw / 2 - axisX) / sp) * sp
      shapes.push({ type: 'path', closed: false, points: [[xa, vAxisY], [xa, yt], [xa + bw, yt], [xa + bw, vAxisY]], style: st('outline1') })
    })
  }
  const labelY = vol ? vAxisY : axisY // 項目名は、いちばん下の横軸の下
  xLabels.forEach((t, i) => { if (t) braille(t, xs[i] - brailleWidth(t) / 2, labelY + (hasXTicks ? LG : G)) })
  if (s.type === 'scatter' && xLo > 0) braille(fmtNum(xLo), axisX - brailleWidth(fmtNum(xLo)) / 2, axisY + LG)
  if (xlw) { const e = brailleExtent(s.xLabel); braille(s.xLabel, xEnd + G - e.x0, labelY - (e.y0 + e.y1) / 2) } // 横軸の名前：右端から点で 22 ドット
  shapes.push(...data)
  return finish({ tickDots: Math.round(tickH / DOT_MM), yStep, xStep, yMin: yLo, xMin: xLo, slotDots: Math.round(slot / DOT_MM), axis: { x: axisX, y: axisY }, xs, ...(vol ? { volume: { axisY: vAxisY, top: vTop, step: vol.step, tickDots: Math.round(vTick / DOT_MM) } } : {}) })

  function pie () {
    const se = s.series[0]
    const total = se.values.reduce((a, b) => a + b, 0)
    const lw = Math.max(...s.categories.map(brailleWidth))
    const availW = box.w; const availH = box.y + box.h - top
    const r = Math.min(availW, availH) / 2 - G - Math.max(lw, BH)
    if (r < 15) throw new Error('円グラフを置く範囲が小さすぎます')
    const c = [box.x + box.w / 2, top + availH / 2]
    shapes.push({ type: 'ellipse', cx: c[0], cy: c[1], rx: r, ry: r, rot: 0, style: st('outline1') })
    // 区切り線：12 時から時計回り、円周の 5 ドット手前まで
    const inner = r - 5 * DOT_MM
    /** @param {number} deg @param {number} rr @returns {Point} */
    const at = (deg, rr) => [c[0] + rr * Math.sin(deg * Math.PI / 180), c[1] - rr * Math.cos(deg * Math.PI / 180)]
    let cum = 0
    const parts = se.values.map((v, i) => { const a0 = cum / total * 360; cum += v; return { name: s.categories[i], v, a0, a1: cum / total * 360 } }).filter(p => p.v > 0)
    if (parts.length > 1) for (const p of parts) line(c, at(p.a0, inner), 'outline2')
    for (const p of parts) {
      const mid = (p.a0 + p.a1) / 2
      const w = brailleWidth(p.name)
      // 名前のいちばん円に近い点と、円の間が G になる距離を、二分法で求める（点字の実際の点で測る）
      const offs = brailleDots({ type: 'braille', x: 0, y: 0, text: p.name }, BM)
      const gapAt = (/** @type {number} */ d) => { const q = at(mid, d); return Math.min(...offs.map(o => Math.hypot(q[0] - w / 2 + o[0] - c[0], q[1] - BH / 2 + o[1] - c[1]))) - r }
      let lo = r; let hi = r + G + w + BH
      for (let it = 0; it < 40; it++) { const md = (lo + hi) / 2; if (gapAt(md) < G) lo = md; else hi = md }
      const q = at(mid, hi)
      braille(p.name, q[0] - w / 2, q[1] - BH / 2)
      if (p.a1 - p.a0 < 55 && parts.length > 1) warnings.push(`「${p.name}」の扇形は狭く（${Math.round((p.a1 - p.a0) * 10) / 10}°）、中心の近くで区切り線の点どうしが近くなります。点図の検査で確かめ、どちらかの点を消してください。`)
      if (p.a1 - p.a0 < 25 && parts.length > 1) warnings.push(`「${p.name}」の扇形が小さく（${Math.round((p.a1 - p.a0) * 10) / 10}°）、名前が隣と近くなります。名前を短くするか、記号と凡例にしてください。`)
    }
    return { center: c, radius: r, shares: parts.map(p => Math.round(p.v / total * 1000) / 10) }
  }
  /** @param {Record<string, any>} info @returns {ChartResult} */
  function finish (info) {
    const advice = guideAdvice(s.type, s.guide)
    return { shapes, back, warnings, advice, info, spec: s }
  }
}

// 凹線方眼の線：裏に、小点で 5 ドットおき
// 凹線（裏から打つ方眼の線）：『まねて覚える点図入門』の表の「グラフの凹面格子線（凹線）」＝中点・6 ドット
/** @returns {Style} */
const BACK_STYLE = () => ({ ...defaultStyle(), dot: 'M', spacing: 6 * DOT_MM, role: 'outline1' })

/**
 * 関数のグラフ（本の第4章：一次関数のグラフ）。軸は原点で交わり、x 軸の右端に「x」、y 軸の上に「y」、原点の左下に「O」を、
 * それぞれ線から 22 ドット離して置く。目盛りの幅は軸の点の間隔の倍数で、x と y で同じ。方眼は格子点方眼（既定）。
 */
/** @param {FullChartSpec} s @param {RoleTable} roles @returns {ChartResult} */
function buildFunction (s, roles) {
  // 範囲からはみ出したら、はみ出した分だけ余白を広げて組み直す（数字・「O」・「x」が用紙の外に出ないように）
  let m = { l: 0, r: 0, t: 0, b: 0 }
  /** @type {(ChartResult & { overflow: { l: number, r: number, t: number, b: number } }) | undefined} */
  let res
  for (let k = 0; k < 4; k++) {
    res = layoutFunction(s, roles, m)
    const o = res.overflow
    if (o.l <= 0.01 && o.r <= 0.01 && o.t <= 0.01 && o.b <= 0.01) break
    m = { l: m.l + Math.max(0, o.l), r: m.r + Math.max(0, o.r), t: m.t + Math.max(0, o.t), b: m.b + Math.max(0, o.b) }
  }
  delete /** @type {{ overflow?: any }} */ (res).overflow
  return /** @type {ChartResult} */ (res)
}

// 点字の実際の点の範囲（1 の点を原点に）：点のないマスの列があっても、点で 22 ドットを測るため
/** @param {any} text @returns {Extent} */
function brailleExtent (text) {
  const pts = brailleDots({ type: 'braille', x: 0, y: 0, text: String(text) }, BM)
  if (!pts.length) return { x0: 0, x1: 0, y0: 0, y1: 0 }
  return { x0: Math.min(...pts.map(p => p[0])), x1: Math.max(...pts.map(p => p[0])), y0: Math.min(...pts.map(p => p[1])), y1: Math.max(...pts.map(p => p[1])) }
}

/**
 * @param {FullChartSpec} s
 * @param {RoleTable} roles
 * @param {{ l: number, r: number, t: number, b: number }} extra
 * @returns {ChartResult & { overflow: { l: number, r: number, t: number, b: number } }}
 */
function layoutFunction (s, roles, extra) {
  const st = (/** @type {string} */ id) => applyRole(defaultStyle(), id, roles)
  const D = DOT_MM
  const G = 22 * D; const TICK = 6 * D; const LG = TICK + 17 * D; const KEEP = 7 * D; const NEAR = 17 * D
  const sp = (roles.outline2 || ROLES.outline2).straight * D
  /** @type {NewShape[]} */
  const shapes = []
  /** @type {NewShape[]} */
  const back = []
  /** @type {string[]} */
  const warnings = []
  /** @type {(Extent & { text: any })[]} */
  const labels = [] // 置いた点字の点の範囲
  const f = typeof s.fnImpl === 'function' ? s.fnImpl : parseFunction(/** @type {string} */ (s.fn))
  const { box, xMin, xMax, yMin, yMax, step } = s
  /** @param {any} text @param {number} x @param {number} y @param {Record<string, any>} [extraProps] */
  const put = (text, x, y, extraProps = {}) => {
    const e = brailleExtent(text)
    shapes.push({ type: 'braille', x, y, text: String(text), dot: 'M', style: {}, ...extraProps })
    const b = { x0: x + e.x0, x1: x + e.x1, y0: y + e.y0, y1: y + e.y1, text }
    labels.push(b)
    return b
  }
  let top = box.y + extra.t
  if (s.title) { put(s.title, box.x, box.y, { checkSpacing: false }); top = Math.max(top, box.y + BH + G) }
  /** @param {number} lo @param {number} hi */
  const ticksOf = (lo, hi) => { /** @type {number[]} */ const out = []; for (let k = Math.ceil(lo / step - 1e-9); k <= Math.floor(hi / step + 1e-9); k++) out.push(+(k * step).toFixed(10)); return out }
  const xt = ticksOf(xMin, xMax).filter(v => v !== 0); const yt = ticksOf(yMin, yMax).filter(v => v !== 0)
  const pick = (/** @type {number[]} */ list) => s.labels === 'all' ? list : [...new Set([list[0], list[list.length - 1]])].filter(v => v !== undefined)
  const yE = brailleExtent('y'); const xE = brailleExtent('x')
  const nx = (xMax - xMin) / step; const ny = (yMax - yMin) / step
  const availW = box.w - extra.l - extra.r - (G + (xE.x1 - xE.x0))
  const yT = top + G + (yE.y1 - yE.y0)
  const availH = box.y + box.h - extra.b - yT
  const tick = Math.floor(Math.min(availW / nx, availH / ny) / sp + 1e-9) * sp
  if (tick < sp) throw new Error('範囲が小さすぎます。範囲を大きくするか、目盛りを減らしてください')
  const x0 = box.x + extra.l
  const X = (/** @type {number} */ v) => x0 + (v - xMin) / step * tick; const Y = (/** @type {number} */ v) => yT + (yMax - v) / step * tick
  const ox = X(Math.min(Math.max(0, xMin), xMax)); const oy = Y(Math.min(Math.max(0, yMin), yMax))
  // グラフ線：値が飛ぶ所・範囲の外で切る
  /** @type {Point[][]} */
  const paths = []
  /** @type {Point[]} */
  let cur = []
  const N = Math.max(50, Math.ceil(nx * tick / 0.3))
  for (let i = 0; i <= N; i++) {
    const xv = xMin + (xMax - xMin) * i / N
    let yv
    try { yv = f(xv) } catch (e) { yv = NaN }
    const prev = cur[cur.length - 1]
    const bad = !isFinite(yv) || yv < yMin - 1e-9 || yv > yMax + 1e-9
    if (bad || (prev && Math.abs(Y(yv) - prev[1]) > ny * tick / 2)) { if (cur.length > 1) paths.push(cur); cur = []; if (bad) continue }
    cur.push([X(xv), Y(yv)])
  }
  if (cur.length > 1) paths.push(cur)
  if (!paths.length) warnings.push('グラフ線が範囲に入りません。x・y の範囲を確かめてください。')
  /** @param {Extent} b @param {Point} q */
  const boxDist = (b, q) => Math.hypot(Math.max(b.x0 - q[0], 0, q[0] - b.x1), Math.max(b.y0 - q[1], 0, q[1] - b.y1))
  const graphNear = (/** @type {Extent} */ b) => paths.some(p => p.some(q => boxDist(b, q) < NEAR))
  /** @param {any} text @param {number} x @param {number} y @returns {Extent} */
  const extentAt = (text, x, y) => { const e = brailleExtent(text); return { x0: x + e.x0, x1: x + e.x1, y0: y + e.y0, y1: y + e.y1 } }
  // 軸（第2輪郭線。正の向きに矢印）
  const axisSt = st('outline2')
  shapes.push({ type: 'path', closed: false, points: [[X(xMin), oy], [X(xMax), oy]], style: { ...axisSt, arrow: s.arrows ? 'end' : 'none' } })
  shapes.push({ type: 'path', closed: false, points: [[ox, Y(yMin)], [ox, Y(yMax)]], style: { ...axisSt, arrow: s.arrows ? 'end' : 'none' } })
  // 軸の名前：x 軸の右端の右、y 軸の上（点で 22 ドット）
  put('x', X(xMax) + G - xE.x0, oy - (xE.y0 + xE.y1) / 2)
  put('y', ox - (yE.x0 + yE.x1) / 2, Y(yMax) - G - yE.y1)
  // 原点の「O」：本のとおり左下。グラフ線に近ければ、右下・左上・右上の順に
  if (xMin <= 0 && xMax >= 0 && yMin <= 0 && yMax >= 0) {
    const e = brailleExtent('O')
    // 「O」のいちばん軸に近い点と軸の間が 22 ドットになる所を、斜めの向きに二分法で探す
    const offs = brailleDots({ type: 'braille', x: 0, y: 0, text: 'O' }, BM)
    /** @param {Point} q @param {Point} a2 @param {Point} b2 */
    const segD = (q, a2, b2) => { const vx = b2[0] - a2[0]; const vy = b2[1] - a2[1]; const L2 = vx * vx + vy * vy; const t = L2 ? Math.max(0, Math.min(1, ((q[0] - a2[0]) * vx + (q[1] - a2[1]) * vy) / L2)) : 0; return Math.hypot(q[0] - a2[0] - t * vx, q[1] - a2[1] - t * vy) }
    const axesD = (/** @type {Point} */ q) => Math.min(segD(q, [X(xMin), oy], [X(xMax), oy]), segD(q, [ox, Y(yMin)], [ox, Y(yMax)]))
    /** @param {number} sx @param {number} sy @returns {[number, number]} */
    const at = (sx, sy) => {
      /** @param {number} d @returns {[number, number]} */
      const pos = d => [sx < 0 ? ox - d - e.x1 : ox + d - e.x0, sy > 0 ? oy + d - e.y0 : oy - d - e.y1]
      const gap = (/** @type {number} */ d) => { const [x, y] = pos(d); return Math.min(...offs.map(o => axesD([x + o[0], y + o[1]]))) }
      let lo = 0; let hi = 3 * G
      for (let it = 0; it < 40; it++) { const md = (lo + hi) / 2; if (gap(md) < G) lo = md; else hi = md }
      return pos(hi)
    }
    const cands = [at(-1, 1), at(1, 1), at(-1, -1), at(1, -1)]
    const ok = cands.find(([x, y]) => !graphNear(extentAt('O', x, y)))
    if (!ok) warnings.push('原点の「O」を置ける所が、グラフ線の近くしかありません。位置を確かめてください。')
    put('O', ...(ok || cands[0]))
  }
  // 目盛り点（軸から 6 ドット）と数字（目盛り点から 17 ドット）。グラフ線に近ければ軸の反対側に。それでも近ければ省く
  /** @type {Point[]} */
  const tdots = []
  /** @param {number} v @param {'x' | 'y'} axis */
  const placeNum = (v, axis) => {
    const t = fmtNum(v); const e = brailleExtent(t)
    /** @type {[number, number, Point][]} */
    const opts = axis === 'x'
      ? [[X(v) - (e.x0 + e.x1) / 2, oy + LG - e.y0, [X(v), oy + TICK]], [X(v) - (e.x0 + e.x1) / 2, oy - LG - e.y1, [X(v), oy - TICK]]]
      : [[ox - LG - e.x1, Y(v) - (e.y0 + e.y1) / 2, [ox - TICK, Y(v)]], [ox + LG - e.x0, Y(v) - (e.y0 + e.y1) / 2, [ox + TICK, Y(v)]]]
    const okp = opts.find(([x, y]) => { const b = extentAt(t, x, y); return !graphNear(b) && !labels.some(l => boxDist(l, [Math.max(b.x0, Math.min(l.x0, b.x1)), Math.max(b.y0, Math.min(l.y0, b.y1))]) < 6 * D) })
    if (!okp) { warnings.push(`目盛りの数字「${t}」は、グラフ線に近いので省きました。`); return }
    put(t, okp[0], okp[1]); tdots.push(okp[2])
  }
  for (const v of pick(xt)) placeNum(v, 'x')
  for (const v of pick(yt)) placeNum(v, 'y')
  if (tdots.length) shapes.push({ type: 'dots', points: tdots.map(p => [p[0], p[1], 'M']), style: { ...defaultStyle(), dot: 'M' } })
  // 方眼：グラフ線（7 ドット）・点字（17 ドット）・目盛り点の近くには打たない
  const nearData = (/** @type {Point} */ q) => paths.some(p => distToPath(q, p) < KEEP) || labels.some(b => boxDist(b, q) < NEAR) || tdots.some(t => Math.hypot(t[0] - q[0], t[1] - q[1]) < KEEP)
  const allX = ticksOf(xMin, xMax).filter(v => Math.abs(X(v) - ox) > 1e-6); const allY = ticksOf(yMin, yMax).filter(v => Math.abs(Y(v) - oy) > 1e-6)
  if (s.guide === 'grid') {
    /** @type {import('../types/tenzoo.js').SizedPoint[]} */
    const pts = []
    let dropped = 0
    for (const xv of allX) for (const yv of allY) { const q = [X(xv), Y(yv)]; if (nearData(q)) dropped++; else pts.push([q[0], q[1], 'S']) }
    if (pts.length) shapes.unshift({ type: 'dots', points: pts, style: { ...defaultStyle(), dot: 'S' } })
    if (dropped) warnings.push(`方眼の点のうち、グラフ線・点字に近い ${dropped} 個を省きました。`)
  }
  // 凹線（裏）は、軸とも交わらないようにし、1 ドット多く離す（格子に合わせると点が少し寄るので）
  const KB = KEEP + D
  const nearBack = (/** @type {Point} */ q) => paths.some(p => distToPath(q, p) < KB) || labels.some(b => boxDist(b, q) < NEAR) || tdots.some(t => Math.hypot(t[0] - q[0], t[1] - q[1]) < KB) || Math.abs(q[1] - oy) < KB || Math.abs(q[0] - ox) < KB
  /** @param {Point} a @param {Point} b @param {(p: Point, q: Point) => void} push @param {(q: Point) => boolean} [near] */
  const cutLine = (a, b, push, near = nearData) => {
    const ext = near === nearData ? 0.5 : 1 // 凹線は、離れた最初の所まで切る
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); const Nn = Math.max(2, Math.ceil(L / 0.5))
    /** @type {number[][]} */
    const cuts = []
    /** @type {[number, number] | null} */
    let run = null
    for (let i = 0; i <= Nn; i++) { const t = i / Nn; const q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; if (near(q)) { if (!run) run = [t, t]; run[1] = t } else if (run) { cuts.push([run[0] - ext / Nn, run[1] + ext / Nn]); run = null } }
    if (run) cuts.push([run[0] - ext / Nn, 1])
    for (const [p, q] of clipSegment(a, b, cuts)) push(p, q)
  }
  if (s.guide === 'hlines') for (const yv of allY) cutLine([X(xMin), Y(yv)], [X(xMax), Y(yv)], (p, q) => shapes.unshift({ type: 'path', closed: false, points: [p, q], style: st('aux') }))
  if (s.guide === 'back') {
    /** @param {Point} p @param {Point} q */
    const push = (p, q) => back.push({ type: 'path', closed: false, points: [p, q], style: BACK_STYLE() })
    for (const yv of allY) cutLine([X(xMin), Y(yv)], [X(xMax), Y(yv)], push, nearBack)
    for (const xv of allX) cutLine([X(xv), Y(yMin)], [X(xv), Y(yMax)], push, nearBack)
  }
  // グラフ線（第1グラフ線）。軸と交わる所は、軸の点を消す（グラフ線を途切れさせない）
  for (const p of paths) shapes.push({ type: 'freehand', closed: false, points: p, style: { ...st('outline1'), clear: 1.7 } })
  // はみ出し（点字の点と、軸・グラフの端）
  const xs = [...labels.flatMap(b => [b.x0, b.x1]), X(xMin), X(xMax)]; const ys = [...labels.filter(b => b.text !== s.title).flatMap(b => [b.y0, b.y1]), Y(yMin), Y(yMax)]
  const overflow = { l: box.x - Math.min(...xs), r: Math.max(...xs) - (box.x + box.w), t: box.y - Math.min(...ys), b: Math.max(...ys) - (box.y + box.h) }
  return { shapes, back, warnings, advice: guideAdvice('function', s.guide), info: { tickDots: Math.round(tick / D), step, origin: [ox, oy] }, spec: s, overflow }
}

/**
 * 関数の式を読む：数、x、+ − × ÷ ^、かっこ、かけ算の記号の省略（2x、3(x+1)）、sin cos tan（ラジアン）sqrt abs log ln exp、pi。
 * 「y =」は省いてよい。全角・× ÷ ² ³ も読む。eval は使わない。戻り値は x → y の関数。読めないときは Error。
 * @param {string} text
 * @returns {(x: number) => number}
 */
export function parseFunction (text) {
  let t = String(text).normalize('NFKC').replace(/[×✕]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/²/g, '^2').replace(/³/g, '^3').replace(/π/g, 'pi').replace(/\s+/g, '')
  t = t.replace(/^y=/i, '')
  const toks = t.match(/\d+\.?\d*|\.\d+|[a-zA-Z]+|[-+*/^()]/g)
  if (!toks || toks.join('') !== t) throw new Error(`式「${text}」に読めない文字があります`)
  /** @type {Record<string, (x: number) => number>} */
  const FN = { sin: Math.sin, cos: Math.cos, tan: Math.tan, sqrt: Math.sqrt, abs: Math.abs, log: Math.log10, ln: Math.log, exp: Math.exp }
  let i = 0
  const peek = () => toks[i]
  const isPrimaryStart = (/** @type {string | undefined} */ k) => k !== undefined && (/^[\d.]/.test(k) || /^[a-zA-Z]/.test(k) || k === '(')
  /** @typedef {(x: number) => number} Fx */
  /** @returns {Fx} */
  const expr = () => { let a = term(); while (peek() === '+' || peek() === '-') { const op = toks[i++]; const b = term(); const l = a; a = op === '+' ? x => l(x) + b(x) : x => l(x) - b(x) } return a }
  /** @returns {Fx} */
  const term = () => {
    let a = unary()
    for (;;) {
      if (peek() === '*' || peek() === '/') { const op = toks[i++]; const b = unary(); const l = a; a = op === '*' ? x => l(x) * b(x) : x => l(x) / b(x) } else if (isPrimaryStart(peek())) { const b = power(); const l = a; a = x => l(x) * b(x) } else return a
    }
  }
  /** @returns {Fx} */
  const unary = () => { if (peek() === '-') { i++; const a = unary(); return x => -a(x) } if (peek() === '+') { i++; return unary() } return power() }
  /** @returns {Fx} */
  const power = () => { const a = primary(); if (peek() === '^') { i++; const b = unary(); return x => Math.pow(a(x), b(x)) } return a }
  /** @returns {Fx} */
  const primary = () => {
    const k = toks[i++]
    if (k === undefined) throw new Error(`式「${text}」が途中で終わっています`)
    if (/^[\d.]/.test(k)) { const v = parseFloat(k); return () => v }
    if (k === '(') { const a = expr(); if (toks[i++] !== ')') throw new Error(`式「${text}」のかっこが閉じていません`); return a }
    if (/^[a-zA-Z]+$/.test(k)) {
      const w = k.toLowerCase()
      if (w === 'x') return x => x
      if (w === 'pi') return () => Math.PI
      if (w === 'e') return () => Math.E
      if (FN[w]) { if (toks[i++] !== '(') throw new Error(`「${w}」のあとに ( を書いてください`); const a = expr(); if (toks[i++] !== ')') throw new Error(`式「${text}」のかっこが閉じていません`); return x => FN[w](a(x)) }
      // 2 文字以上の並び（xx など）は、x のかけ算として読む
      if (/^x+$/.test(w)) return x => Math.pow(x, w.length)
      throw new Error(`式「${text}」の「${k}」が読めません（使える名前：x、pi、e、${Object.keys(FN).join('、')}）`)
    }
    throw new Error(`式「${text}」の「${k}」の所が読めません`)
  }
  const fnc = expr()
  if (i !== toks.length) throw new Error(`式「${text}」の「${toks[i]}」の所が読めません`)
  return x => fnc(x)
}

/** @param {{ shape: string, dot?: 'S' | 'M' | 'L' }} m @param {number} x @param {number} y @returns {NewShape} */
function markerAt (m, x, y) {
  return { type: 'marker', x, y, shape: m.shape, style: { ...defaultStyle(), dot: m.dot || 'L', clear: 0 } }
}

/**
 * Read a table typed or pasted by the user (comma, tab or full-width comma separated; first row is the header).
 * bar/line/pie: header "項目, 系列1, 系列2…", rows "名前, 値, 値…". scatter: rows "x, y" or "x, y, 系列の名前".
 * Returns { categories, series } or throws Error.
 * @param {string} text
 * @param {string} type
 * @returns {{ categories?: string[], series: { name: string, values: any[] }[] }}
 */
export function parseChartTable (text, type) {
  const rows = String(text).normalize('NFKC').split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => l.split(/\s*[,\t、]\s*/))
  if (!rows.length) throw new Error('表が空です')
  const isNum = (/** @type {string | undefined} */ v) => v !== '' && isFinite(+(/** @type {string} */ (v)))
  if (type === 'scatter') {
    const body = isNum(rows[0][0]) && isNum(rows[0][1]) ? rows : rows.slice(1)
    const by = new Map()
    for (const r of body) {
      if (!isNum(r[0]) || !isNum(r[1])) throw new Error(`「${r.join(', ')}」は x, y の数になっていません`)
      const k = r[2] || ''
      if (!by.has(k)) by.set(k, [])
      by.get(k).push([+r[0], +r[1]])
    }
    return { series: [...by.entries()].map(([name, values], i) => ({ name: name || `${SERIES_NAMES[i] || i + 1}系列`, values })) }
  }
  const header = rows[0].some((v, i) => i > 0 && !isNum(v)) || rows[0].length === 1 ? rows[0] : null
  const body = header ? rows.slice(1) : rows
  const width = Math.max(...body.map(r => r.length))
  if (width < 2) throw new Error('各行に「名前, 値」を書いてください')
  const categories = body.map(r => r[0])
  /** @type {{ name: string, values: number[] }[]} */
  const series = []
  for (let j = 1; j < width; j++) {
    const values = body.map(r => { if (!isNum(r[j])) throw new Error(`「${r[0]}」の ${j} 番目の値「${r[j] ?? ''}」が数ではありません`); return +r[j] })
    series.push({ name: header && header[j] ? header[j] : `${SERIES_NAMES[j - 1] || j}系列`, values })
  }
  return { categories, series }
}

/** Write chart data back as the table text that parseChartTable reads. @param {FullChartSpec} spec */
export function chartTableText (spec) {
  if (spec.type === 'scatter') return spec.series.flatMap(se => se.values.map(p => `${p[0]}, ${p[1]}${spec.series.length > 1 ? ', ' + se.name : ''}`)).join('\n')
  const head = ['項目', ...spec.series.map(se => se.name)].join(', ')
  return [head, ...spec.categories.map((c, i) => [c, ...spec.series.map(se => se.values[i])].join(', '))].join('\n')
}

/** A short signature of chart objects (ids left out): tells whether the shapes were changed by hand since. @param {any[]} objects */
export function chartSignature (objects) {
  // 文書に入れるときに足される既定の表現を先に足して、アプリ・スクリプトのどちらで作っても同じ値にする
  const txt = JSON.stringify(objects.map(o => { const c = { ...o, style: { ...defaultStyle(), ...(o.style || {}) } }; delete c.id; return c }), (k, v) => typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v)
  let h = 5381
  for (let i = 0; i < txt.length; i++) h = ((h * 33) ^ txt.charCodeAt(i)) >>> 0
  return h.toString(36) + ':' + objects.length
}
