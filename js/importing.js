// @ts-check
// 取り込むメニューの計算：点字の文（.txt・.bes・.brf）を点字のマス目に並べる、CSV の表、GeoJSON の地図。
// ここは文書（state）に触らない。置く図形の形を返すだけで、置くのは app.js。
import { kanaToBraille } from './braille.js'
import { defaultStyle } from './model.js'
/** @import { Box, Point, Style, NewShape } from '../types/tenzoo.js' */

/**
 * @typedef {(number[] | null)[]} CellLines 点字の行（マスの数の配列。null はページの区切り）
 * @typedef {{ page: number, row: number, cells: number[] }} PlacedLine
 * @typedef {{ kind: 'point' | 'line' | 'area', coords: any[], name: any }} GeoShape GeoJSON の形（coords は読んだままの値）
 */

const r3 = (/** @type {number} */ v) => Math.round(v * 1000) / 1000

// ---- 点字の文
/**
 * 北米の ASCII 点字（.brf）：文字の並びが、点のビット（1 の点 = 1 … 6 の点 = 32）の順。
 * 例：'A' = 1 の点、'1' = 2 の点、' ' = 空白のマス
 */
export const BRF_ASCII = ' A1B\'K2L@CIF/MSP"E3H9O6R^DJG>NTQ,*5<-U8V.%[$+X!&;:4\\0Z7(_?W]#Y)='
const BRF_INDEX = (() => { /** @type {Map<string, number>} */ const m = new Map(); [...BRF_ASCII].forEach((c, i) => m.set(c, i)); return m })()

