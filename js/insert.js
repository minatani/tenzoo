// @ts-check
// 挿入メニューの計算：題・ページ番号（点字）、凡例、数直線、方位記号。
// ここは文書（state）に触らない。置く図形の形を返すだけで、置くのは app.js。
import { kanaToBraille, DEFAULT_BRAILLE_METRICS } from './braille.js'
import { EDL_UNIT_X, EDL_UNIT_Y } from './io/edl.js'
import { PAPERS, printArea, isLandscape, cellLineUnits } from './profiles.js'
import { DOT_MM, ROLES, applyRole } from './roles.js'
import { defaultStyle, MARKERS } from './model.js'
import { PATTERNS } from './patterns.js'
/** @import { Page, DocSettings, LooseShape, Style, Fill } from '../types/tenzoo.js' */
/** @typedef {{ kind: 'marker' | 'area' | 'line', key: string, what: string }} LegendKey */
/** @typedef {LegendKey & { count: number, sample: LooseShape }} LegendItem */

const r3 = (/** @type {number} */ v) => Math.round(v * 1000) / 1000
/** 点字の文のマス数（改行は数えない） */
export const brailleCells = (/** @type {unknown} */ text) => kanaToBraille(String(text)).cells.filter(c => c !== -1).length
/**
 * 点字の文の幅（mm）：1 マス目の 1 の点から、最後のマスの 4 の点まで
 * @param {unknown} text
 */
export function brailleWidth (text, m = DEFAULT_BRAILLE_METRICS) {
  const n = brailleCells(text)
  return n ? (n - 1) * m.cellPitch + m.dotPitchX : 0
}
/** 点字 1 行の点の高さ（1 の点から 3 の点まで、mm） */
export const BRAILLE_H = 2 * DEFAULT_BRAILLE_METRICS.dotPitchY
/** 文字と線の間（22 ドット ≒ 7.6mm。chart.js の G と同じ） */
export const LABEL_GAP = 22 * DOT_MM

/**
 * 点字のマス目（tools.js の snapCell と同じ定位置）と、点を打てる範囲に入るマス。
 * 点字用紙でなければ、用紙の端から 10mm 内側を範囲にする。
 * 返す値：cw（1 マスの幅）、lh（1 行の高さ）、col0・col1（範囲に入る最初と最後のマスの番号）、cols（1 行のマス数）、rows（1 ページの行数）、
 * x(c)・y(r)（c マス目・r 行目の 1 の点の位置。どちらも 0 から数える）
 * @param {Page} page
 * @param {DocSettings | undefined} settings
 */
export function cellGrid (page, settings) {
  const cw = 15 * EDL_UNIT_X; const lh = cellLineUnits(settings) * EDL_UNIT_Y
  const o = isLandscape(page) ? printArea(page) : { x: 0, y: 0 }
  const p = PAPERS[page && page.paper]
  const a = p && p.area ? printArea(page) : { x: 10, y: 10, w: page.width - 20, h: page.height - 20 }
  const dx = DEFAULT_BRAILLE_METRICS.dotPitchX
  const col0 = Math.ceil((a.x - o.x) / cw - 1e-9)
  const col1 = Math.floor((a.x + a.w - dx - o.x) / cw + 1e-9)
  const row0 = Math.max(0, Math.ceil((a.y - o.y - 8 * EDL_UNIT_Y) / lh - 1e-9))
  const row1 = Math.floor((a.y + a.h - 2 * DEFAULT_BRAILLE_METRICS.dotPitchY - o.y - 8 * EDL_UNIT_Y) / lh + 1e-9) // 3 の点まで範囲に入る最後の行
  return {
    cw, lh, col0, col1, cols: Math.max(0, col1 - col0 + 1), row0, rows: Math.max(0, row1 - row0 + 1), area: a,
    x: (/** @type {number} */ c) => r3(o.x + (col0 + c) * cw),
    y: (/** @type {number} */ r) => r3(o.y + (row0 + r) * lh + 8 * EDL_UNIT_Y)
  }
}

export const TITLE_ALIGNS = { center: '中央', heading: '7 マス目から（大見出し）', left: '左端から' }
/**
 * 題（点字）の位置：2 行目（1 行目はページ行）。中央・7 マス目から・左端。
 * 長くて 1 行に入らないときは、左端から置き、warning を返す。
 * @param {string} text
 * @param {Page} page
 * @param {DocSettings | undefined} settings
 */
