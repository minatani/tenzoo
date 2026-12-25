// @ts-check
// アプリの状態と操作（元に戻す・やり直すを含む）
import {
  newDocument, newLayer, newId, activeLayer, findObject, defaultStyle, defaultFill, transformObject,
  bboxOf, normalizeDocument, LAYER_COLORS, isUnderlayLayer, settleUnderlays
} from './model.js'
import { unionBox, mTranslate, apply } from './geometry.js'
import { normalizeGroups, memberIds, groupMembers, expressionOf, withExpression } from './groups.js'
import { objectDots } from './raster.js'
import { diff, applyPatch } from './history.js'
import { describeChange } from './a11y.js'
import { settlePages, nextLayerName, moveLayerInPage } from './layout.js'
import { roleTable } from './roles.js'
import { selectionUnits, alignOffsets, distributeOffsets, invertedSelection, stepOrder, ALIGN_MODES } from './edit.js'
/** @import { TzDocument, Layer, Shape, NewShape, LooseShape, Group, Point, SizedPoint, BBox } from '../types/tenzoo.js' */
/** @import { PatchOp } from './history.js' */
/** @import { MoveUnit } from './edit.js' */
/** @import { Expression } from './groups.js' */
/** @typedef {string | { toast: string }} StoreEvent 変わったもの（'doc'・'selection' など）か、知らせる文 */
/** @typedef {{ label: string, time: string, patch: PatchOp[] }} HistoryEntry */

/** @type {Set<(what: StoreEvent) => void>} */
const listeners = new Set()
export const on = (/** @type {(what: StoreEvent) => void} */ fn) => { listeners.add(fn); return () => listeners.delete(fn) }
const emit = (/** @type {StoreEvent} */ what) => { for (const fn of listeners) fn(what) }

export const state = {
  doc: newDocument('EB5'),
  selection: /** @type {Set<string>} */ (new Set()),
  tool: 'select',
  // 新しく描く図形のスタイル（何も選んでいないときにパネルで変える）
  drawStyle: { ...defaultStyle() },
  fillStyle: { ...defaultFill() },
  fillOutline: true,
  dotSize: 'M', // 点の道具の大きさ
  view: { zoom: 3, panX: 40, panY: 40 },
  display: 'dots',
  showGrid: false,
  showRuler: false, // 定規（上と左の mm 目盛り）
  hoverPos: /** @type {number[] | null} */ (null), // マウスの位置（mm。定規の印。保存しない）
  guides: /** @type {{ axis: 'x' | 'y', at: number }[]} */ ([]), // ガイド [{ axis: 'x' | 'y', at: mm }]（画面だけ。プロジェクトの編集中の状態に入る）
  showGuides: true,
  snapGuides: true,
  lockGuides: false,
  guidePreview: /** @type {any} */ (null), // 動かしているガイド（保存しない）
  showPrintArea: true, // 点を打てる範囲（ESA721）の枠
  gridSize: 5,
  snapGrid: false,
  snapLength: false, // 長さを 1 ドットごとにそろえる
  viewPage: 1, // 画面に出しているページ（分図などで 2 枚以上のとき）
  selectFilter: 'all', // 選択の道具で選ぶ対象（C5）
  selectMode: 'only', // 'only'：その対象だけ、'except'：その対象を除いて
  auxCenter: false, // 円・正多角形の中心に補点を置く
  practice: /** @type {{ id: string, show: boolean, dots: any[] } | null} */ (null), // まねて描く練習：{ id, show, dots }（保存しない）
  markMode: 'symbol', // 記号の道具で置くもの：symbol（記号）・right（直角マーク）・angle（角度マーク）
  cornerMark: { length: 15, radius: 20, gap: 5 }, // 直角・角度マークの寸法（ドット）
  unit: 'mm', // 座標・長さの表示で先に出す単位（mm か dot）
  previewSnap: true, // プリンタの格子に合わせて表示
  cursor: /** @type {number[] | null} */ (null), // キーボード操作のカーソル（mm）
  kbStep: /** @type {number | null} */ (null), // キーボードの手描きで 1 回に動く長さ（mm。null なら保存したものか 1）
  marks: /** @type {{ x: number, y: number, kind?: string, x2?: number, y2?: number }[]} */ ([]), // 検査・比較の印（画面だけ。保存しない。別の図を開くと消える）
  dirty: false
}

