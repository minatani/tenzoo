// @ts-check
// 図の一覧（このブラウザの中に保管する図）。UXレポート（2026/12/9）1.1 の「サムネイル付きのファイル一覧から選んで削除・複製」。
// ブラウザはパソコンのフォルダを自由に見られないので、図をこのブラウザの保存領域（IndexedDB）に保管し、一覧から開く・複製・削除する。
// 画面に依存しない部分（node のテストで確かめる）。保存領域は get・put・del を持つもの（storage.js か、テストの Map）を渡す。
//   'library'：一覧の目録 [{ id, name, created, updated, pages, objects, paper, thumb }]（サムネイルも入れて、一覧をすぐ出せるように）
//   'lib:<id>'：図の中身（プロジェクト .tenzooproj と同じ形。開くと変更履歴も続けて使える）
import { buildProject, readProject, isProject } from './project.js'
import { normalizeDocument } from './model.js'
import { documentDots } from './raster.js'
import { DOT_SIZES } from './profiles.js'
/** @import { TzDocument, LibraryEntry, LibraryThumb, KeyValueStore } from '../types/tenzoo.js' */

const INDEX = 'library'
const dataKey = (/** @type {string} */ id) => 'lib:' + id

export const LIB_THUMB_W = 120 // 一覧の絵の幅（CSS ピクセル）。高さは用紙の縦横比から
const f1 = (/** @type {number} */ v) => Math.round(v * 10) / 10

/**
 * 図の 1 ページ目の、用紙全体の小さな絵。点は raster.js の documentDots（印刷と同じ点）。
 * 返り値 { w, h（mm）, solid, ring, aux（SVG の path の d） }。重なる点は、絵の 1 ピクセルごとに 1 つにまとめる。
 * @param {TzDocument} doc
 * @param {number} [page]
 * @returns {LibraryThumb}
 */
export function pageThumb (doc, page = 1) {
  const w = doc.page.width; const hh = doc.page.height
  const scale = LIB_THUMB_W / w // ピクセル / mm
  const minR = 0.8 / scale
  const order = (/** @type {string} */ s) => s === 'L' ? 3 : s === 'M' ? 2 : s === 'S' ? 1 : 0
  const cell = new Map()
  for (const d of documentDots(doc, { page, merge: false, aux: true })) {
    const k = Math.round(d.x * scale) + ',' + Math.round(d.y * scale)
    const prev = cell.get(k)
    if (!prev || order(d.size) > order(prev.size)) cell.set(k, d)
  }
  const solid = []; const ring = []; const aux = []
  for (const d of cell.values()) {
    const r = f1(Math.max(minR, (DOT_SIZES[d.size] || DOT_SIZES.M).d / 2))
    const seg = `M${f1(d.x - r)} ${f1(d.y)}a${r} ${r} 0 1 0 ${f1(2 * r)} 0a${r} ${r} 0 1 0 ${f1(-2 * r)} 0`
    if (d.size === 'A') aux.push(seg)
    else if (d.side === 'back') ring.push(seg)
    else solid.push(seg)
  }
  return { w, h: hh, solid: solid.join(''), ring: ring.join(''), aux: aux.join('') }
}

/**
 * 目録の 1 項目（id・name・日時は呼ぶ側が決める）
 * @param {TzDocument} doc
 * @param {{ id: string, name?: string, created: string, updated: string }} info
 * @returns {LibraryEntry}
 */
export function entryOf (doc, { id, name, created, updated }) {
  const drawing = doc.layers.filter(l => l.role !== 'underlay')
  return {
    id,
    name: String(name || (doc.meta && doc.meta.title) || '無題').trim() || '無題',
    created,
    updated,
    pages: new Set(drawing.map(l => l.page || 1)).size || 1,
    objects: drawing.reduce((n, l) => n + (l.objects || []).length, 0),
    paper: doc.page.paper || `${doc.page.width}×${doc.page.height}mm`,
    thumb: pageThumb(doc, 1)
  }
}

/**
 * 複製の名前：「名前 のコピー」、使われていれば「名前 のコピー 2」…
 * @param {string} name
 * @param {Iterable<string>} names
 * @returns {string}
 */
export function copyName (name, names) {
  const used = new Set(names)
  const base = `${name} のコピー`
  if (!used.has(base)) return base
  for (let i = 2; ; i++) if (!used.has(`${base} ${i}`)) return `${base} ${i}`
}

/**
 * 並べ方：'updated'（新しい順）か 'name'（名前順）
 * @template {{ name: string, updated?: string }} T
 * @param {T[]} list
 * @param {'updated' | 'name'} [by]
 * @returns {T[]}
 */
export function sortEntries (list, by = 'updated') {
  const a = [...list]
  if (by === 'name') return a.sort((x, y) => x.name.localeCompare(y.name, 'ja') || (y.updated || '').localeCompare(x.updated || ''))
  return a.sort((x, y) => (y.updated || '').localeCompare(x.updated || ''))
}

