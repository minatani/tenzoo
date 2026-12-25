// @ts-check
// 文書（ベクトル）を、印刷・保存用のデータにする（DOM を使わない。コマンドライン版とアプリの両方で使う）
import { documentDots, deviceDots } from '../raster.js'
import { edlPaperOf, isInkDoc } from '../profiles.js'
import { isDuplex, backObjectCount, newDocument, newLayer, newId, defaultStyle, isUnderlayLayer } from '../model.js'
import { bitsToUnicode } from '../braille.js'
import { writeEDL, EDL_UNIT_X, EDL_UNIT_Y, latin1ToBytes } from './edl.js'
import { writeSEBKFigures } from './ezi.js'
import { encodeESA } from './esa.js'
import { dotsToSVG, inkToSVG } from './export.js'
import { documentInk } from '../swell.js'
/** @import { TzDocument, PlacedDot, EdlWriteDot, DotsShape } from '../../types/tenzoo.js' */

// ESA721 で安全に打てる最後の行（edlprt の実機での確認による。B5 725、A4 790）。エーデルの作図領域（B5 683、A4 744）より広い
/** @type {Record<string, number>} */
export const PRINTER_LAST_ROW = { B5: 725, A4: 790 }

// 図のページごとの点（ページの番号 layer.page ごとに、そのページのレイヤをすべて。1 ページずつ見るために隠したレイヤも含める）
/**
 * @param {TzDocument} doc
 * @param {{ merge?: boolean, area?: 'edel' | 'printer', layerIds?: string[], aux?: boolean }} [opts]
 */
function edelPages (doc, { merge = true, area = 'edel', layerIds, aux = false } = {}) {
  const paper = edlPaperOf(doc.page)
  const box = area === 'printer' ? { x: paper.area.x, y: PRINTER_LAST_ROW[paper.name] || paper.area.y } : paper.area
  const layers = doc.layers.filter(l => (!layerIds || layerIds.includes(l.id)) && !isUnderlayLayer(l)) // 下絵レイヤだけのページは書き出さない
  const nums = [...new Set(layers.map(l => l.page || 1))].sort((a, b) => a - b)
  // 裏点使用モードでなければ、裏の面のレイヤは書き出さない
  /** @type {string[]} */
  const notes = []
  if (!isDuplex(doc) && backObjectCount(doc)) notes.push(`裏の面のレイヤの図形 ${backObjectCount(doc)} 個は、裏点使用モードでないので書き出しませんでした。`)
  const keep = (/** @type {PlacedDot[]} */ ds) => isDuplex(doc) ? ds : ds.filter(d => d.side !== 'back')
  const pages = nums.map(n => keep(deviceDots(doc, { merge, aux, profileId: 'esa721', layerIds: layers.filter(l => (l.page || 1) === n).map(l => l.id) })))
  return { paper, box, pages, notes }
}

/**
 * エーデルの形式で書く（エーデルで開ける形だけを使う）。
 * - 片面の 1 ページの図：.edl 1 つ（表の点 1～3。補点は書かない）
 * - 複数ページの図：エーデルが複数の図を持つ形の .sebk 1 つ（図 Zu_1.edl, Zu_2.edl, …）
 * - 裏の点がある図（裏点使用モード）：表（-front）と裏（-back。左右反転して大きさ 1～3）の 2 つ。複数ページならそれぞれ .sebk
 * 戻り値: { ext: '.edl'|'.sebk', bytes, text?, warnings, count, paper, pages } か、両面なら { files: [{ suffix, ext, bytes, count }], … }
 * area: 'edel'（既定。エーデルの作図領域の外の点は省く）か 'printer'（ESA721 の最後の行まで残す。edlprt・navimap-assistant の図）
 * @param {TzDocument} doc
 * @param {{ merge?: boolean, area?: 'edel' | 'printer', layerIds?: string[], aux?: boolean }} [opts]
 */
