// @ts-check
// Practice "copy the model" (stage 5, E1): a model figure is shown faintly under the drawing; the learner draws it
// with the tools, and the check compares the dots (position, size, missing and extra dots).
// The models are tenzoo's own (not the figures of the Edel primer) and are written as tenzoo scripts (script
// coordinates: origin at the bottom left of the paper, y up). The steps give positions as the app shows them (y down).
import { runScript } from './script/api.js'
import { documentDots } from './raster.js'
/** @import { TzDocument, Dot } from '../types/tenzoo.js' */

const STD = 'paper(\'B5\')\n'
export const EXERCISES = [
  {
    id: 'triangle',
    title: '直角三角形と直角マーク',
    goal: '用途（第1輪郭線）で辺を描き、直角マークと、頂点の名前の点字を置く。',
    steps: [
      '図形のパネルで、用途を「第1輪郭線」にする（中点・縦横 6・斜め 5 ドット）。',
      '折れ線の道具（Y）で、A（x 40, y 60）→ B（x 40, y 140）→ C（x 140, y 140）とクリックし、A をクリックして閉じる。長さと角度はポインタの近くに出る（AB は 80mm＝約 232 ドット）。',
      '記号の道具（K）で「直角マーク」を選び、B の内側をクリックする。',
      '点字の道具（B）で、頂点の外に「あ」「い」「う」を置く。線から 22 ドット（約 7.6mm）離す（点図の検査 I で確かめられる）。'
    ],
    source: STD + `const A = [40, 194], B = [40, 114], C = [140, 114] // スクリプトの座標：左下が原点、y は上
draw(polygon([A, B, C], { role: 'outline1' }), rightAngle(B, A, C))
const G = dotsToMm(22)
draw(braille('あ', 40, 194 + G), braille('い', 40 - G, 112), braille('う', 140 + G, 114 + 2.2)) // 点字の点が、線から 22 ドット`
  },
  {
    id: 'pie',
    title: '円グラフ',
    goal: '円と区切り線を描き、12 時から時計回りに分ける。',
    steps: [
      '用途を「第1輪郭線」にして、円の道具（E）で、中心 x 80・y 130、半径 40mm の円を描く（Shift で正円。数値は図形のパネルで直せる）。',
      '用途を「第2輪郭線」にして、中心から 12 時の向きへ、円周の 5 ドット手前（半径 40mm − 1.7mm）まで直線を引く。',
      'その直線を選んで「回転して複製」→「角度を並べる」に 50%, 80% と入れ、向きは時計回り、中心は「近くの円の中心」。',
      'または、メニューの「グラフを作る」で円グラフを作って、見本と比べてもよい。'
    ],
    source: STD + `const c = [80, 124], r = 40
const sep = line(c, [c[0], c[1] + r - dotsToMm(5)], { role: 'outline2' }) // 12 時の向き（上）へ、円周の 5 ドット手前まで
draw(circle(c, r, { role: 'outline1' }), sep, rotateCopies(['50%', '80%'], sep, c, { clockwise: true }))`
  },
  {
    id: 'map',
    title: '川と道と地点',
    goal: '二重線の川、補助線の道、地点記号を描き分け、地点の周りの道の点を消す。',
    steps: [
      '用途を「第1二重線」にして、曲線の道具（C）で川を描く（x 20, y 60 → x 70, y 90 → x 110, y 70 → x 150, y 110 を通る）。',
      '用途を「第2輪郭線」にして、直線で道を描く（x 30, y 160 → x 150, y 160）。',
      '記号の道具で「地点（小点の小円）」を選び、道の上（x 90, y 160）に置く。',
      '置いた地点記号を選び、図形のパネルの「記号」の「周りの点を消す余白」を 3.5mm にして、地点の周りの道の点を消す。'
    ],
    source: STD + `draw(curve([[20, 194], [70, 164], [110, 184], [150, 144]], { role: 'double1' }))
draw(line(30, 94, 150, 94, { role: 'outline2' }))
draw(marker('spot', 90, 94, { clear: 3.5 }))`
  },
  {
    id: 'beaker',
    title: '容器は断面で・動きは矢印で',
    goal: '容器（ビーカー）を断面で描き、水を面で、注ぐ動きを矢印で表す。',
    steps: [
      '用途を「第1輪郭線」にして、折れ線でビーカーの断面（x 50, y 70 → x 50, y 170 → x 130, y 170 → x 130, y 70）を描く（上は開いたまま。Shift+Enter で終える）。',
      '四角の範囲を塗る道具（Shift+R）で、水（x 53〜127, y 120〜167）を横線の面で塗る（線の間隔 4.5mm、線の中の点の間隔 2.4mm。密すぎると触りにくい）。',
      '用途を「強調矢印」にして、直線を x 150, y 40 → x 110, y 90 に引き、矢印を「終点」にする。',
      '点字で「みず」を水の右（線から 22 ドット）に置く。'
    ],
    source: STD + `draw(polyline([[50, 184], [50, 84], [130, 84], [130, 184]], { role: 'outline1' }))
draw(rect(53, 87, 74, 47, { fill: { pattern: 'hlines', spacing: 4.5, pitch: 2.4 }, stroke: false })) // x, y は左下の角
draw(line(150, 214, 110, 164, { role: 'arrowStrong', arrow: 'end' }))
draw(braille('みず', 130 + dotsToMm(22), 114))`
  },
  {
    id: 'solid',
    title: '立体は 2 つの図で（四角錐）',
    goal: '見取り図にせず、「上から見た図」と「正面から見た図」の 2 つで四角錐を表す。',
    steps: [
      '用途を「第1輪郭線」にして、上から見た図：正方形（x 20〜80, y 70〜130）を描く。',
      '用途を「第2輪郭線」にして、中心（頂点）から 4 つの角へ辺を引く。角の手前（8 ドット）で止めると、正方形の線と点がくっつかない。',
      '用途を「第1輪郭線」にして、正面から見た図：三角形（x 100, y 130 → x 160, y 130 → x 130, y 70）を描く。',
      'それぞれの図の上に、図の名前の点字（「うえ」「しょーめん」）を、線から 22 ドット離して置く。'
    ],
    source: STD + `const G = dotsToMm(22)
const c = [50, 154], k = dotsToMm(8) * Math.SQRT1_2
draw(rect(20, 124, 60, 60, { role: 'outline1' }))
for (const [x, y] of [[20, 184], [80, 184], [80, 124], [20, 124]]) draw(line(c, [x + Math.sign(c[0] - x) * k, y + Math.sign(c[1] - y) * k], { role: 'outline2' }))
draw(polygon([[100, 124], [160, 124], [130, 184]], { role: 'outline1' }))
// 図の名前：点字の点の下の端が、図の上の線から 22 ドット（(0, 0) に置いた点字の点の範囲を測る。点は 1 の点から下へ並ぶ）
const lab = (t, cx, top, gap = G) => { const b = measureBoundingBox(braille(t, 0, 0)); return braille(t, cx - (b[0][0] + b[1][0]) / 2, top + gap - b[0][1]) }
draw(lab('うえ', 50, 184), lab('しょーめん', 130, 184, dotsToMm(20))) // 三角形の上は頂点の 1 点なので、少し近づける`
  },
  {
    id: 'linear',
    title: '一次関数のグラフ',
    goal: '軸・「x」「y」「O」・目盛りの数字・格子点方眼・グラフ線の、関数のグラフを描く。',
    steps: [
      'メニュー「グラフを作る」で「関数のグラフ」を選ぶ。',
      '式に 2x - 1、x と y の範囲を -4〜4、刻みを 1 にする。方眼は「格子点方眼（おすすめ）」。',
      '「作る」。「x」は x 軸の右端の右、「y」は y 軸の上、「O」は原点の左下に、線から 22 ドット離れて置かれる。',
      '答え合わせで比べる。手で描くときは、補点の方眼（メニュー）を 1 目盛りの間隔で置くと、グラフ線を引きやすい。'
    ],
    source: STD + "draw(functionChart('2x - 1', { xMin: -4, xMax: 4, yMin: -4, yMax: 4 }))"
  },
  {
    id: 'island',
    title: '島の地図と凡例',
    goal: '海岸線を描き、地点記号と、凡例（左上、記号と点字）を置く。',
    steps: [
      '下絵があれば取り込み、薄くしてなぞる（この練習では、見本の点をなぞる）。',
      '用途を「第1輪郭線」にして、曲線の道具（C）で海岸線を描き、始点をクリックして閉じる。',
      '島の中の山の部分を、多角形の範囲を塗る道具（Shift+Y）で、面の用途「第2領域記号」で塗る。',
      '記号の道具で「地点（小点の小円）」を 2 つ置き、左上に凡例（地点記号と「まち」、面の見本と「やま」）を置く。'
    ],
    source: STD + `const G = dotsToMm(22)
draw(curve([[60, 134], [100, 159], [145, 144], [160, 94], [125, 54], [75, 59], [50, 94]], { closed: true, role: 'outline1' }))
draw(polygon([[95, 124], [125, 129], [135, 104], [105, 94]], { fill: 'region2', stroke: false }))
draw(marker('spot', 80, 79), marker('spot', 140, 114))
// 凡例（左上）：記号・面の見本と、点字の名前。面の見本は 13×13mm 以上（Edman『Tactile Graphics』）
draw(marker('spot', 8, 214), braille('まち', 8 + 3 + G, 214 + 2.2))
draw(rect(2, 186, 13, 13, { fill: 'region2', stroke: false }), braille('やま', 15 + G, 194))`
  },
  {
    id: 'territory',
    title: '領土・領海の断面図',
    goal: '上から見た図を、横から見た断面にかえて、陸・海・境目を表す。',
    steps: [
      '用途を「第1輪郭線」にして、海面（x 10〜160, y 130）を直線で引く。',
      '陸の断面（x 60, y 130 → x 75, y 95 → x 95, y 90 → x 110, y 130）を折れ線で描き、中を面の用途「第1領域記号」で塗る。',
      '海（海面の下、x 10〜160, y 133〜170）を、面の用途「水」で塗る（陸の下はあける）。',
      '用途を「補助線」にして、領海の境目（x 35 と x 135）に縦線を引き、「周りの点を消す余白」で線の周りの水の点を消す。上に点字「りょーかい」を置く。'
    ],
    source: STD + `const G = dotsToMm(22)
draw(line(10, 124, 160, 124, { role: 'outline1' }))
draw(polygon([[60, 124], [75, 159], [95, 164], [110, 124]], { role: 'outline1', fill: 'region1' }))
draw(rect(10, 84, 45, 34, { fill: 'water', stroke: false }), rect(115, 84, 45, 34, { fill: 'water', stroke: false }))
draw(line(35, 154, 35, 84, { role: 'aux', clear: 2 }), line(135, 154, 135, 84, { role: 'aux', clear: 2 })) // 境目の線の周りの水の点は打たない
draw(braille('りょーかい', 35 + G, 154))`
  }
]

