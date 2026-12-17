// @ts-check
// ファイルメニュー：保存した状態に戻す・コピーを保存・同じ設定でもう一度書き出す・印刷（ページと面を選ぶ）・ファイルの情報・最近使ったファイルのうち、画面に依存しない部分。
// 画面（ダイアログ・メニュー）は app.js
import { SAVE_FORMATS, isLibraryFile, RECENT_MAX } from './files.js'
import { formatBytes } from './help.js'
/** @import { CurrentFile, RecentEntry, LibraryEntry, Page } from '../types/tenzoo.js' */
/** @typedef {CurrentFile | null | undefined} MaybeFile */

// ---- 保存した状態に戻す
/**
 * 今の図のファイルを、保存した状態に読み直せるか（このブラウザから読めるファイル・図の一覧の図だけ。ダウンロードで保存したファイルは読めない）
 * @param {MaybeFile} file
 * @returns {boolean}
 */
export function canRevert (file) {
  if (!file) return false
  if (isLibraryFile(file)) return true
  return !!(SAVE_FORMATS[file.format] && file.handle)
}

/**
 * 保存した状態に戻せないときの理由（メニューの読み上げ・知らせに使う）
 * @param {MaybeFile} file
 * @returns {string}
 */
export function revertReason (file) {
  if (canRevert(file)) return ''
  if (!file) return 'まだファイルに保存していません'
  if (!isLibraryFile(file) && SAVE_FORMATS[file.format] && !file.handle) return 'このブラウザは、保存したファイルを読み直せません（ダウンロードで保存したため）'
  return 'このファイルは読み直せません'
}

// ---- コピーを保存
/**
 * コピーの名前の候補：「名前のコピー」（拡張子は外す）
 * @param {string | null | undefined} name
 * @returns {string}
 */
export function copyName (name) {
  const base = String(name || '').trim().replace(/\.(tenzooproj|tenzoo|json)$/i, '') || '無題'
  return /のコピー$/.test(base) ? base : `${base}のコピー`
}

// ---- もう一度書き出す（前回と同じ設定）
/** 書き出しの形式の名前（書き出しダイアログの「形式」と同じ） */
/** @type {Record<string, string>} */
export const EXPORT_FORMATS = {
  tenzoo: '完成データ（.tenzoo）',
  tenzooproj: 'プロジェクト（.tenzooproj）',
  'tenzoo-dots': '完成データ（点だけ。dotplotkit で印刷）',
  edl: 'エーデル（.edl）',
  ezi: 'エーデル（.edl＋.ezi）',
  sebk: 'エーデル（.sebk）',
  esa: 'ESA721 送信用データ（.esa）',
  pdf: 'PDF',
  svg: 'SVG',
  png: 'PNG'
}
/** 書き出しダイアログで初めに選ばれている形式。tenzoo 独自の形式（完成データ）を先にする（0.48.0 から。それまではエーデル（.edl）） */
export const EXPORT_DEFAULT = 'tenzoo'
/** @type {Record<string, string>} */
export const EXPORT_TARGETS = { visible: '見えているレイヤ', all: 'すべてのレイヤ', active: '作業中のレイヤ' }

/**
 * 書き出しの設定（書き出しダイアログで選んだもの）
 * @typedef {{ format: string, layers?: string, perLayer?: boolean, dpi?: number, dotScale?: number, fin?: Record<string, any>, [key: string]: any }} ExportOptions
 */

/**
 * 覚えておいた書き出しの設定を、読み上げ・メニューに出す文にする（なければ ''）
 * @param {ExportOptions | null | undefined} opts
 * @returns {string}
 */
export function describeExport (opts) {
  if (!opts || !EXPORT_FORMATS[opts.format]) return ''
  const parts = [EXPORT_FORMATS[opts.format]]
  if (!opts.format.startsWith('tenzoo')) {
    parts.push((opts.layers && EXPORT_TARGETS[opts.layers]) || EXPORT_TARGETS.visible)
    if (opts.perLayer) parts.push('レイヤごとに別のファイル')
  }
  if (opts.format === 'png' && opts.dpi) parts.push(`${opts.dpi} dpi`)
  if (['pdf', 'png', 'svg'].includes(opts.format) && opts.dotScale && opts.dotScale !== 1) parts.push(`点の大きさ ${opts.dotScale} 倍`)
  return parts.join('、')
}

/**
 * 書き出しの設定を覚える形にする（入れ子の fin も写す。書き出しの途中で書き換えられても、覚えたものは変わらない）
 * @param {ExportOptions} opts
 * @returns {ExportOptions}
 */
