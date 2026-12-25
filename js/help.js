// @ts-check
// ヘルプメニューの中身：ショートカットの表、コマンドを探す、文書の一覧、見本の図、変更点、不具合を伝えるための情報。
// ここは画面にも文書にも触らない（app.js と help.html が使う）。
import { FULL } from './edition.js'

/**
 * 探すときの文字の正規化：全角・半角（NFKC）、大文字・小文字、カタカナ・ひらがなを同じに
 * @param {unknown} s
 */
export function normalizeText (s) {
  return String(s || '').normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60))
}
const tokensOf = (/** @type {unknown} */ q) => normalizeText(q).split(/\s+/).filter(Boolean)

/**
 * コマンドを探す：commands = [{ cmd, label, section, keys, disabled }]。
 * 空白で区切った語がすべて（名前・欄の名前・ショートカットのどこかに）入っているものを、
 * 名前が最初の語で始まるもの → 名前に入っているもの → ほかに入っているもの、の順に返す（同じ順位はメニューの順）。
 * @template {{ label: string, cmd?: string, section?: string, keys?: string }} C
 * @param {C[]} commands
 * @param {string} query
 * @returns {C[]}
 */
export function searchCommands (commands, query) {
  const tokens = tokensOf(query)
  if (!tokens.length) return commands.slice()
  /** @type {{ c: C, rank: number, i: number }[]} */
  const scored = []
  commands.forEach((c, i) => {
    const label = normalizeText(c.label); const all = `${label} ${normalizeText(c.section)} ${normalizeText(c.keys)} ${normalizeText(c.cmd)}`
    if (!tokens.every(t => all.includes(t))) return
    const rank = label.startsWith(tokens[0]) ? 0 : label.includes(tokens[0]) ? 1 : 2
    scored.push({ c, rank, i })
  })
  return scored.sort((a, b) => a.rank - b.rank || a.i - b.i).map(s => s.c)
}

/**
 * ショートカットの表を絞る：キーか説明に、語がすべて入っている行
 * @param {string[][]} rows
 * @param {string} query
 */
export function filterShortcuts (rows, query) {
  const tokens = tokensOf(query)
  if (!tokens.length) return rows.slice()
  return rows.filter(([k, v]) => { const t = normalizeText(k + ' ' + v); return tokens.every(x => t.includes(x)) })
}

// ---- 文書（help.html で見られるもの）。日本語と英語の組
export const ALL_DOCS = [
  { key: 'quickstart', file: 'docs/tenzoo-script-quickstart.md', label: 'スクリプトのクイックスタート', en: 'Script quick start' },
  { key: 'reference', file: 'docs/tenzoo-script-reference.md', label: 'スクリプトの関数リファレンス', en: 'Script function reference' },
  { key: 'script', file: 'docs/tenzoo-script.md', label: 'スクリプトの仕様', en: 'Script specification' },
  { key: 'edit-menu', file: 'docs/tenzoo-edit-menu.md', label: '編集メニュー', en: 'Edit menu' },
  { key: 'view-menu', file: 'docs/tenzoo-view-menu.md', label: '表示メニュー', en: 'View menu' },
  { key: 'insert-menu', file: 'docs/tenzoo-insert-menu.md', label: '挿入メニュー', en: 'Insert menu' },
  { key: 'figure-menu', file: 'docs/tenzoo-figure-menu.md', label: '図メニュー', en: 'Figure menu' },
  { key: 'file-menu', file: 'docs/tenzoo-file-menu.md', label: 'ファイルメニュー', en: 'File menu' },
  { key: 'import-menu', file: 'docs/tenzoo-import-menu.md', label: '取り込むメニュー', en: 'Import menu' },
  { key: 'csv-chart', file: 'docs/tenzoo-csv-chart.md', label: 'CSV の表から点図のグラフを作る（見本と解説）', en: 'Making a tactile chart from a CSV table (example and walkthrough)' },
  { key: 'help-menu', file: 'docs/tenzoo-help-menu.md', label: 'ヘルプメニュー', en: 'Help menu' },
  { key: 'web-serial', file: 'docs/tenzoo-web-serial.md', label: 'ウェブシリアルで ESA721 に送る', en: 'Sending to the ESA721 over Web Serial' },
  { key: 'ser2net', file: 'docs/tenzoo-ser2net.md', label: 'LAN の点字プリントサーバで ESA721 に送る', en: 'Sending to ESA721s on a LAN braille print server' }
]
// ESA721 だけの版（js/edition.js）に入れる文書：使い方の説明だけ（開発の記録・この版にない機能の文書は入れない）。tools/make-public.mjs も、これだけを書き出す
export const PUBLIC_DOCS = new Set(['quickstart', 'reference', 'script', 'file-menu', 'edit-menu', 'view-menu', 'insert-menu', 'figure-menu', 'import-menu', 'csv-chart', 'help-menu', 'web-serial', 'ser2net'])
export const DOC_LIST = FULL ? ALL_DOCS : ALL_DOCS.filter(d => PUBLIC_DOCS.has(d.key))
/** help.html の表（キー → 文書）。英語版は「キー.en」 */
export function helpDocs () {
  /** @type {Record<string, { file: string, label: string, lang: 'ja' | 'en' }>} */
  const out = {}
  for (const d of DOC_LIST) {
    out[d.key] = { file: d.file, label: d.label, lang: 'ja' }
    out[d.key + '.en'] = { file: d.file.replace(/\.md$/, '.en.md'), label: d.en, lang: 'en' }
  }
  return out
}

