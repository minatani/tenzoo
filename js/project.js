// @ts-check
// 2つの保存形式
//   完成データ（.tenzoo）  : 今の図だけ（ベクトルの図形・レイヤ）。履歴や編集中の状態は含まない
//   プロジェクト（.tenzooproj）: 今の図（すべてのレイヤ・下絵）＋変更履歴＋編集中の状態（表示・道具・設定・選択）
// 仕様は docs/tenzoo-format.md の「完成データとプロジェクト」を参照
import { FORMAT, FORMAT_VERSION, normalizeDocument, isUnderlayLayer, stampDocument } from './model.js'
import { APP_VERSION } from './version.js'
/** @import { TzDocument, Layer, FinishOptions } from '../types/tenzoo.js' */

export const PROJECT_FORMAT = 'tenzoo-project'
export const PROJECT_VERSION = 1

// 編集中の状態として保存する項目（state のキー）
export const WORKSPACE_KEYS = [
  'tool', 'drawStyle', 'fillStyle', 'fillOutline', 'dotSize', 'view', 'display', 'showGrid', 'gridSize', 'snapGrid', 'snapLength', 'unit',
  'previewSnap', 'showCells', 'snapCells', 'showReading', 'showAux', 'tzk', 'markerShape', 'markerDot', 'markerClear', 'markMode', 'cornerMark', 'eraserMode', 'eraserSize', 'cursor', 'polySides', 'tableRows', 'tableCols', 'snapDots', 'showCenter', 'guides', 'showGuides', 'snapGuides', 'lockGuides'
]

/**
 * @param {Record<string, any>} state アプリの状態（app.js の state）
 * @param {Record<string, any>} [extra]
 */
export function workspaceOf (state, extra = {}) {
  /** @type {Record<string, any>} */
  const w = {}
  for (const k of WORKSPACE_KEYS) if (state[k] !== undefined) w[k] = JSON.parse(JSON.stringify(state[k]))
  w.selection = [...state.selection]
  return { ...w, ...extra }
}

/**
 * @param {Record<string, any>} state アプリの状態（app.js の state）
 * @param {any} w 保存してあった編集中の状態（ここで確かめる）
 */
export function applyWorkspace (state, w) {
  if (!w || typeof w !== 'object') return
  const plain = (/** @type {any} */ x) => !!x && typeof x === 'object' && !Array.isArray(x)
  for (const k of WORKSPACE_KEYS) {
    if (!Object.hasOwn(w, k) || w[k] === undefined) continue
    const v = w[k]
    if (k === 'gridSize') { if (typeof v === 'number' && Number.isFinite(v) && v > 0) state[k] = v; continue }
    if (k === 'view') {
      if (plain(v) && Number.isFinite(v.zoom) && v.zoom > 0 && Number.isFinite(v.panX) && Number.isFinite(v.panY)) {
        state.view = { zoom: v.zoom, panX: v.panX, panY: v.panY }
      }
      continue
    }
    if (k === 'tool' || k === 'display' || k === 'unit' || k === 'dotSize' || k === 'markerShape' || k === 'markerDot' || k === 'markMode' || k === 'eraserMode') {
      if (typeof v === 'string' && v) state[k] = v
      continue
    }
    if (k === 'drawStyle' || k === 'fillStyle' || k === 'cornerMark') {
      if (plain(v)) state[k] = JSON.parse(JSON.stringify(v))
      continue
    }
    if (k === 'guides') {
      if (Array.isArray(v)) state.guides = v.filter(g => plain(g) && (g.axis === 'x' || g.axis === 'y') && Number.isFinite(g.at)).map(g => ({ axis: g.axis, at: g.at }))
      continue
    }
    if (k === 'cursor') {
      if (v === null || (Array.isArray(v) && v.length === 2 && Number.isFinite(v[0]) && Number.isFinite(v[1]))) state.cursor = v ? [v[0], v[1]] : null
      continue
    }
    state[k] = JSON.parse(JSON.stringify(v))
  }
  if (Array.isArray(w.selection)) state.selection = new Set(w.selection.filter((/** @type {unknown} */ id) => typeof id === 'string'))
}

/**
 * 保存するときのプロジェクトの版の番号（新しい版のプロジェクトを開いて保存し直しても下げない）
 * @param {unknown} v
 * @returns {number}
 */
export function savedProjectVersion (v) {
  const n = Number(v)
  return Number.isInteger(n) && n > PROJECT_VERSION ? n : PROJECT_VERSION
}

