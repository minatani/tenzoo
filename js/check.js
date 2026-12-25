// @ts-check
// 点図の検査：印刷・触読の前に、よくある問題を見つける
// 目安は navimap-assistant の検査に合わせる（点どうし 5 目盛り≒1.7mm 以上、60×60 目盛りに 60 点まで）
import { documentDots } from './raster.js'
import { bboxOf, defaultStyle, isDuplex, backObjectCount, outlineOf, isClosed, maskContains, MARKERS, brailleCells, brailleDots } from './model.js'
import { hiddenIds, memberIds } from './groups.js'
import { edlPaperOf, printArea, isLandscape, isSwellDoc, isThermoDoc } from './profiles.js'
import { EDL_UNIT_X, EDL_UNIT_Y } from './io/edl.js'
import { typeName } from './a11y.js'
import { objectDots, mergeNear, arrowTips } from './raster.js'
import { polylineLength, samplePolyline, pointInRings, bboxOfPoints } from './geometry.js'
import { documentInk, inkSamples, lineWidthOf, SWELL, objectInk } from './swell.js'
import { THERMO, thermoInk, heightOf, heightMap } from './thermo.js'
import { isDirectDoc, thermoName, PAPERS } from './profiles.js'
import { DOT_MM } from './roles.js'
import { guideAdvice, CHART_TYPES, GUIDES } from './chart.js'
/** @import { TzDocument, Layer, Shape, BrailleShape, MarkerShape, PlacedDot, Point, BBox } from '../types/tenzoo.js' */
/** @import { InkSample, Ink } from './swell.js' */

/**
 * @typedef {{ x: number, y: number, kind: string, x2?: number, y2?: number }} CheckMark 画面に出す印
 * @typedef {{ kind: string, count: number, text: string, [key: string]: any }} CheckItem 検査で見つけたこと
 * @typedef {Map<string | undefined, { o: Shape, layer: Layer }>} ObjectIndex
 * @typedef {(x: number, y: number, range: number, skip: (s: InkSample) => boolean | undefined) => InkSample[]} AroundFn
 */

// textGap*: distance between braille and lines, in dots (『まねて覚える点図入門』: 16–24, 22 as standard).
// Braille farther than textGapFar from every line is taken as a title or legend and not checked for distance.
export const CHECK = { minDist: 1.6, denseCell: 60, denseLimit: 60, brailleMargin: 1.5, textGapMin: 16, textGapMax: 24, textGapFar: 40, samePoint: 0.35, backGap: 2.4, lineMin: 13, areaMin: 13 }
// From Polly Edman, "Tactile Graphics" (AFB, 1992), written mainly for swell paper and single-elevation displays:
// Its 3 mm around symbols in textures and 6 mm between parallel lines are not checked: embossed dot lines are finer
// than swell-paper lines. Nor is its general 3 mm between all shapes: the primer 『まねて覚える点図入門』 puts tick
// dots 6 dots (about 2.1 mm) from an axis.
// lineMin: a line must be about 13 mm (1/2 in.) long before its kind (dashed, dotted, double) can be recognized.
// areaMin: an area narrower than 13 mm is hard to feel as an area (about 20 mm is often discernible, 51 mm easy).
// backGap: back-side dots keep this far (mm) from front dots (7 dots, as guide lines keep from data); a back dot
// embossed on a front dot flattens it, and turning the sheet over shifts the back a little.
const n1 = (/** @type {number} */ v) => (Math.round(v * 10) / 10).toString()