// ---- 見本の図（examples/<key>.tenzoo）。スクリプトの見本（.tzs）を動かして作った図
export const FULL_ONLY_EXAMPLES = new Set()
const ALL_EXAMPLE_FIGURES = {
  quickstart: '直角三角形の教材図（スクリプトのクイックスタート）',
  hello: 'はじめての図（四角・丸・三角と点字）',
  pattern: 'ループの模様',
  graph: '関数のグラフ（座標軸）',
  map: '触地図（レイヤ・グループ・面・記号）',
  measure: '面積くらべ',
  turtle: 'かめのお絵かき（雪の結晶・木など）',
  transform: '形を動かす（万華鏡）',
  roles: '線の用途の見本（第1輪郭線・補助線・二重線など）',
  angles: '角の印と円グラフ',
  chart: 'グラフ（棒・折れ線・散布図・円）',
  'csv-chart': 'CSV の表からグラフ（作り方の解説つき）',
  'xmas-tree': 'クリスマスツリー（指で読みやすくする工夫の解説つき）',
  landscape: '点字用紙の横置き（1 日の時間の数直線）',
  duplex: '裏点：川を裏から打つ地図',
  'duplex-align': '裏点：表と裏の位置合わせ'
}
/** @type {Record<string, string>} */
export const EXAMPLE_FIGURES = FULL ? ALL_EXAMPLE_FIGURES : Object.fromEntries(Object.entries(ALL_EXAMPLE_FIGURES).filter(([k]) => !FULL_ONLY_EXAMPLES.has(k)))

// ---- 変更点（新しい順）。それより前は README とコミットの履歴を見てください
const ALL_CHANGES = [
  { version: '0.1.10', items: [] }
]
// ESA721 だけの版（js/edition.js）の変更点：これまでの履歴は入れない（tools/make-public.mjs は ALL_CHANGES を空にする）。版の番号は同じ
const PUBLIC_CHANGES = [
  { version: ALL_CHANGES[0].version, items: ['点図の作成と、ESA721（点字プリンタ）への出力（エーデル形式・ESA721 送信用データの保存、ウェブシリアルでの送信）。点字の入力はかな・英数字'] }
]
export const CHANGES = FULL ? ALL_CHANGES : PUBLIC_CHANGES

/**
 * 大きさ（バイト）を読みやすく
 * @param {number} n
 */