// ---- 変更履歴（元に戻す・やり直す）
// 版ごとの文書全体ではなく、版と版の差分（パッチ）だけを持つ。
// undoStack[i] = { label, time, patch }: 今の版にパッチを当てると1つ前の版になる
// redoStack[i] = { label, time, patch }: 今の版にパッチを当てると1つ先の版になる
/** @type {HistoryEntry[]} */
const undoStack = []
/** @type {HistoryEntry[]} */
const redoStack = []
const LIMIT = 500
let lastDoc = JSON.parse(JSON.stringify(state.doc)) // 最後に記録した版（state.doc とは別の複製）
const stamp = (/** @type {TzDocument} */ d) => { const c = { ...d, meta: { ...d.meta } }; delete c.meta.modified; return JSON.stringify(c) }

/**
 * @param {StoreEvent} [what]
 * @param {string} [label] 変更履歴の見出し（省くと違いから作る）
 */
export function commit (what = 'doc', label) {
  const snapNoTime = stamp(state.doc)
  if (snapNoTime === stamp(lastDoc)) { emit(what); return }
  const modified = new Date().toISOString()
  state.doc.meta = { ...state.doc.meta, modified }
  const cur = JSON.parse(JSON.stringify(state.doc))
  undoStack.push({ label: label || describeChange(lastDoc, cur), time: modified, patch: diff(cur, lastDoc) })
  if (undoStack.length > LIMIT) undoStack.shift()
  redoStack.length = 0
  lastDoc = cur
  state.dirty = true
  emit(what)
}
/** @param {TzDocument} prev @param {StoreEvent} to */
function moveTo (prev, to) {
  state.doc = JSON.parse(JSON.stringify(prev))
  // 前の版のプロジェクトの履歴で、下絵が文書の underlays にあった版に戻ったとき：表示には下絵レイヤに移す
  // （lastDoc は履歴のままにする。次の変更の差分に、移した分が入る）
  if (Array.isArray(state.doc.underlays)) settleUnderlays(state.doc)
  lastDoc = prev
  pruneSelection()
  state.dirty = true
  emit(to)
}
export function undo () {
  if (!undoStack.length) return null
  const e = /** @type {HistoryEntry} */ (undoStack.pop())
  const prev = applyPatch(lastDoc, e.patch)
  redoStack.push({ label: e.label, time: e.time, patch: diff(prev, lastDoc) })
  moveTo(prev, 'doc')
  return e.label
}
export function redo () {
  if (!redoStack.length) return null
  const e = /** @type {HistoryEntry} */ (redoStack.pop())
  const next = applyPatch(lastDoc, e.patch)
  undoStack.push({ label: e.label, time: e.time, patch: diff(next, lastDoc) })
  moveTo(next, 'doc')
  return e.label
}
export const canUndo = () => undoStack.length > 0
export const canRedo = () => redoStack.length > 0

/** 履歴の一覧（古い順）。current は今の版の位置（0 = 最初の版） */
export function historyList () {
  return {
    done: undoStack.map(e => ({ label: e.label, time: e.time })),
    undone: [...redoStack].reverse().map(e => ({ label: e.label, time: e.time })),
    current: undoStack.length
  }
}
/**
 * 履歴の位置 n（0 = 最初の版、done の長さ = 今）まで戻る・進む
 * @param {number} n
 */
export function gotoHistory (n) {
  let guard = 0
  while (undoStack.length > n && guard++ < 10000) undo()
  while (undoStack.length < n && redoStack.length && guard++ < 10000) redo()
}

/** プロジェクト保存用：履歴をそのまま取り出す */
export function exportHistory () {
  return { patchFormat: 'tenzoo-json-patch-1', undo: undoStack.map(e => ({ ...e })), redo: redoStack.map(e => ({ ...e })) }
}

/**
 * @param {any} doc
 * @param {{ keepHistory?: boolean, history?: { undo: HistoryEntry[], redo: HistoryEntry[] } | null }} [opts]
 */
