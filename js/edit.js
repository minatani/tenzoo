// @ts-check
// 編集メニューの操作のうち、画面に依存しない部分（node のテストで確かめる）。
// 整列・等間隔に並べる・選択の反転・重なり順を 1 つずつ・クリップボード（別のタブ・ウィンドウの tenzoo との受け渡し）。
import { bboxOf, normalizeDocument, newDocument } from './model.js'
import { unionBox } from './geometry.js'
import { memberIds } from './groups.js'
/** @import { TzDocument, Layer, Shape, BBox, Page } from '../types/tenzoo.js' */
/** @typedef {{ objects: Shape[], box: BBox }} MoveUnit 動かすときのまとまり */

/**
 * 選んだ図形を、動かすときのまとまり（単位）に分ける。メンバーがすべて選ばれているグループ（散在・領域）は 1 つの単位、
 * ほかの図形は 1 つずつ。返り値 [{ objects, box }]（box は単位の外枠）
 * @param {TzDocument} doc
 * @param {Iterable<string>} selIds
 * @returns {MoveUnit[]}
 */
export function selectionUnits (doc, selIds) {
  const sel = new Set(selIds)
  /** @type {Shape[]} */
  const objs = []
  for (const l of doc.layers) for (const o of l.objects || []) if (sel.has(o.id)) objs.push(o)
  const used = new Set()
  /** @type {Shape[][]} */
  const units = []
  for (const g of doc.groups || []) {
    if (g.kind === 'style') continue
    const ids = memberIds(doc, g)
    if (ids.length < 2 || !ids.every(id => sel.has(id)) || ids.some(id => used.has(id))) continue
    const members = objs.filter(o => ids.includes(o.id))
    for (const o of members) used.add(o.id)
    units.push(members)
  }
  for (const o of objs) if (!used.has(o.id)) units.push([o])
  return /** @type {MoveUnit[]} */ (units.map(objects => ({ objects, box: objects.reduce((/** @type {BBox | null} */ b, o) => unionBox(b, bboxOf(o, doc)), null) })).filter(u => u.box))
}

/** @type {Record<string, string>} */
export const ALIGN_MODES = {
  left: '左をそろえる', hcenter: '左右の中央をそろえる', right: '右をそろえる',
  top: '上をそろえる', vcenter: '上下の中央をそろえる', bottom: '下をそろえる'
}

/**
 * 整列：各単位を動かす量 [dx, dy]。基準は、単位が 2 つ以上なら選んだ図形全体の外枠、1 つなら frame（用紙の点を打てる範囲など）
 * frame：{ minX, minY, maxX, maxY }
 * @param {MoveUnit[]} units
 * @param {string} mode
 * @param {BBox | null} frame
 * @returns {number[][]}
 */
export function alignOffsets (units, mode, frame) {
  if (!ALIGN_MODES[mode]) throw new Error(`そろえ方が違います（${mode}）。`)
  const ref = units.length >= 2 ? units.reduce((/** @type {BBox | null} */ b, u) => unionBox(b, u.box), null) : frame
  if (!ref) return units.map(() => [0, 0])
  return units.map(({ box: b }) => {
    switch (mode) {
      case 'left': return [ref.minX - b.minX, 0]
      case 'right': return [ref.maxX - b.maxX, 0]
      case 'hcenter': return [(ref.minX + ref.maxX) / 2 - (b.minX + b.maxX) / 2, 0]
      case 'top': return [0, ref.minY - b.minY]
      case 'bottom': return [0, ref.maxY - b.maxY]
      default: return [0, (ref.minY + ref.maxY) / 2 - (b.minY + b.maxY) / 2]
    }
  })
}

/**
 * 等間隔に並べる：axis 'x'（左右）か 'y'（上下）。両端の単位はそのままで、間のすき間を等しくする（単位が 3 つ以上のとき）。
 * 返り値は units と同じ順の [dx, dy]
 * @param {MoveUnit[]} units
 * @param {'x' | 'y'} axis
 * @returns {number[][]}
 */
