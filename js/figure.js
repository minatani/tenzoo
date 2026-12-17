// @ts-check
// 図メニューの計算：図全体（1 ページ）の範囲・中央に寄せる・大きさを変える・はみ出した図形・整理・図の情報。
// 文書を変えるのは moveFigure・scaleFigure・tidyDocument だけ（呼ぶ側が commit する）。
import { bboxOf, transformObject, isUnderlayLayer, MARKERS, brailleCells } from './model.js'
import { mTranslate, mScale, unionBox } from './geometry.js'
import { PAPERS, printArea, cellLineUnits } from './profiles.js'
import { EDL_UNIT_Y } from './io/edl.js'
/** @import { TzDocument, Layer, Shape, Box, BBox, PlacedDot } from '../types/tenzoo.js' */

/**
 * @typedef {{ layers: number, back: number, objects: number, byType: Record<string, number>, dots: number, bySize: Record<string, number>, backDots: number, cells: number }} FigureStats 図の情報
 */

const r3 = (/** @type {number} */ v) => Math.round(v * 1000) / 1000

/** 動かさない図形：点字のマス目の決まった所に置くもの（題・ページ番号）と、読む向きの矢印 */
/** @type {Set<string | undefined>} */
export const FIXED_TAGS = new Set(['readingArrow', 'pageNumber', 'title'])
/** @param {Shape} o */
export const isFixed = o => FIXED_TAGS.has(o.tag)

/** ページの、図形を描くレイヤ（表と裏。下絵レイヤは入れない） */
/** @param {TzDocument} doc @param {number} [page] @returns {Layer[]} */
export const figureLayers = (doc, page = 1) => doc.layers.filter(l => (l.page || 1) === page && !isUnderlayLayer(l))

/**
 * 図全体（ページ page）の、動かす図形と範囲。決まった所に置くもの（FIXED_TAGS）は入れない。
 * 返す値：{ objects, box, locked（図形があるのにロックされたレイヤ） }
 * @param {TzDocument} doc
 * @param {number} [page]
 */
export function figureOf (doc, page = 1) {
  const layers = figureLayers(doc, page)
  const objects = layers.flatMap(l => l.objects.filter(o => !isFixed(o)))
  const box = objects.reduce((/** @type {BBox | null} */ b, o) => unionBox(b, bboxOf(o, doc)), null)
  const locked = layers.filter(l => l.locked && l.objects.some(o => !isFixed(o)))
  return { objects, box, locked }
}

/**
 * 図を置く範囲：'print' は点を打てる範囲全体、'body' は点字の 3 行目から下（1 行目はページ行、2 行目は題）。
 * 点字用紙でなければ、用紙の端から 10mm 内側。
 * @param {TzDocument} doc
 * @param {'print' | 'body' | string} [which]
 * @returns {Box}
 */
export function figureArea (doc, which = 'body') {
  const p = PAPERS[doc.page.paper]
  const a = p && p.area ? printArea(doc.page) : { x: 10, y: 10, w: doc.page.width - 20, h: doc.page.height - 20 }
  if (which !== 'body') return a
  const top = a.y + (8 + cellLineUnits(doc.settings) * 2) * EDL_UNIT_Y
  const y = Math.max(a.y, top)
  return { x: a.x, y, w: a.w, h: a.y + a.h - y }
}

export const CENTER_MODES = { both: '縦も横も', h: '横だけ（左右の真ん中）', v: '縦だけ（上下の真ん中）' }
/** 範囲 box の真ん中を、area の真ん中に合わせるための移動量 [dx, dy] @param {BBox | null} box @param {Box} area @param {'both' | 'h' | 'v' | string} [mode] */
export function centerOffset (box, area, mode = 'both') {
  if (!box) return [0, 0]
  const dx = mode === 'v' ? 0 : (area.x + area.w / 2) - (box.minX + box.maxX) / 2
  const dy = mode === 'h' ? 0 : (area.y + area.h / 2) - (box.minY + box.maxY) / 2
  return [r3(dx), r3(dy)]
}

/** box を、縦横の比を変えずに area（内側に margin mm あける）にちょうど入れる倍率 @param {BBox | null} box @param {Box} area @param {number} [margin] */
export function fitFactor (box, area, margin = 0) {
  if (!box) return 1
  const w = box.maxX - box.minX; const h = box.maxY - box.minY
  const aw = area.w - 2 * margin; const ah = area.h - 2 * margin
  if (!(aw > 0 && ah > 0)) return 1
  if (w < 1e-6 && h < 1e-6) return 1
  return Math.min(w > 1e-6 ? aw / w : Infinity, h > 1e-6 ? ah / h : Infinity)
}

/** 図全体を (dx, dy) 動かす（ロックされたレイヤも、図全体の位置がずれないよう、呼ぶ側で先に止める）。動かした図形の数 @param {TzDocument} doc @param {number} page @param {number} dx @param {number} dy */
export function moveFigure (doc, page, dx, dy) {
  const m = mTranslate(dx, dy)
  let n = 0
  for (const l of figureLayers(doc, page)) {
    l.objects = l.objects.map(o => { if (isFixed(o)) return o; n++; return { ...transformObject(o, m), id: o.id } })
    if (l.clip) l.clip = { ...l.clip, x: r3(l.clip.x + dx), y: r3(l.clip.y + dy) } // 分図の打つ範囲も一緒に
  }
  return n
}