/**
 * プロジェクトのオブジェクト（JSON にする前）
 * @param {TzDocument} doc
 * @param {{ patchFormat: string, undo: any[], redo: any[] } | null | undefined} history
 * @param {Record<string, any> | null | undefined} workspace
 * @param {{ version?: unknown }} [opts]
 */
export function buildProject (doc, history, workspace, { version } = {}) {
  return {
    format: PROJECT_FORMAT,
    version: savedProjectVersion(version),
    saved: new Date().toISOString(),
    app: 'tenzoo',
    appVersion: APP_VERSION,
    document: stampDocument(JSON.parse(JSON.stringify(doc))),
    history,
    workspace
  }
}

/** @param {any} obj */
export function isProject (obj) { return !!obj && obj.format === PROJECT_FORMAT }

/**
 * この tenzoo より新しい版の形式か（プロジェクトなら、プロジェクトか中の図のどちらか）。開く前に知らせるのに使う
 * @param {any} obj 読み込んだ JSON
 */
export function isNewerFormat (obj) {
  if (!obj || typeof obj !== 'object') return false
  if (isProject(obj)) return Number(obj.version) > PROJECT_VERSION || !!(obj.document && Number(obj.document.version) > FORMAT_VERSION)
  return Number(obj.version) > FORMAT_VERSION
}

/**
 * 保存したソフトの版（meta.appVersion。プロジェクトなら appVersion）。書いていない古いファイルは null
 * @param {any} obj 読み込んだ JSON
 * @returns {string | null}
 */
export function writtenBy (obj) {
  if (!obj || typeof obj !== 'object') return null
  const v = isProject(obj) ? (obj.appVersion || (obj.document && obj.document.meta && obj.document.meta.appVersion)) : (obj.meta && obj.meta.appVersion)
  return typeof v === 'string' && v ? v : null
}

/**
 * プロジェクトを読む（検査と補完）。戻り値: { document, history, workspace, version }
 * @param {any} obj 読み込んだ JSON
 */
export function readProject (obj) {
  if (!isProject(obj)) throw new Error('tenzoo のプロジェクトではありません。')
  if (obj.version > PROJECT_VERSION) console.warn('新しい版の tenzoo プロジェクトです。一部の情報が失われる可能性があります。')
  const document = normalizeDocument(obj.document)
  /** @type {{ undo: any[], redo: any[] } | null} */
  let history = null
  const h = obj.history
  if (h && h.patchFormat === 'tenzoo-json-patch-1' && Array.isArray(h.undo) && Array.isArray(h.redo)) {
    const ok = (/** @type {any} */ e) => e && Array.isArray(e.patch)
    history = { undo: h.undo.filter(ok), redo: h.redo.filter(ok) }
  }
  return { document, history, workspace: obj.workspace || null, version: savedProjectVersion(obj.version) }
}

/**
 * 完成データにする。
 * opts: { hidden: 隠したレイヤも含める, underlays: 下絵レイヤも含める, merge: 見えているレイヤを1枚にまとめる（下絵レイヤはまとめない） }
 * @param {TzDocument} doc
 * @param {FinishOptions} [opts]
 * @returns {TzDocument}
 */
export function finishedDocument (doc, opts = {}) {
  /** @type {TzDocument} */
  const d = JSON.parse(JSON.stringify(doc))
  stampDocument(d, { modified: true })
  if (!opts.underlays) d.layers = d.layers.filter(l => !isUnderlayLayer(l))
  if (!opts.hidden) d.layers = d.layers.filter(l => l.visible)
  const under = d.layers.filter(isUnderlayLayer)
  d.layers = d.layers.filter(l => !isUnderlayLayer(l))
  if (!d.layers.length) throw new Error('見えているレイヤがありません。')
  if (opts.merge && d.layers.length > 1) {
    // 表と裏は別々にまとめる
    /** @type {Layer[]} */
    const out = []
    for (const side of ['front', 'back']) {
      const ls = d.layers.filter(l => (l.side || 'front') === side)
      if (!ls.length) continue
      out.push({ ...ls[0], name: side === 'back' ? '裏面' : ((d.meta && d.meta.title) || '図'), visible: true, locked: false, objects: ls.flatMap(l => l.objects) })
    }
    d.layers = out
  }
  if (!d.layers.find(l => l.id === d.activeLayer)) d.activeLayer = d.layers[0].id
  d.layers = [...under, ...d.layers] // 下絵レイヤはいちばん奥
  delete d.underlays
  return d
}