export function documentToEDL (doc, opts = {}) {
  const { paper, box, pages, notes } = edelPages(doc, opts)
  /** @param {EdlWriteDot[][]} list */
  const write = (list, empty = list.length > 1) => { // 1 ページなら .edl、複数ページなら .sebk。empty: 点のない面もヘッダだけで書く
    const parts = list.map(ds => writeEDL(ds, { paper: paper.name, area: box, empty }))
    const count = parts.reduce((a, p) => a + p.count, 0)
    const warnings = [...new Set(parts.flatMap(p => p.warnings))]
    if (list.length === 1) return { ext: '.edl', text: parts[0].text, bytes: latin1ToBytes(parts[0].text), count, warnings }
    if (!count && !empty) throw new Error('書き出す点がありません。')
    return { ext: '.sebk', bytes: latin1ToBytes(writeSEBKFigures(parts.map((p, i) => ({ name: `Zu_${i + 1}.edl`, body: p.text })))), count, warnings }
  }
  const hasBack = pages.some(ds => ds.some(d => d.side === 'back' && d.size !== 'A'))
  if (!hasBack) {
    const r = write(pages)
    if (r.ext === '.sebk') notes.push(`${pages.length} ページの図なので、エーデルと同じく、ページごとの図（Zu_1.edl～Zu_${pages.length}.edl）を 1 つの .sebk に入れました。`)
    return { ...r, warnings: [...notes, ...r.warnings], paper: paper.name, pages: pages.length }
  }
  // 両面：表と、左右反転した裏（紙を左右に裏返して打つ。B5 は x → 479 − x、A4 は x → 599 − x）
  const front = pages.map(ds => ds.filter(d => d.side !== 'back'))
  const back = pages.map(ds => ds.filter(d => d.side === 'back' && d.size !== 'A').map(d => {
    const ux = Math.round(d.x / EDL_UNIT_X); const uy = Math.round(d.y / EDL_UNIT_Y)
    return { ux: ux <= paper.area.x ? paper.area.x - ux : ux, uy, size: d.size }
  }))
  const f = write(front, true)
  const b = write(back, true)
  notes.push(`裏の点があるので、表（-front${f.ext}）と裏（-back${b.ext}、左右反転）の 2 つに分けました。エーデルで表を打ったら、紙を左右に裏返して差し直し、裏を打ちます。` +
    (pages.length > 1 ? `各ページはエーデルと同じく .sebk の図（Zu_1.edl～）です。` : ''))
  return { files: [{ suffix: '-front', ext: f.ext, bytes: f.bytes, count: f.count }, { suffix: '-back', ext: b.ext, bytes: b.bytes, count: b.count }], warnings: [...notes, ...f.warnings, ...b.warnings], count: f.count + b.count, paper: paper.name, pages: pages.length }
}

/**
 * 点字の図形の読み：図形の id → 文字。`text` があればそれ、なければ `cells` を Unicode 点字にしたもの（改行は \n）。
 * @param {TzDocument} doc
 * @returns {Map<string, string>}
 */
export function brailleReadings (doc) {
  const out = new Map()
  for (const layer of doc.layers) {
    for (const o of layer.objects) {
      if (o.type !== 'braille') continue
      const text = (o.text && String(o.text).trim()) ? String(o.text)
        : Array.isArray(o.cells) ? o.cells.map(c => c === -1 ? '\n' : bitsToUnicode(c)).join('') : ''
      if (text.trim()) out.set(o.id, text)
    }
  }
  return out
}

/**
 * 点だけの .tenzoo（minatani/dotplotkit の edlprt.py で印刷・変換できる形。dotplotkit の docs/tenzoo.md）。
 * 図を、印刷するのと同じ点（見えているレイヤ、隠したグループの図形を除く、近い点をまとめて ESA721 の格子に合わせる）にして、
 * ページと面ごとのレイヤに入れた新しい図を返す。補点（A）も残す。横置きの図は、紙に打つ向き（縦置き）に回す。
 * profile は esa721、settings.minDist は 0（点をこれ以上まとめない）。スクリプト・下絵・グループは持たない。
 * @param {TzDocument} doc
 * @param {{ merge?: boolean }} [opts]
 * @returns {TzDocument}
 */
