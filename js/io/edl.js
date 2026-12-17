// @ts-check
// エーデル（EDEL）の点図ファイル .edl の読み書き
//
// 公開仕様はなく、次の解析結果による（docs/format.md も参照）:
//   1行目  "EDEL" + 用紙名（B5 / A4）+ "," + 点の最小の y + "," + 最大の y     例: EDELB5,33,485
//   2行目～ 「点の大きさ（1桁）」＋「点の座標（x 2文字, y 2文字）」の繰り返し
//   座標は 2 文字の 26 進数（'@'=0 …）で、値 = (上位-64)*26 + (下位-64)。A4 では上位に '[' '\'（27, 28）も現れる
//   点は (y, x) の昇順。点の大きさが変わるところで行を変える。行末は CRLF、最後の行のあとに改行はない
//   点の大きさ: 1=小, 2=中（点字の点）, 3=大（ESA721 の ESC ESC D 0/1/2）、4=補点（エーデルの「補」。画面だけに出し、印刷しない）
//   1目盛り（エーデルの「ドット」）: 横 0.3454mm（ESA721 の1ステップ）、縦 約0.3356mm（ESA721 の 0.3175mm に
//   印刷時の縦横比の補正 1.0571 を掛けたもの）。1マス=15、片面の1行≒31（エーデルの既定のグリッド間隔）
//   B5（8×10インチ）は 480×684 点、A4（10×11インチ）は 600×745 点。範囲の外の点は書かない
// 読み込みだけ残す形式:
//   - .edlx（しばらく tenzoo と minatani/dotplotkit の形式だった。今は点だけの .tenzoo に置き換えた）:
//     大きさ 5/6/7 は裏面の 1/2/3（表から見た座標）、4 は .edl と同じく補点。"EDEL..." のヘッダ行がページの始まり（複数ページ）
//   - 以前の両面用 .edl（裏面を 4/5/6 で書いたもの）：大きさ 5 か 6 があって 7 がなければ、そのとおりに読む
//   - 複数ページの .edl（各ページの先頭にヘッダ行）
// 書くのはエーデルで開ける .edl だけ（表の点 1～3）。複数の図は .sebk の図 Zu_1.edl, Zu_2.edl, …（ezi.js の writeSEBKFigures）

import { PROFILES } from '../profiles.js'
/** @import { EdlPage, EdlWriteDot } from '../../types/tenzoo.js' */

const G = /** @type {{ dx: number, dy: number }} */ (PROFILES.esa721.grid)
export const EDL_UNIT_X = G.dx
export const EDL_UNIT_Y = G.dy
export const EDL_MAX = 31 * 26 + 25 // 2文字で表せる最大（上位 '_' まで）
// エーデルの作図領域（B5 は 480×684 点、A4 は 600×745 点。エーデルＳの使い方 5.(1)③）
/** @type {Record<string, { x: number, y: number }>} */
export const EDL_AREAS = { B5: { x: 479, y: 683 }, A4: { x: 599, y: 744 } }

/** @type {Record<number, string>} */
const KIND_TO_SIZE = { 1: 'S', 2: 'M', 3: 'L' }
/** @type {Record<string, string>} */
export const SIZE_TO_KIND = { S: '1', M: '2', L: '3' }
export const AUX_KIND = 4 // 補点
export const BACK_KIND = 4 // 裏面の点は 表の大きさ + 4（5/6/7）
export const isEDLX = (/** @type {unknown} */ name) => /\.edlx$/i.test(String(name || ''))

/** @param {string} s @param {number} i */
const dec2 = (s, i) => {
  const hi = s.charCodeAt(i); const lo = s.charCodeAt(i + 1)
  if (hi < 64 || hi > 95 || lo < 64 || lo > 95) return -1
  return (hi - 64) * 26 + (lo - 64)
}
const enc2 = (/** @type {number} */ n) => String.fromCharCode(64 + Math.floor(n / 26)) + String.fromCharCode(64 + (n % 26))

/** @param {string} text */
export function isEDL (text) { return /^EDEL/.test(text) }

/**
 * .edl・.edlx の文字列を読む（複数ページにも対応）。opts: { name: ファイル名（.edlx か）, legacy: 以前の両面用 .edl として読むか（省くと中身で決める） }
 * 戻り値: { pages: [{ paper, header, dots: [{x, y, size, side, ux, uy, kind}] }], legacy }
 * 補点（4）は size 'A'（印刷しない）。互換のため、1ページ目の paper / dots も上に置く。
 * @param {string} text
 * @param {{ name?: string, legacy?: boolean | null }} [opts]
 */
