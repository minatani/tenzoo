// @ts-check
// キーボードの手描き（手描きの道具で、カーソルを動かして線を描く。NetHack の 8 方向のキー、vi のように i で描き始め Esc で描き終える）
// 画面とは別の、計算だけのもの（tools.js が使う。テストは test/kbdraw.test.js）
import { hitTest } from './model.js'

/** 動かすキー → 向き（x は右、y は下が正）。NetHack の y k u / h l / b j n */
export const KB_DIRS = /** @type {Record<string, [number, number]>} */ ({
  h: [-1, 0], j: [0, 1], k: [0, -1], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1]
})
/** テンキー（e.code。NumLock に関係なく）→ 向き。7 8 9 / 4 6 / 1 2 3 */
export const NUMPAD_DIRS = /** @type {Record<string, [number, number]>} */ ({
  Numpad7: [-1, -1], Numpad8: [0, -1], Numpad9: [1, -1],
  Numpad4: [-1, 0], Numpad6: [1, 0],
  Numpad1: [-1, 1], Numpad2: [0, 1], Numpad3: [1, 1]
})
/** 矢印キー → 向き */
export const ARROW_DIRS = /** @type {Record<string, [number, number]>} */ ({
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]
})
/** 1 回のキーで動く長さ（mm）の選び方。既定は 1 mm */
export const KB_STEPS = [0.5, 1, 2, 5, 10]
export const KB_STEP_DEFAULT = 1
/** 向きの名前（読み上げ） */
export const DIR_NAMES = /** @type {Record<string, string>} */ ({
  '-1,0': '左', '1,0': '右', '0,-1': '上', '0,1': '下', '-1,-1': '左上', '1,-1': '右上', '-1,1': '左下', '1,1': '右下'
})

/**
 * キーの向き（なければ null）。h j k l y u b n（Shift で大文字も）、テンキー、矢印
 * @param {{ key: string, code?: string }} e
 * @returns {[number, number] | null}
 */
export function dirOfKey (e) {
  if (e.code && NUMPAD_DIRS[e.code]) return NUMPAD_DIRS[e.code]
  if (ARROW_DIRS[e.key]) return ARROW_DIRS[e.key]
  const k = String(e.key || '')
  return k.length === 1 ? KB_DIRS[k.toLowerCase()] || null : null
}

/**
 * 次の（dir が -1 なら前の）動く長さ。一覧にない長さからは、いちばん近いものの隣へ
 * @param {number} step
 * @param {1 | -1} dir
 */
export function nextStep (step, dir = 1) {
  let i = KB_STEPS.indexOf(step)
  if (i < 0) i = KB_STEPS.reduce((best, s, j) => Math.abs(s - step) < Math.abs(KB_STEPS[best] - step) ? j : best, 0)
  return KB_STEPS[(i + dir + KB_STEPS.length) % KB_STEPS.length]
}

/**
 * 動かした先（用紙の中に収める。0.01 mm に丸める）
 * @param {number[]} c 今の位置
 * @param {[number, number]} d 向き
 * @param {number} step 動く長さ（mm。斜めは x と y の両方をこの長さだけ）
 * @param {{ width: number, height: number }} page
 * @returns {[number, number]}
 */
export function moveBy (c, d, step, page) {
  const r = (/** @type {number} */ v, /** @type {number} */ max) => Math.round(Math.max(0, Math.min(max, v)) * 100) / 100
  return [r(c[0] + d[0] * step, page.width), r(c[1] + d[1] * step, page.height)]
}

/**
 * a から b へ動いたときに、新しく重なった図形（a では重なっていなかったもの）。見えているレイヤだけ
 * @param {any} doc
 * @param {number[]} a
 * @param {number[]} b
 * @param {{ tol?: number, sample?: number }} [o] tol：線からの距離（mm）、sample：調べる間隔（mm）
 * @returns {any[]}
 */
