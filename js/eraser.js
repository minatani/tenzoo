// @ts-check
// 消しゴムの大きさ（半径 mm）。画面に依存しない部分（tools.js・app.js から使う）
// 小は大点（直径 1.6mm）と同じ大きさの円で、点を 1 つずつ消せる。大は 0.46.0 までの大きさ（α版の報告：点と同じ大きさもほしい）

/** @type {{ S: number, M: number, L: number }} */
export const ERASER_SIZES = { S: 0.8, M: 1.6, L: 3 }
/** スライダーで選べるいちばん小さい半径（mm） */
export const ERASER_MIN = 0.5
/** 区分の名前（設定パネルのボタン） */
export const ERASER_LABELS = { S: '小', M: '中', L: '大' }
/** 区分の説明（設定パネルのボタンの下） */
export const ERASER_NOTE = `小は大点 1 つ分（半径 ${ERASER_SIZES.S}mm）で、点を 1 つずつ消せます。中は半径 ${ERASER_SIZES.M}mm、大は半径 ${ERASER_SIZES.L}mm。`

/**
 * 使う半径（mm）。決めていない・数でないときは大
 * @param {unknown} size state.eraserSize
 */
export function eraserRadius (size) {
  const v = Number(size)
  return Math.max(ERASER_MIN, Number.isFinite(v) && v > 0 ? v : ERASER_SIZES.L)
}

/**
 * 今の大きさがどの区分か。スライダーで区分にない大きさにしたときは ''
 * @param {unknown} size
 * @returns {'S' | 'M' | 'L' | ''}
 */
export function eraserPreset (size) {
  const r = eraserRadius(size)
  return /** @type {('S' | 'M' | 'L')[]} */ (['S', 'M', 'L']).find(k => ERASER_SIZES[k] === r) || ''
}
