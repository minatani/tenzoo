// @ts-check
// エーデルの点図記号のパレット .tzk の読み込み
// 作り: 20 個の記号 × 50×50 ドット の値を、空白で区切った文字列で並べたもの（記号ごとに行優先）
//   値: 0 なし、1 小点、2 中点、3 大点、8 補点（印刷されない目印と推定）
// 記号の基準点は 50×50 の中心（25, 25）とする
/** @type {Record<string, string>} */
const VAL = { 1: 'S', 2: 'M', 3: 'L', 8: 'A' }

/** @param {unknown} text */
export function isTZK (text) {
  const n = String(text).trim().split(/\s+/)
  return n.length === 50000 && n.every(v => /^\d$/.test(v))
}

/**
 * 戻り値: [{ index, pts: [[dx, dy, size]] }]（空の記号は pts が空）
 * @param {unknown} text
 */
export function parseTZK (text) {
  const v = String(text).trim().split(/\s+/)
  if (v.length !== 50000) throw new Error('エーデルの点図記号（.tzk）ではないようです。')
  const out = []
  for (let k = 0; k < 20; k++) {
    const pts = []
    for (let i = 0; i < 2500; i++) {
      const tok = v[k * 2500 + i]
      const s = Object.hasOwn(VAL, tok) ? VAL[tok] : null
      if (s) pts.push([(i % 50) - 25, Math.floor(i / 50) - 25, s])
    }
    out.push({ index: k + 1, pts })
  }
  return out
}