export function titlePlacement (text, page, settings, align = 'center') {
  const g = cellGrid(page, settings)
  const n = brailleCells(text)
  let c = 0
  if (align === 'center') c = Math.max(0, Math.floor((g.cols - n) / 2))
  else if (align === 'heading') c = 6
  if (c + n > g.cols) c = Math.max(0, g.cols - n)
  const warning = n > g.cols ? `題が ${n} マスあり、1 行（${g.cols} マス）に入りません。短くしてください。` : ''
  return { x: g.x(c), y: g.y(1), col: c + 1, cells: n, cols: g.cols, warning }
}

/** ページ番号の点字の文（数符つきの数字。アラビア数字のまま） */
export const pageNumberText = (/** @type {number | string} */ n) => String(Math.max(1, Math.round(+n) || 1))
/**
 * ページ番号の位置：1 行目（ページ行）の右端。avoid（mm）だけ右端をあける（読む向きの矢印など）。
 * @param {number | string} n
 * @param {Page} page
 * @param {DocSettings | undefined} settings
 */
export function pageNumberPlacement (n, page, settings, avoid = 0) {
  const g = cellGrid(page, settings)
  const text = pageNumberText(n)
  const cells = brailleCells(text)
  const room = Math.floor((g.area.x + g.area.w - avoid - DEFAULT_BRAILLE_METRICS.dotPitchX - g.x(0)) / g.cw + 1e-9) + 1
  const c = Math.max(0, Math.min(g.cols, room) - cells)
  return { text, x: g.x(c), y: g.y(0), col: c + 1, cells }
}

// ---- 凡例
export const LEGEND_SAMPLE = { line: 15, area: 13 } // 線の見本の長さ・面の見本の大きさ（mm）。13mm より短いと何の線か分かりにくい
const OPEN_TYPES = new Set(['path', 'curve', 'arc', 'freehand', 'graph'])
const isOpenLine = (/** @type {LooseShape} */ o) => OPEN_TYPES.has(o.type) && !o.closed && o.tag !== 'readingArrow'
const hasFill = (/** @type {LooseShape} */ o) => o.style && o.style.fill && o.style.fill.pattern
const sizeName = (/** @type {string} */ d) => /** @type {Record<string, string>} */ ({ L: '大点', M: '中点', S: '小点' })[d] || d
const roleName = (/** @type {Style} */ st) => (st.role && ROLES[st.role] && ROLES[st.role].label) || ''

/**
 * 図形から、凡例の 1 項目（記号・面・線）の鍵と説明を作る。凡例にしない図形は null
 * @param {LooseShape} o
 * @returns {LegendKey | null}
 */
export function legendKeyOf (o) {
  const st = o.style || {}
  if (o.type === 'marker') {
    const name = o.shape === 'custom' ? (o.name || '点図記号') : ((MARKERS[o.shape] && MARKERS[o.shape].label) || o.shape)
    return { kind: 'marker', key: `m:${o.shape === 'custom' ? 'c:' + (o.name || '') : o.shape}:${st.dot || ''}`, what: `記号「${name}」（${sizeName(st.dot || 'M')}）` }
  }
  if (hasFill(o)) {
    const f = /** @type {Fill} */ (st.fill)
    const pat = (PATTERNS[/** @type {string} */ (f.pattern)] && PATTERNS[/** @type {string} */ (f.pattern)].label) || f.pattern
    return { kind: 'area', key: `f:${f.pattern}:${f.spacing}:${f.pitch}:${f.angle || 0}:${f.dot || ''}`, what: `面「${pat}」（${sizeName(f.dot || 'S')}・間隔 ${f.spacing}mm）` }
  }
  if (isOpenLine(o) && st.stroke !== false) {
    const kind = st.line === 'double' ? '二重線' : st.line === 'dashed' ? '破線' : st.line === 'dotted' ? '点線' : '実線'
    const role = roleName(st)
    return { kind: 'line', key: `l:${st.line || 'solid'}:${st.dot || ''}:${st.spacing}:${st.width || ''}`, what: `線「${role || kind}」（${sizeName(st.dot || 'M')}・間隔 ${st.spacing}mm）` }
  }
  return null
}