/** @typedef {typeof CHECK} CheckOptions */
/** @param {TzDocument} doc @param {Partial<CheckOptions>} [opts] */
export function checkDocument (doc, opts = {}) {
  const c = { ...CHECK, ...opts }
  if (isSwellDoc(doc)) return checkSwell(doc, c)
  if (isThermoDoc(doc)) return checkSwell(doc, c, true)
  const dots = documentDots(doc, { merge: false }).filter(d => d.side === 'front')
  /** @type {CheckItem[]} */
  const items = []
  // 1. 近すぎる点（別の図形どうし。同じ図形の中は意図した間隔とみなす）
  const cell = c.minDist
  const grid = new Map()
  /** @type {ObjectIndex} */
  const byId = new Map()
  for (const l of doc.layers) for (const o of l.objects) byId.set(o.id, { o, layer: l })
  let close = 0
  /** @type {string[]} */
  const where = []
  /** @type {CheckMark[]} */
  const marks = []
  /** @type {any[]} */
  const pairs = []
  // 同じ所（samePoint 以内）に、ある図形自身の点もあるか：線の端が重なる所では、その点はどちらの図形の点でもある
  const all = new Map()
  for (const d of dots) { const k = `${d.page || 1}|${Math.floor(d.x / cell)},${Math.floor(d.y / cell)}`; if (!all.has(k)) all.set(k, []); all.get(k).push(d) }
  /** @param {string} obj @param {PlacedDot} p */
  const ownDotAt = (obj, p) => {
    const pg = p.page || 1
    const gx = Math.floor(p.x / cell); const gy = Math.floor(p.y / cell)
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const f of all.get(`${pg}|${gx + a},${gy + b}`) || []) if (f.obj === obj && Math.hypot(f.x - p.x, f.y - p.y) <= c.samePoint) return true
    return false
  }
  for (const d of dots) {
    const pg = d.page || 1
    const gx = Math.floor(d.x / cell); const gy = Math.floor(d.y / cell)
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        for (const e of grid.get(`${pg}|${gx + a},${gy + b}`) || []) {
          const dd = Math.hypot(e.x - d.x, e.y - d.y)
          // ほぼ同じ所の同じ大きさの点（線の端どうしが重なる所など）は 1 点として打つので数えない
          if (e.obj !== d.obj && dd < c.minDist && !(dd <= c.samePoint && e.size === d.size) && !ownDotAt(d.obj, e) && !ownDotAt(e.obj, d)) {
            close++; marks.push({ x: d.x, y: d.y, kind: 'check' })
            const w = `x ${n1(d.x)} y ${n1(d.y)}`; if (where.length < 5 && !where.includes(w)) where.push(w)
            if (pairs.length < 100) pairs.push({ a: { obj: e.obj, x: e.x, y: e.y, size: e.size }, b: { obj: d.obj, x: d.x, y: d.y, size: d.size }, dist: Math.hypot(e.x - d.x, e.y - d.y) })
          }
        }
      }
    }
    const k = `${pg}|${gx},${gy}`
    if (!grid.has(k)) grid.set(k, [])
    grid.get(k).push(d)
  }
  if (close) items.push({ kind: 'close', count: close, pairs, text: `別の図形の点どうしが ${c.minDist}mm より近い所が ${close} か所あります（例：${where.join('、')}）。自動でまとめると必要な点まで消えることがあるので、1 か所ずつ見て、どちらかの点を消すのがおすすめです。書き出しの「近すぎる点をまとめる」でもまとめられます。` })
  // 2. 点が密集している所
  const cw = c.denseCell * EDL_UNIT_X; const ch = c.denseCell * EDL_UNIT_Y
  const dense = new Map()
  // 面の用途（領域記号）の面は、もともと点を詰めた表現なので数えない
  const areaRole = (/** @type {string} */ id) => { const f = byId.get(id); return !!(f && f.o.style && f.o.style.fill && f.o.style.fill.role) }
  for (const d of dots) { if (areaRole(d.obj)) continue; const k = `${d.page || 1}|${Math.floor(d.x / cw)},${Math.floor(d.y / ch)}`; dense.set(k, (dense.get(k) || 0) + 1) }
  const many = [...dense.entries()].filter(([, v]) => v > c.denseLimit)
  if (many.length) {
    items.push({ kind: 'dense', count: many.length, text: `点が密集している所が ${many.length} か所あります（約 ${n1(cw)}×${n1(ch)}mm に ${c.denseLimit} 点より多い）：` + many.slice(0, 4).map(([k, v]) => { const [i, j] = k.split('|')[1].split(',').map(Number); return `x ${n1(i * cw)}～${n1((i + 1) * cw)} y ${n1(j * ch)}～${n1((j + 1) * ch)} に ${v} 点` }).join('、') + '。点の間隔を広げると触りやすくなります。' })
  }
  // 3. ESA721 で打てない所の点
  if (doc.profile === 'esa721') {
    const p = edlPaperOf(doc.page)
    const a = printArea(doc.page) // 横置きなら、回した範囲
    const ex = EDL_UNIT_X / 2; const ey = EDL_UNIT_Y / 2
    const out = dots.filter(d => d.x < a.x - ex || d.y < a.y - ey || d.x > a.x + a.w + ex || d.y > a.y + a.h + ey)
    for (const d of out) marks.push({ x: d.x, y: d.y, kind: 'check' })
    if (out.length) items.push({ kind: 'outside', count: out.length, text: `点字用紙 ${p.name}${isLandscape(doc.page) ? '（横置き）' : ''}の点を打てる範囲（${isLandscape(doc.page) ? `横 ${p.area.y}、縦 ${p.area.x}` : `横 ${p.area.x}、縦 ${p.area.y}`} 目盛り）の外に点が ${out.length} 個あります。エーデル形式などに書き出すと省かれます。` })
  }
  // 4. 点字に重なる・近すぎる点
  // 5. 点字と線の間（16〜24 ドット）：近すぎると読み取りにくく、離れすぎるとどの図形の説明か分かりにくい
  const hidden = hiddenIds(doc)
  const isLine = (/** @type {PlacedDot} */ d) => { const f = byId.get(d.obj); return f && f.o.type !== 'braille' }
  const lineGrid = new Map(); const LC = 5 // mm
  for (const d of dots) if (isLine(d)) { const k = `${d.page || 1}|${Math.floor(d.x / LC)},${Math.floor(d.y / LC)}`; if (!lineGrid.has(k)) lineGrid.set(k, []); lineGrid.get(k).push(d) }
  const far = c.textGapFar * DOT_MM
  /** @param {PlacedDot} p @param {number} pg */
  const nearestLine = (p, pg) => {
    /** @type {any} */
    let best = null; let bd = far
    const r = Math.ceil(far / LC); const gx = Math.floor(p.x / LC); const gy = Math.floor(p.y / LC)
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (const e of lineGrid.get(`${pg}|${gx + a},${gy + b}`) || []) { const dd = Math.hypot(e.x - p.x, e.y - p.y); if (dd < bd) { bd = dd; best = e } }
    return best && { dot: best, dist: bd }
  }
  for (const l of doc.layers) {
    if (!l.visible || l.side === 'back') continue
    const pg = l.page || 1
    for (const o of l.objects) {
      if (o.type !== 'braille' || hidden.has(o.id)) continue
      const b = bboxOf(o, doc)
      if (!b) continue
      const m = c.brailleMargin
      const label = `点字「${(o.text || '').replace(/\n/g, ' ')}」（x ${n1(b.minX)} y ${n1(b.minY)}）`
      const hit = dots.filter(d => d.obj !== o.id && (d.page || 1) === pg && d.x >= b.minX - m && d.x <= b.maxX + m && d.y >= b.minY - m && d.y <= b.maxY + m)
      for (const d of hit) marks.push({ x: d.x, y: d.y, kind: 'check' })
      if (hit.length) { items.push({ kind: 'braille', count: hit.length, at: { x: hit[0].x, y: hit[0].y }, obj: o.id, text: `${label}のすぐ近くに、ほかの図形の点が ${hit.length} 個あります。点字が読みにくくなります。点字の「周りの点を消す余白」を使うか、位置をずらしてください。` }); continue }
      if (o.checkSpacing === false) continue
      /** @type {any} */
      let near = null
      for (const p of dots) { if (p.obj !== o.id || (p.page || 1) !== pg) continue; const q = nearestLine(p, pg); if (q && (!near || q.dist < near.dist)) near = { from: p, ...q } }
      if (!near) continue
      const nd = near.dist / DOT_MM
      const mark = { x: near.from.x, y: near.from.y, x2: near.dot.x, y2: near.dot.y, kind: 'link' }
      const what = byId.get(near.dot.obj) ? typeName(/** @type {{ o: Shape }} */ (byId.get(near.dot.obj)).o) : '線'
      if (nd < c.textGapMin) {
        marks.push(mark)
        items.push({ kind: 'textgap', count: 1, at: { x: near.from.x, y: near.from.y }, mark, obj: o.id, text: `${label}と${what}の間が約 ${Math.round(nd)} ドット（${n1(near.dist)}mm）で、近すぎます。${c.textGapMin}〜${c.textGapMax} ドット（約 ${n1(c.textGapMin * DOT_MM)}〜${n1(c.textGapMax * DOT_MM)}mm）あけると読み取りやすくなります。` })
      } else if (nd > c.textGapMax) {
        marks.push(mark)
        items.push({ kind: 'textgapFar', count: 1, at: { x: near.from.x, y: near.from.y }, mark, obj: o.id, text: `${label}と、いちばん近い${what}の間が約 ${Math.round(nd)} ドット（${n1(near.dist)}mm）あります。その図形の説明なら、${c.textGapMax} ドット以内に寄せると対応が分かりやすくなります（題・凡例なら、点字の設定で検査から外せます）。` })
      }
    }
  }
  // 6. グラフの方眼・補助線が、グラフの種類に合わない（散布図の格子点方眼など）
  for (const g of doc.groups || []) {
    if (!g.chart || g.hidden) continue
    const a = guideAdvice(g.chart.type, g.chart.guide)
    if (a.level === 'warn') items.push({ kind: 'chartGuide', count: 1, group: g.id, text: `グラフ「${g.name}」（${CHART_TYPES[/** @type {string} */ (g.chart.type)] || g.chart.type}、${GUIDES[/** @type {string} */ (g.chart.guide)] || g.chart.guide}）：${a.text}「グラフを編集」で方眼・補助線を変えられます。` })
  }
  // 7. 記号どうしが近い
  const markers = /** @type {{ o: MarkerShape, page: number }[]} */ (doc.layers.filter(l => l.visible && l.side !== 'back').flatMap(l => l.objects.filter(o => o.type === 'marker' && !hidden.has(o.id)).map(o => ({ o, page: l.page || 1 }))))
  for (let i = 0; i < markers.length; i++) {
    for (let j = i + 1; j < markers.length; j++) {
      if (markers[i].page === markers[j].page && Math.hypot(markers[i].o.x - markers[j].o.x, markers[i].o.y - markers[j].o.y) < 6) items.push({ kind: 'marker', count: 1, text: `${typeName(markers[i].o)}（x ${n1(markers[i].o.x)} y ${n1(markers[i].o.y)}）と ${typeName(markers[j].o)} が近すぎます（6mm 未満）。` })
    }
  }
  // 9〜11. Edman『Tactile Graphics』の目安（短い破線・点線、小さな面、矢印の先）
  edmanChecks(doc, dots, byId, hidden, c, items, marks)
  banaChecks(doc, hidden, 'dots', items)
  roundTableChecks(doc, hidden, items)
  // 8. 裏点（両面印刷）
  if (!isDuplex(doc) && backObjectCount(doc)) items.push({ kind: 'backOff', count: backObjectCount(doc), text: `裏の面のレイヤに図形が ${backObjectCount(doc)} 個ありますが、裏点使用モードでないので書き出しません。「用紙」の設定で裏点使用モードにするか、表のレイヤに移してください。` })
  if (isDuplex(doc)) {
    const back = documentDots(doc, { merge: false }).filter(d => d.side === 'back')
    const g2 = new Map(); const gc = c.backGap
    for (const d of dots) { const k = `${d.page || 1}|${Math.floor(d.x / gc)},${Math.floor(d.y / gc)}`; if (!g2.has(k)) g2.set(k, []); g2.get(k).push(d) }
    let near = 0; const w2 = []
    for (const d of back) {
      const pg = d.page || 1
      const gx = Math.floor(d.x / gc); const gy = Math.floor(d.y / gc)
      let hit = false
      for (let a = -1; a <= 1 && !hit; a++) for (let b = -1; b <= 1 && !hit; b++) for (const f of g2.get(`${pg}|${gx + a},${gy + b}`) || []) if (Math.hypot(f.x - d.x, f.y - d.y) < gc) { hit = true; break }
      if (hit) { near++; marks.push({ x: d.x, y: d.y, kind: 'check' }); const w = `x ${n1(d.x)} y ${n1(d.y)}`; if (w2.length < 5) w2.push(w) }
    }
    if (near) items.push({ kind: 'backNear', count: near, text: `裏の点が、表の点から ${gc}mm より近い所が ${near} か所あります（例：${w2.join('、')}）。裏から打つと表の点をつぶしたり、紙を差し直したときのずれで重なったりします（『まねて覚える点図入門』：重なり打点のないように）。裏の点を表の点から離してください。` })
    const bb = doc.layers.filter(l => l.side === 'back' && l.visible).flatMap(l => l.objects).filter(o => o.type === 'braille' && !hidden.has(o.id))
    const ff = doc.layers.filter(l => l.side !== 'back' && l.visible).flatMap(l => l.objects).filter(o => !hidden.has(o.id) && o.style && o.style.fill && o.style.fill.role === 'backDots')
    if (ff.length) items.push({ kind: 'backFillFront', count: ff.length, text: `面の用途「裏の大点の面」の図形が、表のレイヤに ${ff.length} 個あります。この面は裏から打ってへこみにするためのものです。裏のレイヤに移してください。` })
    if (bb.length) items.push({ kind: 'backBraille', count: bb.length, text: `裏の面に点字が ${bb.length} 個あります。裏から打った点字は、表から触るとへこみで、左右も逆になり読めません。点字は表のレイヤに置いてください。` })
  }
  const summary = items.length ? `点図の検査：点 ${dots.length} 個。気になる所が ${items.length} 件あります。` : `点図の検査：点 ${dots.length} 個。問題は見つかりませんでした。`
  return { summary, items, dots: dots.length, marks }
}

