// @ts-check
// 書き出し：SVG / PNG / PDF / tenzoo 形式
import { DOT_SIZES } from '../profiles.js'
import { stampDocument } from '../model.js'
/** @import { TzDocument, Dot, Point } from '../../types/tenzoo.js' */
/** @import { Ink } from '../swell.js' */

/**
 * @typedef {{ width: number, height: number }} PageSize
 * @typedef {{ color?: string, dotScale?: number, back?: Dot[], outlines?: { paths: Point[][], closed: boolean }[], title?: string, desc?: string }} DotsSvgOptions
 * @typedef {{ color?: string, areaGray?: number | null, paper?: string, title?: string, desc?: string }} InkOptions
 * @typedef {CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D} Ctx2D
 */

// ---- tenzoo 形式（JSON）。拡張子 .tenzoo
// ベクトル図形・レイヤ・下絵（画像は data URL で埋め込み）をすべて保持する。
/** @param {TzDocument} doc */
export function serializeDocument (doc) {
  const d = structuredClone(doc)
  stampDocument(d, { modified: true })
  return JSON.stringify(d, null, 1)
}

const f2 = (/** @type {number} */ n) => (Math.round(n * 1000) / 1000).toString()

const fin = (/** @type {unknown} */ v) => typeof v === 'number' && Number.isFinite(v)
const pageDims = (/** @type {PageSize | null | undefined} */ page) => {
  const w = Number(page && page.width); const h = Number(page && page.height)
  if (!(w > 0 && Number.isFinite(w) && h > 0 && Number.isFinite(h))) throw new Error('用紙の大きさが正しくありません。')
  return { w, h }
}

/**
 * 点の SVG（実寸 mm）。
 * mode: 'dots'（点を円で描く）| 'swell'（立体コピー用：黒の円）
 * opts.outlines: [{paths, closed}] を細線で重ねる（確認用）
 * @param {Dot[]} dots
 * @param {PageSize} page
 * @param {DotsSvgOptions} [opts]
 */
