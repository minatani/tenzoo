// @ts-check
// エーデルの図形データ .ezi と、図をまとめた .sebk の読み書き
//
// .ezi（docs/format.md も参照）
//   1行目: 要素の数。2行目から1行1要素、空白区切りの整数 11 個（行末に空白）、CRLF
//   <種類> <点の大きさ> <点間隔> x1 y1 x2 y2 x3 y3 0 0
//   点の大きさ: 1 小, 2 中, 3 大, 4 補（印刷されない補点。エーデルＳの点種の並びから推定）
//   座標・間隔の単位は .edl と同じエーデルの目盛り（ドット）
//   種類（エーデルＳの「図形を指定して編集・変形」の図形の並び 101～116 と同じ順。○は実物で確認）
//     101 線分 ○        x1 y1 x2 y2                  n = round(L/s)
//     102 弓線 ○        始点・終点・ふくらみの点      n = 2·round(L/2s)（実物の弓線 19 本すべてで一致）
//     103 長方形 ○      対角の2頂点                   4辺それぞれ n = round(L/s)
//     104 正方格子      対角の2頂点                   角から間隔 s の格子（推定）
//     105 円 ○          中心・円周上の点              n = floor(2πr/s)、円周上の点から始める（実物で一致）
//     106 楕円          中心・外接長方形の頂点         n = floor(周長/s)（推定）
//     107 円弧          中心・始点・終点（右回り）      n = round(L/s)（推定）
//     108 枠線, 109～114 関数のグラフ, 116 正多角形   未対応（.edl の点はそのまま点のレイヤに残る）
//     115 三角形        3頂点                         3辺それぞれ n = round(L/s)（推定）
//   点の置き方: 長さ L を n 等分し、両端を含む n+1 点を目盛りの整数に丸める（丸める前が .5 の点は ±1 ずれることがある）
//   .ezi は描いたときの図形を保つ（あとで一部を消した図形や、全域消去で消した図形も残っていることがある）
// .sebk
//   「名前,大きさ 本体（大きさバイト）」を区切りなしで連結したもの（圧縮なし）
//   例: Zu_1.edl,2406 <edl> Zu_1.ezi,2025 <ezi> fumi.data,1 32 21 ,<NUL…>
//   fumi.data は点字の文章のデータ（構造は未解明）。読み込みでは無視し、書き出しでは空のものを付ける

import { EDL_UNIT_X, EDL_UNIT_Y, SIZE_TO_KIND, parseEDL, writeEDL } from './edl.js'
import { newId, defaultStyle, outlineOf, translateObject } from '../model.js'
import { samplePolyline, arcGeometry } from '../geometry.js'
export { arcGeometry, arcPolyline } from '../geometry.js'
/** @import { Point, DotSize, Style, Shape, DotsShape, EdlDot, EdlWriteDot, ImportedLayer } from '../../types/tenzoo.js' */
/** @typedef {{ type: number, size?: number, s: number, pts: Point[], raw?: number[] }} EziElement .ezi の要素（座標は目盛り） */
/** @typedef {{ object: Shape, elements: number[] }} EziGroup .ezi の要素から作った図形と、元の要素の番号 */
/** @typedef {{ name: string, body?: string, raw?: string }} SebkEntry */

export const UNIT_AVG = (EDL_UNIT_X + EDL_UNIT_Y) / 2
/** @type {Record<number, DotSize>} */
const KIND_TO_SIZE = { 1: 'S', 2: 'M', 3: 'L', 4: 'A' }
/** @type {Record<string, string>} */
const SIZE_TO_EZI = { ...SIZE_TO_KIND, A: '4' }
/** @type {(...u: number[]) => [number, number]} */
const toMM = (ux, uy) => [ux * EDL_UNIT_X, uy * EDL_UNIT_Y]
const toU = (/** @type {Point} */ p) => [p[0] / EDL_UNIT_X, p[1] / EDL_UNIT_Y]
export const EZI_TYPES = {
  101: '線分', 102: '弓線', 103: '長方形', 104: '正方格子', 105: '円', 106: '楕円', 107: '円弧', 108: '枠線',
  109: '放物線', 110: '双曲線', 111: '無理関数のグラフ', 112: 'SIN のグラフ', 113: 'COS のグラフ', 114: 'TAN のグラフ', 115: '三角形', 116: '正多角形'
}