export function rememberExport (opts) {
  return { ...opts, fin: { ...(opts.fin || {}) } }
}

// ---- 印刷
export const PRINT_WHICH = { all: 'すべてのページ', current: '今のページ' }
/** 裏点使用モードの図の、印刷する面 */
export const PRINT_SIDES = {
  overlay: '表の点と、裏の点（白抜き）を重ねる',
  front: '表の点だけ',
  back: '裏の点だけ（左右反転。紙を裏返して見た向き）'
}

/**
 * 印刷するページの番号（pages：図のページの番号の昇順、current：見ているページ）
 * @param {number[] | null | undefined} pages
 * @param {number} current
 * @param {'all' | 'current'} [which]
 * @returns {number[]}
 */
export function printPages (pages, current, which = 'all') {
  const list = pages && pages.length ? pages : [1]
  if (which === 'current') return [list.includes(current) ? current : list[0]]
  return [...list]
}

/**
 * 点を左右に反転する（用紙の幅 width mm。裏の点を、紙を裏返して見た向きにする）
 * @template {{ x: number }} D
 * @param {D[]} dots
 * @param {number} width
 * @returns {D[]}
 */
export function mirrorDots (dots, width) {
  return dots.map(d => ({ ...d, x: width - d.x }))
}

/**
 * 1 ページの点を、印刷する面に分ける。戻り値 { dots, back }（back は白抜きで重ねる裏の点）
 * duplex でない図は、裏の点を印刷しない（書き出しと同じ）
 * @template {{ x: number, side?: string }} D
 * @param {D[]} dots
 * @param {'overlay' | 'front' | 'back' | string} side
 * @param {boolean} duplex
 * @param {number} width
 * @returns {{ dots: D[], back: D[] }}
 */
export function printSide (dots, side, duplex, width) {
  const front = dots.filter(d => d.side !== 'back')
  if (!duplex) return { dots: front, back: [] }
  const back = dots.filter(d => d.side === 'back')
  if (side === 'front') return { dots: front, back: [] }
  if (side === 'back') return { dots: mirrorDots(back, width), back: [] }
  return { dots: front, back }
}

