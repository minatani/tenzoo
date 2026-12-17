// @ts-check
// 版：'public'（出力先は ESA721、用紙は点字用紙（B5・A4））。立体コピー・3D プリント・ほかのプリンタ・汎用の用紙・
// 漢字の点訳は出さない。かな → 点字は tenzoo の前からの変換
/** @type {'full' | 'public'} */
export const EDITION = 'public'
/** すべての機能を出す版か */
export const FULL = /** @type {string} */ (EDITION) === 'full'
