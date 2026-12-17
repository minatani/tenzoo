// @ts-check
// ファイルの扱い（開く・上書き保存・名前を付けて保存・最近使ったファイル）のうち、画面に依存しない部分。
// 「今の図のファイル」は { name, format: 'tenzooproj' | 'tenzoo', handle, fin }。
//   図の一覧（このブラウザに保管した図。library.js）から開いた図は { name, format: 'library', id }。
//   handle：File System Access API のファイルの取っ手（Chrome・Edge など）。使えないブラウザでは null で、上書き保存はダウンロードになる
//   fin：完成データ（.tenzoo）に書くときのオプション（finishedDocument の opts）
import { buildProject, finishedDocument } from './project.js'
/** @import { TzDocument, CurrentFile, LibraryFile, SaveFormat, FinishOptions, RecentEntry } from '../types/tenzoo.js' */

/**
 * 保存できる形式。picker：showSaveFilePicker の types
 * @type {Record<SaveFormat, { label: string, ext: string, picker: { description: string, accept: Record<string, string[]> } }>}
 */
export const SAVE_FORMATS = {
  tenzooproj: { label: 'プロジェクト（.tenzooproj：レイヤ・下絵・変更履歴・編集中の状態）', ext: '.tenzooproj', picker: { description: 'tenzoo プロジェクト', accept: { 'application/json': ['.tenzooproj'] } } },
  tenzoo: { label: '完成データ（.tenzoo：今の図。変更履歴は含まない）', ext: '.tenzoo', picker: { description: 'tenzoo 完成データ', accept: { 'application/json': ['.tenzoo'] } } }
}

/** 開いた図を上書き保存するときの完成データのオプション：開いたファイルにあったもの（隠したレイヤ・下絵）を落とさない */
/** @type {FinishOptions} */
export const KEEP_ALL = { hidden: true, underlays: true, merge: false }

/**
 * ファイル名から tenzoo の形式（上書き保存できる形式でなければ null）
 * @param {string | null | undefined} name
 * @returns {SaveFormat | null}
 */
export function formatOfName (name) {
  if (/\.tenzooproj$/i.test(name || '')) return 'tenzooproj'
  if (/\.(tenzoo|json)$/i.test(name || '')) return 'tenzoo'
  return null
}

/**
 * 名前に形式の拡張子を付ける（tenzoo の拡張子は付け替える）。使えない文字は _ に
 * @param {string | null | undefined} name
 * @param {SaveFormat} format
 * @returns {string}
 */
export function fileNameFor (name, format) {
  const base = String(name || '').trim().replace(/\.(tenzooproj|tenzoo|json)$/i, '').replace(/[\\/:*?"<>|]/g, '_') || 'tenzoo'
  return base + SAVE_FORMATS[format].ext
}

/**
 * ファイルに書く中身（文字列）。project：buildProject の引数 { doc, history, workspace }
 * @param {SaveFormat} format
 * @param {{ doc: TzDocument, history?: any, workspace?: any, fin?: FinishOptions }} project
 * @returns {string}
 */
export function fileText (format, { doc, history, workspace, fin }) {
  if (format === 'tenzooproj') return JSON.stringify(buildProject(doc, history, workspace))
  if (format === 'tenzoo') return JSON.stringify(finishedDocument(doc, fin || KEEP_ALL), null, 1)
  throw new Error(`保存できない形式です（${format}）。`)
}

/**
 * ブラウザのタブ・ウィンドウの題：保存していない変更があれば先頭に ●
 * @param {string | undefined} title
 * @param {CurrentFile | null | undefined} file
 * @param {boolean} dirty
 * @returns {string}
 */
export function windowTitle (title, file, dirty) {
  return `${dirty ? '● ' : ''}${title || '無題'}${file ? `（${file.name}）` : ''} - tenzoo`
}

/**
 * 今の図のファイルを、見出しの横に出す文（読み上げにもそのまま使える）
 * @param {CurrentFile | null | undefined} file
 * @param {boolean} dirty
 * @returns {string}
 */
export function fileLabel (file, dirty) {
  if (!file) return 'まだ保存していません' // 題はファイルの名前ではない（新しい図は、保存するまでどこにも残らない）
  return `${file.name}${isLibraryFile(file) ? '（図の一覧）' : ''}${dirty ? '・未保存の変更あり' : ''}`
}

export const RECENT_MAX = 10

/**
 * 最近使ったファイルの一覧に加える（新しい順。same は既にある項目のうち同じファイルの位置、なければ -1）
 * @param {RecentEntry[] | null | undefined} list
 * @param {RecentEntry} entry
 * @param {number} [same]
 * @returns {RecentEntry[]}
 */
export function pushRecent (list, entry, same = -1) {
  const rest = (list || []).filter((_, i) => i !== same)
  return [entry, ...rest].slice(0, RECENT_MAX)
}

/**
 * 上書き保存の先：今の図のファイルがなければ null（名前を付けて保存へ）
 * @param {CurrentFile | null | undefined} file
 * @returns {CurrentFile | null}
 */
export function overwriteTarget (file) {
  return file && (/** @type {Record<string, unknown>} */ (SAVE_FORMATS)[file.format] || isLibraryFile(file)) ? file : null
}

/**
 * 図の一覧（このブラウザに保管した図）の図か
 * @param {any} file
 * @returns {file is LibraryFile}
 */
export function isLibraryFile (file) {
  return !!file && file.format === 'library' && typeof file.id === 'string' && !!file.id
}

/**
 * 開き直したときに戻す「今の図のファイル」（覚えておいたものが使えなければ null）
 * @param {any} f 覚えておいたもの
 * @param {FinishOptions} [keepAll]
 * @returns {CurrentFile | null}
 */
export function restoredFile (f, keepAll = KEEP_ALL) {
  if (!f || !f.name) return null
  if (isLibraryFile(f)) return { name: f.name, format: 'library', id: f.id }
  if (!/** @type {Record<string, unknown>} */ (SAVE_FORMATS)[f.format]) return null
  return { name: f.name, format: f.format, handle: f.handle && f.handle.kind === 'file' ? f.handle : null, fin: f.fin || keepAll }
}