/** @param {unknown} text */
export function isEZI (text) {
  const lines = String(text).split(/\r?\n/).filter(l => l.trim())
  return lines.length >= 1 && /^\d+\s*$/.test(lines[0]) && (lines.length === 1 || /^\d{3}(\s+-?\d+){10}\s*$/.test(lines[1]))
}

/**
 * .ezi を読む。戻り値: [{ type, size, s, pts: [[x,y]×3] (目盛り), raw }]
 * @param {unknown} text
 * @returns {EziElement[]}
 */
export function parseEZI (text) {
  const lines = String(text).replace(/\x1a/g, '').split(/\r?\n/).filter(l => l.trim())
  if (!lines.length || !/^\d+\s*$/.test(lines[0])) throw new Error('エーデルの図形データ（.ezi）ではないようです。')
  const out = []
  for (const ln of lines.slice(1)) {
    const v = ln.trim().split(/\s+/).map(Number)
    if (v.length < 7 || v.some(isNaN)) continue
    const [type, size, s] = v
    const pts = [[v[3], v[4]], [v[5], v[6]], [v[7] || 0, v[8] || 0]]
    out.push({ type, size, s, pts: [101, 103, 104, 105, 106].includes(type) ? pts.slice(0, 2) : pts, raw: v })
  }
  return out
}

// ---- 目盛りの空間で、要素の点を求める（エーデルと同じ置き方）
const MAX_EZI_DOTS = 100000
/** @param {Point} a @param {Point} b @param {number} n */
function divide (a, b, n) {
  const m = Math.min(n, MAX_EZI_DOTS)
  /** @type {Point[]} */
  const out = []
  for (let i = 0; i <= m; i++) out.push([a[0] + (b[0] - a[0]) * i / m, a[1] + (b[1] - a[1]) * i / m])
  return out
}
/** @param {Point} a @param {Point} b @param {number} s */
const segDots = (a, b, s) => divide(a, b, Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / s)))
/** @param {number} rx @param {number} ry */
const ellipsePerimeter = (rx, ry) => rx === ry ? 2 * Math.PI * rx : Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)))
/** @param {number} cx @param {number} cy @param {number} rx @param {number} ry @param {number} s */
function ringDots (cx, cy, rx, ry, s, a0 = 0) {
  const n = Math.min(MAX_EZI_DOTS, Math.max(3, Math.floor(ellipsePerimeter(rx, ry) / s)))
  /** @type {Point[]} */
  const out = []
  for (let i = 0; i < n; i++) { const t = a0 + 2 * Math.PI * i / n; out.push([cx + rx * Math.cos(t), cy + ry * Math.sin(t)]) }
  return out
}
/** @param {Point} a @param {Point} b @param {Point} c @param {number} s */
function arcDots (a, b, c, s) {
  const g = arcGeometry(a, b, c)
  if (!g) return segDots(a, b, s)
  const L = Math.abs(g.d) * g.R
  const n = Math.min(MAX_EZI_DOTS, Math.max(2, 2 * Math.round(L / (2 * s)))) // 左右対称に半分ずつ：頂点にも必ず点が来る
  /** @type {Point[]} */
  const out = []
  for (let i = 0; i <= n; i++) { const t = g.a1 + g.d * i / n; out.push([g.ox + g.R * Math.cos(t), g.oy + g.R * Math.sin(t)]) }
  return out
}
// 中心・始点・終点（右回り）の円弧を、始点・終点・ふくらみの点の形にする
/** @param {Point} c @param {Point} p @param {Point} q @returns {Point[]} */
function centerArcToBow (c, p, q) {
  const r = Math.hypot(p[0] - c[0], p[1] - c[1])
  const a1 = Math.atan2(p[1] - c[1], p[0] - c[0])
  let a2 = Math.atan2(q[1] - c[1], q[0] - c[0])
  while (a2 <= a1) a2 += 2 * Math.PI // 画面の右回り＝角度が増える向き
  const am = (a1 + a2) / 2
  return [p, [c[0] + r * Math.cos(a2), c[1] + r * Math.sin(a2)], [c[0] + r * Math.cos(am), c[1] + r * Math.sin(am)]]
}

