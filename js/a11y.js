// @ts-check
// スクリーンリーダ向け：読み上げ（ライブリージョン）と、図形・文書の言葉による説明
import { bboxOf, brailleCells, GRAPH_FUNCS } from './model.js'
import { brailleToKana } from './braille.js'
import { PATTERNS } from './patterns.js'
import { DOT_SIZES, PAPERS } from './profiles.js'
import { polylineLength } from './geometry.js'
import { ROLES, mmToDots } from './roles.js'
/** @import { TzDocument, LooseShape, Layer, Point } from '../types/tenzoo.js' */

/** @type {Record<string, string>} */
export const TYPE_NAMES = {
  dots: '点', path: '折れ線', curve: '曲線', freehand: '手描きの線', rect: '四角形', ellipse: '楕円', arc: '円弧',
  braille: '点字', mask: '塗りつぶした範囲', marker: '記号', table: '枠線', graph: '関数のグラフ'
}
const n1 = (/** @type {number} */ v) => (Math.round(v * 10) / 10).toString()
const SIZE = (/** @type {string | undefined} */ s) => (DOT_SIZES[/** @type {string} */ (s)] || DOT_SIZES.M).label

/** @type {Record<string, string>} */
const MARKER_NAMES = { star: '星', cross: '十字', square: '四角', diamond: 'ひし形', circle: '丸', triangle: '三角', dot: '1点', spot: '地点' }
/** @param {LooseShape} o */
export function typeName (o) {
  if (o.mark && o.mark.type === 'right') return '直角マーク'
  if (o.mark && o.mark.type === 'angle') return '角度マーク'
  if (o.type === 'dots' && o.braille && o.braille.text) return '点字の点'
  if (o.type === 'marker') return `記号（${o.shape === 'custom' ? '点図記号 ' + (o.name || '') : MARKER_NAMES[o.shape] || o.shape}）`
  if (o.type === 'path') {
    if (o.points.length === 2 && !o.closed) return '直線'
    if (o.closed) return o.points.length === 3 ? '三角形' : `${o.points.length}角形`
  }
  if (o.type === 'ellipse' && Math.abs(o.rx - o.ry) < 0.05) return '円'
  if (o.type === 'ellipse' && o.edel && Math.abs(o.rx / 0.3454 - o.ry / (0.3175 * 1.0571)) < 0.5) return '円' // エーデルの円（目盛りの上で円）
  if (o.type === 'rect' && Math.abs(o.w - o.h) < 0.05) return '正方形'
  return TYPE_NAMES[o.type] || o.type
}

/**
 * 図形1つを言葉で説明する（一覧・読み上げ用）
 * @param {LooseShape} o
 * @param {TzDocument} doc
 */