export function loadDocument (doc, { keepHistory = false, history = null } = {}) {
  state.doc = normalizeDocument(doc)
  state.doc.groups = normalizeGroups(state.doc.groups)
  state.selection.clear()
  state.marks = [] // 前の図の検査・比較の印は、新しい図には関係ない（α版の報告：新規作成しても赤い円が残る）
  if (!keepHistory) { undoStack.length = 0; redoStack.length = 0 }
  if (history) {
    // 履歴の検査：最初の版までたどれることを確かめてから採用する
    try {
      let d = JSON.parse(JSON.stringify(state.doc))
      for (let i = history.undo.length - 1; i >= 0; i--) d = applyPatch(d, history.undo[i].patch)
      d = JSON.parse(JSON.stringify(state.doc))
      for (let i = history.redo.length - 1; i >= 0; i--) d = applyPatch(d, history.redo[i].patch)
      undoStack.push(...history.undo); redoStack.push(...history.redo)
    } catch (e) {
      console.warn(e)
      emit({ toast: '変更履歴を読み込めなかったため、図だけを開きました。' })
    }
  }
  lastDoc = JSON.parse(JSON.stringify(state.doc))
  state.dirty = false
  emit('load')
}

/**
 * 図をまるごと置き換える（変更履歴に 1 件として残る。元に戻せる）
 * @param {any} doc 読み込んだ図（normalizeDocument で整える）
 * @param {string} [label]
 */
export function replaceDocument (doc, label) {
  state.doc = normalizeDocument(doc)
  state.doc.groups = normalizeGroups(state.doc.groups)
  state.selection.clear()
  state.marks = []
  commit('load', label)
}

function pruneSelection () {
  for (const id of [...state.selection]) if (!findObject(state.doc, id)) state.selection.delete(id)
}

export const notify = (/** @type {StoreEvent} */ what) => emit(what)

// ---- 図形の追加・変更
/**
 * @param {NewShape} o
 * @param {string} [layerId] 省くと作業中のレイヤ
 * @returns {Shape | null}
 */
export function addObject (o, layerId) {
  const layer = layerId ? state.doc.layers.find(l => l.id === layerId) : activeLayer(state.doc)
  if (!layer || isUnderlayLayer(layer)) return null // 下絵レイヤには図形を置かない
  if (layer.locked) { emit({ toast: `レイヤ「${layer.name}」はロックされています。` }); return null }
  if (!layer.visible) layer.visible = true
  const obj = /** @type {Shape} */ ({ id: newId(), ...o })
  layer.objects.push(obj)
  return obj
}

/**
 * @param {string} id
 * @param {NewShape} newObj
 * @returns {Shape | null}
 */
export function replaceObject (id, newObj) {
  for (const l of state.doc.layers) {
    const i = l.objects.findIndex(o => o.id === id)
    if (i >= 0) { l.objects[i] = /** @type {Shape} */ ({ ...newObj, id }); return l.objects[i] }
  }
  return null
}

export function selectedObjects () {
  /** @type {Shape[]} */
  const out = []
  for (const l of state.doc.layers) for (const o of l.objects) if (state.selection.has(o.id)) out.push(o)
  return out
}

export function selectionBox () {
  /** @type {import('../types/tenzoo.js').BBox | null} */
  let b = null
  for (const o of selectedObjects()) b = unionBox(b, bboxOf(o, state.doc))
  return b
}

/** @param {number[]} m アフィン変換 */
export function transformSelection (m) {
  const areas = selectedRegionAreas()
  let changed = false
  for (const o of selectedObjects()) {
    const l = layerOf(o.id)
    if (l && l.locked) continue
    replaceObject(o.id, transformObject(o, m))
    changed = true
  }
  if (changed) setRegionAreas(areas, m)
}

// 領域グループの範囲（点の列で持つもの）は、メンバーがすべて選ばれているときに図形といっしょに動かす
export function selectedRegionAreas () {
  /** @type {{ g: Group, points: Point[] }[]} */
  const out = []
  for (const g of state.doc.groups || []) {
    if (g.kind !== 'region' || !g.area || typeof g.area !== 'object' || !('points' in g.area) || !g.area.points) continue
    const ids = memberIds(state.doc, g)
    if (ids.length && ids.every(id => state.selection.has(id))) out.push({ g, points: g.area.points.map(p => p.slice()) })
  }
  return out
}
/** @param {{ g: Group, points: Point[] }[]} areas @param {number[]} m */
export function setRegionAreas (areas, m) {
  for (const a of areas) a.g.area = { ...a.g.area, points: a.points.map(p => apply(m, p)) }
}