/**
 * 点字のマスの外形（mm）：点のないマスの位置（空いた点の位置）も含めた、すべてのマスの範囲。
 * Round Table『Guidelines for Producing Accessible Graphics』（2022）：点字の周りの 3mm は、空いた点の位置も含めたマスの周りにとる
 */
/** @param {BrailleShape} o @param {TzDocument} doc */
export function brailleCellBox (o, doc) {
  const cells = brailleCells(o)
  if (!cells.some(c => c > 0)) return bboxOf(o, doc)
  const full = { ...o, text: '', cells: cells.map(c => c > 0 ? 63 : c) }
  const pts = brailleDots(full, doc && doc.settings.braille)
  return pts.length ? bboxOfPoints(pts) : bboxOf(o, doc)
}

// Round Table『Guidelines for Producing Accessible Graphics』（2022）の目安
export const ROUND_TABLE = {
  textShare: 0.2, // 文字（点字）がページのおよそ 20% を超えるなら、文は前の向かいのページに置くほうがよい
  dotMin: 0.5, dotMax: 2 // 点線・丸の並びの点は、直径 2mm より大きいか 0.5mm より小さくして、点字と取り違えないように
}
const RT_REF = 'Round Table『Guidelines for Producing Accessible Graphics』（2022）'
// 点線の点の間隔がこれより狭いと、点字の点の並び（約 2.3〜2.5mm 間隔）に近い（tenzoo の目安）
const DOTTED_NEAR_BRAILLE = 3.5

/** Round Table の目安による検査（どの描き方にも共通）：点字がページに占める割合 */
/** @param {TzDocument} doc @param {Set<string>} hidden @param {CheckItem[]} items */
function roundTableChecks (doc, hidden, items) {
  const byPage = new Map()
  for (const l of doc.layers) {
    if (!l.visible || l.side === 'back') continue
    for (const o of l.objects) {
      if (hidden.has(o.id) || o.type !== 'braille') continue
      const b = brailleCellBox(o, doc)
      if (!b) continue
      const p = l.page || 1
      byPage.set(p, (byPage.get(p) || 0) + (b.maxX - b.minX) * (b.maxY - b.minY))
    }
  }
  const area = doc.page.width * doc.page.height
  for (const [p, a] of byPage) {
    const r = a / area
    if (r > ROUND_TABLE.textShare) items.push({ kind: 'textShare', count: 1, text: `${byPage.size > 1 ? `${p} ページでは、` : ''}点字がページの約 ${Math.round(r * 100)}% を占めています。${RT_REF} は、文字がページのおよそ ${Math.round(ROUND_TABLE.textShare * 100)}% を超えるときは、文（題・説明・凡例など）を図の前の向かいのページに置くほうがよいとしています。図の中の点字は、短いラベルや略号にしてください。` })
  }
}

// BANA『Guidelines and Standards for Tactile Graphics』（Braille Authority of North America、2022）の目安。
// 点図・立体コピー・サーモフォームの原型のどれにも使う。節の番号を文に書く
export const BANA = {
  maxKinds: 5, // §3.2.2 1 つの図の、面の模様・線の種類・記号の種類は、それぞれ 5 つまで（多いときは記号と凡例）
  sizeStep: 1.25, // §8.6.5 同じ形の記号の大きさは 25〜30% 以上変えないと、大きさの違いが分からない
  symbolMin: 6, // §3.4.3.11 形の違う記号を見分けるには、記号の大きさ 1/4 インチ（6mm）以上
  barMin: 10, barMax: 25, // §6.6.6.7 棒グラフの棒の幅は 3/8 インチ（10mm）〜1 インチ（25mm）
  gridMin: 10 // §3.4.3.9・§6.6.1.1 方眼の線の間は 3/8 インチ（10mm）以上（狭いと面の模様に感じる）
}
const BANA_REF = 'BANA『Guidelines and Standards for Tactile Graphics』（2022）'

/**
 * BANA の目安による検査（どの描き方にも共通）。
 * mode：'dots'（点図）| 'swell'（立体コピー）| 'thermo'（サーモフォームの原型）
 */
/** @param {TzDocument} doc @param {Set<string>} hidden @param {string} mode @param {CheckItem[]} items */
function banaChecks (doc, hidden, mode, items) {
  const byPage = new Map()
  for (const l of doc.layers) {
    if (!l.visible || l.side === 'back') continue
    const p = l.page || 1
    if (!byPage.has(p)) byPage.set(p, [])
    for (const o of l.objects) if (!hidden.has(o.id)) byPage.get(p).push(o)
  }
  const pages = byPage.size > 1
  const r2 = (/** @type {number} */ v) => Math.round(v * 100) / 100
  for (const [page, os] of byPage) {
    const where = pages ? `${page} ページに、` : ''
    // 1. 種類が多すぎる（§3.2.2）
    const areas = new Set(); const lines = new Set(); const points = new Set()
    for (const o of os) {
      const st = o.style || {}
      if (o.type === 'marker') { points.add(Array.isArray(o.pts) ? 'pts:' + JSON.stringify(o.pts) : (o.shape || 'star')); continue }
      if (['braille', 'dots', 'mask'].includes(o.type)) continue
      if (st.fill && isClosed(o)) {
        const f = st.fill
        areas.add(f.role || [f.pattern, f.spacing, f.dot, f.lineWidth, mode === 'thermo' ? heightOf(o, 'fill') : ''].join('|'))
      }
      if (st.stroke !== false && st.dot !== 'A') {
        lines.add(mode === 'dots' ? [st.line || 'solid', st.dot || 'M', r2(+st.spacing || 2)].join('|') : [st.line || 'solid', r2(lineWidthOf(st)), mode === 'thermo' ? heightOf(o, 'line') : ''].join('|'))
      }
    }
    /** @type {Array<[Set<string>, string, string]>} */
    const kinds = [[areas, '面の表現（模様）', '似た面をまとめる'], [lines, '線の表し方（種類・太さ）', '似た線をまとめる'], [points, '記号の形', '同じ形にまとめる']]
    for (const [set, what, alt] of kinds) {
      if (set.size > BANA.maxKinds) items.push({ kind: 'variety', count: set.size, text: `${where}${what}が ${set.size} 種類あります。${BANA_REF} は、1 つの図の面の模様・線の種類・記号の種類を、それぞれ ${BANA.maxKinds} つまでにすることを勧めています（§3.2.2）。${alt}か、図を分けるか、文字の記号（点字の略号）と凡例を使ってください。` })
    }
    // 2. 大きさの差が小さい同じ形の記号（§8.6.5）
    const scales = new Map() // 形 → 大きさの集合
    for (const o of os) {
      if (o.type !== 'marker' || Array.isArray(o.pts) || o.shape === 'dot') continue
      const k = o.shape || 'star'
      if (!scales.has(k)) scales.set(k, new Map())
      const s = r2(o.scale || 1); const m = scales.get(k); m.set(s, (m.get(s) || 0) + 1)
    }
    for (const [shape, m] of scales) {
      const ss = [...m.keys()].sort((a, b) => a - b)
      for (let i = 1; i < ss.length; i++) {
        if (ss[i] / ss[i - 1] < BANA.sizeStep - 1e-6) items.push({ kind: 'symbolSize', count: m.get(ss[i - 1]) + m.get(ss[i]), text: `${where}「${(MARKERS[shape] || {}).label || shape}」の記号に、大きさ ${ss[i - 1]} 倍と ${ss[i]} 倍があります。差が ${Math.round((ss[i] / ss[i - 1] - 1) * 100)}% しかなく、触って大きさの違いが分かりにくくなります。${BANA_REF} は、同じ形の記号の大きさを 25〜30% 以上変えることを勧めています（§8.6.5）。同じ大きさにそろえるか、もっと大きく変えてください。` })
      }
    }
  }
}