/** @type {Map<string, TzDocument>} */
const cache = new Map()
/**
 * The model document of an exercise (built from its script once).
 * @param {string} id
 * @returns {TzDocument}
 */
export function exerciseDocument (id) {
  if (!cache.has(id)) {
    const ex = EXERCISES.find(e => e.id === id)
    if (!ex) throw new Error(`no exercise ${id}`)
    cache.set(id, runScript(ex.source).document)
  }
  return /** @type {TzDocument} */ (cache.get(id))
}
/** The model's dots as printed (ESA721 grid, close dots merged). */
export const exerciseDots = (/** @type {string} */ id) => documentDots(exerciseDocument(id), { profileId: 'esa721' })

/**
 * Compare drawn dots with the model's. A model dot and a drawn dot within `tol` mm are a pair (nearest first).
 * Returns { matched, sizeDiff: [pairs], missing: [model dots], extra: [drawn dots], meanError, score (0–100), bySize }.
 * @param {Dot[]} model
 * @param {Dot[]} drawn
 */
export function compareWithModel (model, drawn, tol = 1.2) {
  /** @type {[number, number, number][]} */
  const cand = []
  for (let i = 0; i < model.length; i++) {
    for (let j = 0; j < drawn.length; j++) {
      const d = Math.hypot(model[i].x - drawn[j].x, model[i].y - drawn[j].y)
      if (d <= tol) cand.push([d, i, j])
    }
  }
  cand.sort((a, b) => a[0] - b[0])
  const mUsed = new Set(); const dUsed = new Set()
  /** @type {{ m: Dot, d: Dot, dist: number }[]} */
  const pairs = []
  for (const [d, i, j] of cand) { if (mUsed.has(i) || dUsed.has(j)) continue; mUsed.add(i); dUsed.add(j); pairs.push({ m: model[i], d: drawn[j], dist: d }) }
  const sizeDiff = pairs.filter(p => p.m.size !== p.d.size)
  const missing = model.filter((_, i) => !mUsed.has(i))
  const extra = drawn.filter((_, j) => !dUsed.has(j))
  const meanError = pairs.length ? pairs.reduce((a, p) => a + p.dist, 0) / pairs.length : 0
  const good = pairs.length - sizeDiff.length * 0.5
  const score = Math.round(Math.max(0, good) / Math.max(1, Math.max(model.length, drawn.length)) * 100)
  /** @param {Dot[]} list @param {string} s */
  const count = (list, s) => list.filter(p => p.size === s).length
  const bySize = Object.fromEntries(['L', 'M', 'S'].map(s => [s, { model: count(model, s), drawn: count(drawn, s) }]))
  return { matched: pairs.length, pairs, sizeDiff, missing, extra, meanError, score, bySize }
}