export function describeObject (o, doc, { detail = true } = {}) {
  const parts = [typeName(o)]
  const st = o.style || {}
  switch (o.type) {
    case 'dots':
      if (o.braille && o.braille.text) parts.push(`「${String(o.braille.text).replace(/\n/g, ' ')}」`)
      parts.push(`${o.points.length} 個`)
      break
    case 'table': parts.push(`左上 x ${n1(o.x)} y ${n1(o.y)}、幅 ${n1(o.w)} 高さ ${n1(o.h)}、${o.rows} 行 ${o.cols} 列`); break
    case 'graph': parts.push(`${(GRAPH_FUNCS[o.fn] || {}).label || o.fn}、原点 x ${n1(o.x)} y ${n1(o.y)}、1 目盛り 横 ${n1(Math.abs(o.sx))}mm 縦 ${n1(Math.abs(o.sy))}mm`); break
    case 'marker': parts.push(`中心 x ${n1(o.x)} y ${n1(o.y)}`, SIZE(st.dot || 'L')); if (st.clear) parts.push(`周りの余白 ${n1(st.clear)}mm`); break
    case 'braille': {
      const kana = o.text || brailleToKana(brailleCells(o))
      parts.push(`「${kana.replace(/\n/g, ' ')}」`, `左上 x ${n1(o.x)} y ${n1(o.y)}`)
      break
    }
    case 'rect': parts.push(`左上 x ${n1(o.x)} y ${n1(o.y)}、幅 ${n1(o.w)} 高さ ${n1(o.h)}`); if (o.rot) parts.push(`回転 ${Math.round(o.rot * 180 / Math.PI)}度`); break
    case 'ellipse':
      parts.push(`中心 x ${n1(o.cx)} y ${n1(o.cy)}`, Math.abs(o.rx - o.ry) < 0.05 ? `半径 ${n1(o.rx)}` : `横半径 ${n1(o.rx)} 縦半径 ${n1(o.ry)}`)
      if (o.rot) parts.push(`回転 ${Math.round(o.rot * 180 / Math.PI)}度`)
      break
    case 'path':
      if (!o.points || !o.points.length) parts.push('頂点 0 個')
      else if (o.points.length === 2 && !o.closed) parts.push(`始点 x ${n1(o.points[0][0])} y ${n1(o.points[0][1])} から 終点 x ${n1(o.points[1][0])} y ${n1(o.points[1][1])}、長さ ${n1(polylineLength(o.points))}`)
      else parts.push(`頂点 ${o.points.length} 個、始点 x ${n1(o.points[0][0])} y ${n1(o.points[0][1])}`)
      break
    case 'arc':
      if (o.points && o.points.length >= 2) parts.push(`始点 x ${n1(o.points[0][0])} y ${n1(o.points[0][1])} から 終点 x ${n1(o.points[1][0])} y ${n1(o.points[1][1])}`)
      break
    default: {
      const b = bboxOf(o, doc)
      if (b) parts.push(`範囲 x ${n1(b.minX)}～${n1(b.maxX)}、y ${n1(b.minY)}～${n1(b.maxY)}`)
    }
  }
  if (!detail) return parts.join('、')
  if (['path', 'curve', 'freehand', 'rect', 'ellipse', 'arc', 'table', 'graph'].includes(o.type)) {
    if (st.stroke === false) parts.push('輪郭なし')
    else {
      if (st.role && ROLES[st.role]) parts.push(`用途：${ROLES[st.role].label}`)
      parts.push(`${SIZE(st.dot)}、間隔 ${n1(+(/** @type {number} */ (st.spacing)) || 2)}mm（${n1(mmToDots(+(/** @type {number} */ (st.spacing)) || 2))}ドット）`)
      if (+(/** @type {number} */ (st.spacingDiagonal))) parts.push(`斜め ${n1(mmToDots(+(/** @type {number} */ (st.spacingDiagonal))))}ドット`)
      if (+(/** @type {number} */ (st.spacingCurve))) parts.push(`曲線 ${n1(mmToDots(+(/** @type {number} */ (st.spacingCurve))))}ドット`)
      if (st.line === 'dashed') parts.push('破線')
      if (st.line === 'dotted') parts.push('点線')
      if (st.line === 'double') parts.push(`二重線（幅 ${n1(+(/** @type {number} */ (st.width)) || 2.8)}mm）`)
      if (st.arrow && st.arrow !== 'none') parts.push(/** @type {Record<string, string>} */ ({ end: '終点に矢印', start: '始点に矢印', both: '両端に矢印' })[st.arrow] + (/** @type {Record<string, string>} */ ({ wide: '（広い矢じり）', solid: '（塗った矢じり）', slim: '（塗った細長い矢じり）' })[/** @type {string} */ (st.arrowHead)] || ''))
    }
  }
  if (st.fill && (o.closed || ['rect', 'ellipse', 'mask'].includes(o.type))) {
    parts.push(`面：${(PATTERNS[/** @type {string} */ (st.fill.pattern)] || PATTERNS.grid).label}、間隔 ${n1(/** @type {number} */ (st.fill.spacing))}mm、${SIZE(st.fill.dot)}`)
  }
  if (o.edel) parts.push('エーデルの線')
  return parts.join('、')
}

/**
 * 文書の概要
 * @param {TzDocument} doc
 * @param {number} dotCount
 */
export function docSummary (doc, dotCount) {
  const p = PAPERS[doc.page.paper]
  const paper = p ? p.label : `${n1(doc.page.width)}×${n1(doc.page.height)}mm`
  const draw = doc.layers.filter(l => l.role !== 'underlay')
  const vis = draw.filter(l => l.visible).length
  const objs = draw.reduce((a, l) => a + l.objects.length, 0)
  const imgs = doc.layers.filter(l => l.role === 'underlay').reduce((a, l) => a + (l.images || []).length, 0)
  return `用紙 ${paper}。レイヤ ${draw.length} 枚（見えているもの ${vis} 枚）${imgs ? `、下絵 ${imgs} 枚` : ''}。図形 ${objs} 個。点 ${dotCount} 個。`
}

/**
 * 点 p の近くにある図形の説明（カーソルの読み上げ用）
 * @param {TzDocument} doc
 * @param {Point} p
 * @param {(o: LooseShape, p: Point) => boolean} hit
 */
export function describeAt (doc, p, hit) {
  /** @type {string[]} */
  const names = []
  for (const l of doc.layers) {
    if (!l.visible) continue
    for (const o of l.objects) if (hit(o, p)) names.push(typeName(o))
  }
  return names.length ? names.slice(0, 3).join('、') + (names.length > 3 ? ` ほか ${names.length - 3} 個` : '') + 'の上' : ''
}