/** .brf の文 → 行の配列（マスの数の配列）。改ページ（\f）は null。分からない字は unknown に @param {string} text */
export function brfToLines (text) {
  /** @type {CellLines} */
  const lines = []
  /** @type {Set<string>} */
  const unknown = new Set()
  for (const raw of String(text).replace(/\r\n?/g, '\n').split('\n')) {
    const parts = raw.split('\f')
    parts.forEach((p, i) => {
      if (i > 0) lines.push(null)
      if (i > 0 && p === '') return
      /** @type {number[]} */
      const cells = []
      for (const ch of p.toUpperCase().replace(/`/g, '@').replace(/\{/g, '[').replace(/\|/g, '\\').replace(/\}/g, ']').replace(/~/g, '^')) {
        const b = BRF_INDEX.get(ch)
        if (b == null) { unknown.add(ch); continue }
        cells.push(b)
      }
      lines.push(cells)
    })
  }
  while (lines.length && Array.isArray(lines[lines.length - 1]) && !/** @type {number[]} */ (lines[lines.length - 1]).length) lines.pop() // 終わりの空行
  return { lines, unknown: [...unknown] }
}

/** かな・英数字の文 → 行の配列（1 行ずつ点字に訳す）。改ページ（\f）は null @param {string} text */
export function textToLines (text) {
  /** @type {CellLines} */
  const lines = []
  /** @type {Set<string>} */
  const unknown = new Set()
  for (const raw of String(text).replace(/\r\n?/g, '\n').split('\n')) {
    const parts = raw.split('\f')
    parts.forEach((p, i) => {
      if (i > 0) lines.push(null)
      if (i > 0 && p === '') return
      const r = kanaToBraille(p.replace(/\t/g, ' '))
      for (const u of r.unknown) unknown.add(u)
      lines.push(r.cells.filter(c => c !== -1))
    })
  }
  while (lines.length && Array.isArray(lines[lines.length - 1]) && !/** @type {number[]} */ (lines[lines.length - 1]).length) lines.pop()
  return { lines, unknown: [...unknown] }
}

/**
 * BES（parseBES の結果）→ 行の配列。ページの 1 行目（ページ行）は除くかどうかを選べる。ページの区切りは null
 * @param {{ pages: number[][][] }} bes
 * @param {{ skipPageLine?: boolean }} [opts]
 */
export function besToLines (bes, { skipPageLine = false } = {}) {
  /** @type {CellLines} */
  const lines = []
  bes.pages.forEach((pg, i) => {
    if (i > 0) lines.push(null)
    lines.push(...(skipPageLine ? pg.slice(1) : pg).map(l => l.slice()))
  })
  return { lines, unknown: [] }
}

/** 1 行を cols マスで折り返す。空白のマス（0）で切り、1 語が cols より長ければ、そこで切る。行頭の空白は落とす @param {number[]} cells @param {number} cols */
export function wrapCells (cells, cols) {
  if (cells.length <= cols) return [cells.slice()]
  /** @type {number[][]} */
  const out = []
  let rest = cells.slice()
  while (rest.length > cols) {
    let cut = rest.lastIndexOf(0, cols)
    if (cut <= 0) cut = cols
    out.push(rest.slice(0, cut))
    rest = rest.slice(cut)
    while (rest[0] === 0) rest.shift()
  }
  if (rest.length) out.push(rest)
  return out
}

/**
 * 行を点字のマス目に並べる：lines（null はページの区切り）を cols マスで折り返し、
 * startRow 行目（0 から）から rows 行目の手前まで置き、あふれたら次のページの startRow 行目へ。
 * 空の行は、空けた行として数える。返す値：[{ page（0 から）, row, cells }]（空の行は返さない）と、ページの数
 * @param {CellLines} lines
 * @param {{ cols: number, rows: number, startRow?: number }} opts
 */
export function layoutLines (lines, { cols, rows, startRow = 0 }) {
  if (!(cols > 0) || !(rows > startRow)) throw new Error('点字を置ける行がありません。')
  /** @type {PlacedLine[]} */
  const placed = []
  let page = 0; let row = startRow
  const next = () => { page++; row = startRow }
  for (const l of lines) {
    if (l === null) { if (row !== startRow || placed.some(p => p.page === page)) next(); continue }
    const parts = l.length ? wrapCells(l, cols) : [/** @type {number[]} */ ([])]
    for (const cells of parts) {
      if (row >= rows) next()
      if (cells.length) placed.push({ page, row, cells })
      row++
    }
  }
  return { placed, pages: placed.length ? Math.max(...placed.map(p => p.page)) + 1 : 0 }
}

/**
 * 並べた行を、点字の図形にする（grid は insert.js の cellGrid）。ページごとの配列
 * @param {PlacedLine[]} placed
 * @param {{ x: (col: number) => number, y: (row: number) => number }} grid
 */
export function brailleObjects (placed, grid) {
  /** @type {NewShape[][]} */
  const pages = []
  for (const p of placed) {
    (pages[p.page] = pages[p.page] || []).push({ type: 'braille', x: grid.x(0), y: grid.y(p.row), text: '', cells: p.cells, dot: 'M', style: defaultStyle() })
  }
  return pages.map(x => x || [])
}

// ---- CSV
/** CSV・TSV を行と欄に分ける（"…" で囲んだ欄の中の , と改行、"" は " に）。区切りは , かタブ（最初の行で決める） @param {string} text */
export function csvRows (text) {
  const s = String(text).replace(/^﻿/, '').replace(/\r\n?/g, '\n')
  const first = s.split('\n', 1)[0]
  const sep = (first.match(/\t/g) || []).length > (first.match(/,/g) || []).length ? '\t' : ','
  /** @type {string[][]} */
  const rows = []
  /** @type {string[]} */
  let row = []
  let cell = ''; let q = false
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (q) {
      if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++ } else q = false } else cell += c
    } else if (c === '"' && cell.trim() === '') { cell = ''; q = true }
    else if (c === sep) { row.push(cell.trim()); cell = '' } else if (c === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = '' } else cell += c
  }
  if (cell !== '' || row.length) { row.push(cell.trim()); rows.push(row) }
  return rows.filter(r => r.some(c => c !== ''))
}
/** CSV を、グラフを作る画面の表の文（, 区切り）にする。欄の中の , と、数の桁区切り（1,234）は取る @param {string} text */
export function csvToChartTable (text) {
  return csvRows(text).map(r => r.map(c => /^-?\d[\d,]*(\.\d+)?$/.test(c) ? c.replace(/,/g, '') : c.replace(/[\r\n,、\t]+/g, ' ').trim()).join(', ')).join('\n')
}

// ---- GeoJSON（地図の線・面・地点）
/** 間引き（Ramer–Douglas–Peucker）：tol mm より細かい曲がりを落とす @param {Point[]} pts @param {number} tol @returns {Point[]} */
export function simplify (pts, tol) {
  if (pts.length <= 2 || !(tol > 0)) return pts.slice()
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1
  const stack = [[0, pts.length - 1]]
  while (stack.length) {
    const pair = stack.pop()
    if (!pair) break
    const [a, b] = pair
    const [ax, ay] = pts[a]; const [bx, by] = pts[b]
    const dx = bx - ax; const dy = by - ay; const L = Math.hypot(dx, dy)
    let best = -1; let bi = -1
    for (let i = a + 1; i < b; i++) {
      const d = L ? Math.abs(dy * (pts[i][0] - ax) - dx * (pts[i][1] - ay)) / L : Math.hypot(pts[i][0] - ax, pts[i][1] - ay)
      if (d > best) { best = d; bi = i }
    }
    if (best > tol) { keep[bi] = 1; stack.push([a, bi], [bi, b]) }
  }
  return pts.filter((_, i) => keep[i])
}

/** GeoJSON の中の形を、[{ kind: 'point'|'line'|'area', coords, name }] にする @param {any} gj 読んだ JSON @returns {GeoShape[]} */
export function geoShapes (gj) {
  /** @type {GeoShape[]} */
  const out = []
  /** @param {any} p */
  const nameOf = p => p && (p.name || p.NAME || p.title || p['name:ja'] || '')
  /** @param {any} g @param {any} [name] */
  const geom = (g, name) => {
    if (!g || typeof g !== 'object') return
    const c = g.coordinates
    switch (g.type) {
      case 'Point': if (Array.isArray(c)) out.push({ kind: 'point', coords: [c], name }); break
      case 'MultiPoint': if (Array.isArray(c)) for (const p of c) out.push({ kind: 'point', coords: [p], name }); break
      case 'LineString': if (Array.isArray(c)) out.push({ kind: 'line', coords: c, name }); break
      case 'MultiLineString': if (Array.isArray(c)) for (const l of c) out.push({ kind: 'line', coords: l, name }); break
      case 'Polygon': if (Array.isArray(c)) for (const ring of c) out.push({ kind: 'area', coords: ring, name }); break // 穴も、閉じた線として
      case 'MultiPolygon': if (Array.isArray(c)) for (const poly of c) if (Array.isArray(poly)) for (const ring of poly) out.push({ kind: 'area', coords: ring, name }); break
      case 'GeometryCollection': if (Array.isArray(g.geometries)) for (const x of g.geometries) geom(x, name); break
    }
  }
  /** @param {any} o */
  const walk = o => {
    if (!o || typeof o !== 'object') return
    if (o.type === 'FeatureCollection') { if (Array.isArray(o.features)) for (const f of o.features) walk(f) }
    else if (o.type === 'Feature') geom(o.geometry, nameOf(o.properties))
    else geom(o)
  }
  walk(gj)
  return out.filter(s => Array.isArray(s.coords) && s.coords.length && s.coords.every(p => Array.isArray(p) && typeof p[0] === 'number' && typeof p[1] === 'number' && Number.isFinite(p[0]) && Number.isFinite(p[1])))
}

/**
 * GeoJSON → 図形。経度・緯度を、真ん中の緯度で横を縮めた平面（正距円筒）に写し、北を上にして、
 * 縦横の比を変えずに area（mm）の内側 margin に収める。線は tol mm で間引く。
 * 返す値：{ objects, counts: { point, line, area }, scale（1 mm あたりの km の目安）, names }
 * @param {any} gj 読んだ JSON
 * @param {Box} area
 * @param {{ margin?: number, tol?: number, style?: Style, marker?: string }} [opts]
 */
export function geojsonToObjects (gj, area, { margin = 5, tol = 0.5, style = defaultStyle(), marker = 'circle' } = {}) {
  const shapes = geoShapes(gj)
  if (!shapes.length) throw new Error('GeoJSON の中に、点・線・面がありません。')
  let minX = Infinity; let minY = Infinity; let maxX = -Infinity; let maxY = -Infinity
  for (const s of shapes) for (const [lon, lat] of s.coords) { minX = Math.min(minX, lon); maxX = Math.max(maxX, lon); minY = Math.min(minY, lat); maxY = Math.max(maxY, lat) }
  const k = Math.cos((minY + maxY) / 2 * Math.PI / 180) || 1e-9
  const w = (maxX - minX) * k; const h = maxY - minY
  const aw = area.w - 2 * margin; const ah = area.h - 2 * margin
  const s = (w > 0 || h > 0) ? Math.min(w > 0 ? aw / w : Infinity, h > 0 ? ah / h : Infinity) : 1
  const ox = area.x + margin + (aw - w * s) / 2; const oy = area.y + margin + (ah - h * s) / 2
  /** @param {number[]} lonLat @returns {Point} */
  const P = ([lon, lat]) => [r3(ox + (lon - minX) * k * s), r3(oy + (maxY - lat) * s)]
  /** @type {NewShape[]} */
  const objects = []
  const counts = { point: 0, line: 0, area: 0 }
  /** @type {Set<any>} */
  const names = new Set()
  for (const sh of shapes) {
    if (sh.name) names.add(sh.name)
    if (sh.kind === 'point') { const [x, y] = P(sh.coords[0]); objects.push({ type: 'marker', x, y, shape: marker, style: { ...defaultStyle(), dot: 'L', clear: 3.5 } }); counts.point++; continue }
    let pts = sh.coords.map(P)
    pts = pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1])
    const closed = sh.kind === 'area'
    if (closed && pts.length > 1 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) pts.pop()
    pts = simplify(pts, tol)
    if (pts.length < 2 || (closed && pts.length < 3)) continue
    objects.push({ type: 'path', closed, points: pts, style: { ...style } })
    counts[sh.kind]++
  }
  // 1 度の緯度 ≒ 111 km
  return { objects, counts, kmPerMm: s > 0 && isFinite(s) ? r3(111.32 / s) : null, names: [...names] }
}

/** 文のファイルの中身（バイト）を文字にする：UTF-8（BOM つきも）として読めなければ Shift_JIS。どちらで読んだかも返す @param {Uint8Array | ArrayBuffer} bytes */
export function decodeText (bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  try { return { text: new TextDecoder('utf-8', { fatal: true }).decode(u8).replace(/^﻿/, ''), encoding: 'utf-8' } } catch (e) { /* UTF-8 ではない */ }
  return { text: new TextDecoder('shift_jis').decode(u8), encoding: 'shift_jis' }
}