/**
 * 要素1つの点（目盛りの整数座標）。対応していない種類は空
 * @param {EziElement} el
 * @returns {Point[]}
 */
export function elementDots (el) {
  const s = Math.max(1, el.s)
  const [p1, p2, p3] = el.pts
  /** @type {Point[]} */
  let pts = []
  switch (el.type) {
    case 101: pts = segDots(p1, p2, s); break
    case 102: pts = arcDots(p1, p2, p3, s); break
    case 103: {
      const c = [p1, [p2[0], p1[1]], p2, [p1[0], p2[1]]]
      for (let i = 0; i < 4; i++) pts.push(...segDots(c[i], c[(i + 1) % 4], s))
      break
    }
    case 104: {
      const x0 = Math.min(p1[0], p2[0]); const x1 = Math.max(p1[0], p2[0]); const y0 = Math.min(p1[1], p2[1]); const y1 = Math.max(p1[1], p2[1])
      for (let y = y0; y <= y1 && pts.length < MAX_EZI_DOTS; y += s) {
        for (let x = x0; x <= x1 && pts.length < MAX_EZI_DOTS; x += s) pts.push([x, y])
      }
      break
    }
    case 105: { const r = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]); pts = ringDots(p1[0], p1[1], r, r, s, Math.atan2(p2[1] - p1[1], p2[0] - p1[0])); break }
    case 106: pts = ringDots(p1[0], p1[1], Math.abs(p2[0] - p1[0]), Math.abs(p2[1] - p1[1]), s); break
    case 107: {
      if (p2 && p3 && Math.hypot(p2[0] - p3[0], p2[1] - p3[1]) < 1e-9) {
        const r = Math.hypot(p2[0] - p1[0], p2[1] - p1[1])
        if (r > 0) pts = ringDots(p1[0], p1[1], r, r, s, Math.atan2(p2[1] - p1[1], p2[0] - p1[0]))
        break
      }
      const [a, b, c] = centerArcToBow(p1, p2, p3); const g = arcGeometry(a, b, c)
      if (g) {
        const n = Math.min(MAX_EZI_DOTS, Math.max(1, Math.round(Math.abs(g.d) * g.R / s)))
        for (let i = 0; i <= n; i++) { const t = g.a1 + g.d * i / n; pts.push([g.ox + g.R * Math.cos(t), g.oy + g.R * Math.sin(t)]) }
      }
      break
    }
    case 115: pts = [...segDots(p1, p2, s), ...segDots(p2, p3, s), ...segDots(p3, p1, s)]; break
    default: pts = []
  }
  return pts.map(p => [Math.round(p[0]), Math.round(p[1])])
}

/**
 * tenzoo の図形のうち、エーデル由来（edel プロパティあり）の図形の点を、エーデルと同じ方法で求める（mm）。
 * raster.js から使う。
 * @param {any} o エーデル由来の図形（edel あり。edelSupports で確かめたもの）
 * @returns {Point[]}
 */
export function edelObjectDots (o) {
  const s = o.edel.s
  /** @type {EziElement[]} */
  const els = []
  // エーデルの座標は目盛りの整数。mm との行き来で生じる誤差を消す（丸めの .5 の判定がずれないように）
  const toU = (/** @type {Point} */ p) => [Math.round(p[0] / EDL_UNIT_X * 1e6) / 1e6, Math.round(p[1] / EDL_UNIT_Y * 1e6) / 1e6]
  if (o.type === 'arc') els.push({ type: 102, s, pts: o.points.map(toU) })
  else if (o.type === 'rect') els.push({ type: 103, s, pts: [toU([o.x, o.y]), toU([o.x + o.w, o.y + o.h])] })
  else if (o.type === 'ellipse') {
    const c = toU([o.cx, o.cy]); const rx = o.rx / EDL_UNIT_X; const ry = o.ry / EDL_UNIT_Y
    if (Math.abs(rx - ry) < 0.5) { const a0 = o.edel.a0 || 0; els.push({ type: 105, s, pts: [c, [c[0] + rx * Math.cos(a0), c[1] + rx * Math.sin(a0)]] }) } else els.push({ type: 106, s, pts: [c, [c[0] + rx, c[1] + ry]] })
  } else {
    const P = o.points.map(toU)
    for (let i = 1; i < P.length; i++) els.push({ type: 101, s, pts: [P[i - 1], P[i]] })
    if (o.closed && P.length > 2) els.push({ type: 101, s, pts: [P[P.length - 1], P[0]] })
  }
  const seen = new Set(); /** @type {Point[]} */
  const out = []
  for (const el of els) {
    for (const [ux, uy] of elementDots(el)) {
      const k = ux + ',' + uy
      if (seen.has(k)) continue
      seen.add(k)
      out.push(toMM(ux, uy))
    }
  }
  return out
}
export const edelSupports = (/** @type {any} */ o) => !!o.edel && (o.type === 'path' || o.type === 'arc' || (o.type === 'rect' && !o.rot) || (o.type === 'ellipse' && !o.rot))