// ---- グループ
/** @param {Group} g */
export function addGroup (g) { (state.doc.groups = state.doc.groups || []).push(g); commit('groups', `グループ「${g.name}」を作る`); return g }
/** @param {string} id @param {Partial<Group>} patch @param {string} [label] */
export function updateGroup (id, patch, label) {
  const g = (state.doc.groups || []).find(g => g.id === id)
  if (!g) return null
  Object.assign(g, patch)
  commit('groups', label)
  return g
}
/** @param {string} id */
export function removeGroup (id) {
  const groups = state.doc.groups || []
  const g = groups.find(g => g.id === id)
  state.doc.groups = groups.filter(g => g.id !== id)
  if (g) commit('groups', `グループ「${g.name}」を解除`)
}
/**
 * グループのメンバーを選ぶ（ロックしたレイヤ・隠したレイヤのものは除く）
 * @param {string} id
 */
export function selectGroup (id) {
  const g = (state.doc.groups || []).find(g => g.id === id)
  if (!g) return 0
  state.selection = new Set(groupMembers(state.doc, g).filter(m => m.layer.visible && !m.layer.locked).map(m => m.object.id))
  emit('selection')
  return state.selection.size
}
/**
 * グループのメンバーの表現 target を一括で置き換える。戻り値: 変えた図形の数
 * @param {string} id
 * @param {string} target
 * @param {Expression} values
 */
export function replaceGroupExpression (id, target, values, { updateRule = true } = {}) {
  const g = (state.doc.groups || []).find(g => g.id === id)
  if (!g) return 0
  let n = 0
  for (const m of groupMembers(state.doc, g)) {
    if (m.layer.locked || !expressionOf(m.object, target)) continue
    replaceObject(m.object.id, withExpression(m.object, target, values, roleTable(state.doc))); n++
  }
  if (g.kind === 'style' && updateRule && g.rule && g.rule.target === target) {
    const ruleMatch = g.rule.match || {}
    const match = { ...ruleMatch, ...Object.fromEntries(Object.entries(values).filter(([k]) => k in ruleMatch)) }
    if (!match.role) delete match.role
    g.rule = { ...g.rule, match }
  }
  commit('groups', `グループ「${g.name}」の表現を変える`)
  return n
}

export function deleteSelection () {
  if (!state.selection.size) return
  for (const l of state.doc.layers) l.objects = l.objects.filter(o => !state.selection.has(o.id) || l.locked)
  state.selection.clear()
  commit()
}

