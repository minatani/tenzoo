// @ts-check
// 表示メニューの計算のうち、画面に依存しない部分（node のテストで確かめる）。
// 倍率（実寸）、範囲に合わせた表示、定規の目盛り、ページ・表示のしかたの切り替え。
// 画面の倍率 zoom は「画面の CSS ピクセル / mm」。
/** @import { BBox, Point } from '../types/tenzoo.js' */
/** @typedef {{ axis: 'x' | 'y', at: number }} Guide ガイド（x：縦の線、y：横の線。at は mm） */

/** 実寸（100%）の倍率：CSS の 96 ピクセル = 1 インチ（25.4mm）。実際の画面の大きさは機器によって違う */
export const REAL_ZOOM = 96 / 25.4
export const MIN_ZOOM = 0.5
export const MAX_ZOOM = 60
export const clampZoom = (/** @type {number} */ z) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z))
/** 倍率を % で（画面の表示と同じ丸め） */
export const zoomPercent = (/** @type {number} */ z) => Math.round(z / REAL_ZOOM * 100)
/** % から倍率 */
export const zoomOfPercent = (/** @type {number} */ p) => clampZoom(p / 100 * REAL_ZOOM)

/**
 * 範囲 box（mm）を、大きさ W×H（ピクセル）の画面の真ん中に、余白 margin を残していっぱいに出す倍率と位置。
 * 小さすぎる範囲（1 点など）は minSize mm 四方として扱う。返り値 { zoom, panX, panY }
 * @param {BBox} box
 * @param {number} W
 * @param {number} H
 */
export function fitBox (box, W, H, { margin = 24, minSize = 10 } = {}) {
  const cx = (box.minX + box.maxX) / 2; const cy = (box.minY + box.maxY) / 2
  const w = Math.max(minSize, box.maxX - box.minX); const h = Math.max(minSize, box.maxY - box.minY)
  const zoom = clampZoom(Math.min((W - margin * 2) / w, (H - margin * 2) / h))
  return { zoom, panX: W / 2 - cx * zoom, panY: H / 2 - cy * zoom }
}

/**
 * 点（{ x, y }）の外枠。点がなければ null
 * @param {{ x: number, y: number }[] | null | undefined} dots
 * @returns {BBox | null}
 */
export function dotsBox (dots) {
  if (!dots || !dots.length) return null
  let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity
  for (const d of dots) { minX = Math.min(minX, d.x); minY = Math.min(minY, d.y); maxX = Math.max(maxX, d.x); maxY = Math.max(maxY, d.y) }
  return { minX, minY, maxX, maxY }
}

const STEPS = [0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500]
/**
 * 定規の目盛り。zoom：倍率、pan：画面の位置（panX か panY）、length：定規の長さ（ピクセル）。
 * 細かい目盛りは 6 ピクセル以上、数字は 40 ピクセル以上あける。返り値 { minor: [mm…], major: [mm…], step, labelStep }
 * @param {number} zoom
 * @param {number} pan
 * @param {number} length
 */
export function rulerTicks (zoom, pan, length) {
  const step = STEPS.find(s => s * zoom >= 6) || STEPS[STEPS.length - 1]
  const labelStep = STEPS.find(s => s >= step && s * zoom >= 40 && Number.isInteger(s / step)) || STEPS[STEPS.length - 1]
  const from = Math.ceil(-pan / zoom / step) * step
  const to = (length - pan) / zoom
  /** @type {number[]} */
  const minor = []
  /** @type {number[]} */
  const major = []
  for (let v = from; v <= to + 1e-9; v += step) {
    const mm = Math.round(v * 1000) / 1000
    if (Math.abs(mm / labelStep - Math.round(mm / labelStep)) < 1e-6) major.push(mm)
    else minor.push(mm)
    if (minor.length + major.length > 5000) break
  }
  return { minor, major, step, labelStep }
}

/**
 * 前・次のページ（dir：-1・1）。ないときは null
 * @param {number[]} pages
 * @param {number} cur
 * @param {number} dir
 */
