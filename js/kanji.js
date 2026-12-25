// @ts-check
// 漢字の点訳：この版には入れていない。
// 漢字は、読みのかなで入力する。画面は js/edition.js の FULL を見て、「漢字を読みのかなに」を出さない

export const KANJI_MODEL_MB = 0
/** 辞書を保存できるか（この版は辞書を使わない） */
export const canKeepModels = () => false
/** @param {string} _text @param {(p: { loaded: number, total: number, phase?: string }) => void} [_onProgress] @returns {Promise<string>} */
export function kanjiToKana (_text, _onProgress) {
  return Promise.reject(new Error('この版には漢字の点訳はありません。読みのかなで入力してください。'))
}
/** @returns {Promise<boolean>} */
export async function kanjiModelsReady () { return false }
export const hasKanji = (/** @type {string} */ s) => /[㐀-鿿豈-﫿々〆〇ヶ]/.test(String(s))