/**
 * .ezi の要素を tenzoo の図形にする。端点がつながる同じ大きさ・間隔の線分は折れ線にまとめる。
 * 戻り値: [{ object, elements: [index...] }]（対応していない種類の要素は含まない）
 * @param {EziElement[]} els
 * @returns {EziGroup[]}
 */
export function eziToObjects (els) {
  /** @type {EziGroup[]} */
  const out = []
  /** @type {{ entry: { object: { points: Point[], closed: boolean }, elements: number[] }, size: number | undefined, s: number, last: number[], first: number[] } | null} */
  let cur = null
  els.forEach((el, i) => {
    const size = KIND_TO_SIZE[/** @type {number} */ (el.size)] || 'M'
    const style = { ...defaultStyle(), dot: size, spacing: +(el.s * UNIT_AVG).toFixed(2) }
    const [p1, p2, p3] = el.pts
    /** @param {any} object 図形の項目（id・style・edel は足す） */
    const push = (object) => { cur = null; out.push({ object: { id: newId(), style, ...object, edel: { s: el.s, ...(object.edel || {}) } }, elements: [i] }) }
    switch (el.type) {
      case 102: push({ type: 'arc', points: el.pts.map(p => toMM(...p)) }); return
      case 103: { const a = toMM(Math.min(p1[0], p2[0]), Math.min(p1[1], p2[1])); const b = toMM(Math.max(p1[0], p2[0]), Math.max(p1[1], p2[1])); push({ type: 'rect', x: a[0], y: a[1], w: b[0] - a[0], h: b[1] - a[1], rot: 0 }); return }
      case 104: cur = null; out.push({ object: { id: newId(), type: 'dots', source: 'ezi', points: elementDots(el).map(([x, y]) => [...toMM(x, y), size]), style: { ...defaultStyle(), dot: size } }, elements: [i] }); return
      case 105: { const r = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]); const c = toMM(...p1); push({ type: 'ellipse', cx: c[0], cy: c[1], rx: r * EDL_UNIT_X, ry: r * EDL_UNIT_Y, rot: 0, edel: { a0: Math.atan2(p2[1] - p1[1], p2[0] - p1[0]) } }); return }
      case 106: { const c = toMM(...p1); push({ type: 'ellipse', cx: c[0], cy: c[1], rx: Math.abs(p2[0] - p1[0]) * EDL_UNIT_X, ry: Math.abs(p2[1] - p1[1]) * EDL_UNIT_Y, rot: 0 }); return }
      case 107: { const bow = centerArcToBow(p1, p2, p3); cur = null; out.push({ object: { id: newId(), type: 'arc', points: bow.map(p => toMM(...p)), style }, elements: [i] }); return }
      case 115: push({ type: 'path', closed: true, points: [p1, p2, p3].map(p => toMM(...p)) }); return
    }
    if (el.type !== 101) { cur = null; return } // 対応していない種類は読み飛ばす（.edl の点は点のレイヤに残る）
    const a = p1; const b = p2
    if (cur && cur.size === el.size && cur.s === el.s && cur.last[0] === a[0] && cur.last[1] === a[1]) {
      cur.entry.object.points.push(toMM(...b))
      cur.entry.elements.push(i)
      cur.last = b
      // 始点に戻ったら閉じた図形にする
      const f = cur.first
      if (b[0] === f[0] && b[1] === f[1] && cur.entry.object.points.length > 3) {
        cur.entry.object.points.pop(); cur.entry.object.closed = true; cur = null
      }
      return
    }
    const entry = { object: { id: newId(), type: /** @type {'path'} */ ('path'), closed: false, points: [toMM(...a), toMM(...b)], style, edel: { s: el.s } }, elements: [i] }
    out.push(entry)
    cur = { entry, size: el.size, s: el.s, last: b, first: a }
  })
  return out
}

