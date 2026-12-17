// @ts-check
// 一覧タブの、図形の小さな絵。図形を点にしたもの（画面・書き出しと同じ点）を、決まった大きさの枠に縮めて描く。
// 画面と同じく、表の点は塗りつぶした円、裏の面の点は輪、補点（印刷しない目印）は灰色の輪。
// DOM を使わないので、node のテストでも確かめられる（SVG の要素は app.js で作る）。
import { DOT_SIZES } from './profiles.js'
/** @import { Dot, LibraryThumbSvg } from '../types/tenzoo.js' */

export const THUMB_W = 72 // 枠の大きさ（CSS ピクセル）
export const THUMB_H = 44
const MIN_R_PX = 0.9 // 縮めても見えるように、点の半径はこれより小さくしない
const MIN_SPAN = 4 // 1 点や水平な線でも、枠の大きさを 4 mm より小さくしない

const cache = new WeakMap()
const f2 = (/** @type {number} */ v) => Math.round(v * 100) / 100

/**
 * dots: [{ x, y, size }]（mm、y は下向き。raster.js の objectDots）。back: 裏の面の図形。
 * 返り値: { viewBox, solid, ring, aux, count } か、点がなければ null。solid・ring・aux は SVG の path の d（mm の座標）。
 * 枠に縮めると重なる点は、枠の半ピクセルの格子ごとに 1 つ（大きい方）にまとめる。
 * @param {Dot[]} dots
 * @returns {LibraryThumbSvg | null}
 */
export function thumbOf (dots, back = false) {
  if (!dots || !dots.length) return null
  const byKey = cache.get(dots)
  if (byKey && byKey[back ? 1 : 0]) return byKey[back ? 1 : 0]
  let x0 = Infinity; let y0 = Infinity; let x1 = -Infinity; let y1 = -Infinity
  for (const d of dots) { x0 = Math.min(x0, d.x); y0 = Math.min(y0, d.y); x1 = Math.max(x1, d.x); y1 = Math.max(y1, d.y) }
  const w = Math.max(MIN_SPAN, x1 - x0); const hh = Math.max(MIN_SPAN, y1 - y0)
  const cx = (x0 + x1) / 2; const cy = (y0 + y1) / 2
  const pad = DOT_SIZES.L.d // 大点が枠で切れないだけの余白
  const scale = Math.min(THUMB_W / (w + 2 * pad), THUMB_H / (hh + 2 * pad)) // ピクセル / mm
  const vw = THUMB_W / scale; const vh = THUMB_H / scale
  const minR = MIN_R_PX / scale
  const order = (/** @type {string} */ s) => s === 'L' ? 3 : s === 'M' ? 2 : s === 'S' ? 1 : 0
  const cell = new Map()
  for (const d of dots) {
    const k = Math.round(d.x * scale * 2) + ',' + Math.round(d.y * scale * 2)
    const prev = cell.get(k)
    if (!prev || order(d.size) > order(prev.size)) cell.set(k, d)
  }
  const solid = []; const ring = []; const aux = []
  for (const d of cell.values()) {
    const r = f2(Math.max(minR, (DOT_SIZES[d.size] || DOT_SIZES.M).d / 2))
    const seg = `M${f2(d.x - r)} ${f2(d.y)}a${r} ${r} 0 1 0 ${f2(2 * r)} 0a${r} ${r} 0 1 0 ${f2(-2 * r)} 0`
    if (d.size === 'A') aux.push(seg)
    else if (back) ring.push(seg)
    else solid.push(seg)
  }
  const t = {
    viewBox: `${f2(cx - vw / 2)} ${f2(cy - vh / 2)} ${f2(vw)} ${f2(vh)}`,
    solid: solid.join(''), ring: ring.join(''), aux: aux.join(''), count: cell.size
  }
  const slot = byKey || []
  slot[back ? 1 : 0] = t
  cache.set(dots, slot)
  return t
}