/** @type {any[] | null} */
let clipboard = null
export function copySelection () {
  const objs = selectedObjects()
  if (objs.length) clipboard = structuredClone(objs)
  return objs.length
}
/** 切り取り：ロックしたレイヤの図形は残す。戻り値：切り取った数 */
export function cutSelection () {
  const n = selectedObjects().filter(o => { const l = layerOf(o.id); return !l || !l.locked }).length
  if (!n || !copySelection()) return 0
  deleteSelection()
  return n
}
const layerOf = (/** @type {string} */ id) => state.doc.layers.find(l => l.objects.some(o => o.id === id))
/** ほかのタブ・ウィンドウからクリップボードで受け取った図形を、貼り付けるものにする */
/** @param {Shape[] | null | undefined} objs */
export function setClipboard (objs) { clipboard = objs && objs.length ? structuredClone(objs) : clipboard }
export const hasClipboard = () => !!(clipboard && clipboard.length)
export const clipboardObjects = () => clipboard ? structuredClone(clipboard) : []
/** 図形を作業中のレイヤに加えて選ぶ（offset mm ずらす）。戻り値：加えた数（ロックしたレイヤなら 0） */
/** @param {Shape[]} objs @param {number} offset @param {string} label */
function pasteObjects (objs, offset, label) {
  const layer = activeLayer(state.doc)
  if (layer.locked) { emit({ toast: 'レイヤがロックされています。' }); return 0 }
  state.selection.clear()
  const m = mTranslate(offset, offset)
  for (const o of objs) {
    const n = { ...structuredClone(offset ? transformObject(o, m) : o), id: newId() }
    layer.objects.push(n)
    state.selection.add(n.id)
  }
  commit('doc', label)
  return objs.length
}
/** 貼り付け：続けて貼るたびに 5mm ずつずらす。戻り値：貼り付けた数 */
export function paste (offset = 5) {
  if (!clipboard || !clipboard.length) return 0
  const layer = activeLayer(state.doc)
  if (layer.locked) { emit({ toast: 'レイヤがロックされています。' }); return 0 }
  clipboard = clipboard.map(o => transformObject(o, mTranslate(offset, offset)))
  return pasteObjects(clipboard, 0, '貼り付け')
}
/** 同じ位置に貼り付け（コピーした元と同じ位置。ずらさない） */
export function pasteInPlace () {
  if (!clipboard || !clipboard.length) return 0
  return pasteObjects(clipboard, 0, '同じ位置に貼り付け')
}
/** 複製：クリップボードは変えない */
export function duplicateSelection () {
  const objs = selectedObjects()
  if (!objs.length) return 0
  return pasteObjects(objs, 5, '複製')
}
/** 選択の反転：作業中のレイヤ（対象を絞っているときは見えているロックしていないレイヤ）の、選んでいない図形を選ぶ */
export function selectInverse () {
  const layers = state.selectFilter && state.selectFilter !== 'all' ? state.doc.layers.filter(l => shownLayer(l) && !l.locked && !isUnderlayLayer(l)) : [activeLayer(state.doc)]
  const pool = layers.map(l => ({ ...l, objects: l.objects.filter(o => matchesFilter(o)) }))
  state.selection = invertedSelection(pool, state.selection)
  emit('selection')
  return state.selection.size
}
/** 選択の解除 */
export function selectNone () {
  const n = state.selection.size
  state.selection.clear()
  emit('selection')
  return n
}
// 単位（グループはまとめて）ごとに動かす。領域グループの範囲もいっしょに動かす
/** @param {MoveUnit[]} units @param {number[][]} offsets @param {string} label */
function moveUnits (units, offsets, label) {
  let moved = 0
  units.forEach((u, i) => {
    const [dx, dy] = offsets[i]
    if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) return
    const m = mTranslate(dx, dy)
    const ids = new Set(u.objects.map(o => o.id))
    for (const o of u.objects) replaceObject(o.id, transformObject(o, m))
    for (const g of state.doc.groups || []) {
      if (g.kind !== 'region' || !g.area || typeof g.area !== 'object' || !('points' in g.area) || !g.area.points) continue
      const mids = memberIds(state.doc, g)
      if (mids.length && mids.every(id => ids.has(id))) g.area = { ...g.area, points: g.area.points.map(p => apply(m, p)) }
    }
    moved++
  })
  if (moved) commit('doc', label)
  return moved
}
/**
 * 整列（mode は edit.js の ALIGN_MODES）。1 つだけ選んでいるときは frame（用紙の点を打てる範囲）に合わせる。戻り値：動いた単位の数
 * @param {string} mode
 * @param {BBox | null} frame
 */
export function alignSelection (mode, frame) {
  const units = selectionUnits(state.doc, state.selection).filter(u => !u.objects.some(o => { const l = layerOf(o.id); return !!(l && l.locked) }))
  return moveUnits(units, alignOffsets(units, mode, frame), ALIGN_MODES[mode])
}
/**
 * 等間隔に並べる（axis 'x'：左右、'y'：上下）。3 つ以上のとき。戻り値：動いた単位の数
 * @param {'x' | 'y'} axis
 */
export function distributeSelection (axis) {
  const units = selectionUnits(state.doc, state.selection).filter(u => !u.objects.some(o => { const l = layerOf(o.id); return !!(l && l.locked) }))
  return moveUnits(units, distributeOffsets(units, axis), axis === 'x' ? '左右に等間隔に並べる' : '上下に等間隔に並べる')
}
/**
 * 重なり順を 1 つ手前（'forward'）・1 つ奥（'backward'）へ。戻り値：動いたか
 * @param {'forward' | 'backward'} dir
 */