export function distributeOffsets (units, axis) {
  const out = units.map(() => [0, 0])
  if (units.length < 3) return out
  const lo = axis === 'x' ? 'minX' : 'minY'; const hi = axis === 'x' ? 'maxX' : 'maxY'
  const order = units.map((u, i) => i).sort((a, b) => (units[a].box[lo] + units[a].box[hi]) - (units[b].box[lo] + units[b].box[hi]))
  const first = units[order[0]].box; const last = units[order[order.length - 1]].box
  const total = order.reduce((s, i) => s + units[i].box[hi] - units[i].box[lo], 0)
  const gap = (last[hi] - first[lo] - total) / (order.length - 1)
  let at = first[lo]
  for (const i of order) {
    const b = units[i].box
    const d = at - b[lo]
    out[i] = axis === 'x' ? [d, 0] : [0, d]
    at += b[hi] - b[lo] + gap
  }
  return out
}

/**
 * 選択の反転：layers（選べるレイヤ）の図形のうち、選んでいないもの
 * @param {Layer[]} layers
 * @param {Iterable<string>} selIds
 * @returns {Set<string>}
 */
export function invertedSelection (layers, selIds) {
  const sel = new Set(selIds)
  const out = new Set()
  for (const l of layers) for (const o of l.objects || []) if (!sel.has(o.id)) out.add(o.id)
  return out
}

/**
 * 重なり順を 1 つずつ：dir 'forward'（1 つ手前へ）・'backward'（1 つ奥へ）。objects はレイヤの中の順（先頭がいちばん奥）。
 * 選んだ図形を、すぐ隣の選んでいない図形と入れ替える。返り値は新しい配列と、動いたか
 * @param {Shape[]} objects
 * @param {Iterable<string>} selIds
 * @param {'forward' | 'backward'} dir
 */
export function stepOrder (objects, selIds, dir) {
  const sel = new Set(selIds)
  const a = [...objects]
  let moved = false
  if (dir === 'forward') {
    for (let i = a.length - 2; i >= 0; i--) {
      if (sel.has(a[i].id) && !sel.has(a[i + 1].id)) { [a[i], a[i + 1]] = [a[i + 1], a[i]]; moved = true }
    }
  } else {
    for (let i = 1; i < a.length; i++) {
      if (sel.has(a[i].id) && !sel.has(a[i - 1].id)) { [a[i], a[i - 1]] = [a[i - 1], a[i]]; moved = true }
    }
  }
  return { objects: a, moved }
}

export const CLIPBOARD_FORMAT = 'tenzoo-clipboard'

/**
 * クリップボードに書く文字列（ほかのタブ・ウィンドウの tenzoo に貼り付けられる）
 * @param {Shape[]} objects
 * @param {Page | null} [page]
 */
export function clipboardText (objects, page) {
  return JSON.stringify({ format: CLIPBOARD_FORMAT, version: 1, page: page ? { width: page.width, height: page.height } : undefined, objects })
}

/**
 * クリップボードの文字列から図形を読む。tenzoo の図形でなければ null。図形は model.js の補完を通す
 * @param {unknown} text
 * @returns {Shape[] | null}
 */
export function parseClipboard (text) {
  if (typeof text !== 'string' || !text.includes(CLIPBOARD_FORMAT)) return null
  let obj
  try { obj = JSON.parse(text) } catch (e) { return null }
  if (!obj || obj.format !== CLIPBOARD_FORMAT || !Array.isArray(obj.objects)) return null
  const d = newDocument('EB5')
  d.layers[0].objects = obj.objects.filter((/** @type {any} */ o) => o && typeof o === 'object' && typeof o.type === 'string')
  const n = normalizeDocument(d)
  return n.layers[0].objects.length ? n.layers[0].objects : null
}
