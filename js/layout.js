// @ts-check
// Layout helpers of stage 4: splitting a figure over two sheets (D2) and auxiliary points (C4).
// Pure functions on a document, shared by the app and the tests.
import { newLayer, newId, defaultStyle, transformObject, brailleDots, isUnderlayLayer } from './model.js'
import { mTranslate } from './geometry.js'
import { DEFAULT_BRAILLE_METRICS as BM } from './braille.js'
import { DOT_MM } from './roles.js'
import { documentDots } from './raster.js'
import { printArea } from './profiles.js'
/** @import { TzDocument, Layer, Shape, NewShape, Style, Box, BBox, Page, SizedPoint } from '../types/tenzoo.js' */

const BIG = 1e4
/** @param {Box | undefined} a @param {Box} b @returns {Box} */
const meet = (a, b) => {
  if (!a) return b
  const x = Math.max(a.x, b.x); const y = Math.max(a.y, b.y)
  return { x, y, w: Math.max(0, Math.min(a.x + a.w, b.x + b.w) - x), h: Math.max(0, Math.min(a.y + a.h, b.y + b.h) - y) }
}
/** @param {TzDocument} doc @returns {number[]} */
export const pagesOfDoc = doc => [...new Set(doc.layers.map(l => l.page || 1))].sort((a, b) => a - b)

/**
 * Split the visible layers of `page` over two sheets (分図). The layers keep their shapes and get a clip
 * rectangle (only dots inside it are placed); a copy of each, moved so that the cut comes to the start of `area`,
 * goes to a new page with the other half. Nothing is cut, so both halves stay editable (as separate figures).
 * opts: { page = 1, dir: 'lr' (left | right) or 'tb' (top | bottom), at (mm, position of the cut), overlap (mm, shared
 * by both sheets, half on each side of the cut), label (braille put next to the cut on both sheets, '' for none),
 * area: { x, y, w, h } where the content of the new page starts, box: { minX, maxX, minY, maxY } of the content,
 * foldLine (default true): draw a fold line along the joining edge of both sheets, across `sheet` (the printable
 * area; defaults to `area`) }.
 * Returns { page: new page number, layers: the new layers, overflow: mm still not fitting on the new page }.
 * @param {TzDocument} doc
 * @param {{ page?: number, dir?: 'lr' | 'tb' | string, at: number, overlap?: number, label?: string, area: Box, box?: BBox, foldLine?: boolean, sheet?: Box }} opts
 */