/**
 * 図全体を、真ん中 (cx, cy) を中心に k 倍する。点字・記号は大きさを変えず、位置だけ動く。
 * 点の間隔・面の模様の間隔も変わらない（打つときに作り直す）。
 * @param {TzDocument} doc
 * @param {number} page
 * @param {number} k
 * @param {number} cx
 * @param {number} cy
 */
export function scaleFigure (doc, page, k, cx, cy) {
  const m = mScale(k, k, cx, cy)
  let n = 0
  for (const l of figureLayers(doc, page)) {
    l.objects = l.objects.map(o => { if (isFixed(o)) return o; n++; return { ...transformObject(o, m), id: o.id } })
  }
  return n
}

/**
 * 点を打てる範囲（area）からはみ出した図形（範囲 0.01mm の誤差は見ない）。見えているレイヤだけ
 * @param {TzDocument} doc
 * @param {number} page
 * @param {Box} area
 */
export function outsideObjects (doc, page, area) {
  /** @type {{ object: Shape, layer: Layer }[]} */
  const out = []
  for (const l of figureLayers(doc, page)) {
    if (!l.visible) continue
    for (const o of l.objects) {
      const b = bboxOf(o, doc)
      if (!b) continue
      if (b.minX < area.x - 0.01 || b.minY < area.y - 0.01 || b.maxX > area.x + area.w + 0.01 || b.maxY > area.y + area.h + 0.01) out.push({ object: o, layer: l })
    }
  }
  return out
}

/**
 * 図の整理：図形のない図のレイヤ（ページの最後の 1 枚と、今のレイヤは残す）と、中身のなくなったグループを消す。
 * 下絵レイヤ（画像があるもの）と、名前や条件で集めるグループ（表現のグループ）は消さない。返す値：{ layers: [名前], groups: [名前] }
 * @param {TzDocument} doc
 */
export function tidyDocument (doc) {
  /** @type {(string | undefined)[]} */
  const removedLayers = []
  for (const l of [...doc.layers]) {
    if (isUnderlayLayer(l) ? (l.images || []).length : l.objects.length) continue
    if (l.id === doc.activeLayer) continue
    if (!isUnderlayLayer(l)) {
      const same = doc.layers.filter(x => !isUnderlayLayer(x) && (x.page || 1) === (l.page || 1) && (x.side === 'back') === (l.side === 'back'))
      if (same.length <= 1 && l.side !== 'back') continue // 表の最後の 1 枚（ページがなくなる）
    }
    doc.layers = doc.layers.filter(x => x !== l)
    removedLayers.push(l.name)
  }
  const ids = new Set(doc.layers.flatMap(l => l.objects.map(o => o.id)))
  /** @type {(string | undefined)[]} */
  const removedGroups = []
  doc.groups = (doc.groups || []).filter(g => {
    if (!Array.isArray(g.members)) return true // 表現のグループ（条件で集める）
    const live = g.members.filter(id => ids.has(id))
    if (live.length) { if (live.length !== g.members.length) g.members = live; return true }
    removedGroups.push(g.name)
    return false
  })
  return { layers: removedLayers, groups: removedGroups }
}

/** @type {Record<string, string>} */
const TYPE_JA = { line: '直線', path: '線', polyline: '折れ線', curve: '曲線', arc: '円弧', freehand: 'フリーハンド', rect: '四角形', ellipse: '円・楕円', table: '枠線', graph: '関数のグラフ', dots: '点', braille: '点字', marker: '記号', mask: '点のまとまり', image: '画像' }
/**
 * 図の情報（ページ page）：図形の種類ごとの数、点の大きさごとの数、点字のマス数、レイヤの数。dots は documentDots の結果
 * @param {TzDocument} doc
 * @param {number} page
 * @param {PlacedDot[] | null} [dots]
 * @returns {FigureStats}
 */
export function figureStats (doc, page, dots) {
  const layers = figureLayers(doc, page)
  const objs = layers.flatMap(l => l.objects)
  /** @type {Record<string, number>} */
  const byType = {}
  for (const o of objs) {
    const t = o.type === 'path' ? (o.closed ? '多角形' : '線') : o.type === 'marker' ? `記号（${(MARKERS[o.shape] && MARKERS[o.shape].label) || o.name || o.shape}）` : (TYPE_JA[o.type] || o.type)
    byType[t] = (byType[t] || 0) + 1
  }
  /** @type {Record<string, number>} */
  const bySize = { L: 0, M: 0, S: 0 }
  let back = 0
  for (const d of dots || []) { if (d.size in bySize) bySize[d.size]++; if (d.side === 'back') back++ }
  const cells = objs.filter(o => o.type === 'braille').reduce((a, o) => a + brailleCells(o).filter(c => c !== -1).length, 0) // マス（空白のマスも数える。改行は数えない）
  return { layers: layers.length, back: layers.filter(l => l.side === 'back').length, objects: objs.length, byType, dots: (dots || []).length, bySize, backDots: back, cells }
}
/** 図の情報を 1 つの文に @param {FigureStats} s */
export function describeStats (s) {
  const types = Object.entries(s.byType).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${t} ${n}`).join('、')
  const size = [['L', '大'], ['M', '中'], ['S', '小']].filter(([k]) => s.bySize[k]).map(([k, j]) => `${j} ${s.bySize[k]}`).join('・')
  return `レイヤ ${s.layers} 枚${s.back ? `（うち裏 ${s.back} 枚）` : ''}。図形 ${s.objects} 個${types ? `（${types}）` : ''}。点 ${s.dots} 個${size ? `（${size}）` : ''}${s.backDots ? `、うち裏 ${s.backDots} 個` : ''}。点字 ${s.cells} マス。`
}