export function dotsToSVG (dots, page, opts = {}) {
  const { w, h } = pageDims(page)
  const color = escapeXml(opts.color || '#000')
  /** @type {Record<string, any[]>} */
  const bySize = { L: [], M: [], S: [] }
  for (const d of dots) if (fin(d.x) && fin(d.y)) (bySize[d.size] || bySize.M).push(d)
  const scale = opts.dotScale || 1
  let body = ''
  for (const [s, list] of Object.entries(bySize)) {
    if (!list.length) continue
    const r = (DOT_SIZES[s].d / 2) * scale
    body += `<g data-size="${s}" fill="${color}">` + list.map(d => `<circle cx="${f2(d.x)}" cy="${f2(d.y)}" r="${f2(r)}"/>`).join('') + '</g>\n'
  }
  const back = (opts.back || []).filter(d => fin(d.x) && fin(d.y))
  if (back.length) { // 裏の点（表から見るとへこみ）：白抜きの円
    body += '<g data-side="back" fill="none" stroke="' + color + '" stroke-width="0.25">' + back.map(d => `<circle cx="${f2(d.x)}" cy="${f2(d.y)}" r="${f2((DOT_SIZES[d.size] || DOT_SIZES.M).d / 2 * scale)}"/>`).join('') + '</g>\n'
  }
  if (opts.outlines) {
    body += '<g fill="none" stroke="#999" stroke-width="0.2">' + opts.outlines.map(o => o.paths.map(p =>
      `<${o.closed ? 'polygon' : 'polyline'} points="${p.filter(q => fin(q[0]) && fin(q[1])).map(q => f2(q[0]) + ',' + f2(q[1])).join(' ')}"/>`).join('')).join('') + '</g>\n'
  }
  const title = (opts.title ? `<title>${escapeXml(opts.title)}</title>` : '') + (opts.desc ? `<desc>${escapeXml(opts.desc)}</desc>` : '')
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">${title}
<rect width="100%" height="100%" fill="#fff"/>
${body}</svg>
`
}

export const escapeXml = (/** @type {any} */ s) => String(s).replace(/[<>&"']/g, c => (/** @type {Record<string, string>} */ ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]))

// ---- PNG（ブラウザのみ）。dpi 指定で実寸の画像を作る
/** @param {Dot[]} dots @param {PageSize} page @param {number} [dpi] @param {{ color?: string, dotScale?: number }} [opts] */
export async function dotsToPNG (dots, page, dpi = 300, opts = {}) {
  const pxPerMm = dpi / 25.4
  const W = Math.round(page.width * pxPerMm); const H = Math.round(page.height * pxPerMm)
  const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H })
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D コンテキストを取得できませんでした。')
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = opts.color || '#000'
  const scale = opts.dotScale || 1
  for (const d of dots) {
    ctx.beginPath()
    ctx.arc(d.x * pxPerMm, d.y * pxPerMm, (DOT_SIZES[d.size] || DOT_SIZES.M).d / 2 * scale * pxPerMm, 0, Math.PI * 2)
    ctx.fill()
  }
  return setPngDpi(await canvasPNG(canvas), dpi)
}

/**
 * キャンバスの PNG。OffscreenCanvas（convertToBlob）でも、ふつうのキャンバス（toBlob）でも
 * @param {OffscreenCanvas | HTMLCanvasElement} canvas
 * @returns {Promise<Blob>}
 */
function canvasPNG (canvas) {
  return 'convertToBlob' in canvas
    ? canvas.convertToBlob({ type: 'image/png' })
    : new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(new Error('PNG 画像を作れませんでした（解像度が高すぎる可能性があります）。')), 'image/png'))
}

// PNG に pHYs チャンクを入れて、印刷時に実寸になるようにする（既にある pHYs は置き換える）
/** @param {Blob} blob @param {number} dpi */
async function setPngDpi (blob, dpi) {
  const buf = new Uint8Array(await blob.arrayBuffer())
  const ppm = Math.round(dpi / 0.0254)
  const chunk = new Uint8Array(21)
  const dv = new DataView(chunk.buffer)
  dv.setUint32(0, 9)
  chunk.set([0x70, 0x48, 0x59, 0x73], 4) // 'pHYs'
  dv.setUint32(8, ppm); dv.setUint32(12, ppm); chunk[16] = 1
  dv.setUint32(17, crc32(chunk.subarray(4, 17)))
  const bdv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  let off = 8; let physStart = -1; let physEnd = -1
  while (off + 12 <= buf.length) {
    const len = bdv.getUint32(off)
    const next = off + 12 + len
    if (next > buf.length) break
    if (buf[off + 4] === 0x70 && buf[off + 5] === 0x48 && buf[off + 6] === 0x59 && buf[off + 7] === 0x73) {
      physStart = off; physEnd = next; break
    }
    off = next
  }
  const at = physStart >= 0 ? physStart : 33
  const tail = physStart >= 0 ? physEnd : 33
  const out = new Uint8Array(buf.length - (tail - at) + 21)
  out.set(buf.subarray(0, at)); out.set(chunk, at); out.set(buf.subarray(tail), at + 21)
  return new Blob([out], { type: 'image/png' })
}
/** @type {Uint32Array | undefined} */
let CRC_TABLE
/** @param {Uint8Array} u8 */
function crc32 (u8) {
  if (!CRC_TABLE) {
    CRC_TABLE = new Uint32Array(256)
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC_TABLE[n] = c >>> 0 }
  }
  let c = 0xffffffff
  for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

// ---- PDF（実寸、ベクトル）。立体コピー用の印刷原稿などに。
// 依存ライブラリなしの最小実装：点は円（ベジェ4本）で黒く塗る。
/** @param {{ dots: Dot[], page: PageSize }[]} pages @param {{ dotScale?: number }} [opts] */
export function dotsToPDF (pages, opts = {}) {
  const mm = 72 / 25.4
  const scale = opts.dotScale || 1
  return pdfFile(pages.map(({ dots, page }) => {
    const { h } = pageDims(page)
    const H = h * mm
    let cs = '0 g\n'
    for (const d of dots) {
      if (!(fin(d.x) && fin(d.y))) continue
      cs += pdfCircle(d.x * mm, H - d.y * mm, (DOT_SIZES[d.size] || DOT_SIZES.M).d / 2 * scale * mm) + ' f\n'
    }
    return { cs, page }
  }))
}
const K = 0.5522847498
/** @param {number} x @param {number} y @param {number} r */
function pdfCircle (x, y, r) {
  const k = r * K
  return `${n(x + r)} ${n(y)} m ${n(x + r)} ${n(y + k)} ${n(x + k)} ${n(y + r)} ${n(x)} ${n(y + r)} c ` +
    `${n(x - k)} ${n(y + r)} ${n(x - r)} ${n(y + k)} ${n(x - r)} ${n(y)} c ` +
    `${n(x - r)} ${n(y - k)} ${n(x - k)} ${n(y - r)} ${n(x)} ${n(y - r)} c ` +
    `${n(x + k)} ${n(y - r)} ${n(x + r)} ${n(y - k)} ${n(x + r)} ${n(y)} c`
}
// ページの描画命令（cs）から PDF を作る
/** @param {{ cs: string, page: PageSize }[]} pages */
function pdfFile (pages) {
  const mm = 72 / 25.4
  /** @type {(string | null)[]} */
  const objs = []
  const add = (/** @type {string | null} */ s) => { objs.push(s); return objs.length }
  const catalogId = add(null); const pagesId = add(null)
  /** @type {number[]} */
  const pageIds = []
  for (const { cs, page } of pages) {
    const { w, h } = pageDims(page)
    const contentId = add(`<< /Length ${cs.length} >>\nstream\n${cs}endstream`)
    pageIds.push(add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${n(w * mm)} ${n(h * mm)}] /Contents ${contentId} 0 R /Resources << >> >>`))
  }
  objs[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`
  objs[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map(i => i + ' 0 R').join(' ')}] /Count ${pageIds.length} >>`
  let out = '%PDF-1.4\n'
  /** @type {number[]} */
  const offsets = []
  objs.forEach((o, i) => { offsets.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n` })
  const xref = out.length
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offsets.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return new TextEncoder().encode(out)
}

// ---- 立体コピーのインク（swell.js の documentInk）：線・面・点を黒で、余白を白で描く
/** @param {Point[][]} rings @param {(v: number) => string} f */
const ringPath = (rings, f) => rings.filter(r => r && r.length).map(r => r.filter(q => fin(q[0]) && fin(q[1])).map((q, i) => (i ? 'L' : 'M') + f(q[0]) + ' ' + f(q[1])).join(' ') + ' Z').join(' ')

/** インクの SVG（実寸 mm） */
// 面（塗りつぶし・塗った模様・塗った矢じり）を濃い灰色にするときの灰色（0 は黒、1 は白）。
// Round Table『Guidelines for Producing Accessible Graphics』（2022）：立体コピーの広い黒い面は泡立ちやすく、濃い灰色のほうがよいことがある
export const AREA_GRAY = 0.25
const clamp01 = (/** @type {any} */ g) => Math.max(0, Math.min(1, Number.isFinite(+g) ? +g : 0))
const grayHex = (/** @type {any} */ g) => '#' + Math.round(clamp01(g) * 255).toString(16).padStart(2, '0').repeat(3)

/** opts.areaGray：面の色を灰色（0〜1）にする。線・点は黒のまま @param {Ink[]} items @param {PageSize} page @param {InkOptions} [opts] */
export function inkToSVG (items, page, opts = {}) {
  const { w, h } = pageDims(page)
  const color = escapeXml(opts.color || '#000')
  const areaColor = opts.areaGray != null ? grayHex(opts.areaGray) : color
  let clips = 0
  /** @param {Ink[]} list @returns {string} */
  const el = (list) => list.map(it => {
    const c = it.white ? '#fff' : it.t === 'area' ? areaColor : color
    if (it.t === 'clip') {
      const id = 'clip' + (++clips)
      return `<clipPath id="${id}"><path d="${ringPath(it.rings, f2)}"/></clipPath><g clip-path="url(#${id})">${el(it.items)}</g>`
    }
    if (it.t === 'dot') return fin(it.x) && fin(it.y) && fin(it.r) ? `<circle cx="${f2(it.x)}" cy="${f2(it.y)}" r="${f2(it.r)}" fill="${c}"/>` : ''
    if (it.t === 'area') return `<path d="${ringPath(it.rings, f2)}" fill="${c}" fill-rule="evenodd"/>`
    const pts = (it.pts || []).filter(q => fin(q[0]) && fin(q[1]))
    if (!pts.length) return ''
    return `<${it.closed ? 'polygon' : 'polyline'} points="${pts.map(q => f2(q[0]) + ',' + f2(q[1])).join(' ')}" fill="none" stroke="${c}" stroke-width="${f2(it.w)}" stroke-linecap="round" stroke-linejoin="round"/>`
  }).filter(Boolean).join('\n')
  const title = (opts.title ? `<title>${escapeXml(opts.title)}</title>` : '') + (opts.desc ? `<desc>${escapeXml(opts.desc)}</desc>` : '')
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}">${title}
<rect width="100%" height="100%" fill="#fff"/>
${el(items)}
</svg>
`
}

/** インクを canvas に描く。ctx の座標は mm にしておく（setTransform など） @param {Ctx2D} ctx @param {Ink[]} items @param {InkOptions} [opts] */
export function inkToCanvas (ctx, items, opts = {}) {
  const color = opts.color || '#000'
  const areaColor = opts.areaGray != null ? grayHex(opts.areaGray) : color
  const rings = (/** @type {Point[][]} */ rs) => { ctx.beginPath(); for (const r of rs) { r.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath() } }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  for (const it of items) {
    if (it.t === 'clip') { ctx.save(); rings(it.rings); ctx.clip('evenodd'); inkToCanvas(ctx, it.items, opts); ctx.restore(); continue }
    const c = it.white ? (opts.paper || '#fff') : it.t === 'area' ? areaColor : color
    if (it.t === 'dot') { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(it.x, it.y, it.r, 0, Math.PI * 2); ctx.fill() } else if (it.t === 'area') { ctx.fillStyle = c; rings(it.rings); ctx.fill('evenodd') } else {
      ctx.strokeStyle = c; ctx.lineWidth = it.w
      ctx.beginPath(); it.pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))
      if (it.closed) ctx.closePath()
      ctx.stroke()
    }
  }
}