/**
 * 一覧の項目のことばの説明（読み上げ・マウスを重ねたときに出す）
 * @param {LibraryEntry} e
 * @param {(iso: string) => string} [fmt] 日時の書き方
 * @returns {string}
 */
export function describeEntry (e, fmt = t => t) {
  return `${e.name}、${fmt(e.updated)}に保存、${e.paper}、${e.pages > 1 ? `${e.pages} ページ、` : ''}図形 ${e.objects} 個`
}

const newLibId = () => 'L' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
const nowIso = () => new Date().toISOString()

/**
 * 目録（保管した図の一覧）
 * @param {KeyValueStore} st
 * @returns {Promise<LibraryEntry[]>}
 */
export async function listLibrary (st) {
  const v = await st.get(INDEX)
  return Array.isArray(v) ? v : []
}
/** @param {KeyValueStore} st @param {LibraryEntry[]} list */
async function putIndex (st, list) {
  if (await st.put(INDEX, list) === false) throw new Error('このブラウザの保存領域に書き込めませんでした（空きが足りないかもしれません）。')
}
/** @param {KeyValueStore} st @param {string} id @param {any} project */
async function putData (st, id, project) {
  if (await st.put(dataKey(id), project) === false) throw new Error('このブラウザの保存領域に書き込めませんでした（空きが足りないかもしれません）。')
}

/**
 * 図を一覧に保管する。id があればその項目を上書き、なければ新しい項目。
 * project：buildProject の結果（{ document, history, workspace } を持つプロジェクト）。返り値は目録の項目
 * @param {KeyValueStore} st
 * @param {{ document: any, history?: any, workspace?: any }} project
 * @param {{ id?: string, name?: string }} [opts]
 * @returns {Promise<LibraryEntry>}
 */
export async function saveToLibrary (st, project, { id, name } = {}) {
  const list = await listLibrary(st)
  const doc = normalizeDocument(project.document)
  const old = id && list.find(e => e.id === id)
  const t = nowIso()
  const e = entryOf(doc, { id: old ? old.id : newLibId(), name: name || (old && old.name) || (doc.meta && doc.meta.title), created: old ? old.created : t, updated: t })
  await putData(st, e.id, project)
  await putIndex(st, old ? list.map(x => x.id === e.id ? e : x) : [...list, e])
  return e
}

/**
 * ファイルの中身（.tenzoo・.tenzooproj を JSON.parse したもの）をプロジェクトの形に
 * @param {any} obj
 */
export function projectFromFile (obj) {
  if (isProject(obj)) { readProject(obj); return obj } // 読めるか確かめる（読めなければ例外）
  return buildProject(normalizeDocument(obj), { patchFormat: 'tenzoo-json-patch-1', undo: [], redo: [] }, {})
}

/**
 * 保管した図の中身（プロジェクト）。なければ null
 * @param {KeyValueStore} st
 * @param {string} id
 */
export async function loadEntry (st, id) {
  const v = await st.get(dataKey(id))
  return v || null
}

/**
 * 選んだ図を複製する。返り値は新しい項目の配列
 * @param {KeyValueStore} st
 * @param {string[]} ids
 * @returns {Promise<LibraryEntry[]>}
 */
export async function duplicateEntries (st, ids) {
  let list = await listLibrary(st)
  const made = []
  for (const id of ids) {
    const src = list.find(e => e.id === id)
    const data = src && await loadEntry(st, id)
    if (!data) continue
    const t = nowIso()
    const e = { ...src, id: newLibId(), name: copyName(src.name, list.map(x => x.name)), created: t, updated: t }
    await putData(st, e.id, data)
    list = [...list, e]
    made.push(e)
  }
  await putIndex(st, list)
  return made
}

/**
 * 選んだ図を削除する。返り値は削除した数
 * @param {KeyValueStore} st
 * @param {string[]} ids
 * @returns {Promise<number>}
 */
export async function deleteEntries (st, ids) {
  const drop = new Set(ids)
  const list = await listLibrary(st)
  const rest = list.filter(e => !drop.has(e.id))
  await putIndex(st, rest) // 先に目録から外す（途中で止まっても、一覧に壊れた項目が残らないように）
  for (const id of drop) await st.del(dataKey(id))
  return list.length - rest.length
}

/**
 * 名前を変える（図の中の題も同じ名前にする）
 * @param {KeyValueStore} st
 * @param {string} id
 * @param {string} name
 * @returns {Promise<LibraryEntry>}
 */
export async function renameEntry (st, id, name) {
  const n = String(name || '').trim()
  if (!n) throw new Error('名前が空です。')
  const list = await listLibrary(st)
  const e = list.find(x => x.id === id)
  if (!e) throw new Error('一覧にありません。')
  const data = await loadEntry(st, id)
  if (data && data.document && data.document.meta) { data.document.meta.title = n; await putData(st, id, data) }
  const ne = { ...e, name: n }
  await putIndex(st, list.map(x => x.id === id ? ne : x))
  return ne
}