/**
 * 凡例の項目：objects に使われている記号・面・線を、初めて出てきた順に。
 * 同じ見た目は 1 つにまとめ、使っている数（count）と、見本に使う図形（sample）を持つ。
 * @param {LooseShape[]} objects
 * @returns {LegendItem[]}
 */
export function legendItems (objects) {
  /** @type {Map<string, LegendItem>} */
  const map = new Map()
  for (const o of objects) {
    const k = legendKeyOf(o)
    if (!k) continue
    const it = map.get(k.key)
    if (it) it.count++
    else map.set(k.key, { ...k, count: 1, sample: o })
  }
  const order = { marker: 0, area: 1, line: 2 }
  return [...map.values()].sort((a, b) => order[a.kind] - order[b.kind])
}

/**
 * 見本の図形を、(x, y) を左上にして作る。返す値：{ shape, w, h }
 * @param {{ kind: string, sample: LooseShape }} item
 * @param {number} x
 * @param {number} y
 */
export function legendSample (item, x, y) {
  const s = item.sample; const st = { ...(s.style || defaultStyle()) }
  if (item.kind === 'marker') {
    /** @type {Record<string, any>} */
    const m = { type: 'marker', x: 0, y: 0, shape: s.shape, style: st }
    if (s.shape === 'custom') { m.pts = (s.pts || []).map((/** @type {any[]} */ q) => q.slice()); m.name = s.name }
    const w = 8; return { shape: { ...m, x: r3(x + w / 2), y: r3(y + w / 2) }, w, h: w }
  }
  if (item.kind === 'area') {
    const a = LEGEND_SAMPLE.area
    return { shape: { type: 'rect', x: r3(x), y: r3(y), w: a, h: a, rot: 0, style: { ...st, arrow: 'none' } }, w: a, h: a }
  }
  const L = LEGEND_SAMPLE.line; const half = st.line === 'double' ? (+(/** @type {number} */ (st.width)) || 3) / 2 : 0
  const yy = r3(y + Math.max(half, 1))
  return { shape: { type: 'path', closed: false, points: [[r3(x), yy], [r3(x + L), yy]], style: { ...st, arrow: 'none' } }, w: L, h: 2 * Math.max(half, 1) }
}

/**
 * 凡例を作る：rows = [{ item, label }]（label が空の行は入れない）。(x, y) を左上に、1 行に見本 1 つと名前（点字）。
 * 見本の列の幅をそろえ、名前は見本から LABEL_GAP 離す。返す値：{ shapes, w, h, count }
 * @param {{ item: LegendItem, label: string }[]} rows
 * @param {number} x
 * @param {number} y
 */
export function buildLegend (rows, x, y, { title = 'はんれい', gap = 5 } = {}) {
  const use = rows.filter(r => r.label && String(r.label).trim())
  /** @type {object[]} */
  const shapes = []
  let top = y
  if (title) { shapes.push({ type: 'braille', x: r3(x), y: r3(top), text: title, dot: 'M', style: defaultStyle() }); top += BRAILLE_H + gap + 2 }
  const samples = use.map(r => legendSample(r.item, 0, 0))
  const colW = Math.max(0, ...samples.map(s => s.w))
  let w = title ? brailleWidth(title) : 0
  use.forEach((r, i) => {
    const rowH = Math.max(samples[i].h, BRAILLE_H)
    shapes.push(legendSample(r.item, x + (colW - samples[i].w) / 2, top + (rowH - samples[i].h) / 2).shape)
    const label = String(r.label).trim()
    const lx = x + colW + LABEL_GAP
    shapes.push({ type: 'braille', x: r3(lx), y: r3(top + (rowH - BRAILLE_H) / 2), text: label, dot: 'M', style: defaultStyle() })
    w = Math.max(w, colW + LABEL_GAP + brailleWidth(label))
    top += rowH + gap
  })
  return { shapes, w: r3(w), h: r3(top - gap - y), count: use.length }
}

// ---- 数直線
const fmt = (/** @type {number} */ v) => String(Math.round(v * 1e6) / 1e6)
/**
 * 数直線：from から to まで、step ごとの目盛り。長さ length（mm）。目盛りの数字（点字）は線の下。
 * labelEvery：何目盛りごとに数字を付けるか（1 なら全部）。arrows：'none' | 'end' | 'both'（線を少し延ばして矢印）。
 * 返す値：{ shapes, warnings, ticks（目盛りの値）, box }
 */