/** インクの PNG（実寸、dpi 指定）。ブラウザのみ @param {Ink[]} items @param {PageSize} page @param {number} [dpi] @param {InkOptions} [opts] */
export async function inkToPNG (items, page, dpi = 300, opts = {}) {
  const k = dpi / 25.4
  const W = Math.round(page.width * k); const H = Math.round(page.height * k)
  const canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(W, H) : Object.assign(document.createElement('canvas'), { width: W, height: H })
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('2D コンテキストを取得できませんでした。')
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H)
  ctx.setTransform(k, 0, 0, k, 0, 0)
  inkToCanvas(ctx, items, opts)
  return setPngDpi(await canvasPNG(canvas), dpi)
}

/** インクの PDF（実寸、ベクトル）。pages: [{ items, page }]。opts.areaGray：面の灰色（0〜1） @param {{ items: Ink[], page: PageSize }[]} pages @param {InkOptions} [opts] */
export function inkToPDF (pages, opts = {}) {
  const mm = 72 / 25.4
  return pdfFile(pages.map(({ items, page }) => {
    const { h } = pageDims(page)
    const H = h * mm
    const X = (/** @type {number} */ v) => n(v * mm); const Y = (/** @type {number} */ v) => n(H - v * mm)
    /** @param {Point[] | undefined} pts @param {boolean} [closed] */
    const path = (pts, closed) => {
      const ok = (pts || []).filter(q => fin(q[0]) && fin(q[1]))
      if (!ok.length) return ''
      return ok.map((q, i) => `${X(q[0])} ${Y(q[1])} ${i ? 'l' : 'm'}`).join(' ') + (closed ? ' h' : '')
    }
    /** @param {Ink[]} list @returns {string} */
    const draw = (list) => {
      let cs = ''
      for (const it of list) {
        if (it.t === 'clip') {
          const cp = (it.rings || []).map(r => path(r, true)).filter(Boolean).join(' ')
          if (cp) cs += `q ${cp} W* n\n${draw(it.items)}Q\n`
          continue
        }
        const g = it.white ? '1' : '0'
        if (it.t === 'dot') {
          if (fin(it.x) && fin(it.y) && fin(it.r)) cs += `${g} g ${pdfCircle(it.x * mm, H - it.y * mm, it.r * mm)} f\n`
        } else if (it.t === 'area') {
          const ap = (it.rings || []).map(r => path(r, true)).filter(Boolean).join(' ')
          if (ap) cs += `${it.white ? '1' : opts.areaGray != null ? n(clamp01(opts.areaGray)) : '0'} g ${ap} f*\n`
        } else {
          const sp = path(it.pts, it.closed)
          if (sp && fin(it.w)) cs += `${g} G ${n(it.w * mm)} w ${sp} S\n`
        }
      }
      return cs
    }
    return { cs: '1 J 1 j\n' + draw(items), page }
  }))
}
const n = (/** @type {number} */ v) => (Math.round(v * 100) / 100).toString()

// 点字テキスト（Unicode 点字）として書き出す。点字図形の確認用
/** @param {number[]} cells */
export function cellsToUnicodeText (cells) {
  return cells.map(c => c === -1 ? '\n' : String.fromCharCode(0x2800 + c)).join('')
}