export function arrangeStep (dir) {
  let moved = false
  for (const l of state.doc.layers) {
    if (l.locked) continue
    const r = stepOrder(l.objects, state.selection, dir)
    if (r.moved) { l.objects = r.objects; moved = true }
  }
  if (moved) commit('doc', dir === 'forward' ? '1 つ手前へ' : '1 つ奥へ')
  return moved
}

/**
 * 選択の道具で選ぶ対象（C5）。f：'all'、点の大きさ 'S'・'M'・'L'・'A'（補点）、'braille'、'marker'、'fill'、'role:用途'。
 * 点の大きさは、線の点（面だけの図形は面の点）、点字・記号の点、点の図形ならどれかの点。
 * @param {LooseShape} o
 * @returns {boolean}
 */
export function matchesFilter (o, f = state.selectFilter, mode = state.selectMode) {
  if (!f || f === 'all') return true
  if (mode === 'except') return !matchesFilter(o, f, 'only') // 「〜を除く」（本の「対象点種から指定点種を除外」）
  const st = o.style || {}
  if (f === 'braille') return o.type === 'braille'
  if (f === 'marker') return o.type === 'marker'
  if (f === 'fill') return !!st.fill
  if (f.startsWith('role:')) return st.role === f.slice(5)
  if (o.type === 'braille') return (o.dot || 'M') === f
  if (o.type === 'dots') return o.points.some(p => (p[2] || st.dot) === f)
  if (st.stroke === false && st.fill) return (st.fill.dot || 'S') === f
  return (st.dot || 'M') === f
}
export function selectAll () {
  state.selection.clear()
  // 対象を絞っているときは、見えているレイヤ（ロックしていないもの）すべてから選ぶ
  const layers = state.selectFilter && state.selectFilter !== 'all' ? state.doc.layers.filter(l => shownLayer(l) && !l.locked) : [activeLayer(state.doc)]
  for (const l of layers) for (const o of l.objects) if (matchesFilter(o)) state.selection.add(o.id)
  emit('selection')
}

// 重なり順
/** @param {'front' | 'back'} dir */
export function arrange (dir) {
  let moved = false
  for (const l of state.doc.layers) {
    if (l.locked) continue
    const sel = l.objects.filter(o => state.selection.has(o.id))
    if (!sel.length) continue
    const rest = l.objects.filter(o => !state.selection.has(o.id))
    l.objects = dir === 'front' ? [...rest, ...sel] : [...sel, ...rest]
    moved = true
  }
  if (moved) commit()
}

// 選んだ図形を点に変換（ベクトル情報は失われる）
export function flattenSelection () {
  let changed = false
  for (const o of selectedObjects()) {
    const l = layerOf(o.id)
    if (l && l.locked) continue
    const dots = objectDots(o, state.doc)
    replaceObject(o.id, { type: 'dots', points: dots.map(d => /** @type {SizedPoint} */ ([d.x, d.y, d.size])), style: { ...defaultStyle() } })
    changed = true
  }
  if (changed) commit()
}