// 図形の名前と位置（検査の文）
/** @param {Shape} o @param {number} x @param {number} y */
const nameAt = (o, x, y) => `${typeName(o)}（x ${n1(x)} y ${n1(y)}）`

/**
 * @param {TzDocument} doc @param {PlacedDot[]} dots @param {ObjectIndex} byId @param {Set<string>} hidden
 * @param {CheckOptions} c @param {CheckItem[]} items @param {CheckMark[]} marks
 */
function edmanChecks (doc, dots, byId, hidden, c, items, marks) {
  /** @type {Shape[]} */
  const front = []
  for (const l of doc.layers) if (l.visible && l.side !== 'back') for (const o of l.objects) if (!hidden.has(o.id)) front.push(o)
  // グラフ（ウィザード・barChart など）の中は、グラフの決まり（補助線とデータの間 7 ドットなど）で作るので比べない
  /** @type {Map<string | undefined, string>} */
  const chartOf = new Map()
  for (const g of doc.groups || []) if (g.chart && !g.hidden) for (const id of memberIds(doc, g)) chartOf.set(id, g.id)
  /** @param {string | undefined} a @param {string | undefined} b */
  const sameChart = (a, b) => chartOf.has(a) && chartOf.get(a) === chartOf.get(b)
  for (const o of front) shortLineAndSmallArea(o, doc, c, chartOf, items)
  // 11. 矢印の先が、ほかの図形に付いている：矢じりと指す先が溶け合い、矢印の形が分からない
  {
    const g = c.minDist; const grid = new Map()
    for (const d of dots) { const k = `${d.page || 1}|${Math.floor(d.x / g)},${Math.floor(d.y / g)}`; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(d) }
    for (const o of front) {
      const f = byId.get(o.id)
      const pg = f ? (f.layer.page || 1) : 1
      for (const t of arrowTips(o)) {
        const gx = Math.floor(t[0] / g); const gy = Math.floor(t[1] / g)
        /** @type {{ e: any, d: number } | null} */
        let hit = null
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const e of grid.get(`${pg}|${gx + a},${gy + b}`) || []) {
          if (e.obj === o.id || sameChart(e.obj, o.id)) continue
          const dd = Math.hypot(e.x - t[0], e.y - t[1])
          if (dd < g && (!hit || dd < hit.d)) hit = { e, d: dd }
        }
        if (!hit) continue
        const B = byId.get(hit.e.obj)
        marks.push({ x: t[0], y: t[1], kind: 'check' })
        items.push({ kind: 'arrowTip', count: 1, at: { x: t[0], y: t[1] }, obj: o.id, text: `${nameAt(o, t[0], t[1])}の矢印の先が、${B ? typeName(B.o) : '図形'}に付いています。矢じりと指す先の図形が溶け合うと、矢印の形が分かりにくくなります。少しあけてください（Edman『Tactile Graphics』）。` })
      }
    }
  }
}

/** @type {Record<string, string>} */
const LINE_KINDS = { dash2: '破線', dash3: '破線', dash4: '破線', dashed: '破線', dotted: '点線', double: '二重線' }
/** @param {Shape} o @param {TzDocument} doc @param {CheckOptions} c @param {Map<string | undefined, string>} chartOf @param {CheckItem[]} items */
function shortLineAndSmallArea (o, doc, c, chartOf, items) {
  const st = o.style || {}
  // 9. 短い破線・点線・二重線：線の種類が分からない
  if (!isClosed(o) && LINE_KINDS[/** @type {string} */ (st.line)] && st.stroke !== false && !chartOf.has(o.id) && !['braille', 'marker', 'dots'].includes(o.type)) {
    const { paths } = outlineOf(o)
    const len = paths.reduce((s, p) => s + polylineLength(p), 0)
    if (len > 0 && len < c.lineMin) {
      const p = paths[0][0]
      items.push({ kind: 'shortLine', count: 1, at: { x: p[0], y: p[1] }, obj: o.id, text: `${nameAt(o, p[0], p[1])}は${LINE_KINDS[/** @type {string} */ (st.line)]}ですが、長さが ${n1(len)}mm しかありません。${c.lineMin}mm より短いと、実線との違いが分かりにくくなります（Edman『Tactile Graphics』：凡例の線の見本も 13mm 以上）。` })
    }
  }
  // 10. 小さな面：面として触り分けにくい
  if (isClosed(o) && st.fill && !chartOf.has(o.id)) {
    const b = bboxOf(o, doc)
    if (b) {
      const w = b.maxX - b.minX; const hh = b.maxY - b.minY
      if (Math.min(w, hh) < c.areaMin) items.push({ kind: 'smallArea', count: 1, at: { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 }, obj: o.id, text: `${nameAt(o, b.minX, b.minY)}の面は ${n1(w)}×${n1(hh)}mm で、${c.areaMin}mm より細い所があります。小さな面は、面の表現（模様）が分かりにくくなります（Edman『Tactile Graphics』：13mm 未満は難しく、20mm ほどでたいてい分かる。凡例の面の見本も 13×13mm 以上）。大きくするか、記号にしてください。` })
    }
  }
}

/**
 * The object o without its dot nearest to (x, y) (within tol mm). Shapes become a dots object
 * (as the eraser does). Returns { object } (null when no dot is left), or null when there is no such dot.
 */
/** @param {Shape} o @param {TzDocument} doc @param {number} x @param {number} y @param {number} [tol] */
export function withoutDot (o, doc, x, y, tol = 0.8) {
  /** @type {any[][]} */
  const pts = o.type === 'dots' ? o.points.map(p => [p[0], p[1], p[2]]) : objectDots(o, doc).map(d => [d.x, d.y, d.size])
  let bi = -1; let bd = tol
  pts.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d <= bd) { bd = d; bi = i } })
  if (bi < 0) return null
  pts.splice(bi, 1)
  if (!pts.length) return { object: null }
  return { object: o.type === 'dots' ? { ...o, points: pts } : { id: o.id, type: 'dots', points: pts, style: { ...defaultStyle(), dot: (o.style && o.style.dot) || 'M' } } }
}

/**
 * How many dots exporting would merge: the count before minus after merging close dots.
 * Dots of the same size at almost the same place (within CHECK.samePoint) are counted as one.
 */
/** @param {TzDocument} doc @param {Record<string, any>} [opts] */
export function mergeCount (doc, opts = {}) {
  const all = documentDots(doc, { ...opts, merge: false })
  const groups = new Map()
  for (const d of all) {
    const k = `${d.page || 1}\0${d.side}`
    if (!groups.has(k)) groups.set(k, [])
    groups.get(k).push(d)
  }
  let same = 0
  for (const ds of groups.values()) same += mergeNear(ds, CHECK.samePoint).length
  return Math.max(0, same - documentDots(doc, { ...opts, merge: true }).length)
}