/**
 * tenzoo の図形を .ezi の文字列にする（線・円弧・長方形・円。面・点・点字は .ezi では表せないので .edl だけに入る）。
 * 戻り値: { text, count, skipped }
 * @param {Shape[]} objects
 */
export function objectsToEZI (objects) {
  /** @type {string[]} */
  const lines = []
  let skipped = 0
  const P = (/** @type {Point} */ p) => toU(p).map(Math.round)
  /** @param {number} type @param {number} kind @param {number} s @param {Point[]} pts */
  const push = (type, kind, s, pts) => {
    const v = [type, kind, s, ...pts.flat()]
    while (v.length < 11) v.push(0)
    lines.push(v.join(' ') + ' ')
  }
  for (const o of objects) {
    const st = o.style || {}
    if (o.type === 'dots' || o.type === 'braille' || o.type === 'marker' || o.type === 'mask' || st.stroke === false) { skipped++; continue }
    const kind = +(SIZE_TO_EZI[/** @type {string} */ (st.dot)] || '2')
    const s = o.edel ? o.edel.s : Math.max(1, Math.round((+(/** @type {number} */ (st.spacing)) || 2) / UNIT_AVG))
    const solid = !st.line || st.line === 'solid'
    if (o.type === 'arc' && solid) {
      const [a, b, c] = o.points.map(toU)
      const g = arcGeometry(a, b, c)
      // 3点目は弧の頂点（ふくらみの大きさだけが意味を持つ）
      let apex = o.points[2]
      if (g) { const t = g.a1 + g.d / 2; apex = toMM(g.ox + g.R * Math.cos(t), g.oy + g.R * Math.sin(t)) }
      push(102, kind, s, [P(o.points[0]), P(o.points[1]), P(apex)])
      continue
    }
    if (o.type === 'rect' && !o.rot && solid) { push(103, kind, s, [P([o.x, o.y]), P([o.x + o.w, o.y + o.h])]); continue }
    if (o.type === 'ellipse' && !o.rot && solid && Math.abs(o.rx / EDL_UNIT_X - o.ry / EDL_UNIT_Y) < 0.5) {
      const c = toU([o.cx, o.cy]); const r = o.rx / EDL_UNIT_X; const a0 = (o.edel && o.edel.a0) || 0
      push(105, kind, s, [c.map(Math.round), [Math.round(c[0] + r * Math.cos(a0)), Math.round(c[1] + r * Math.sin(a0))]])
      continue
    }
    if (o.type === 'path' && solid) {
      // 直線の折れ線はそのまま線分に
      const pts = o.points.map(P)
      for (let i = 1; i < pts.length; i++) push(101, kind, s, [pts[i - 1], pts[i]])
      if (o.closed && pts.length > 2) push(101, kind, s, [pts[pts.length - 1], pts[0]])
      continue
    }
    // 曲線・楕円・回転した図形・破線など：点の間隔ごとの短い線分にする（各線分の両端が点になる）
    const { paths, closed } = outlineOf(o)
    for (const path of paths) {
      const smp = samplePolyline(path, +(/** @type {number} */ (st.spacing)) || 2, { closed }).map(P)
      if (closed && smp.length > 2) smp.push(smp[0])
      for (let i = 1; i < smp.length; i++) push(101, kind, s, [smp[i - 1], smp[i]])
    }
  }
  return { text: [String(lines.length), ...lines].join('\r\n') + '\r\n', count: lines.length, skipped }
}

// ---- .sebk
/** @param {string} text */
export function isSEBK (text) { return /^[^,\s]{1,64}\.(edl|ezi),\d+ /.test(text) }

/**
 * 戻り値: [{ name, body }]（fumi.data 以降は raw に入れる）
 * @param {string} text
 */