// ---- レイヤ
/** そのレイヤを画面に出しているか（表示されていて、いま見ているページのもの） */
export const shownLayer = (/** @type {Layer} */ l) => l.visible && (l.page || 1) === (state.viewPage || 1)
/** 文書のページの番号の一覧（layer.page。なければ 1 だけ） */
export const pagesOf = (/** @type {TzDocument} */ doc) => [...new Set(doc.layers.map(l => l.page || 1))].sort((a, b) => a - b)
/** 出しているページのいちばん上に、空のレイヤを足して作業中にする（名前はそのページで数えて「レイヤ n」） */
/** @param {string} [name] */
export function addLayer (name) {
  const page = state.viewPage || 1
  const n = state.doc.layers.filter(x => !isUnderlayLayer(x)).length
  const l = newLayer(name || nextLayerName(state.doc, page), n)
  if (page > 1) l.page = page
  state.doc.layers.push(l)
  state.doc.activeLayer = l.id
  commit('layers')
  return l
}
/** @param {string} id */
export function deleteLayer (id) {
  const del = state.doc.layers.find(l => l.id === id)
  if (!del) return
  // 図形を描くレイヤは 1 枚残す（下絵レイヤは数えない。下絵レイヤはいつでも消せる）
  if (!isUnderlayLayer(del) && state.doc.layers.filter(l => !isUnderlayLayer(l)).length <= 1) { emit({ toast: '最後のレイヤは削除できません。' }); return }
  const page = del.page || 1
  state.doc.layers = state.doc.layers.filter(l => l.id !== id)
  const samePage = state.doc.layers.filter(l => !isUnderlayLayer(l) && (l.page || 1) === page)
  // ページの最後の図のレイヤを消したら、そのページ（下絵レイヤも）もなくなる
  if (!isUnderlayLayer(del) && !samePage.length) state.doc.layers = state.doc.layers.filter(l => (l.page || 1) !== page)
  if (state.doc.activeLayer === id) {
    const next = (samePage.length ? samePage : state.doc.layers.filter(l => !isUnderlayLayer(l))).pop()
    if (next) state.doc.activeLayer = next.id // 同じページのいちばん上
  }
  settlePages(state.doc)
  pruneSelection()
  commit('layers')
}
/** @param {string} id */
export function duplicateLayer (id) {
  const i = state.doc.layers.findIndex(l => l.id === id)
  if (i < 0) return
  const src = state.doc.layers[i]
  const l = { ...structuredClone(src), id: newId('L'), name: src.name + ' のコピー', color: LAYER_COLORS[state.doc.layers.length % LAYER_COLORS.length] }
  l.objects = l.objects.map(o => ({ ...o, id: newId() }))
  if (isUnderlayLayer(l)) { if (src.color !== undefined) l.color = src.color; l.images = (l.images || []).map(u => ({ ...u, id: newId('u') })) }
  state.doc.layers.splice(i + 1, 0, l)
  if (!isUnderlayLayer(l)) state.doc.activeLayer = l.id
  commit('layers')
}
/** 同じページの中で、レイヤを 1 つ上（dir = 1、手前）か下（dir = -1、奥）へ。戻り値：動かしたか */
/** @param {string} id @param {number} dir */
export function moveLayer (id, dir) {
  if (!moveLayerInPage(state.doc, id, dir)) return false // 下絵レイヤはいつもいちばん奥。ほかのページのレイヤとは入れ替えない
  commit('layers')
  return true
}
/**
 * レイヤをまとめる。ids の順（下から上）に図形を連結し、一番下のレイヤに入れる。
 * flatten=true なら、まとめた結果を1つの点の図形にする（プリンタの格子に合わせる前の座標）。
 * @param {string[]} ids
 * @param {{ flatten?: boolean, name?: string }} [opts]
 */
export function mergeLayers (ids, { flatten = false, name } = {}) {
  let ls = state.doc.layers.filter(l => ids.includes(l.id) && !isUnderlayLayer(l)) // 下絵レイヤはまとめない
  if (ls.length) { const page = ls[0].page || 1; ls = ls.filter(l => (l.page || 1) === page) } // ほかのページのレイヤとはまとめない
  ids = ls.map(l => l.id)
  if (ls.length < 1) return
  const target = ls[0]
  let objs = ls.flatMap(l => l.objects)
  if (flatten) {
    /** @type {SizedPoint[]} */
    const pts = []
    for (const o of objs) for (const d of objectDots(o, state.doc)) pts.push([d.x, d.y, d.size])
    objs = pts.length ? [{ id: newId(), type: 'dots', points: pts, style: { ...defaultStyle() } }] : []
  }
  target.objects = objs
  if (name) target.name = name
  else if (ls.length > 1) target.name = ls.map(l => l.name).join('＋')
  state.doc.layers = state.doc.layers.filter(l => l === target || !ids.includes(l.id))
  state.doc.activeLayer = target.id
  target.visible = true
  pruneSelection()
  commit('layers')
}
/** @param {string} layerId */
export function moveSelectionToLayer (layerId) {
  const target = state.doc.layers.find(l => l.id === layerId)
  if (!target || isUnderlayLayer(target)) return
  if (target.locked) { emit({ toast: `レイヤ「${target.name}」はロックされています。` }); return }
  /** @type {Shape[]} */
  const moving = []
  for (const l of state.doc.layers) {
    if (l === target || l.locked) continue
    /** @type {Shape[]} */
    const keep = []
    for (const o of l.objects) (state.selection.has(o.id) ? moving : keep).push(o)
    l.objects = keep
  }
  if (!moving.length) return
  target.objects.push(...moving)
  commit('layers')
}