export function formatBytes (n) {
  if (!(n >= 0)) return '－'
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${Math.round(n / 102.4) / 10} KB`
  if (n < 1024 ** 3) return `${Math.round(n / 1024 / 102.4) / 10} MB`
  return `${Math.round(n / 1024 ** 2 / 102.4) / 10} GB`
}

/**
 * 不具合・要望を伝えるときに添える情報（図の中身・ファイル名・題名は入れない）。
 * info = { version, userAgent, language, screen, online, standalone, serviceWorker, paper, profile, pages, layers, objects, dots, storage }
 * @param {Record<string, string | number | boolean | null | undefined>} info
 */
export function reportText (info) {
  /** @param {string} k @param {unknown} v */
  const line = (k, v) => v == null || v === '' ? null : `- ${k}: ${v}`
  return [
    'tenzoo の情報（不具合・要望に添えてください。図の中身・題名・ファイル名は入っていません）',
    line('版', info.version),
    line('ブラウザ', info.userAgent),
    line('言語', info.language),
    line('画面', info.screen),
    line('ネット', info.online == null ? null : info.online ? 'つながっている' : 'つながっていない'),
    line('アプリとして開いている', info.standalone == null ? null : info.standalone ? 'はい' : 'いいえ'),
    line('オフライン用の保存', info.serviceWorker),
    line('用紙', info.paper),
    line('出力先', info.profile),
    line('ページ・レイヤ・図形・点', [info.pages, info.layers, info.objects, info.dots].every(v => v != null) ? `${info.pages} 枚・${info.layers} 枚・${info.objects} 個・${info.dots} 個` : null),
    line('このブラウザの保存領域', info.storage)
  ].filter(Boolean).join('\n')
}

/**
 * 版の比較（'0.38.0' と '0.37.10' など）。a が新しければ正
 * @param {unknown} a
 * @param {unknown} b
 */
export function compareVersions (a, b) {
  const pa = String(a).split('.').map(Number); const pb = String(b).split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d }
  return 0
}
/**
 * sw.js の文から版を読む（'tenzoo-v0.38.0' → '0.38.0'）。読めなければ null
 * @param {unknown} text
 */
export function swVersion (text) {
  const m = /tenzoo-v(\d+(?:\.\d+)*)/.exec(String(text || ''))
  return m ? m[1] : null
}

/** キーボードショートカットの表：[キー, 内容]（使い方とショートカット一覧で使う） */
export const SHORTCUTS = [
  ['V', '選択・移動'], ['P', '点'], ['L', '直線'], ['Y', '折れ線'], ['C', '曲線'], ['A', '円弧'], ['F', 'フリーハンド'], ['R / E', '四角 / 円'],
  ['Shift+R / E / F / Y', '範囲を塗る（四角 / 楕円 / 投げ縄 / 多角形）'], ['G', '囲まれた所を塗る'], ['B', '点字'], ['K', '記号（星・十字など）'], ['O / T', '正多角形 / 枠線（表・方眼）'], ['J', 'スクリプト（プログラムで描く）。入力欄では Ctrl+Enter で実行'], ['Alt＋クリック / Alt＋Enter', 'グループの中の図形を 1 つだけ選ぶ'], ['I', '点図の検査（近すぎる点・密集・範囲外・点字にかかる線）'], ['X', '消しゴム'], ['H・Space押しながら', '表示の移動'],
  ['矢印キー（用紙で）', 'カーソルを 1mm 移動（Shift 5mm、Ctrl 10mm）。選択中の図形があるときは図形を 0.5mm 移動（Shift 5mm）'],
  ['Enter / Space（用紙で）', 'カーソルの位置で道具を使う：点を打つ、始点・終点を置く、頂点を置く、塗る、点字を置く、図形を選ぶ'],
  ['Shift+Enter / Ctrl+Enter', '折れ線・曲線を終える / 閉じて終える'], ['Backspace（用紙で）', '点を消す（点の道具）、最後の頂点を取り消す'],
  ...(FULL ? [['h j k l / y u b n（手描きの道具・用紙で）', '左・下・上・右 / 左上・右上・左下・右下へ動かす（テンキー・矢印も。Shift で 5 倍）。描いているときは線を伸ばす。描いてある線と交わったら知らせる'],
  ['i / Esc（手描きの道具・用紙で）', '描き始める / 描き終える（Backspace で 1 回戻す）'], ['p / s・Shift+S（手描きの道具・用紙で）', '位置を読み上げ / 1 回に動く長さを変える（0.5・1・2・5・10 mm。既定 1 mm）']] : []), // キーボードの手描きは FULL のときだけ（持ち主が明示的に決めるまで）
  ['W', '現在の状態（道具・レイヤ・カーソル位置とそこにある図形・選択中の図形）を読み上げ'], ['Q', '図の概要を読み上げ'],
  ['N', '数値を指定して図形を追加'], ['M', 'カーソルを座標で移動'],
  ['Ctrl+Z / Ctrl+Y', '元に戻す / やり直す'], ['Ctrl+X / C / V / D', '切り取り / コピー / 貼り付け / 複製（ほかのタブ・ウィンドウの tenzoo にも貼り付けられる。画像を貼り付けると下絵に）'], ['Ctrl+Shift+V', '同じ位置に貼り付け'], ['Ctrl+A', '作業中レイヤの図形をすべて選択'], ['Ctrl+I', '選択を反転'], ['Ctrl+] / Ctrl+[', '1 つ手前へ / 1 つ奥へ'], ['Ctrl+Shift+] / Ctrl+Shift+[', 'いちばん手前へ / いちばん奥へ'], ['Ctrl+G / Ctrl+Shift+G', 'グループにする / グループを解除'],
  ['Delete', '選択した図形を削除'], ['Escape', '描きかけの取り消し、選択の解除'],
  ['+ / - / 0', '拡大 / 縮小 / 用紙全体'], ['1 / 2 / 3', '実寸（100%） / 選んだ図形に合わせる / 描いた図全体に合わせる'], ['D', '表示のしかたを切り替える（点・点＋線・線だけ・触る面）'], ['U', '下絵の表示・非表示'], ["Ctrl+'", '方眼の表示・非表示'], ['Ctrl+;', 'ガイドの表示・非表示（ガイドは定規から用紙へドラッグして置く）'], ['Alt+矢印', '表示を動かす（Shift で大きく）'], ['PageUp / PageDown', '前のページ / 次のページ'], ['Ctrl+O', '開く'], ['Ctrl+S', '上書き保存（開いた・保存したファイルに。まだなければ名前を付けて保存）'], ['Ctrl+Shift+S', '名前を付けて保存（プロジェクト .tenzooproj か完成データ .tenzoo）'], ['Ctrl+E', FULL ? '書き出し（.edl・.esa・PDF・SVG・PNG・STL など）' : '書き出し（.edl・.esa・PDF・SVG・PNG など）'], ['Ctrl+P', '印刷（実寸）'],
  ['F1', 'コマンドを探す（メニューの項目を名前で探して実行）'], ['?', 'キーボードショートカットの一覧']
]