/**
 * Advice in words from a comparison.
 * @param {ReturnType<typeof compareWithModel>} r
 */
export function practiceAdvice (r) {
  /** @type {string[]} */
  const out = []
  /** @type {Record<string, string>} */
  const name = { L: '大点', M: '中点', S: '小点' }
  for (const s of ['L', 'M', 'S']) {
    const { model, drawn } = r.bySize[s]
    if (model === drawn) continue
    if (drawn > model * 1.15 && model > 0) out.push(`${name[s]}が見本より多い（見本 ${model}、描いた図 ${drawn}）。点の間隔が狭いか、用途が違うかもしれません。`)
    else if (drawn < model * 0.85) out.push(`${name[s]}が見本より少ない（見本 ${model}、描いた図 ${drawn}）。${drawn === 0 ? `${name[s]}の線・記号がまだないか、点の大きさが違います。` : '点の間隔が広いか、描いていない所があります。'}`)
  }
  if (r.sizeDiff.length) out.push(`位置は合っているが、点の大きさが違う点が ${r.sizeDiff.length} 個あります（用途か、点の大きさを確かめてください）。`)
  if (r.meanError > 0.6) out.push(`点の位置が平均 ${r.meanError.toFixed(1)}mm ずれています。座標の表示（状態欄）を見ながら描くと合わせやすくなります。`)
  if (!out.length && r.score >= 90) out.push('見本とほとんど同じです。')
  return out
}