export function parseSEBK (text) {
  /** @type {SebkEntry[]} */
  const entries = []
  let i = 0
  while (i < text.length) {
    const comma = text.indexOf(',', i)
    if (comma < 0) break
    const name = text.slice(i, comma)
    if (name === 'fumi.data' || !/^[\w.-]+$/.test(name)) { entries.push({ name, raw: text.slice(i) }); break }
    const sp = text.indexOf(' ', comma)
    if (sp < 0) throw new Error('.sebk の構造を読み取れませんでした。')
    const sizeStr = text.slice(comma + 1, sp)
    if (!/^\d+$/.test(sizeStr)) throw new Error('.sebk の構造を読み取れませんでした。')
    const size = parseInt(sizeStr, 10)
    if (!(size >= 0) || sp + 1 + size > text.length) throw new Error('.sebk の構造を読み取れませんでした。')
    entries.push({ name, body: text.slice(sp + 1, sp + 1 + size) })
    i = sp + 1 + size
  }
  if (!entries.some(e => /\.edl$/i.test(e.name) || /\.ezi$/i.test(e.name))) throw new Error('.sebk の中に図のデータが見つかりませんでした。')
  return entries
}

// 中身の無い fumi.data（実物の .sebk 2点で同一だった 810 バイト）
export const EMPTY_FUMI = 'fumi.data,1 32 21 ,' + '\0'.repeat(788) + '00 '

/** @param {string} edlText @param {string} eziText */
export function writeSEBK (edlText, eziText, name = 'Zu_1') {
  return `${name}.edl,${edlText.length} ${edlText}${name}.ezi,${eziText.length} ${eziText}${EMPTY_FUMI}`
}

/**
 * 複数の図の .sebk（エーデルが複数の図を持つ形）。entries: [{ name: 'Zu_1.edl', body }, { name: 'Zu_1.ezi', body }, …]
 * 本文は ASCII（latin1）の文字列。最後に空の fumi.data を付ける。dotplotkit の write_sebk と同じ
 * @param {{ name: string, body: string }[]} entries
 */
export function writeSEBKFigures (entries) {
  return entries.map(e => `${e.name},${e.body.length} ${e.body}`).join('') + EMPTY_FUMI
}

/**
 * .sebk の図（Zu_<ページ>.edl）をページの順に。戻り値: [{ page, name, edl, ezi }]
 * @param {SebkEntry[]} entries
 * @returns {{ page: number | null, name: string, edl: string, ezi: string | null }[]}
 */
export function sebkFigures (entries) {
  const num = (/** @type {string} */ n) => { const m = /^zu_(\d+)\.(edl|ezi)$/i.exec(n); return m ? +m[1] : null }
  const figs = entries.filter(e => /\.edl$/i.test(e.name) && e.body != null)
    .map(e => ({ page: num(e.name), name: e.name, edl: /** @type {string} */ (e.body), ezi: (entries.find(x => x.name.toLowerCase() === e.name.toLowerCase().replace(/\.edl$/, '.ezi')) || {}).body || null }))
  return figs.sort((a, b) => Number(a.page == null) - Number(b.page == null) || (a.page || 0) - (b.page || 0))
}

/**
 * .edl と .ezi を組み合わせて tenzoo のレイヤにする。
 * - .ezi の線・円弧 → 編集できる図形（エーデルと同じ点の置き方を保つ）
 * - .ezi の要素のうち .edl に点がほとんど無いもの → 隠したレイヤへ（エーデルで消した・隠した線など）
 * - .edl の点のうち .ezi から作れないもの（手で打った点・点字・塗りなど） → 点のレイヤ
 * 戻り値: { layers: [{ name, visible, objects }], paper, stats }
 * @param {string | null} edlText
 * @param {string | null} eziText
 * @param {{ name?: string, legacy?: boolean | null }} [opts]
 */
