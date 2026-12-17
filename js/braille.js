// @ts-check
// 日本語点字（6点）の変換
// セルは 6 ビットの数で表す：1の点=bit0, 2=bit1, 3=bit2, 4=bit3, 5=bit4, 6=bit5（Unicode 点字と同じ並び）

/** @param {string | number} s 点の番号（'125' など） */
export const dotsToBits = s => [...String(s)].reduce((b, ch) => (ch >= '1' && ch <= '6') ? b | (1 << (Number(ch) - 1)) : b, 0)
/** @param {number} b */
export const bitsToDots = b => [1, 2, 3, 4, 5, 6].filter(i => b & (1 << (i - 1))).join('')
/** @param {number} b */
export const bitsToUnicode = b => String.fromCharCode(0x2800 + (b & 0x3f))
/** @param {string} ch */
export const unicodeToBits = ch => ch.charCodeAt(0) - 0x2800

// かな → 点字（tenjite を使う。ESA721 だけの版では tenzoo の前からの変換に替わる）は js/kana-braille.js
export { kanaToBraille } from './kana-braille.js'

const D = dotsToBits

// 清音（母音部分 + 子音部分）
/** @type {Record<string, string>} */
const VOWEL = { a: '1', i: '12', u: '14', e: '124', o: '24' }
/** @type {Record<string, string>} */
const CONS = { '': '', k: '6', s: '56', t: '35', n: '3', h: '36', m: '356', r: '5' }
const ROWS = {
  '': 'あいうえお', k: 'かきくけこ', s: 'さしすせそ', t: 'たちつてと', n: 'なにぬねの',
  h: 'はひふへほ', m: 'まみむめも', r: 'らりるれろ'
}
const VOWELS = ['a', 'i', 'u', 'e', 'o']

const BASIC = new Map()
for (const [c, row] of Object.entries(ROWS)) {
  [...row].forEach((ch, i) => BASIC.set(ch, D(VOWEL[VOWELS[i]] + CONS[c])))
}
Object.entries({
  や: '34', ゆ: '346', よ: '345', わ: '3', ゐ: '23', ゑ: '235', を: '35', ん: '356', っ: '2', ー: '25'
}).forEach(([k, v]) => BASIC.set(k, D(v)))

// 濁音・半濁音
const DAKU = 'がぎぐげござじずぜぞだぢづでどばびぶべぼ'
const DAKU_BASE = 'かきくけこさしすせそたちつてとはひふへほ'
const HANDAKU = 'ぱぴぷぺぽ'
const HANDAKU_BASE = 'はひふへほ'

// 拗音
const YOON = {
  きゃ: 'か', きゅ: 'く', きょ: 'こ', しゃ: 'さ', しゅ: 'す', しょ: 'そ', ちゃ: 'た', ちゅ: 'つ', ちょ: 'と',
  にゃ: 'な', にゅ: 'ぬ', にょ: 'の', ひゃ: 'は', ひゅ: 'ふ', ひょ: 'ほ', みゃ: 'ま', みゅ: 'む', みょ: 'も',
  りゃ: 'ら', りゅ: 'る', りょ: 'ろ'
}
const YOON_DAKU = {
  ぎゃ: 'か', ぎゅ: 'く', ぎょ: 'こ', じゃ: 'さ', じゅ: 'す', じょ: 'そ', ぢゃ: 'た', ぢゅ: 'つ', ぢょ: 'と',
  びゃ: 'は', びゅ: 'ふ', びょ: 'ほ'
}
const YOON_HANDAKU = { ぴゃ: 'は', ぴゅ: 'ふ', ぴょ: 'ほ' }
const DIGIT = { 1: '1', 2: '12', 3: '14', 4: '145', 5: '15', 6: '124', 7: '1245', 8: '125', 9: '24', 0: '245' }
const ALPHA = 'a:1 b:12 c:14 d:145 e:15 f:124 g:1245 h:125 i:24 j:245 k:13 l:123 m:134 n:1345 o:135 p:1234 q:12345 r:1235 s:234 t:2345 u:136 v:1236 w:2456 x:1346 y:13456 z:1356'
  .split(' ').reduce((m, kv) => { const [k, v] = kv.split(':'); m[k] = v; return m }, /** @type {Record<string, string>} */ ({}))

const NUMSIGN = D('3456')
const GAIJI = D('56') // 外字符
const CAPS = D('6') // 大文字符
const TSUNAGI = D('36') // つなぎ符