// ---- ライブリージョン
/** @type {HTMLElement | null} */
let liveEl = null
/** @type {ReturnType<typeof setTimeout> | undefined} */
let timer
/** @param {string} msg */
export function say (msg) {
  if (!liveEl) liveEl = document.getElementById('sr-live')
  if (!liveEl || !msg) return
  const el = liveEl
  // 同じ文でも読み上げられるよう、いったん空にしてから入れる
  el.textContent = ''
  clearTimeout(timer)
  timer = setTimeout(() => { el.textContent = msg }, 60)
}


/**
 * 2つの版の違いを短いことばにする（変更履歴の見出し用）
 * @param {TzDocument} a
 * @param {TzDocument} b
 */
export function describeChange (a, b) {
  /** @type {string[]} */
  const parts = []
  const objs = (/** @type {TzDocument} */ d) => { /** @type {Map<string, { o: LooseShape, l: string }>} */
    const m = new Map(); for (const l of d.layers || []) for (const o of l.objects || []) m.set(o.id, { o, l: l.id }); return m }
  const A = objs(a); const B = objs(b)
  const added = [...B.keys()].filter(k => !A.has(k)).map(k => B.get(k).o)
  const removed = [...A.keys()].filter(k => !B.has(k)).map(k => A.get(k).o)
  /** @type {LooseShape[]} */
  const moved = []
  /** @type {LooseShape[]} */
  const changed = []
  for (const [k, v] of B) {
    const u = A.get(k)
    if (!u) continue
    if (u.l !== v.l) moved.push(v.o)
    else if (JSON.stringify(u.o) !== JSON.stringify(v.o)) changed.push(v.o)
  }
  /** @param {LooseShape[]} list @param {string} verb */
  const name = (list, verb) => list.length === 1 ? `${typeName(list[0])}を${verb}` : `図形 ${list.length} 個を${verb}`
  // 点に変換：同じ id の図形の種類が変わった
  const converted = changed.filter(o => A.get(o.id).o.type !== o.type && o.type === 'dots')
  const changed2 = changed.filter(o => !converted.includes(o))
  if (added.length) parts.push(name(added, '追加'))
  if (removed.length) parts.push(name(removed, '削除'))
  if (converted.length) parts.push(name(converted.map(o => A.get(o.id).o), '点に変換'))
  if (changed2.length) parts.push(name(changed2, '変更'))
  if (moved.length) parts.push(name(moved, '別のレイヤへ移動'))
  // レイヤ
  const LA = new Map((a.layers || []).map(l => [l.id, l])); const LB = new Map((b.layers || []).map(l => [l.id, l]))
  // 下絵レイヤの画像だけが変わったとき
  const imgs = (/** @type {TzDocument} */ d) => JSON.stringify((d.layers || []).filter(l => l.role === 'underlay').map(l => [l.id, l.images]))
  const underChanged = imgs(a) !== imgs(b) || JSON.stringify(a.underlays) !== JSON.stringify(b.underlays)
  for (const [id, l] of LB) if (!LA.has(id)) parts.push(`レイヤ「${l.name}」を追加`)
  for (const [id, l] of LA) if (!LB.has(id)) parts.push(`レイヤ「${l.name}」を削除`)
  for (const [id, l] of LB) {
    const o = LA.get(id)
    if (!o) continue
    if (o.name !== l.name) parts.push(`レイヤ名を「${l.name}」に変更`)
    if (o.visible !== l.visible) parts.push(`レイヤ「${l.name}」を${l.visible ? '表示' : '非表示に'}`)
    if (!!o.locked !== !!l.locked) parts.push(`レイヤ「${l.name}」を${l.locked ? 'ロック' : 'ロック解除'}`)
    if ((o.side || 'front') !== (l.side || 'front')) parts.push(`レイヤ「${l.name}」を${l.side === 'back' ? '裏面' : '表面'}に`)
    if (o.color !== l.color) parts.push(`レイヤ「${l.name}」の色を変更`)
  }
  const ia = (a.layers || []).map(l => l.id).filter(id => LB.has(id)); const ib = (b.layers || []).map(l => l.id).filter(id => LA.has(id))
  if (ia.join() !== ib.join()) parts.push('レイヤの順番を変更')
  if (a.activeLayer !== b.activeLayer && !parts.length) parts.push('作業中のレイヤを変更')
  if (JSON.stringify(a.page) !== JSON.stringify(b.page)) parts.push('用紙を変更')
  if (a.profile !== b.profile) parts.push('出力先を変更')
  if (JSON.stringify(a.settings) !== JSON.stringify(b.settings)) parts.push('設定を変更')
  if (underChanged) parts.push('下絵を変更')
  if ((a.meta || {}).title !== (b.meta || {}).title) parts.push(`図の名前を「${(b.meta || {}).title}」に変更`)
  if (!parts.length) return '変更'
  return parts.length > 3 ? parts.slice(0, 3).join('、') + ' ほか' : parts.join('、')
}