export function combineEdlEzi (edlText, eziText, opts = {}) {
  const edl = edlText ? parseEDL(edlText, opts) : null
  const els = eziText ? parseEZI(eziText) : []
  const page = edl ? edl.pages[0] : null
  /** @type {Map<string, EdlDot>} */
  const edlSet = new Map()
  if (page) for (const d of page.dots) if (d.side === 'front') edlSet.set(d.ux + ',' + d.uy, d)
  const groups = eziToObjects(els)
  const gdots = groups.map(g => g.elements.flatMap(i => elementDots(els[i])))
  // 描いたあとで図を平行移動すると、.ezi には元の位置が残る。.edl の点との対応から移動量の候補を求める
  const offsets = [[0, 0]]
  if (page && page.dots.length) {
    /** @type {Map<string, number>} */
    const votes = new Map()
    const ep = page.dots.filter(d => d.side === 'front')
    const sample = gdots.flat().filter((_, i, a) => i % Math.max(1, Math.floor(a.length / 300)) === 0)
    for (const [x, y] of sample) for (const d of ep) { const k = (d.ux - x) + ',' + (d.uy - y); votes.set(k, (votes.get(k) || 0) + 1) }
    for (const [k] of [...votes.entries()].sort((p, q) => q[1] - p[1]).slice(0, 6)) offsets.push(k.split(',').map(Number))
  }
  /** @type {Shape[]} */
  const shown = []
  /** @type {Shape[]} */
  const hidden = []
  const covered = new Set()
  let moved = 0
  groups.forEach((g, gi) => {
    const ds = gdots[gi]
    const size = g.object.type === 'dots' ? (g.object.points[0] || [])[2] : /** @type {Style} */ (g.object.style).dot
    const same = (/** @type {string} */ k) => { const d = edlSet.get(k); return d && d.size === size } // 点の大きさも同じであること（あとで点種を変えた図形は使わない）
    let best = [0, 0]; let bestHit = -1
    for (const [ox, oy] of offsets) {
      let hit = 0
      for (const [x, y] of ds) if (same((x + ox) + ',' + (y + oy))) hit++
      if (hit > bestHit) { bestHit = hit; best = [ox, oy] }
    }
    // 点の 9 割以上が .edl の点とぴったり重なる図形だけを、編集できる図形として使う（印刷結果を変えないため）
    if (!edl || bestHit >= ds.length * 0.9) {
      if (best[0] || best[1]) { g.object = translateObject(g.object, best[0] * EDL_UNIT_X, best[1] * EDL_UNIT_Y); moved++ }
      shown.push(g.object)
      for (const [x, y] of ds) covered.add((x + best[0]) + ',' + (y + best[1]))
    } else hidden.push(g.object)
  })
  const rest = page ? page.dots.filter(d => d.side === 'back' || !covered.has(d.ux + ',' + d.uy)) : []
  /** @type {ImportedLayer[]} */
  const layers = []
  if (shown.length) layers.push({ name: '線（.ezi）', visible: true, objects: shown })
  if (rest.length) {
    const front = rest.filter(d => d.side === 'front'); const back = rest.filter(d => d.side === 'back')
    if (front.length) layers.push({ name: edl && els.length ? '点（.edl のみ）' : '点', visible: true, objects: [dotsObject(front)] })
    if (back.length) layers.push({ name: '裏面の点', visible: true, side: 'back', objects: [dotsObject(back)] })
  }
  if (hidden.length) layers.push({ name: '.edl に無い図形（.ezi のみ）', visible: false, objects: hidden })
  let maxX = 0
  if (!page) for (const e of els) for (const p of e.pts) if (p[0] > maxX) maxX = p[0]
  const paper = page ? page.paper : (maxX >= 480 ? 'A4' : 'B5')
  return { layers, paper, stats: { elements: els.length, shown: shown.length, hidden: hidden.length, moved, edlDots: page ? page.dots.length : 0, restDots: rest.length } }
}
/** @param {Set<string>} set @param {number} x @param {number} y */
const near = (set, x, y) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (set.has((x + a) + ',' + (y + b))) return true; return false }
/** @param {EdlDot[]} ds @returns {DotsShape} */
const dotsObject = ds => ({ id: newId(), type: 'dots', source: 'edl', points: ds.map(d => [d.x, d.y, d.size]), style: defaultStyle() })

// 書き出し用：.edl と .ezi をまとめて作る
/**
 * @param {EdlWriteDot[]} dots
 * @param {Shape[]} objects
 * @param {{ name: string, area: { x: number, y: number } }} paperInfo
 */
export function buildEdelFiles (dots, objects, paperInfo) {
  const edl = writeEDL(dots, { paper: paperInfo.name, area: paperInfo.area })
  const ezi = objectsToEZI(objects)
  return { edl, ezi }
}