const esc = (/** @type {unknown} */ s) => String(s).replace(/[<>&"']/g, c => (/** @type {Record<string, string>} */ ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]))

/**
 * 印刷用の HTML：1 ページを 1 枚の紙に実寸（mm）で。svgs：ページごとの SVG の文字列
 * @param {string[]} svgs
 * @param {{ width: number, height: number }} page
 * @param {string} [title]
 * @returns {string}
 */
export function printHTML (svgs, page, title) {
  const w = Number(page.width); const ht = Number(page.height)
  if (!(w > 0 && Number.isFinite(w) && ht > 0 && Number.isFinite(ht))) throw new Error('用紙の大きさが正しくありません。')
  const body = svgs.map(s => String(s).replace(/^<\?xml[^>]*>\s*/, '')).join('\n')
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline';"><title>${esc(title || 'tenzoo')}</title><style>@page{size:${w}mm ${ht}mm;margin:0}html,body{margin:0}svg{display:block;width:${w}mm;height:${ht}mm;break-after:page;page-break-after:always}svg:last-of-type{break-after:auto;page-break-after:auto}</style></head><body>${body}</body></html>`
}

/**
 * 印刷する紙の枚数の説明（読み上げ）
 * @param {number[]} pageNums
 * @param {{ width: number, height: number }} page
 * @returns {string}
 */
export function printSummary (pageNums, page) {
  const n = pageNums.length
  return `${n > 1 ? `${n} 枚（${pageNums.join('・')} 枚目）` : '1 枚'}、${page.width}×${page.height} mm`
}

// ---- ファイルの情報
/**
 * 保存先の説明
 * @param {MaybeFile} file
 * @returns {string}
 */
export function fileWhere (file) {
  if (!file) return 'まだ保存していません'
  if (isLibraryFile(file)) return 'このブラウザの図の一覧'
  if (file.handle) return 'ファイル（上書き保存で、そのファイルに直接書き込みます）'
  return 'ファイル（このブラウザでは、上書き保存は同じ名前でダウンロードします）'
}

/**
 * 形式の説明
 * @param {MaybeFile} file
 * @returns {string}
 */
export function fileFormatLabel (file) {
  if (!file) return '－'
  if (isLibraryFile(file)) return 'プロジェクト（図の一覧に保管。変更履歴も含む）'
  return (SAVE_FORMATS[file.format] && SAVE_FORMATS[file.format].label) || file.format || '－'
}

/**
 * ファイルの情報の行 [見出し, 内容]。
 * info：{ file, dirty, savedAt, bytes, title, pages, layers, objects, autosaveOk, lastExport }、fmt：時刻を文字にする関数
 * @param {{ file?: CurrentFile | null, dirty?: boolean, savedAt?: number | null, bytes?: number, title?: string, pages?: number, layers?: number, objects?: number, autosaveOk?: boolean, lastExport?: ExportOptions | null }} info
 * @param {(t: number) => string} [fmt]
 * @returns {string[][]}
 */
export function fileInfoRows (info, fmt = t => new Date(t).toISOString()) {
  const { file, dirty } = info
  const rows = [
    ['題', info.title || '無題'],
    ['ファイル', file ? file.name : 'なし（まだ保存していません）'],
    ['保存先', fileWhere(file)],
    ['形式', fileFormatLabel(file)],
    ['状態', dirty ? '保存していない変更があります' : file ? '保存した状態です' : '変更はありません']
  ]
  if (info.savedAt) rows.push(['最後に開いた・保存した時刻', fmt(info.savedAt)])
  rows.push(['大きさの目安', `${formatBytes(/** @type {number} */ (info.bytes))}（プロジェクトとして保存したとき）`])
  rows.push(['中身', `${info.pages || 1} ページ、レイヤ ${info.layers || 0} 枚、図形 ${info.objects || 0} 個`])
  rows.push(['保存した状態に戻す', canRevert(file) ? '使えます' : `使えません（${revertReason(file)}）`])
  rows.push(['自動保存', info.autosaveOk === false ? 'できませんでした（このブラウザの容量が足りないなど）' : 'このブラウザに自動で保存しています（開き直すと戻ります）'])
  const ex = describeExport(info.lastExport)
  if (ex) rows.push(['前回の書き出し', ex])
  return rows
}

// ---- 最近使ったファイル
/**
 * 開ける項目：ファイルの取っ手があるもの（File System Access が使えるブラウザ）と、図の一覧の図
 * @param {RecentEntry[] | null | undefined} list
 * @returns {RecentEntry[]}
 */
export function usableRecent (list) {
  return (list || []).filter(r => r && (isLibraryFile(r) || r.handle))
}

/**
 * 図の一覧の図が、最近使ったファイルのどこにあるか（なければ -1）
 * @param {RecentEntry[] | null | undefined} list
 * @param {MaybeFile} file
 * @returns {number}
 */
export function recentLibraryIndex (list, file) {
  return (list || []).findIndex(r => isLibraryFile(r) && isLibraryFile(file) && r.id === file.id)
}

/**
 * 最近使ったファイルの項目にする形
 * @param {CurrentFile} file
 * @param {number} [time]
 * @returns {RecentEntry}
 */
export function recentEntry (file, time = Date.now()) {
  return isLibraryFile(file)
    ? { name: file.name, format: 'library', id: file.id, time }
    : { name: file.name, format: file.format, handle: file.handle, time }
}

/**
 * 図の一覧と合わせる：一覧から消した図の項目を外し、名前を変えた図は新しい名前にする。
 * lib：listLibrary の結果（null なら合わせない）
 * @param {RecentEntry[] | null | undefined} list
 * @param {{ id: string, name: string }[] | null} lib
 * @returns {RecentEntry[]}
 */
export function syncRecent (list, lib) {
  if (!lib) return [...(list || [])]
  const names = new Map(lib.map(e => [e.id, e.name]))
  /** @type {RecentEntry[]} */
  const out = []
  for (const r of list || []) {
    if (!r) continue
    if (isLibraryFile(r)) {
      if (!names.has(r.id)) continue
      out.push(names.get(r.id) === r.name ? r : { ...r, name: /** @type {string} */ (names.get(r.id)) })
    } else out.push(r)
  }
  return out.slice(0, RECENT_MAX)
}

/**
 * 項目を 1 つ外す
 * @param {RecentEntry[] | null | undefined} list
 * @param {number} i
 * @returns {RecentEntry[]}
 */
export function removeRecent (list, i) {
  return (list || []).filter((_, k) => k !== i)
}

/**
 * 項目の読み上げ（名前・どこ・時刻）
 * @param {RecentEntry} r
 * @param {(t: number) => string} [fmt]
 * @returns {string}
 */
export function describeRecent (r, fmt = t => new Date(t).toISOString()) {
  return `${r.name}${isLibraryFile(r) ? '（図の一覧）' : ''}${r.time ? `　${fmt(r.time)}` : ''}`
}
