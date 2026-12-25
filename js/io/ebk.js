// @ts-check
// エーデル６０の図入り点訳本 .ebk（LHA 書庫）の読み込み
// 中身: 本文の BES ファイル 1 つ（*.bes）と、ページごとの図 Zu_<ページ番号>.edl ／ .ezi
import { listLHA, extractLHA } from './lha.js'
import { parseBES, isBES } from './bes.js'
import { bytesToLatin1 } from './edl.js'

/** @param {Uint8Array} u8 */
export function isEBK (u8) { return u8.length > 22 && /^-l[hz][0-9a-z]-$/.test(String.fromCharCode(...u8.subarray(2, 7))) }

/**
 * 戻り値: { text: BES の解析結果 | null, figures: { ページ番号: { edl, ezi } }, names }
 * @param {Uint8Array} u8
 */
export function parseEBK (u8) {
  const entries = listLHA(u8)
  /** @type {Record<number, Record<string, string>>} */
  const figures = {}
  /** @type {ReturnType<typeof parseBES> | null} */
  let text = null
  for (const e of entries) {
    if (e.method === '-lhd-') continue
    const m = /^Zu_(\d+)\.(edl|ezi)$/i.exec(e.name)
    if (m) {
      const data = extractLHA(u8, e)
      const n = +m[1]
      figures[n] = figures[n] || {}
      figures[n][m[2].toLowerCase()] = bytesToLatin1(data)
    } else if (/\.bes$/i.test(e.name)) {
      const data = extractLHA(u8, e)
      if (isBES(data)) text = parseBES(data)
    }
  }
  return { text, figures, names: entries.map(e => e.name) }
}