// ---- 点字セル → 読み（確認用の簡易逆変換。かな・数字・英字・句読点）
// 語の終わりに来る句読点。同じ形の前置の符号（5 の点＝濁音符・56＝外字符など）とは、後ろにマスあけ・行の終わりが来ることで見分ける
const END_PUNCT = new Map([['256', '。'], ['56', '、'], ['5', '・'], ['26', '？'], ['235', '！']].map(([d, ch]) => [dotsToBits(d), ch]))
// 上流の点字 → ひらがな（tenji_to_kana）は、数字のあとのつなぎ符（「1えん」）や記号を読み違えるので、tenzoo の簡易版を使う
const REVERSE = new Map([...BASIC.entries()].map(([k, v]) => [v, k]))
/** @param {number[]} cells 点字セル（空白は 0、改行は -1） */
export function brailleToKana (cells) {
  let out = ''; let mode = 0; let numMode = false
  const rDigit = Object.fromEntries(Object.entries(DIGIT).map(([k, v]) => [D(v), k]))
  const rAlpha = Object.fromEntries(Object.entries(ALPHA).map(([k, v]) => [D(v), k]))
  let alpha = false; let cap = false; let capsWord = false // capsWord：二重大文字符（⠠⠠）。語の終わりまで大文字
  let paren = false // 括弧（⠶）は、開きと閉じが同じ形。交互に読む
  for (let i = 0; i < cells.length; i++) {
    const c = cells[i]; const next = cells[i + 1]
    const wordEnd = next === undefined || next === 0 || next === -1 // 語の終わり（記号は語の終わりに来る。前置の符号は後ろにかなが続く）
    if (c === -1) { out += '\n'; mode = 0; numMode = alpha = cap = capsWord = false; continue }
    if (c === 0) { out += ' '; mode = 0; numMode = alpha = cap = capsWord = false; continue }
    if (c === NUMSIGN) { numMode = true; continue }
    if (numMode && (c === D('2') || c === D('3')) && rDigit[next] !== undefined) { out += c === D('2') ? '.' : ','; continue } // 小数点・位取りの点
    if (!numMode && !mode && wordEnd && END_PUNCT.has(c)) { out += END_PUNCT.get(c); alpha = cap = capsWord = false; continue }
    if (c === GAIJI && !numMode) { alpha = true; cap = false; continue }
    if (numMode && rDigit[c] !== undefined) { out += rDigit[c]; continue }
    if (alpha) {
      if (c === CAPS) { if (cap) capsWord = true; cap = true; continue }
      if (rAlpha[c]) { out += cap || capsWord ? rAlpha[c].toUpperCase() : rAlpha[c]; cap = false; continue }
    }
    if (numMode && c === TSUNAGI) { numMode = false; continue }
    numMode = false
    if (c === D('5') || c === D('6') || c === D('4') || c === D('45') || c === D('46')) { mode = c; continue }
    if (c === D('2356') && !mode) { out += paren ? '）' : '（'; paren = !paren; continue }
    const base = REVERSE.get(c)
    if (!base) { out += bitsToUnicode(c); mode = 0; continue }
    if (mode === D('5') && base === 'う' && next === NUMSIGN) out += '〜' // 波線（⠐⠉）は「ゔ」と同じ形。数字の前なら波線（1〜3）
    else if (mode === D('5')) { const k = DAKU_BASE.indexOf(base); out += k >= 0 ? DAKU[k] : base === 'う' ? 'ゔ' : base }
    else if (mode === D('6')) { const k = HANDAKU_BASE.indexOf(base); out += k >= 0 ? HANDAKU[k] : base }
    else if (mode === D('4')) { const e = Object.entries(YOON).find(([, b]) => b === base); out += e ? e[0] : base }
    else if (mode === D('45')) { const e = Object.entries(YOON_DAKU).find(([, b]) => b === base); out += e ? e[0] : base }
    else if (mode === D('46')) { const e = Object.entries(YOON_HANDAKU).find(([, b]) => b === base); out += e ? e[0] : base }
    else out += base
    mode = 0
  }
  return out
}

// 6点入力のキー割り当て（F=1, D=2, S=3, J=4, K=5, L=6）
export const SIX_KEY = { f: 1, d: 2, s: 3, j: 4, k: 5, l: 6 }

/**
 * 点字セルの並びを点の座標（mm）にする。
 * metrics: { dotPitchX, dotPitchY, cellPitch, linePitch }
 * @param {number[]} cells
 * @param {number} x0
 * @param {number} y0
 * @param {{ dotPitchX: number, dotPitchY: number, cellPitch: number, linePitch: number }} metrics
 */
export function cellsToDots (cells, x0, y0, metrics) {
  const { dotPitchX, dotPitchY, cellPitch, linePitch } = metrics
  const dots = []
  let col = 0; let row = 0
  for (const c of cells) {
    if (c === -1) { row++; col = 0; continue }
    for (let b = 0; b < 6; b++) {
      if (!(c & (1 << b))) continue
      const dx = b < 3 ? 0 : 1; const dy = b % 3
      dots.push([x0 + col * cellPitch + dx * dotPitchX, y0 + row * linePitch + dy * dotPitchY])
    }
    col++
  }
  return dots
}

// 既定の寸法はエーデルの点字に合わせる（エーデルの目盛りで 1マス=15、片面の1行=31、マスの中の点の間隔 横6・縦6～7。
// 横の1目盛り 0.3454mm、縦の1目盛り 約0.3356mm）
export const DEFAULT_BRAILLE_METRICS = { dotPitchX: 2.07, dotPitchY: 2.18, cellPitch: 5.18, linePitch: 10.40 }