export function splitDocument (doc, opts) {
  const page = opts.page || 1
  const lr = opts.dir !== 'tb'
  const ov = Math.max(0, +(/** @type {number} */ (opts.overlap)) || 0)
  const lo = opts.at - ov / 2; const hi = opts.at + ov / 2
  const area = opts.area
  const shift = lo - (lr ? area.x : area.y)
  const m = lr ? mTranslate(-shift, 0) : mTranslate(0, -shift)
  const layers = doc.layers.filter(l => (l.page || 1) === page && l.visible && !isUnderlayLayer(l)) // 下絵レイヤは分けない
  if (!layers.length) throw new Error('分けるレイヤがありません')
  const clip1 = lr ? { x: -BIG, y: -BIG, w: BIG + hi, h: 2 * BIG } : { x: -BIG, y: -BIG, w: 2 * BIG, h: BIG + hi }
  const clip2 = lr ? { x: lo, y: -BIG, w: BIG, h: 2 * BIG } : { x: -BIG, y: lo, w: 2 * BIG, h: BIG }
  const next = Math.max(...pagesOfDoc(doc)) + 1
  const copies = layers.map((l, i) => {
    const c2 = meet(l.clip, clip2)
    return {
      ...newLayer(`${l.name}（${next} 枚目）`, doc.layers.length + i),
      page: next, side: l.side, color: l.color,
      objects: l.objects.map(o => ({ ...transformObject(o, m), id: newId() })),
      clip: lr ? { ...c2, x: c2.x - shift } : { ...c2, y: c2.y - shift }
    }
  })
  for (const l of layers) l.clip = meet(l.clip, clip1)
  doc.layers.push(...copies)
  const frontIdx = Math.max(0, layers.findIndex(l => l.side !== 'back'))
  const box = opts.box
  const label = (opts.label || '').trim()
  if (label && box) {
    // 点字の実際の点の範囲で、つなぎ目の辺（折り線）から 22 ドットの所に置く
    const pts = brailleDots({ type: 'braille', x: 0, y: 0, text: label }, BM)
    if (pts.length) {
      const x0 = Math.min(...pts.map(q => q[0])); const x1 = Math.max(...pts.map(q => q[0]))
      const y0 = Math.min(...pts.map(q => q[1])); const y1 = Math.max(...pts.map(q => q[1]))
      const G = 22 * DOT_MM
      const mid = lr ? (box.minY + box.maxY) / 2 - (y0 + y1) / 2 : (box.minX + box.maxX) / 2 - (x0 + x1) / 2
      const at1 = lr ? [hi - G - x1, mid] : [mid, hi - G - y1]
      const at2 = lr ? [lo - shift + G - x0, mid] : [mid, lo - shift + G - y0]
      layers[frontIdx].objects.push({ id: newId(), type: 'braille', x: at1[0], y: at1[1], text: label, dot: 'M', style: {}, note: 'つなぎ目' })
      copies[frontIdx].objects.push({ id: newId(), type: 'braille', x: at2[0], y: at2[1], text: label, dot: 'M', style: {}, note: 'つなぎ目' })
    }
  }
  // 折り線：両方の紙の、つなぎ目の辺（1 枚目は重なりの端、2 枚目は始まり）に、小点の破線を引く。
  // 重ねてつなぐときの目印で、紙のどちら側に続きがあるかも分かる
  // 図の線が辺をまたぐ所は、折り線を切る（図の点と折り線の点が近づきすぎないように）
  if (opts.foldLine !== false) {
    const sh = opts.sheet || area
    /** @type {Style} */
    const st = { ...defaultStyle(), dot: 'S', spacing: 5 * DOT_MM, line: 'dash2' }
    const KEEP = 7 * DOT_MM
    /** @param {number} pageNo @param {Layer} layer @param {number} v */
    const fold = (pageNo, layer, v) => {
      const [u0, u1] = lr ? [sh.y, sh.y + sh.h] : [sh.x, sh.x + sh.w]
      const near = documentDots(doc, { page: pageNo, merge: false, snap: false }).filter(d => Math.abs((lr ? d.x : d.y) - v) < KEEP)
      const cuts = near.map(d => { const u = lr ? d.y : d.x; return [u - KEEP, u + KEEP] }).sort((p, q) => p[0] - q[0])
      let u = u0
      for (const [c0, c1] of [...cuts, [u1, u1]]) {
        const end = Math.min(c0, u1)
        if (end - u > 2.5) layer.objects.push({ id: newId(), type: 'path', closed: false, points: lr ? [[v, u], [v, end]] : [[u, v], [end, v]], style: { ...st }, note: '折り線' })
        u = Math.max(u, c1)
      }
    }
    fold(page, layers[frontIdx], hi)
    fold(next, copies[frontIdx], lo - shift)
  }
  const overflow = box ? (lr ? box.maxX - shift - (area.x + area.w) : box.maxY - shift - (area.y + area.h)) : 0
  return { page: next, layers: copies, overflow: Math.max(0, overflow), shift }
}

/**
 * Auxiliary points (never printed) over `area` every `step` mm, as one dots object.
 * @param {Box} area
 * @param {number} step
 */
export function auxGridObject (area, step) {
  /** @type {SizedPoint[]} */
  const pts = []
  if (step > 0 && Number.isFinite(step)) {
    for (let y = area.y; y <= area.y + area.h + 1e-6; y += step) for (let x = area.x; x <= area.x + area.w + 1e-6; x += step) pts.push([x, y, 'A'])
  }
  return { type: 'dots', points: pts, style: { ...defaultStyle(), dot: 'A' }, note: '補点の方眼' }
}

/**
 * Layout lines of auxiliary points dividing `area` into cols × rows equal parts.
 * @param {Box} area
 * @param {number} cols
 * @param {number} rows
 */
export function auxLineObjects (area, cols, rows) {
  /** @type {Style} */
  const st = { ...defaultStyle(), dot: 'A', spacing: 3 }
  /** @type {NewShape[]} */
  const out = []
  for (let i = 1; i < cols; i++) { const x = area.x + area.w * i / cols; out.push({ type: 'path', closed: false, points: [[x, area.y], [x, area.y + area.h]], style: { ...st }, note: '割り付け線' }) }
  for (let j = 1; j < rows; j++) { const y = area.y + area.h * j / rows; out.push({ type: 'path', closed: false, points: [[area.x, y], [area.x + area.w, y]], style: { ...st }, note: '割り付け線' }) }
  return out
}