export function parseEDL (text, { name = '', legacy = null } = {}) {
  const lines = String(text).replace(/\x1a/g, '').split(/\r?\n/)
  if (!isEDL(lines[0] || '')) throw new Error('エーデルの点図ファイル（.edl）ではないようです。')
  /** @type {EdlPage[]} */
  const pages = []
  /** @type {EdlPage | null} */
  let page = null
  /** @type {[EdlPage, number, number, number][]} */
  const raw = [] // [page, k, ux, uy]
  for (const ln of lines) {
    if (!ln) continue
    if (isEDL(ln)) {
      page = { header: ln, paper: ln.slice(4).split(',')[0] || 'B5', dots: [] }
      pages.push(page)
      continue
    }
    const k = +ln[0]
    if (!(k >= 1 && k <= 7)) continue
    for (let i = 1; i + 3 < ln.length; i += 4) {
      const ux = dec2(ln, i); const uy = dec2(ln, i + 2)
      if (ux >= 0 && uy >= 0) raw.push([/** @type {EdlPage} */ (page), k, ux, uy])
    }
  }
  if (legacy == null) { // 以前の両面用 .edl：裏面を 4/5/6 で書いた（5 か 6 があり、7 がない）
    const ks = new Set(raw.map(r => r[1]))
    legacy = !isEDLX(name) && (ks.has(5) || ks.has(6)) && !ks.has(7)
  }
  const back = legacy ? 3 : BACK_KIND
  for (const [pg, k, ux, uy] of raw) {
    const d = { x: ux * EDL_UNIT_X, y: uy * EDL_UNIT_Y, ux, uy }
    if (k > back) pg.dots.push({ ...d, size: KIND_TO_SIZE[k - back], side: 'back', kind: String(k - back) })
    else if (k === AUX_KIND) pg.dots.push({ ...d, size: 'A', side: 'front', kind: '4' })
    else pg.dots.push({ ...d, size: KIND_TO_SIZE[k], side: 'front', kind: String(k) })
  }
  return { pages, paper: pages[0].paper, dots: pages[0].dots, legacy }
}

/**
 * 点の並びを1ページ分の .edl にする。表の点（1～3）だけを書く（補点・裏面の点は書かない）。
 * dots: [{x, y, size, side?}]（mm、または ux/uy 目盛り）。opts: { paper: 'B5'|'A4', area: {x, y}, empty }
 * empty: 点がなくてもヘッダだけのページにする（表と裏のページをそろえるとき）。戻り値: { text, warnings, count }
 * @param {EdlWriteDot[]} dots
 * @param {{ paper?: string, area?: { x: number, y: number }, empty?: boolean }} [opts]
 */
export function writeEDL (dots, opts = {}) {
  const paper = opts.paper || 'B5'
  const area = opts.area || EDL_AREAS[paper] || EDL_AREAS.B5
  /** @type {string[]} */
  const warnings = []
  /** @type {Map<string, { ux: number, uy: number, k: number, kind: string }>} */
  const best = new Map()
  let clipped = 0; let back = 0
  for (const d of dots) {
    const ux = d.ux != null ? Math.round(d.ux) : Math.round(/** @type {number} */ (d.x) / EDL_UNIT_X)
    const uy = d.uy != null ? Math.round(d.uy) : Math.round(/** @type {number} */ (d.y) / EDL_UNIT_Y)
    const aux = d.size === 'A'
    if (aux) continue // 補点は印刷しないので .edl には書かない
    if (!(ux >= 0 && uy >= 0 && ux <= area.x && uy <= area.y)) { clipped++; continue }
    if (d.side === 'back') { back++; continue } // 裏面の点は .edl には書かない
    const k = +(SIZE_TO_KIND[d.size] || '2')
    // 同じ座標に点が重なったら大きい方を残す
    const key = ux + ',' + uy
    const cur = best.get(key)
    if (!cur || k > cur.k) best.set(key, { ux, uy, k, kind: String(k) })
  }
  const pts = [...best.values()]
  if (clipped) warnings.push(`用紙（${paper}）の点を打てる範囲の外にある点 ${clipped} 個を省きました。`)
  if (back) warnings.push(`裏面の点 ${back} 個は .edl には書けないので省きました（表と裏の 2 つの .edl か、.tenzoo に書き出します）。`)
  if (!pts.length) {
    if (opts.empty) return { text: `EDEL${paper},0,0`, warnings, count: 0 }
    throw new Error('書き出す点がありません。')
  }
  pts.sort((a, b) => a.uy - b.uy || a.ux - b.ux)
  const out = [`EDEL${paper},${pts[0].uy},${pts[pts.length - 1].uy}`]
  let line = ''
  /** @type {string | null} */
  let kind = null
  for (const p of pts) {
    if (p.kind !== kind) { if (line) out.push(line); kind = p.kind; line = p.kind }
    line += enc2(p.ux) + enc2(p.uy)
  }
  if (line) out.push(line)
  return { text: out.join('\r\n'), warnings, count: pts.length }
}

/**
 * 以前の複数ページの .edl（ページを順に並べる。エーデルは最初のページしか読まない）。pages: [{ dots, paper, area }]。点のないページはヘッダだけにする
 * @param {{ dots: EdlWriteDot[], paper?: string, area?: { x: number, y: number } }[]} pages
 */
export function writeEDLPages (pages) {
  const parts = pages.map(p => writeEDL(p.dots, { ...p, empty: pages.length > 1 }))
  return { text: parts.map(p => p.text).join('\r\n'), warnings: [...new Set(parts.flatMap(p => p.warnings))], count: parts.reduce((a, p) => a + p.count, 0) }
}

// バイト列 ⇔ 文字列（.edl は ASCII のみ）
export const bytesToLatin1 = (/** @type {Uint8Array} */ u8) => { let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]); return s }
export const latin1ToBytes = (/** @type {string} */ s) => Uint8Array.from(s, c => c.charCodeAt(0) & 0xff)