export function documentToDots (doc, { merge = true } = {}) {
  const paper = edlPaperOf(doc.page)
  const out = newDocument(paper.name === 'A4' ? 'EA4' : 'EB5')
  out.meta = { ...out.meta, title: (doc.meta && doc.meta.title) || (out.meta && out.meta.title) || '無題' }
  out.settings = { ...out.settings, minDist: 0, braille: { ...(doc.settings && doc.settings.braille) } }
  out.layers = []
  const nums = [...new Set(doc.layers.filter(l => l.visible && !isUnderlayLayer(l)).map(l => l.page || 1))].sort((a, b) => a - b)
  const sides = isDuplex(doc) ? ['front', 'back'] : ['front']
  const readings = brailleReadings(doc)
  for (const n of nums) {
    const dots = deviceDots(doc, { merge, aux: true, profileId: 'esa721', page: n })
    for (const side of sides) {
      const ds = dots.filter(d => (d.side === 'back' ? 'back' : 'front') === side)
      if (!ds.length && (side === 'back' || dots.length)) continue
      const name = `${out.meta.title}${nums.length > 1 ? ` ${n}ページ` : ''}${side === 'back' ? '（裏面）' : ''}`
      // 表の点字の点は、点字の図形ごとに別の dots にして読み（braille.text）を付ける（tenzoo-format.md 4.6）。打つ点は同じ
      const rest = []; const groups = new Map()
      for (const d of ds) {
        const text = side === 'front' && d.size !== 'A' ? readings.get(d.obj) : undefined
        if (!text) { rest.push(d); continue }
        if (!groups.has(d.obj)) groups.set(d.obj, { text, pts: [] })
        groups.get(d.obj).pts.push(d)
      }
      /** @param {PlacedDot[]} pts @param {Partial<DotsShape>} [extra] @returns {DotsShape} */
      const dotsObject = (pts, extra) => ({ id: newId(), type: 'dots', source: 'tenzoo', ...extra, points: pts.map(d => [d.x, d.y, d.size]), style: { ...defaultStyle(), dot: 'M' } })
      const objects = [dotsObject(rest), ...[...groups.values()].map(g => dotsObject(g.pts, { braille: { text: g.text } }))]
      const layer = { ...newLayer(name, out.layers.length), side, objects }
      if (nums.length > 1) layer.page = n
      out.layers.push(layer)
    }
  }
  if (!out.layers.length) throw new Error('書き出す点がありません。')
  out.activeLayer = out.layers[0].id
  if (out.layers.some(l => l.side === 'back')) out.page.duplex = true
  return out
}

/**
 * ESA721 に送るデータ（.esa）。表の面だけ。
 * opts: { bySize: 点種別印刷（既定 true）, aspect: 縦横比の補正 100・50・0・null（既定 100）, merge }
 * 戻り値: { bytes, count, dropped, paper }
 * @param {TzDocument} doc
 * @param {{ bySize?: boolean, aspect?: number | null, merge?: boolean, layerIds?: string[] }} [opts]
 */
export function documentToESA (doc, { bySize = true, aspect = 100, merge = true, layerIds } = {}) {
  const paper = edlPaperOf(doc.page)
  const { pts, out } = esaPoints(doc, { merge, layerIds, side: 'front' })
  if (!pts.length) throw new Error('書き出す点がありません。')
  const { bytes, dropped } = encodeESA([pts], { bySize, aspect, lastRow: PRINTER_LAST_ROW[paper.name] })
  return { bytes, count: pts.length - dropped, dropped: out + dropped, paper: paper.name }
}

/**
 * ESA721 に送るデータ（表の面だけ）を、ページ（layer.page）ごとに 1 枚にする。ウェブシリアルで続けて送るときに使う。
 * 点のないページは飛ばす。1 ページの図は documentToESA と同じバイトになる。
 * 戻り値: { bytes, count, dropped, pages, paper }
 * @param {TzDocument} doc
 * @param {{ bySize?: boolean, aspect?: number | null, merge?: boolean, layerIds?: string[] }} [opts]
 */
export function documentToESAPages (doc, { bySize = true, aspect = 100, merge = true, layerIds } = {}) {
  const paper = edlPaperOf(doc.page)
  const ids = layerIds || doc.layers.filter(l => l.visible).map(l => l.id)
  const nums = [...new Set(doc.layers.filter(l => ids.includes(l.id) && !isUnderlayLayer(l)).map(l => l.page || 1))].sort((a, b) => a - b)
  /** @type {{ ux: number, uy: number, k: number }[][]} */
  const pages = []
  let out = 0
  for (const n of nums) {
    const r = esaPoints(doc, { merge, layerIds: doc.layers.filter(l => ids.includes(l.id) && (l.page || 1) === n).map(l => l.id), side: 'front' })
    out += r.out
    if (r.pts.length) pages.push(r.pts)
  }
  if (!pages.length) throw new Error('書き出す点がありません。')
  const { bytes, dropped } = encodeESA(pages, { bySize, aspect, lastRow: PRINTER_LAST_ROW[paper.name] })
  return { bytes, count: pages.flat().length - dropped, dropped: out + dropped, pages: pages.length, paper: paper.name }
}