/**
 * Remove every auxiliary point (dots of size A, and lines drawn with aux dots) from unlocked layers. Returns the count.
 * @param {TzDocument} doc
 */
export function removeAux (doc) {
  let n = 0
  for (const l of doc.layers) {
    if (l.locked) continue
    l.objects = l.objects.flatMap(/** @returns {Shape[]} */ o => {
      if (o.type === 'dots') {
        const keep = o.points.filter(p => (p[2] || (o.style && o.style.dot)) !== 'A')
        n += o.points.length - keep.length
        return keep.length ? [keep.length === o.points.length ? o : { ...o, points: keep }] : []
      }
      if (o.style && o.style.dot === 'A' && !o.style.fill && o.type !== 'braille' && o.type !== 'marker') { n++; return [] }
      return [o]
    })
  }
  return n
}

/**
 * 情報で分ける分図（本の第11章：1 つの図の情報を、2 枚の図に分ける）のための、レイヤのページの付け替え。
 * page が今あるどのページより大きければ、新しいページになる。
 * @param {TzDocument} doc
 * @param {string} id
 * @param {number} page
 */
export function moveLayerToPage (doc, id, page) {
  const l = doc.layers.find(x => x.id === id)
  if (!l) throw new Error('レイヤがありません')
  if (page > 1) l.page = page; else delete l.page
  settlePages(doc) // 移したあとで空いたページの番号を詰める（l.page が変わることがある）
  return l
}
/**
 * レイヤを（図形の id を新しくして）別のページに写す。共通の外枠や題を両方の図に入れるときに
 * @param {TzDocument} doc
 * @param {string} id
 * @param {number} page
 * @returns {Layer}
 */
export function copyLayerToPage (doc, id, page) {
  const src = doc.layers.find(x => x.id === id)
  if (!src) throw new Error('レイヤがありません')
  const l = { ...structuredClone(src), id: newId('L'), objects: src.objects.map(o => ({ ...structuredClone(o), id: newId() })) }
  if (page > 1) l.page = page; else delete l.page
  if (isUnderlayLayer(l)) { l.images = (l.images || []).map(u => ({ ...u, id: newId('u') })); doc.layers.unshift(l) } else doc.layers.push(l) // 下絵レイヤはいちばん奥
  return l
}

/**
 * 読む向きの矢印（Edman『Tactile Graphics』の reading-direction arrow）：横置きなど向きを間違えやすい図で、
 * 読む向きに置いたときの右上の角に置く、読む人のほう（下）を指す矢印。どの図でも同じ形・大きさで、
 * 点を打てる範囲の角から同じ距離に置く（いつも同じ所で見つかるように）。
 * 戻り値は図形（id なし）。tag: 'readingArrow' で見分ける。
 */
export const READING_ARROW = { margin: 3, length: 12 }
/** @param {Page} page @returns {NewShape} */
export function readingArrow (page) {
  const a = printArea(page)
  const half = 4.3 // 塗った矢じり（羽根 6mm、45°）の幅の半分 + 少し
  const x = a.x + a.w - READING_ARROW.margin - half; const y = a.y + READING_ARROW.margin
  return { type: 'path', closed: false, points: [[x, y], [x, y + READING_ARROW.length]], tag: 'readingArrow', style: { ...defaultStyle(), dot: 'L', spacing: 2, arrow: 'end', arrowHead: 'solid' } }
}
/**
 * ページ（page）の読む向きの矢印を置く・外す。置いたら true、外したら false
 * @param {TzDocument} doc
 * @param {number} [page]
 * @param {string | null} [layerId]
 */
export function toggleReadingArrow (doc, page = 1, layerId = null) {
  const on = doc.layers.filter(l => (l.page || 1) === page && l.side !== 'back' && !isUnderlayLayer(l))
  let found = false
  for (const l of on) { const n = l.objects.length; l.objects = l.objects.filter(o => o.tag !== 'readingArrow'); if (l.objects.length !== n) found = true }
  if (found) return false
  const l = on.find(x => x.id === layerId) || on.find(x => x.visible) || on[0]
  if (!l) throw new Error('このページに表の面のレイヤがありません')
  l.objects.push({ ...readingArrow(doc.page), id: newId() })
  return true
}
/**
 * 段階を追って見せる図（Edman：step-by-step）：ページ page のレイヤをすべて新しいページに写し、そのページの番号を返す
 * @param {TzDocument} doc
 * @param {number} [page]
 */
export function copyPageAsStep (doc, page = 1) {
  const n = Math.max(...pagesOfDoc(doc)) + 1
  for (const l of doc.layers.filter(x => (x.page || 1) === page)) copyLayerToPage(doc, l.id, n)
  return n
}

