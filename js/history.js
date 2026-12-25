// @ts-check
// 変更履歴のための JSON の差分（パッチ）
//
// 文書の版と版の違いだけを記録して、履歴を小さく保つ（下絵レイヤの画像のような大きなデータは変わったときだけ入る）。
// パッチの形式（"tenzoo-json-patch-1"、docs/tenzoo-format.md の「プロジェクト」を参照）:
//   パッチ = 操作の配列。操作はパスの値を変える:
//     { "op": "set", "path": [...], "value": 値 }   値を置く（無ければ作る）
//     { "op": "del", "path": [...] }                キーを消す
//     { "op": "ids", "path": [...], "ids": [...] }  id を持つ要素の配列を、この id の順に並べ替える（無い id は消す、新しい id は空の {id} を置き、続く set で中身を入れる）
//   パスの要素: 文字列＝オブジェクトのキー、数＝配列の位置、{ "id": "…" }＝配列の中でその id を持つ要素

/** @typedef {string | number | { id: string }} PathSeg パスの要素 */
/** @typedef {{ op: 'set', path: PathSeg[], value: any } | { op: 'del', path: PathSeg[] } | { op: 'ids', path: PathSeg[], ids: string[] }} PatchOp */

const isObj = (/** @type {any} */ v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const idArray = (/** @type {any[]} */ a) => a.length > 0 && a.every(x => isObj(x) && typeof x.id === 'string') && new Set(a.map(x => x.id)).size === a.length

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

/**
 * a を b にするパッチ
 * @param {any} a JSON の値
 * @param {any} b JSON の値
 * @param {PathSeg[]} [path]
 * @param {PatchOp[]} [ops]
 * @returns {PatchOp[]}
 */
export function diff (a, b, path = [], ops = []) {
  if (a === b) return ops
  if (isObj(a) && isObj(b)) {
    for (const k of Object.keys(a)) if (!Object.hasOwn(b, k)) ops.push({ op: 'del', path: [...path, k] })
    for (const k of Object.keys(b)) {
      if (!Object.hasOwn(a, k)) ops.push({ op: 'set', path: [...path, k], value: clone(b[k]) })
      else diff(a[k], b[k], [...path, k], ops)
    }
    return ops
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if ((a.length || b.length) && (a.length === 0 || idArray(a)) && (b.length === 0 || idArray(b))) {
      const ai = a.map(x => x.id); const bi = b.map(x => x.id)
      if (ai.length !== bi.length || ai.some((id, i) => id !== bi[i])) ops.push({ op: 'ids', path, ids: bi })
      const byId = new Map(a.map(x => [x.id, x]))
      for (const x of b) {
        const p = [...path, { id: x.id }]
        if (byId.has(x.id)) diff(byId.get(x.id), x, p, ops)
        else ops.push({ op: 'set', path: p, value: clone(x) })
      }
      return ops
    }
    if (a.length === b.length && a.length > 0 && !(typeof a[0] === 'number' && a.length <= 4)) {
      /** @type {PatchOp[]} */
      const sub = []
      for (let i = 0; i < a.length; i++) diff(a[i], b[i], [...path, i], sub)
      // ほとんどの要素が変わったときは（移動など）、配列ごと置く方が小さい
      if (sub.length > 8 && sub.length > a.length * 0.5) ops.push({ op: 'set', path, value: clone(b) })
      else ops.push(...sub)
      return ops
    }
    if (a.length === b.length && a.every((x, i) => x === b[i])) return ops
    ops.push({ op: 'set', path, value: clone(b) })
    return ops
  }
  if (a !== b && !(Number.isNaN(a) && Number.isNaN(b))) ops.push({ op: 'set', path, value: clone(b) })
  return ops
}

const clone = (/** @type {any} */ v) => (v === null || typeof v !== 'object') ? v : JSON.parse(JSON.stringify(v))

/** @param {any} container @param {any} seg パスの要素（壊れた履歴では何でもありうる） */
function step (container, seg) {
  if (seg !== null && typeof seg === 'object') return Array.isArray(container) ? container.findIndex(x => x && x.id === seg.id) : -1
  if (typeof seg === 'string' && FORBIDDEN_KEYS.has(seg)) throw new Error('パッチを当てられません（履歴が壊れています）。')
  return seg
}

/**
 * doc にパッチを当てた新しい値を返す（doc は変えない）
 * @param {any} doc JSON の値
 * @param {any} ops 保存してあったパッチ（壊れていることもあるので、ここで確かめる）
 * @returns {any}
 */
export function applyPatch (doc, ops) {
  if (!Array.isArray(ops)) throw new Error('パッチを当てられません（履歴が壊れています）。')
  const root = { v: clone(doc) }
  for (const op of ops) {
    if (!op || !Array.isArray(op.path)) throw new Error('パッチを当てられません（履歴が壊れています）。')
    const path = ['v', ...op.path]
    /** @type {any} */
    let c = root
    for (let i = 0; i < path.length - 1; i++) {
      const k = step(c, path[i])
      const ok = Array.isArray(c)
        ? Number.isInteger(k) && k >= 0 && k < c.length
        : typeof k === 'string' && Object.hasOwn(c, k)
      if (!ok || c[k] === null || typeof c[k] !== 'object') throw new Error('パッチを当てられません（履歴が壊れています）。')
      c = c[k]
    }
    const last = path[path.length - 1]
    if (op.op === 'ids') {
      if (!Array.isArray(op.ids)) throw new Error('パッチを当てられません（履歴が壊れています）。')
      const k = step(c, last)
      const arr = Array.isArray(c) ? c[k] : (Object.hasOwn(c, k) ? c[k] : undefined)
      const byId = new Map((Array.isArray(arr) ? arr : []).map(x => [x && x.id, x]))
      c[k] = op.ids.map((/** @type {string} */ id) => byId.get(id) || { id })
    } else if (op.op === 'del') {
      const k = step(c, last)
      if (Array.isArray(c)) {
        if (!Number.isInteger(k) || k < 0 || k >= c.length) throw new Error('パッチを当てられません（履歴が壊れています）。')
        c.splice(k, 1)
      } else if (typeof k === 'string' && Object.hasOwn(c, k)) {
        delete c[k]
      }
    } else {
      const k = step(c, last)
      if (k === -1 && Array.isArray(c)) { c.push(clone(op.value)); continue }
      if (Array.isArray(c) && (!Number.isInteger(k) || k < 0 || k > c.length)) throw new Error('パッチを当てられません（履歴が壊れています）。')
      c[k] = clone(op.value)
    }
  }
  return root.v
}

/** パッチのおおよその大きさ（バイト） */
export const patchSize = (/** @type {PatchOp[]} */ ops) => JSON.stringify(ops).length