/**
 * 1 つの面の点を、ESA721 の格子（edl の目盛り）にする。同じ所は大きい点を残す。
 * side: 'front'｜'back'。mirror: 左右反転（裏は表から見た向きで描くので、紙を左右に裏返して打つときに反転する。
 * B5 は x → 479 − x、A4 は x → 599 − x。edlprt と同じ）
 * @param {TzDocument} doc
 * @param {{ merge?: boolean, layerIds?: string[], side?: 'front' | 'back', mirror?: boolean }} [opts]
 * @returns {{ pts: { ux: number, uy: number, k: number }[], out: number }}
 */
export function esaPoints (doc, { merge = true, layerIds, side = 'front', mirror = false } = {}) {
  const paper = edlPaperOf(doc.page)
  const best = new Map()
  let out = 0
  for (const d of deviceDots(doc, { merge, profileId: 'esa721', layerIds })) {
    if ((d.side === 'back' ? 'back' : 'front') !== side || d.size === 'A') continue
    let ux = Math.round(d.x / EDL_UNIT_X); const uy = Math.round(d.y / EDL_UNIT_Y)
    if (ux < 0 || uy < 0 || ux > paper.area.x || uy > paper.area.y) { out++; continue }
    if (mirror) ux = paper.area.x - ux
    const k = { S: 1, M: 2, L: 3 }[d.size] || 2
    const key = ux + ',' + uy
    if (!best.has(key) || best.get(key).k < k) best.set(key, { ux, uy, k })
  }
  return { pts: [...best.values()], out }
}

/**
 * 裏点使用モードの ESA721 用データ：表（front）と裏（back）の 2 つ。ページ（layer.page）ごとに 1 枚で、
 * 裏のないページにも空の裏を出す（表と裏の枚数をそろえる）。裏は左右反転する。edlprt の両面用 .edl と同じ扱い。
 * 戻り値: { front: { bytes, count }, back: { bytes, count }, pages, dropped, paper }
 * @param {TzDocument} doc
 * @param {{ bySize?: boolean, aspect?: number | null, merge?: boolean, layerIds?: string[] }} [opts]
 */
export function documentToESADuplex (doc, { bySize = true, aspect = 100, merge = true, layerIds } = {}) {
  const paper = edlPaperOf(doc.page)
  const ids = layerIds || doc.layers.filter(l => l.visible).map(l => l.id)
  const pages = [...new Set(doc.layers.filter(l => ids.includes(l.id) && !isUnderlayLayer(l)).map(l => l.page || 1))].sort((a, b) => a - b)
  /** @type {{ front: { ux: number, uy: number, k: number }[][], back: { ux: number, uy: number, k: number }[][] }} */
  const sides = { front: [], back: [] }
  let out = 0
  for (const n of pages) {
    const onPage = doc.layers.filter(l => ids.includes(l.id) && (l.page || 1) === n).map(l => l.id)
    for (const side of /** @type {const} */ (['front', 'back'])) {
      const r = esaPoints(doc, { merge, layerIds: onPage, side, mirror: side === 'back' })
      sides[side].push(r.pts); out += r.out
    }
  }
  if (!sides.front.flat().length && !sides.back.flat().length) throw new Error('書き出す点がありません。')
  const enc = (/** @type {'front' | 'back'} */ s) => { const r = encodeESA(sides[s], { bySize, aspect, lastRow: PRINTER_LAST_ROW[paper.name], rightToLeft: s === 'back' }); return { bytes: r.bytes, count: sides[s].flat().length - r.dropped, dropped: r.dropped } }
  const front = enc('front'); const back = enc('back')
  return { front, back, pages: pages.length, dropped: out + front.dropped + back.dropped, paper: paper.name }
}

/**
 * 実寸の SVG（点を円で描く。立体コピー用紙・サーモフォームの原型の図は、黒い線・面・点で描く）
 * @param {TzDocument} doc
 * @param {{ merge?: boolean, profileId?: string }} [opts]
 * @returns {string}
 */
export function documentToSVG (doc, { merge = true, profileId } = {}) {
  if (isInkDoc(doc)) return inkToSVG(documentInk(doc), doc.page, { title: doc.meta && doc.meta.title, desc: doc.meta && doc.meta.description })
  const dots = documentDots(doc, { merge, profileId: profileId || doc.profile })
  // 裏点使用モードでは、裏の点を白抜きの円で重ねる（表から触るとへこみになる所の確認用）
  return dotsToSVG(dots.filter(d => d.side !== 'back'), doc.page, { title: doc.meta && doc.meta.title, desc: doc.meta && doc.meta.description, back: isDuplex(doc) ? dots.filter(d => d.side === 'back') : [] })
}