export function buildNumberLine ({ from = 0, to = 10, step = 1, length = 150, x = 20, y = 60, labelEvery = 1, arrows = 'end', roles = ROLES } = {}) {
  const warnings = []
  from = +from; to = +to; step = Math.abs(+step)
  if (!Number.isFinite(from) || !Number.isFinite(to) || !(to > from)) throw new Error('終わりの数は、始めの数より大きくしてください。')
  if (!(step > 0)) throw new Error('目盛りの幅は 0 より大きくしてください。')
  const n = Math.round((to - from) / step)
  if (Math.abs(from + n * step - to) > step * 1e-6) throw new Error('始めから終わりまでが、目盛りの幅で割り切れません。')
  if (n > 200) throw new Error(`目盛りが ${n + 1} 本になります。目盛りの幅を大きくしてください。`)
  const L = +length > 0 ? +length : 150
  const unit = L / n // 1 目盛りの長さ（mm）
  const axisSt = applyRole(defaultStyle(), 'outline2', roles)
  const ext = arrows === 'none' ? 0 : 8 // 矢印のぶん、線を延ばす
  const shapes = []
  const x0 = x; const x1 = x + L
  shapes.push({ type: 'path', closed: false, points: [[r3(x0 - (arrows === 'both' ? ext : 0)), r3(y)], [r3(x1 + ext), r3(y)]], style: { ...axisSt, arrow: arrows === 'none' ? 'none' : arrows === 'both' ? 'both' : 'end' } })
  const T = 3 // 目盛りの線の長さ（上下に、mm）
  const ticks = []
  const every = Math.max(1, Math.round(+labelEvery) || 1)
  const labelY = y + T + LABEL_GAP * 0.6
  let lastRight = -Infinity
  const close = [] // 左の数字と 1 マスあかない数字
  for (let i = 0; i <= n; i++) {
    const v = from + i * step; const tx = x0 + i * unit
    ticks.push(Math.round(v * 1e6) / 1e6)
    shapes.push({ type: 'path', closed: false, points: [[r3(tx), r3(y - T)], [r3(tx), r3(y + T)]], style: { ...axisSt, dot: 'M' } })
    if (i % every) continue
    const t = fmt(v); const w = brailleWidth(t)
    const lx = tx - w / 2
    if (lx < lastRight + DEFAULT_BRAILLE_METRICS.cellPitch - DEFAULT_BRAILLE_METRICS.dotPitchX) close.push(t)
    lastRight = lx + w
    shapes.push({ type: 'braille', x: r3(lx), y: r3(labelY), text: t, dot: 'M', style: defaultStyle() })
  }
  if (close.length) warnings.push(`目盛りの数字 ${close.length} 個（「${close[0]}」など）が、左の数字と 1 マスあいていません。数字を間引くか（何目盛りごと）、数直線を長くしてください。`)
  if (unit < 4) warnings.push(`目盛りの間が ${Math.round(unit * 10) / 10}mm で、指で数えにくい狭さです（4mm 以上に）。`)
  return { shapes, warnings, ticks, box: { x: x0, y: y - T, w: L + ext, h: labelY + BRAILLE_H - (y - T) } }
}

// ---- 方位記号（北を指す矢印と「きた」）
export const NORTH_LABELS = { きた: 'きた', n: 'N（英字）' }
/** 方位記号：(x, y) は矢印の根元。長さ length（mm）で上（北）を指し、矢じりの上に点字の名前を置く */
export function buildNorthArrow ({ x = 30, y = 60, length = 20, label = 'きた', roles = ROLES } = {}) {
  const st = { ...applyRole(defaultStyle(), 'arrowStrong', roles), arrow: 'end', arrowHead: 'solid' }
  const tip = y - length
  const text = label === 'n' ? 'N' : String(label || 'きた')
  const w = brailleWidth(text)
  const shapes = [
    { type: 'path', closed: false, points: [[r3(x), r3(y)], [r3(x), r3(tip)]], style: st },
    { type: 'braille', x: r3(x - w / 2), y: r3(tip - LABEL_GAP * 0.6 - BRAILLE_H), text, dot: 'M', style: defaultStyle() }
  ]
  return { shapes }
}