// ---- ページとレイヤのつながり
// ページは印刷する紙 1 枚。レイヤは図を描く透明なシートで、どれか 1 つのページに入る（page を省くと 1 ページ目）。
// ページの番号は 1 から詰めて使い、どのページにも図形を描くレイヤが 1 枚以上ある、という形を保つ。

/** @param {Layer} l */
const pageOf = l => l.page || 1
/** @param {Layer} l @param {number} n */
const setPage = (l, n) => { if (n > 1) l.page = n; else delete l.page }

/**
 * ページの番号を 1 から詰める（レイヤを移したり消したりして空いた番号をなくす）。
 * 下絵レイヤだけになったページには、空のレイヤを足す（作業中のレイヤを置けるように）。戻り値：番号の対応 Map（前 → 後）
 * @param {TzDocument} doc
 */
export function settlePages (doc) {
  const pages = pagesOfDoc(doc)
  const map = new Map(pages.map((p, i) => [p, i + 1]))
  for (const l of doc.layers) setPage(l, /** @type {number} */ (map.get(pageOf(l))))
  for (const n of map.values()) {
    if (doc.layers.some(l => pageOf(l) === n && !isUnderlayLayer(l))) continue
    const l = newLayer('レイヤ 1', doc.layers.length)
    setPage(l, n)
    doc.layers.push(l)
  }
  return map
}

/**
 * そのページで使っていないレイヤの名前「レイヤ n」（n はそのページのレイヤの数 ＋ 1 から）
 * @param {TzDocument} doc
 * @param {number} [page]
 */
export function nextLayerName (doc, page = 1) {
  const names = new Set(doc.layers.filter(l => pageOf(l) === page).map(l => l.name))
  let n = doc.layers.filter(l => pageOf(l) === page && !isUnderlayLayer(l)).length + 1
  while (names.has(`レイヤ ${n}`)) n++
  return `レイヤ ${n}`
}

/**
 * 画面に出すページと作業中のレイヤを合わせる（作業中のレイヤが、出しているページにないと、見えない所に描いてしまう）。
 * 作業中のレイヤがあれば、そのページを出す。なければ、出しているページ（なくなっていれば近いページ）のいちばん上のレイヤを作業中にする。
 * 戻り値 { viewPage, activeLayer }
 * @param {TzDocument} doc
 * @param {number} [viewPage]
 */
export function pageFocus (doc, viewPage = 1) {
  const drawing = doc.layers.filter(l => !isUnderlayLayer(l))
  const act = drawing.find(l => l.id === doc.activeLayer)
  if (act) return { viewPage: pageOf(act), activeLayer: act.id }
  const pages = [...new Set(drawing.map(pageOf))].sort((a, b) => a - b)
  if (!pages.length) return { viewPage: 1, activeLayer: doc.activeLayer }
  const vp = pages.includes(viewPage) ? viewPage : [...pages].reverse().find(p => p < viewPage) || pages[0]
  const top = drawing.filter(l => pageOf(l) === vp).pop()
  return { viewPage: vp, activeLayer: /** @type {Layer} */ (top).id }
}

/**
 * ページを消す（そのページのレイヤ・下絵レイヤをすべて）。最後の 1 ページは消さない。戻り値：消したか
 * @param {TzDocument} doc
 * @param {number} page
 */
export function deletePage (doc, page) {
  if (pagesOfDoc(doc).length <= 1) return false
  doc.layers = doc.layers.filter(l => pageOf(l) !== page)
  settlePages(doc)
  return true
}

/**
 * 同じページの中で、レイヤを 1 つ上（dir = 1、手前）か下（dir = -1、奥）へ。ほかのページのレイヤは飛ばす。
 * 下絵レイヤは、いつも図のレイヤより下。戻り値：動かしたか
 * @param {TzDocument} doc
 * @param {string} id
 * @param {number} dir
 */
export function moveLayerInPage (doc, id, dir) {
  const ls = doc.layers
  const i = ls.findIndex(l => l.id === id)
  if (i < 0) return false
  const page = pageOf(ls[i])
  let j = i + dir
  while (j >= 0 && j < ls.length && pageOf(ls[j]) !== page) j += dir
  if (j < 0 || j >= ls.length || isUnderlayLayer(ls[j]) !== isUnderlayLayer(ls[i])) return false
  ;[ls[i], ls[j]] = [ls[j], ls[i]]
  return true
}