// ---- 立体コピーの描画モード（立体コピー用紙）の検査
// 点の検査（近すぎる点・密集・打てる範囲）の代わりに、Edman『Tactile Graphics』の目安で、黒い線・面（インク）を調べる。
// 立体コピーの線は点図の点の線より太く、面もはっきりするので、点図では外した 3mm・6mm の目安もここでは使う。
// 立体コピーの検査。thermo なら、サーモフォームの原型の検査（立体コピーの目安に、高さの目安を加える）
/** @param {TzDocument} doc @param {CheckOptions} c @param {boolean} [thermo] */
function checkSwell (doc, c, thermo = false) {
  const label = thermo ? thermoName(doc) : '立体コピー'
  /** @type {CheckItem[]} */
  const items = []
  /** @type {CheckMark[]} */
  const marks = []
  const hidden = hiddenIds(doc)
  /** @type {ObjectIndex} */
  const byId = new Map()
  for (const l of doc.layers) for (const o of l.objects) byId.set(o.id, { o, layer: l })
  /** @type {Shape[]} */
  const front = []
  for (const l of doc.layers) if (l.visible && l.side !== 'back') for (const o of l.objects) if (!hidden.has(o.id)) front.push(o)
  const pageOf = (/** @type {string | undefined} */ id) => { const f = byId.get(id); return f ? (f.layer.page || 1) : 1 }
  /** @type {Map<string | undefined, string>} */
  const chartOf = new Map()
  for (const g of doc.groups || []) if (g.chart && !g.hidden) for (const id of memberIds(doc, g)) chartOf.set(id, g.id)
  /** @param {string | undefined} a @param {string | undefined} b */
  const sameChart = (a, b) => chartOf.has(a) && chartOf.get(a) === chartOf.get(b)
  const MAXN = 10
  const T = SWELL.clearance
  const samples = inkSamples(thermo ? thermoInk(doc) : documentInk(doc))
  const G = 4
  const grid = new Map()
  for (const s of samples) { const k = Math.floor(s.x / G) + ',' + Math.floor(s.y / G); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s) }
  // (x, y) から range mm 以内の、ほかの図形のインクの縁の点
  /** @type {AroundFn} */
  const around = (x, y, range, skip) => {
    /** @type {InkSample[]} */
    const out = []; const r = Math.ceil(range / G); const gx = Math.floor(x / G); const gy = Math.floor(y / G)
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (const s of grid.get((gx + a) + ',' + (gy + b)) || []) if (!skip(s)) out.push(s)
    return out
  }
  const lineObj = (/** @type {Shape} */ o) => !['braille', 'marker', 'dots', 'mask'].includes(o.type) && (o.style || {}).stroke !== false && (o.style || {}).dot !== 'A'

  for (const o of front) shortLineAndSmallArea(o, doc, c, chartOf, items)

  // 1. 太さの差が小さい線：25% 未満の差は触り分けにくい
  {
    const byW = new Map()
    for (const o of front) if (lineObj(o)) { const w = Math.round(lineWidthOf(o.style || {}) * 100) / 100; byW.set(w, (byW.get(w) || 0) + 1) }
    const ws = [...byW.keys()].sort((a, b) => a - b)
    for (let i = 1; i < ws.length; i++) {
      const r = ws[i] / ws[i - 1]
      if (r < SWELL.widthRatio) items.push({ kind: 'lineWidth', count: byW.get(ws[i - 1]) + byW.get(ws[i]), text: `太さ ${ws[i - 1]}mm の線（${byW.get(ws[i - 1])} 本）と ${ws[i]}mm の線（${byW.get(ws[i])} 本）は、太さの差が ${Math.round((r - 1) * 100)}% しかありません。触って見分けるには、太さを 25% 以上変えます（Edman『Tactile Graphics』）。同じ太さにそろえるか、「線の太さ」の 4 つから選んでください。` })
    }
  }
  // 2. 小さな記号：1 辺 5.1mm より小さい記号は形が分かりにくい（Edman）。同じページに形の違う記号があるときは、
  //    見分けるために 6mm 以上（BANA §3.4.3.11）
  const shapesOn = new Map() // ページ → 記号の形の集合
  for (const o of front) if (o.type === 'marker' && !Array.isArray(o.pts) && o.shape !== 'dot' && o.shape !== 'spot') { const p = pageOf(o.id); if (!shapesOn.has(p)) shapesOn.set(p, new Set()); shapesOn.get(p).add(o.shape || 'star') }
  for (const o of front) {
    if (o.type !== 'marker' || Array.isArray(o.pts) || o.shape === 'dot' || o.shape === 'spot') continue
    const s = inkSamples(objectInk(o, doc))
    if (!s.length) continue
    const b = { minX: Math.min(...s.map(p => p.x - p.r)), maxX: Math.max(...s.map(p => p.x + p.r)), minY: Math.min(...s.map(p => p.y - p.r)), maxY: Math.max(...s.map(p => p.y + p.r)) }
    const side = Math.min(b.maxX - b.minX, b.maxY - b.minY)
    const several = shapesOn.get(pageOf(o.id)).size > 1
    if (several && side >= SWELL.minSymbol - 0.05 && side < BANA.symbolMin - 0.05) { items.push({ kind: 'smallSymbol', count: 1, at: { x: o.x, y: o.y }, obj: o.id, text: `${nameAt(o, o.x, o.y)}は ${n1(b.maxX - b.minX)}×${n1(b.maxY - b.minY)}mm です。このページには形の違う記号が ${shapesOn.get(pageOf(o.id)).size} 種類あります。${BANA_REF} は、形の違う記号を見分けるには、記号を ${BANA.symbolMin}mm（1/4 インチ）以上にすることを勧めています（§3.4.3.11）。記号の「大きさ」を上げてください。` }); continue }
    if (side < SWELL.minSymbol - 0.05) items.push({ kind: 'smallSymbol', count: 1, at: { x: o.x, y: o.y }, obj: o.id, text: `${nameAt(o, o.x, o.y)}は ${n1(b.maxX - b.minX)}×${n1(b.maxY - b.minY)}mm です。記号は 1 辺 ${SWELL.minSymbol}mm 以上あると形が分かりやすくなります（Edman『Tactile Graphics』）。記号の「大きさ」を上げてください。` })
  }
  // 3. 模様の面の中の記号・点字・矢印の先：周りを 3mm あける（模様にまぎれて見失いやすい）
  {
    let n = 0
    const areas = front.filter(o => isClosed(o) && o.style && o.style.fill && !['solid', 'dense'].includes(/** @type {string} */ (o.style.fill.pattern)))
    // 原型モードでは矢印の先は除く（線の余白は使わない。線は面より高くして見分ける）
    const pointy = front.filter(o => o.type === 'marker' || o.type === 'braille' || (!thermo && arrowTips(o).length))
    for (const B of pointy) {
      const pts = B.type === 'marker' || B.type === 'braille' ? inkSamples(objectInk(B, doc)).map(p => [p.x, p.y, p.r]) : arrowTips(B).map(t => [t[0], t[1], lineWidthOf(B.style || {}) / 2])
      const clear = +(/** @type {number} */ (B.style && B.style.clear)) || 0
      for (const A of areas) {
        if (A.id === B.id || sameChart(A.id, B.id) || pageOf(A.id) !== pageOf(B.id)) continue
        const { paths } = outlineOf(A)
        const inside = A.type === 'mask' ? (/** @type {Point} */ p) => maskContains(A, p) : (/** @type {Point} */ p) => pointInRings(p, paths)
        if (!pts.some(p => inside(p))) continue
        /** @type {{ d: number, p: number[], e: any } | null} */
        let best = null
        for (const p of pts) for (const e of around(p[0], p[1], T + 2, s => s.obj !== A.id || s.part !== 'fill')) {
          const d = Math.max(0, Math.hypot(e.x - p[0], e.y - p[1]) - e.r - p[2])
          if (!best || d < best.d) best = { d, p, e }
        }
        if (!best || Math.max(best.d, clear) >= T - 0.05) continue
        if (++n > MAXN) continue
        const mark = { x: best.p[0], y: best.p[1], x2: best.e.x, y2: best.e.y, kind: 'link' }
        marks.push(mark)
        const what = B.type === 'marker' ? '記号' : B.type === 'braille' ? '点字' : '矢印'
        items.push({ kind: 'texture', count: 1, at: { x: best.p[0], y: best.p[1] }, mark, obj: B.id, text: `${B.type === 'marker' || B.type === 'braille' ? '' : '矢印の'}${nameAt(B, best.p[0], best.p[1])}が${typeName(A)}の模様の面の中にあり、模様と ${n1(best.d)}mm しか離れていません。模様にまぎれて${what}を見失いやすくなります。「周りをあける余白」を ${T}mm にしてください（Edman『Tactile Graphics』：面の中の記号・矢印の周りは 3mm あける）。` })
      }
    }
    if (n > MAXN) items.push({ kind: 'texture', count: n - MAXN, text: `ほかにも、模様の面の中で周りが ${T}mm より近い記号・点字・矢印が ${n - MAXN} 個あります。` })
  }
  // 4. 点字の近くの線・面：3mm あける（Edman）。Round Table（2022）：空いた点の位置も含めた、すべてのマスの周りに 3mm 以上
  {
    let n = 0
    for (const o of front) {
      if (o.type !== 'braille') continue
      const b = brailleCellBox(o, doc)
      if (!b) continue
      const clear = +(/** @type {number} */ (o.style && o.style.clear)) || 0
      const r = SWELL.clearance + 2
      /** @type {{ d: number, e: any } | null} */
      let best = null
      for (const e of around((b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2, Math.hypot(b.maxX - b.minX, b.maxY - b.minY) / 2 + r, s => s.obj === o.id || pageOf(s.obj) !== pageOf(o.id) || (byId.get(s.obj) && /** @type {{ o: Shape }} */ (byId.get(s.obj)).o.type === 'braille'))) {
        const dx = Math.max(b.minX - e.x, 0, e.x - b.maxX); const dy = Math.max(b.minY - e.y, 0, e.y - b.maxY)
        const d = Math.max(0, Math.hypot(dx, dy) - e.r)
        if (!best || d < best.d) best = { d, e }
      }
      if (!best || Math.max(best.d, clear) >= T - 0.05) continue
      if (++n > MAXN) continue
      marks.push({ x: best.e.x, y: best.e.y, kind: 'check' })
      const B = byId.get(best.e.obj)
      items.push({ kind: 'braille', count: 1, at: { x: best.e.x, y: best.e.y }, obj: o.id, text: `点字「${(o.text || '').replace(/\n/g, ' ')}」（x ${n1(b.minX)} y ${n1(b.minY)}）と${B ? typeName(B.o) : '図形'}の間が ${n1(best.d)}mm しかありません。点字の周りは ${T}mm ほどあけると読みやすくなります（Edman『Tactile Graphics』：線・記号・模様の間は 3mm。Round Table（2022）：空いた点の位置も含めたマスの周りに 3mm 以上）。位置をずらすか、点字の「周りの点を消す余白」を使ってください。` })
    }
    if (n > MAXN) items.push({ kind: 'braille', count: n - MAXN, text: `ほかにも、周りが ${T}mm より近い点字が ${n - MAXN} 個あります。` })
  }
  // 5. 平行に並ぶ線（6mm 未満の間で 10mm 以上）：触ると 1 本の太い線に感じる
  {
    const S = 1
    const ls = []
    for (const o of front) {
      if (!lineObj(o)) continue
      const { paths, closed } = outlineOf(o)
      for (const path of paths) {
        if (path.length < 2) continue
        const q = samplePolyline(path, S, { closed, keepCorners: false })
        const m = q.length
        for (let i = 0; i < m; i++) {
          const p0 = q[Math.max(0, i - 1)]; const p1 = q[Math.min(m - 1, i + 1)]
          const end = !closed && (Math.hypot(q[i][0] - path[0][0], q[i][1] - path[0][1]) < 1.5 || Math.hypot(q[i][0] - path[path.length - 1][0], q[i][1] - path[path.length - 1][1]) < 1.5)
          ls.push({ obj: o.id, x: q[i][0], y: q[i][1], ang: Math.atan2(p1[1] - p0[1], p1[0] - p0[0]), end })
        }
      }
    }
    const P = SWELL.parallelGap; const pg = new Map()
    for (const s of ls) { const k = Math.floor(s.x / P) + ',' + Math.floor(s.y / P); if (!pg.has(k)) pg.set(k, []); pg.get(k).push(s) }
    const run = new Map()
    for (const s of ls) {
      const gx = Math.floor(s.x / P); const gy = Math.floor(s.y / P)
      const nearest = new Map()
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const e of pg.get((gx + a) + ',' + (gy + b)) || []) {
        if (e.obj === s.obj || sameChart(e.obj, s.obj) || pageOf(e.obj) !== pageOf(s.obj)) continue
        const dd = Math.hypot(e.x - s.x, e.y - s.y)
        const cur = nearest.get(e.obj)
        if (dd < P && (!cur || dd < cur.d)) nearest.set(e.obj, { e, d: dd })
      }
      for (const [obj, { e, d }] of nearest) {
        if (e.end || d < c.minDist) continue
        let da = Math.abs(e.ang - s.ang) % Math.PI; if (da > Math.PI / 2) da = Math.PI - da
        if (da > 15 * Math.PI / 180) continue
        const k = s.obj + '|' + obj
        const r = run.get(k) || { len: 0, dist: Infinity, a: s, b: e }
        r.len += S
        if (d < r.dist) { r.dist = d; r.a = s; r.b = e }
        run.set(k, r)
      }
    }
    const pairs = new Map()
    for (const [k, r] of run) {
      if (r.len < SWELL.parallelLen) continue
      const [x, y] = k.split('|'); const kk = x < y ? x + '|' + y : y + '|' + x
      const cur = pairs.get(kk)
      if (!cur || r.len > cur.len) pairs.set(kk, r)
    }
    const list = [...pairs.values()].sort((p, q) => p.dist - q.dist)
    for (const r of list.slice(0, MAXN)) {
      const A = /** @type {{ o: Shape }} */ (byId.get(r.a.obj)).o; const B = /** @type {{ o: Shape }} */ (byId.get(r.b.obj)).o
      const mark = { x: r.a.x, y: r.a.y, x2: r.b.x, y2: r.b.y, kind: 'link' }
      marks.push(mark)
      items.push({ kind: 'parallel', count: 1, at: { x: r.a.x, y: r.a.y }, mark, text: `${nameAt(A, r.a.x, r.a.y)}と${nameAt(B, r.b.x, r.b.y)}が、約 ${Math.round(r.len)}mm にわたって ${n1(r.dist)}mm の間で平行に並んでいます。${P}mm より近い平行な線は、触ると 1 本の太い線に感じます（Edman『Tactile Graphics』）。間を ${P}mm 以上あけるか、線の種類を大きく変えてください。` })
    }
    if (list.length > MAXN) items.push({ kind: 'parallel', count: list.length - MAXN, text: `ほかにも、${P}mm より近くで平行に並ぶ線の組が ${list.length - MAXN} 組あります。` })
  }
  // 6. 矢印の先が、ほかの図形に付いている
  for (const o of front) {
    const w = lineWidthOf(o.style || {})
    for (const t of arrowTips(o)) {
      /** @type {{ e: any, d: number } | null} */
      let hit = null
      for (const e of around(t[0], t[1], 3, s => s.obj === o.id || sameChart(s.obj, o.id) || pageOf(s.obj) !== pageOf(o.id))) {
        const d = Math.hypot(e.x - t[0], e.y - t[1]) - e.r - w / 2
        if (d < 0.5 && (!hit || d < hit.d)) hit = { e, d }
      }
      if (!hit) continue
      const B = byId.get(hit.e.obj)
      marks.push({ x: t[0], y: t[1], kind: 'check' })
      items.push({ kind: 'arrowTip', count: 1, at: { x: t[0], y: t[1] }, obj: o.id, text: `${nameAt(o, t[0], t[1])}の矢印の先が、${B ? typeName(B.o) : '図形'}に付いています。矢じりと指す先の図形が溶け合うと、矢印の形が分かりにくくなります。少しあけてください（Edman『Tactile Graphics』）。` })
    }
  }
  // 7. 裏の面のレイヤ：立体コピー・サーモフォームの原型には裏がない
  if (backObjectCount(doc)) items.push({ kind: 'backOff', count: backObjectCount(doc), text: `裏の面のレイヤに図形が ${backObjectCount(doc)} 個あります。${label}には裏の面がないので、書き出しません。表のレイヤに移してください。` })
  if (thermo) thermoChecks(doc, front, samples, { around, sameChart, pageOf, byId, lineObj, items, marks, MAXN })
  banaChecks(doc, hidden, thermo ? 'thermo' : 'swell', items)
  roundTableChecks(doc, hidden, items)
  // 点字と取り違えやすい点線（Round Table：点の直径 0.5〜2mm。点の間隔が点字の点の間隔に近いときだけ知らせるのは tenzoo の判断）
  {
    let n = 0
    /** @type {{ o: any, d: number, sp: number } | null} */
    let first = null
    for (const o of front) {
      const st = o.style || {}
      if (st.line !== 'dotted' || !lineObj(o)) continue
      const d = 2 * Math.max(0.5, lineWidthOf(st) * 0.7) // 立体コピーの点線の点の直径（swell.js と同じ）
      const sp = Math.max(2, (+(/** @type {number} */ (st.spacing)) || 2) * 2)
      if (d > ROUND_TABLE.dotMin && d < ROUND_TABLE.dotMax && sp < DOTTED_NEAR_BRAILLE) { n++; if (!first) first = { o, d, sp } }
    }
    if (n && first) items.push({ kind: 'brailleLike', count: n, obj: first.o.id, text: `点の直径 ${n1(first.d)}mm・間隔 ${n1(first.sp)}mm の点線が ${n} 本あります。点の直径が ${ROUND_TABLE.dotMin}〜${ROUND_TABLE.dotMax}mm で間隔が狭い点線は、点字と取り違えやすくなります。${RT_REF} は、点線の点を直径 ${ROUND_TABLE.dotMax}mm より大きくするか ${ROUND_TABLE.dotMin}mm より小さくすることを勧めています。点の間隔を ${DOTTED_NEAR_BRAILLE}mm 以上にするか（tenzoo の目安）、線を太くしてください。` })
  }
  const n = samples.length ? new Set(samples.map(s => s.obj)).size : 0
  const summary = items.length ? `${label}の検査：図形 ${n} 個。気になる所が ${items.length} 件あります。` : `${label}の検査：図形 ${n} 個。問題は見つかりませんでした。`
  return { summary, items, dots: 0, marks, swell: true, thermo, direct: thermo && isDirectDoc(doc) }
}

