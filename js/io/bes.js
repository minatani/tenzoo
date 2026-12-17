// @ts-check
// BES（点字編集システムの点字文書）の読み込み。エーデルの .ebk の中の本文に使う。
// 作り（tenji-editor［MIT］の解析による）:
//   0～1023  ヘッダ。"%BET400%"、20 バイト目から "E" ＋ 片面 0／両面 5 ＋ マス数+1（2桁）＋ 行数（2桁）
//   1024     0xFF
//   そのあと ページごとに [長さ 2 バイト（下位が先、長さのバイトから次のページの前まで）] 0xFD [本文]
//   本文     1マス = 0xA0 ＋ 点のビット（1の点 = bit0 … 6の点 = bit5）、0xFE = 行の終わり。0x0D 0xFE は改行（段落の終わり）、
//            0x0D の無い 0xFE は、32 マスで折り返して次の行に続く行
//   各ページの1行目はページ行

/** @param {Uint8Array} u8 */
export function isBES (u8) { return u8.length > 1028 && String.fromCharCode(...u8.subarray(0, 8)) === '%BET400%' }

/**
 * 戻り値: { duplex, cols, lines, pages: [[cells...] 行の配列] } 。マスは 6 ビットの数
 * @param {Uint8Array} u8
 */
export function parseBES (u8) {
  if (!isBES(u8)) throw new Error('BES ファイルではないようです。')
  const info = String.fromCharCode(...u8.subarray(20, 26))
  const m = /^E(\d)(\d\d)(\d\d)$/.exec(info)
  const duplex = m ? m[1] !== '0' : false
  const cols = m && +m[2] > 1 ? +m[2] - 1 : 32
  const lines = m && +m[3] > 0 ? +m[3] : 22
  /** @type {number[][][]} */
  const pages = []
  let p = 1025
  while (p + 2 < u8.length && u8[p + 2] === 0xfd) {
    const len = u8[p] | (u8[p + 1] << 8)
    if (len < 3) break
    const end = Math.min(u8.length, p + len)
    /** @type {number[][]} */
    const rows = []; /** @type {number[]} */
    let cur = []
    // 本文は 0xFD の直後からページ行（1 行目）で始まる。0xFD の直後の 0xFE は、空のページ行の終わり
    // （同じ本の .hebk と比べて確かめた。以前はページの始まりの印と考え、ページ番号のないページを1行上にずらしていた）
    for (let i = p + 3; i < end; i++) {
      const b = u8[i]
      if (b >= 0xa0 && b <= 0xdf) cur.push(b - 0xa0)
      else if (b === 0xfe) { rows.push(cur); cur = [] }
    }
    if (cur.length) rows.push(cur)
    pages.push(rows)
    p = end
  }
  return { duplex, cols, lines, pages }
}