export function crossedObjects (doc, a, b, o = {}) {
  const tol = o.tol ?? 0.5
  const sample = o.sample ?? 0.2
  const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / sample))
  /** @type {any[]} */
  const found = []
  for (const l of doc.layers || []) {
    if (!l.visible) continue
    for (const obj of l.objects || []) {
      if (hitTest(obj, a, tol, doc)) continue // もとから重なっている（線に沿って動いている）
      for (let i = 1; i <= n; i++) {
        const t = i / n
        if (hitTest(obj, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], tol, doc)) { found.push(obj); break }
      }
    }
  }
  return found
}

/**
 * 2 つの線分が交わるか（端が触れるのも含む）
 * @param {number[]} p1 @param {number[]} p2 @param {number[]} q1 @param {number[]} q2
 */
export function segmentsCross (p1, p2, q1, q2) {
  const cross = (/** @type {number[]} */ o, /** @type {number[]} */ a, /** @type {number[]} */ b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const on = (/** @type {number[]} */ a, /** @type {number[]} */ b, /** @type {number[]} */ p) => Math.min(a[0], b[0]) - 1e-9 <= p[0] && p[0] <= Math.max(a[0], b[0]) + 1e-9 && Math.min(a[1], b[1]) - 1e-9 <= p[1] && p[1] <= Math.max(a[1], b[1]) + 1e-9
  const d1 = cross(q1, q2, p1); const d2 = cross(q1, q2, p2); const d3 = cross(p1, p2, q1); const d4 = cross(p1, p2, q2)
  if (((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9))) return true
  return (Math.abs(d1) <= 1e-9 && on(q1, q2, p1)) || (Math.abs(d2) <= 1e-9 && on(q1, q2, p2)) || (Math.abs(d3) <= 1e-9 && on(p1, p2, q1)) || (Math.abs(d4) <= 1e-9 && on(p1, p2, q2))
}

/**
 * 描いている線の最後の点から b へ足すと、描いている線の前のところと交わるか（すぐ前の線分は除く。始点に戻るのは「閉じる」なので除く）
 * @param {number[][]} pts 描いている線の点
 * @param {number[]} b
 */
export function crossesOwnStroke (pts, b) {
  const n = pts.length
  if (n < 3) return false
  const a = pts[n - 1]
  const closing = Math.hypot(b[0] - pts[0][0], b[1] - pts[0][1]) < 1e-6
  for (let i = 0; i < n - 2; i++) {
    if (closing && i === 0) continue
    if (segmentsCross(a, b, pts[i], pts[i + 1])) return true
  }
  return false
}

/**
 * 描き終えた点から、図形の点と閉じているかを決める（最後の点が始点と同じなら閉じる）。同じ向きに続く点はまとめる
 * @param {number[][]} pts
 * @returns {{ points: number[][], closed: boolean }}
 */
export function strokeShape (pts) {
  /** @type {number[][]} */
  const out = []
  for (const p of pts) {
    const q = out[out.length - 1]
    if (q && Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6) continue // 同じ所（用紙の端で止まったときなど）
    if (out.length >= 2) {
      const o = out[out.length - 2]
      const c = (q[0] - o[0]) * (p[1] - o[1]) - (q[1] - o[1]) * (p[0] - o[0])
      const same = (q[0] - o[0]) * (p[0] - q[0]) + (q[1] - o[1]) * (p[1] - q[1]) > 0
      if (Math.abs(c) < 1e-9 && same) { out[out.length - 1] = [p[0], p[1]]; continue } // まっすぐ続く
    }
    out.push([p[0], p[1]])
  }
  const closed = out.length > 3 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 1e-6
  return { points: closed ? out.slice(0, -1) : out, closed }
}

/**
 * 位置の読み上げ（mm、小数 2 けたまで）
 * @param {number[]} c
 */
export const coordText = c => `x ${+c[0].toFixed(2)} ミリ、y ${+c[1].toFixed(2)} ミリ`