// サーモフォームの原型の検査（高さの目安。Edman の本によるものと tenzoo の目安がある。それぞれの文に書く）
/** @type {Set<string | undefined>} */
const LINE_TEX = new Set(['hlines', 'vlines', 'diag', 'diag2', 'cross', 'xcross', 'wave', 'zigzag', 'dashed', 'brick', 'circles', 'radial'])
// 3D プリント触図（direct）：出力した物をそのまま触るので、真空成形のための検査（原型の厚さ 5mm まで、細くて高い線、
// 高い形の間のすき間）はしない。高さの順・差、点字と記号の高さ、面に埋もれる線、原型の外は同じに調べる
/**
 * @param {TzDocument} doc @param {Shape[]} front @param {InkSample[]} samples
 * @param {{ around: AroundFn, sameChart: (a: string | undefined, b: string | undefined) => boolean, pageOf: (id: string | undefined) => number, byId: ObjectIndex, lineObj: (o: Shape) => boolean, items: CheckItem[], marks: CheckMark[], MAXN: number }} ctx
 */
function thermoChecks (doc, front, samples, { around, sameChart, pageOf, byId, lineObj, items, marks, MAXN }) {
  const direct = isDirectDoc(doc)
  const r1 = (/** @type {number} */ v) => Math.round(v * 100) / 100
  // 8. 近い高さ：James の基準（Edman が引く）の段は 0.5mm ずつ違う。それより小さい差は触り分けにくい（tenzoo の目安）
  const used = new Map() // 高さ → 図形の数
  const use = (/** @type {number} */ h) => used.set(r1(h), (used.get(r1(h)) || 0) + 1)
  for (const o of front) {
    const st = o.style || {}
    if (lineObj(o)) use(heightOf(o, 'line'))
    if (st.fill && isClosed(o)) use(heightOf(o, 'fill'))
    if (o.type === 'marker' || (o.type === 'dots' && o.points.length)) use(heightOf(o, 'mark'))
  }
  const hs = [...used.keys()].sort((a, b) => a - b)
  for (let i = 1; i < hs.length; i++) {
    const d = hs[i] - hs[i - 1]
    if (d < THERMO.minStep - 1e-6) items.push({ kind: 'heightStep', count: used.get(hs[i - 1]) + used.get(hs[i]), text: `高さ ${hs[i - 1]}mm と ${hs[i]}mm の図形があります。差が ${n1(d)}mm しかなく、触り分けにくくなります。同じ高さにそろえるか、${THERMO.minStep}mm 以上変えてください（Edman の本が引く James の基準の段の差 ${THERMO.minStep}mm による tenzoo の目安）。` })
  }
  // 8b. 高さの順：Edman（James 1982 による）：面はいちばん低く、線はやや高く、点記号はいちばん高く
  const lineHs = []; const fillOs = []; const markOs = []
  for (const o of front) {
    const st = o.style || {}
    if (lineObj(o)) lineHs.push(heightOf(o, 'line'))
    if (st.fill && isClosed(o)) fillOs.push(o)
    if (o.type === 'marker') markOs.push(o)
  }
  if (lineHs.length) {
    const minL = Math.min(...lineHs); const maxL = Math.max(...lineHs)
    const highF = fillOs.filter(o => heightOf(o, 'fill') >= minL - 1e-6)
    if (highF.length) items.push({ kind: 'heightOrder', count: highF.length, obj: highF[0].id, text: `線（高さ ${n1(minL)}mm）と同じか、それより高い面が ${highF.length} 個あります。Edman は、面をいちばん低く、線をやや高く、点の記号をいちばん高くすることを勧めています（基準の例：面 0.5〜1mm、線 1mm、記号 1.5mm、点字 0.5mm）。面を低くしてください。` })
    const lowM = markOs.filter(o => heightOf(o, 'mark') <= maxL + 1e-6)
    if (lowM.length) items.push({ kind: 'heightOrder', count: lowM.length, obj: lowM[0].id, text: `線（高さ ${n1(maxL)}mm）と同じか、それより低い記号が ${lowM.length} 個あります。Edman は、点の記号をいちばん高くすることを勧めています（基準の例：線 1mm、記号 1.5mm）。記号を高くしてください。` })
  }
  // 8c. 点字と同じ高さの記号・点：Edman：点字は、面積の小さいほかの記号と高さを変えて、取り違えないようにする
  if (front.some(o => o.type === 'braille')) {
    const same = front.filter(o => (o.type === 'marker' || (o.type === 'dots' && o.points.length)) && Math.abs(heightOf(o, 'mark') - THERMO.braille) < THERMO.minStep - 1e-6)
    if (same.length) items.push({ kind: 'brailleHeight', count: same.length, obj: same[0].id, text: `点字（高さ ${THERMO.braille}mm）と高さが近い記号・点の図形が ${same.length} 個あります。Edman は、点字を、面積の小さいほかの記号と違う高さにして、取り違えないようにすることを勧めています。記号・点の高さを ${THERMO.braille + THERMO.minStep}mm 以上にしてください。` })
  }
  // 9. 高すぎる：Edman：原型の厚さは 5mm（3/16 インチ）まで。真空成形は 13mm までできるが、点字の本の図には勧めない
  if (!direct) for (const h of hs) if (h > THERMO.maxHeight + 1e-6) items.push({ kind: 'tooHigh', count: used.get(h), text: `高さ ${h}mm の図形が ${used.get(h)} 個あります。Edman は、プラスチックに写す原型の厚さを ${THERMO.maxHeight}mm（3/16 インチ）までとしています（真空成形は 13mm までできますが、点字の本に入れる図には勧めていません）。低くしてください。` })
  // 10. 細くて高い線：幅の 2 倍より高い線・模様の線は、シートが回り込みにくく、薄くなる
  let nt = 0
  for (const o of direct ? [] : front) {
    const st = o.style || {}
    /** @type {[number, number, string][]} */
    const cases = []
    if (lineObj(o)) cases.push([lineWidthOf(st), heightOf(o, 'line'), '線'])
    if (st.fill && isClosed(o) && LINE_TEX.has(st.fill.pattern)) cases.push([+(/** @type {number} */ (st.fill.lineWidth)) > 0 ? +(/** @type {number} */ (st.fill.lineWidth)) : SWELL.textureWidth, heightOf(o, 'fill'), '模様の線'])
    for (const [w, h, what] of cases) {
      if (h <= 2 * w + 1e-6) continue
      if (++nt > MAXN) continue
      const b = bboxOf(o, doc)
      items.push({ kind: 'narrowTall', count: 1, at: b ? { x: (b.minX + b.maxX) / 2, y: (b.minY + b.maxY) / 2 } : undefined, obj: o.id, text: `${typeName(o)}の${what}は、幅 ${n1(w)}mm に高さ ${n1(h)}mm です。幅の 2 倍より高い細い形は、シートが回り込みにくく、薄くなったり形がくずれたりします（tenzoo の目安）。太くするか、低くしてください。` })
    }
  }
  if (nt > MAXN) items.push({ kind: 'narrowTall', count: nt - MAXN, text: `ほかにも、幅の 2 倍より高い細い線が ${nt - MAXN} 本あります。` })
  // 8f. 原型の外：原型の大きさ（DT2 の成形範囲 280×200mm 以下で決めた幅×高さ）からはみ出した図形。STL では切り落とされる
  const W = doc.page.width; const Hh = doc.page.height; const eps = 0.01
  const outs = []
  for (const o of front) {
    if (o.type === 'mask') continue
    const b = bboxOf(o, doc)
    if (b && (b.minX < -eps || b.minY < -eps || b.maxX > W + eps || b.maxY > Hh + eps)) outs.push({ o, b })
  }
  outs.slice(0, MAXN).forEach(({ o, b }) => items.push({ kind: 'outside', count: 1, at: { x: Math.min(W, Math.max(0, (b.minX + b.maxX) / 2)), y: Math.min(Hh, Math.max(0, (b.minY + b.maxY) / 2)) }, obj: o.id, text: `${typeName(o)}が、原型の大きさ（幅 ${n1(W)}mm × 高さ ${n1(Hh)}mm）からはみ出しています。はみ出した所は STL に入りません。図形を内側へ動かすか、「用紙」タブで原型を大きくしてください（${direct ? `3D プリンタのビルドプレートに収まる大きさ、${PAPERS.T3D.w}×${PAPERS.T3D.h}mm まで` : 'Vaquform DT2 の成形範囲 280×200mm まで'}）。` }))
  if (outs.length > MAXN) items.push({ kind: 'outside', count: outs.length - MAXN, text: `ほかにも、原型からはみ出した図形が ${outs.length - MAXN} 個あります。` })
  // 10b. 面に埋もれる線・記号：線が通る所の面が線と同じか高いと、線がそこで消える。Edman：線は面より高く。高さの違う所を
  // 通る線（糸）は、読む人がそこで止まって線の意味を取り違えないよう、段差をなめらかにする
  const pages = [...new Set(doc.layers.filter(l => l.visible && l.side !== 'back').map(l => l.page || 1))]
  /** @type {Map<string | undefined, { len: number, at: { x: number, y: number } }>} */
  const buried = new Map() // 図形 → { len, at }
  for (const pg of pages) {
    const ink = thermoInk(doc, { page: pg })
    /** @param {Ink[]} list @returns {Ink[]} */
    const keepFills = list => list.flatMap(/** @returns {Ink[]} */ it => {
      if (it.t === 'clip') {
        const sub = keepFills(it.items)
        return sub.length ? [{ ...it, items: sub }] : []
      }
      return it.part === 'fill' && !it.white ? [it] : []
    })
    const fills = keepFills(ink)
    if (!fills.length) continue
    const hm = heightMap(doc, { res: 0.5, items: fills })
    /** @param {number} x @param {number} y */
    const hAt = (x, y) => { const i = Math.floor(x / hm.res); const j = Math.floor(y / hm.res); return i < 0 || j < 0 || i >= hm.nx || j >= hm.ny ? 0 : hm.h[j * hm.nx + i] }
    /** @param {string | undefined} id @param {number} len @param {number} x @param {number} y */
    const add = (id, len, x, y) => { const b = buried.get(id) || { len: 0, at: { x, y } }; b.len += len; buried.set(id, b) }
    /** @param {Ink[]} list @param {Point[][][]} clips */
    const scan = (list, clips) => {
      for (const it of list) {
        if (it.t === 'clip') { scan(it.items, [...clips, it.rings]); continue }
        if (it.white || !(/** @type {number} */ (it.h) > 0)) continue
        const o = byId.get(it.obj); if (!o) continue
        /** @param {number} x @param {number} y */
        const inClips = (x, y) => clips.every(rings => pointInRings([x, y], rings))
        if (it.part === 'line' && it.t === 'line') {
          const pts = it.closed ? [...it.pts, it.pts[0]] : it.pts
          for (const [x, y] of samplePolyline(pts, 0.5)) {
            if (!inClips(x, y)) continue
            const v = hAt(x, y); if (v > 0 && v >= /** @type {number} */ (it.h) - 1e-6) add(it.obj, 0.5, x, y)
          }
        } else if (it.part === 'mark' && (o.o.type === 'marker' || o.o.type === 'dots')) {
          const c = it.t === 'dot' ? [it.x, it.y] : it.t === 'area' && it.rings[0] ? it.rings[0].reduce((a, p, _, r) => [a[0] + p[0] / r.length, a[1] + p[1] / r.length], [0, 0]) : null
          if (c && inClips(c[0], c[1])) { const v = hAt(c[0], c[1]); if (v > 0 && v >= /** @type {number} */ (it.h) - 1e-6) add(it.obj, 1, c[0], c[1]) }
        }
      }
    }
    scan(ink, [])
  }
  const bl = [...buried.entries()].filter(([, b]) => b.len >= 1)
  for (const [id, b] of bl.slice(0, MAXN)) {
    const A = /** @type {{ o: Shape }} */ (byId.get(id))
    const isLine = !['marker', 'dots'].includes(A.o.type)
    items.push({ kind: 'buried', count: 1, at: b.at, obj: id, text: isLine ? `${typeName(A.o)}の線（高さ ${n1(heightOf(A.o, 'line'))}mm）が、約 ${Math.round(b.len)}mm、同じか高い面の上を通っていて、そこで線が面に埋もれて消えます。Edman は、線を面より高くし、線が高さの違う所へ移る所で読む人が止まらないようにすることを勧めています。線を高くするか、面を低くしてください。` : `${typeName(A.o)}（高さ ${n1(heightOf(A.o, 'mark'))}mm）が、同じか高い面の上にあって、面に埋もれます。Edman は、点の記号をいちばん高くすることを勧めています。記号を高くするか、面を低くしてください。` })
  }
  if (bl.length > MAXN) items.push({ kind: 'buried', count: bl.length - MAXN, text: `ほかにも、面に埋もれる線・記号が ${bl.length - MAXN} 個あります。` })
  // 11. 高い形の間のすき間：高さより狭いすき間には、シートが入りきらない（膜が張る）。
  // 交わる・付いている 2 つの形（交わる線、線に付いた線など）は、つながった 1 つの形なので調べない（交わる角はすき間ではない）
  const pairs = new Map()
  const touching = new Set()
  for (const s of direct ? [] : samples) {
    if (!(/** @type {number} */ (s.h) > 0)) continue
    for (const e of around(s.x, s.y, /** @type {number} */ (s.h) + s.r + 2.5, q => q.obj === s.obj || !(/** @type {number} */ (q.h) > 0) || sameChart(q.obj, s.obj) || pageOf(q.obj) !== pageOf(s.obj))) {
      const gap = Math.hypot(e.x - s.x, e.y - s.y) - s.r - e.r
      const k = /** @type {string} */ (s.obj) < /** @type {string} */ (e.obj) ? s.obj + '|' + e.obj : e.obj + '|' + s.obj
      if (gap <= 0.3) { touching.add(k); continue }
      const lim = Math.min(/** @type {number} */ (s.h), /** @type {number} */ (e.h))
      if (gap >= lim) continue
      const cur = pairs.get(k)
      if (!cur || gap < cur.gap) pairs.set(k, { gap, lim, s, e })
    }
  }
  for (const k of touching) pairs.delete(k)
  const list = [...pairs.values()].sort((p, q) => p.gap - q.gap)
  for (const p of list.slice(0, MAXN)) {
    const A = byId.get(p.s.obj); const B = byId.get(p.e.obj)
    const mark = { x: p.s.x, y: p.s.y, x2: p.e.x, y2: p.e.y, kind: 'link' }
    marks.push(mark)
    items.push({ kind: 'webbing', count: 1, at: { x: p.s.x, y: p.s.y }, mark, text: `${A ? typeName(A.o) : '図形'}と${B ? typeName(B.o) : '図形'}のすき間が ${n1(p.gap)}mm で、低いほうの高さ ${n1(p.lim)}mm より狭くなっています。高い形の間の狭いすき間には、シートが入りきらずに膜が張り、2 つの形がつながって感じられます（tenzoo の目安）。すき間を高さ以上あけるか、くっつけてください。Edman は、せまい所には台に細い空気穴を開けることも勧めています（書き出しの「空気穴」）。` })
  }
  if (list.length > MAXN) items.push({ kind: 'webbing', count: list.length - MAXN, text: `ほかにも、高さより狭いすき間の組が ${list.length - MAXN} 組あります。` })
}