export function adjacentPage (pages, cur, dir) {
  const i = pages.indexOf(cur)
  if (i < 0) return pages.length ? pages[0] : null
  const j = i + dir
  return j >= 0 && j < pages.length ? pages[j] : null
}

/** 表示のしかた（index.html の #sel-display と同じ順） */
export const DISPLAY_MODES = { dots: '点で表示', both: '点＋図形の線', vector: '図形の線だけ', tactile: '触る面のイメージ' }
/**
 * 表示のしかたを順に切り替える
 * @param {string} cur
 */
export function nextDisplay (cur) {
  const keys = Object.keys(DISPLAY_MODES)
  return keys[(keys.indexOf(cur) + 1) % keys.length]
}

// ---- ガイド（定規から引き出す、吸着の目安の線。画面だけ。図には入らない）
// guide：{ axis: 'x'（縦の線。x が一定）| 'y'（横の線。y が一定）, at: mm }

/**
 * ガイドの位置をそろえる：方眼に吸着するときは方眼に、ほかは 0.1mm に
 * @param {number} at
 */
export function roundGuide (at, grid = 0) {
  return grid > 0 ? Math.round(at / grid) * grid : Math.round(at * 10) / 10
}

/**
 * ガイドを加えた新しい配列（同じ向き・同じ位置のものは 1 つに）。並びは向き・位置の順
 * @param {Guide[] | null | undefined} guides
 * @param {string} axis
 * @param {number} at
 * @returns {Guide[]}
 */
export function addGuide (guides, axis, at) {
  if (axis !== 'x' && axis !== 'y') throw new Error('ガイドの向きは x か y です。')
  if (!Number.isFinite(at)) throw new Error('ガイドの位置が数ではありません。')
  const rest = (guides || []).filter(g => !(g.axis === axis && Math.abs(g.at - at) < 0.01))
  return sortGuides([...rest, { axis, at }])
}
export const sortGuides = (/** @type {Guide[]} */ gs) => [...gs].sort((a, b) => (a.axis === b.axis ? a.at - b.at : a.axis < b.axis ? -1 : 1))

/**
 * 点 p（mm）からいちばん近いガイドの番号（tol mm より遠ければ -1）
 * @param {Guide[] | null | undefined} guides
 * @param {Point} p
 * @param {number} tol
 */
export function guideNear (guides, p, tol) {
  let best = -1; let bd = tol
  ;(guides || []).forEach((g, i) => {
    const d = Math.abs((g.axis === 'x' ? p[0] : p[1]) - g.at)
    if (d <= bd) { bd = d; best = i }
  })
  return best
}

/**
 * ガイドへの吸着：x・y それぞれ、tol mm 以内のいちばん近いガイドの位置（なければ null）
 * @param {Point} p
 * @param {Guide[] | null | undefined} guides
 * @param {number} tol
 */
export function snapToGuides (p, guides, tol) {
  /** @type {number | null} */
  let x = null
  /** @type {number | null} */
  let y = null
  let dx = tol; let dy = tol
  for (const g of guides || []) {
    if (g.axis === 'x') { const d = Math.abs(p[0] - g.at); if (d <= dx) { dx = d; x = g.at } } else { const d = Math.abs(p[1] - g.at); if (d <= dy) { dy = d; y = g.at } }
  }
  return { x, y }
}

/** ガイドのことばの説明 */
export const describeGuide = (/** @type {Guide} */ g) => `${g.axis === 'x' ? '縦のガイド（左から）x' : '横のガイド（上から）y'} ${+g.at.toFixed(2)}mm`

/**
 * Alt+矢印で表示を動かす量（画面の 1/8。Shift で 1/2）。返り値 [dx, dy]（ピクセル。pan に足す）
 * @param {string} key
 * @param {number} W
 * @param {number} H
 */
export function panStep (key, W, H, big = false) {
  const f = big ? 0.5 : 0.125
  return /** @type {Record<string, number[]>} */ ({ ArrowLeft: [W * f, 0], ArrowRight: [-W * f, 0], ArrowUp: [0, H * f], ArrowDown: [0, -H * f] })[key] || [0, 0]
}
