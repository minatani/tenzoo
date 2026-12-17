// @ts-check
// サーモフォーム（真空成形）の原型モード：図形を、高さのある線・面・点にして、3D プリンタで出力する原型（STL）にする
// 用紙にサーモフォームの原型（PAPERS の thermo）を選ぶと、表示・書き出し（STL）・検査がこの高さを使う。
// Polly Edman『Tactile Graphics』（AFB, 1992）は、いろいろな材料を台紙に貼った原型（コラージュ）をプラスチックの
// シートに真空成形する作り方を紹介している。立体コピーと違って、いくつもの高さと手触りを使えるのが利点。
// tenzoo では、その原型を 3D プリンタで作る：
//   ・線・面・点の形は立体コピーの描画モード（swell.js のインク）と同じ。線の太さ・破線・模様の面・輪郭の内側の余白も同じ
//   ・図形ごとに高さ（台の上面から mm）を付ける。重なる所は高いほう（コラージュを重ねて貼るのとは違い、足し算にしない）
//   ・点（点字・点の図形・点線・点の模様）は丸い山、線と面は平らな上面と垂直な側面（厚紙を切って貼った原型と同じ形）
//   ・交わる線の一方を手前で切る（点図・立体コピーの「周りをあける余白」）ことはしない。真空成形では要らないので、線・面の余白は
//     使わず、交わる所は高いほうの線が続く。点字・記号・点の図形の余白（周りを台の高さまで削る）は使う
//   ・真空成形機は Vaquform DT2 だけを対象にし、描く大きさは既定でその成形範囲 280×200mm（シート 330×250mm）。3D プリンタのビルドプレートに合わせて、それ以下にもできる
//   ・側面は垂直なので、張り出し（アンダーカット）はできない（Edman：縁は台に垂直か鈍角に。張り出しにはシートが回り込んで外れない）
//   ・書き出しで、台に細い空気穴を開けられる（Edman：厚い・詰まった台紙には、形のすぐそばに細い針で空気穴を開ける）
// 本によるもの：既定の高さ（点字 0.5・面 0.5〜1・線 1・点記号 1.5mm。本が引く James（1982）の基準）、面は低く・線はやや高く・
// 点記号はいちばん高く、点字は小さい記号と高さを変える、原型の厚さは 5mm まで（本の粘土の原型の目安。真空成形は 13mm まで
// できるが、点字の本の図には勧めない）。
// tenzoo の目安：高さの差 0.5mm（James の基準の段の差）、細くて高い線（幅の 2 倍まで）、高い形の間のすき間、空気穴の大きさ・間隔。
// 3D プリント触図（用紙 T3D）も同じ高さの形を使う。出力した物をそのまま触るので、真空成形のための空気穴は開けない。
import { documentInk } from './swell.js'
import { isDirectDoc } from './profiles.js'
/** @import { TzDocument, Shape, Style, Point } from '../types/tenzoo.js' */
/** @import { Ink, InkLine, InkDot } from './swell.js' */

/**
 * @typedef {{ nx: number, ny: number, res: number }} Grid 高さの図の格子
 * @typedef {Grid & { h: Float32Array, max: number }} HeightMap 高さの図
 * @typedef {{ positions: Float64Array, triangles: Uint32Array }} Mesh 三角形の網
 * @typedef {(i: number, v: number) => void} PutFn
 */

// 用意した高さ（mm、台の上面から）。隣どうしで 0.5mm 以上違う
export const THERMO_HEIGHTS = [[0.5, '低い'], [1, '中'], [2, '高い'], [3, 'とても高い']]
export const THERMO = {
  base: 2, // 台（原型の板）の厚さ
  line: 1, // 線の高さ（既定）
  fill: 0.5, // 面の高さ（既定）
  mark: 1.5, // 記号の高さ（既定）
  braille: 0.5, // 点字の点の高さ（丸い山。James の基準）
  dots: 1, // 点の図形の点の高さ（既定。点字と見分けられるよう、点字と変える）
  minStep: 0.5, // 高さの差の目安：James の基準の段（0.5・1・1.5mm）の差。これより近い 2 つの高さは触り分けにくい
  maxHeight: 5, // 原型の厚さの上限（Edman：粘土の原型は 3/16 インチ（5mm）まで。木の彫刻も高い所と低い所の差 5〜6mm まで）
  hole: { size: 0.8, spacing: 8, gap: 0.4 }, // 空気穴：一辺 mm、穴どうしの間隔 mm、形の縁からのすき間 mm（tenzoo の目安）
  res: 0.2, // 高さの図の格子（mm）
  quantum: 0.05 // 高さの刻み（mm）
}
/** @param {number | null | undefined} v */
const pos = v => (+(/** @type {number} */ (v)) > 0 ? +(/** @type {number} */ (v)) : null)
/** @type {Set<string | undefined>} */
const POINTY = new Set(['braille', 'marker', 'dots'])

/**
 * 図形の部分（swell.js のインクの part）の高さ（mm、台の上面から）
 * @param {Shape} o
 * @param {string} [part]
 */
export function heightOf (o, part) {
  /** @type {Style} */
  const st = (o && o.style) || {}
  if (part === 'fill') return pos(st.fill && st.fill.height) ?? THERMO.fill
  if (o.type === 'braille') return THERMO.braille
  if (o.type === 'dots') return pos(st.height) ?? THERMO.dots
  if (o.type === 'marker') return pos(st.height) ?? THERMO.mark
  return pos(st.height) ?? THERMO.line
}

/**
 * 文書のインク（swell.js の documentInk）に、高さ h（mm）を付けたもの。opts は documentInk と同じ
 * @param {TzDocument} doc
 * @param {{ page?: number, layerIds?: string[] }} [opts]
 * @returns {Ink[]}
 */
export function thermoInk (doc, opts = {}) {
  /** @type {Map<string, Shape>} */
  const byId = new Map()
  for (const l of doc.layers) for (const o of l.objects) byId.set(o.id, o)
  /** @param {Ink[]} items @returns {Ink[]} */
  const add = items => items.flatMap(/** @returns {Ink[]} */ it => {
    if (it.t === 'clip') return [{ ...it, items: add(it.items) }]
    const o = byId.get(/** @type {string} */ (it.obj))
    // 余白（白）：点字・記号・点の図形だけ。線・面の余白（交わる線を手前で切る）は、真空成形では要らないので使わない
    if (it.white) return o && POINTY.has(o.type) ? [it] : []
    return [{ ...it, h: o ? heightOf(o, it.part) : THERMO.line }]
  })
  return add(documentInk(doc, opts))
}

// ---- 高さの図：用紙を res mm の格子に分け、格子ごとの高さ（台の上面から mm）。行は上から（y が下向き）
const quant = (/** @type {number} */ v) => Math.round(v / THERMO.quantum) * THERMO.quantum

/**
 * 高さの図。戻り値 { nx, ny, res, h: Float32Array（j * nx + i、格子の中心 ((i + 0.5) res, (j + 0.5) res)）, max }
 * opts: { res, page, layerIds, items（thermoInk の結果を渡すとき） }
 * @param {TzDocument} doc
 * @param {{ res?: number, page?: number, layerIds?: string[], items?: Ink[] }} [opts]
 * @returns {HeightMap}
 */
export function heightMap (doc, opts = {}) {
  const res = opts.res || THERMO.res
  const nx = Math.max(1, Math.round(doc.page.width / res)); const ny = Math.max(1, Math.round(doc.page.height / res))
  const g = { nx, ny, res }
  const H = new Float32Array(nx * ny)
  paintItems(opts.items || thermoInk(doc, opts), H, g, null)
  let max = 0
  for (let i = 0; i < H.length; i++) if (H[i] > max) max = H[i]
  return { nx, ny, res, h: H, max }
}

/** @param {Ink[]} items @param {Float32Array} H @param {Grid} g @param {Uint8Array | null} mask */
function paintItems (items, H, g, mask) {
  for (const it of items) {
    if (it.t === 'clip') {
      const m = new Uint8Array(g.nx * g.ny)
      fillRings(it.rings, g, i => { if (!mask || mask[i]) m[i] = 1 })
      paintItems(it.items, H, g, m)
      continue
    }
    /** @type {PutFn} */
    const put = it.white
      ? (i) => { if (!mask || mask[i]) H[i] = 0 }
      : (i, v) => { if ((!mask || mask[i]) && v > H[i]) H[i] = v }
    const v = quant(it.h || 0)
    if (it.t === 'dot') paintDot(it, g, put, v)
    else if (it.t === 'area') fillRings(it.rings, g, i => put(i, v))
    else if (it.t === 'line') paintLine(it, g, put, v)
  }
}

/** @param {number} a @param {number} b @param {number} n @param {number} res @returns {[number, number]} */
const span = (a, b, n, res) => [Math.max(0, Math.floor(a / res - 0.5)), Math.min(n - 1, Math.ceil(b / res - 0.5))]

// 線：中心線からの距離が太さの半分までの格子
/** @param {InkLine} it @param {Grid} g @param {PutFn} put @param {number} v */
function paintLine (it, g, put, v) {
  const { nx, ny, res } = g
  const r = it.w / 2
  const pts = it.closed && it.pts.length > 2 ? [...it.pts, it.pts[0]] : it.pts
  if (pts.length === 1) return paintDot({ x: pts[0][0], y: pts[0][1], r }, g, (i) => put(i, v), v, true)
  for (let s = 1; s < pts.length; s++) {
    const [ax, ay] = pts[s - 1]; const [bx, by] = pts[s]
    const dx = bx - ax; const dy = by - ay; const L2 = dx * dx + dy * dy
    const [i0, i1] = span(Math.min(ax, bx) - r, Math.max(ax, bx) + r, nx, res)
    const [j0, j1] = span(Math.min(ay, by) - r, Math.max(ay, by) + r, ny, res)
    for (let j = j0; j <= j1; j++) {
      const y = (j + 0.5) * res
      for (let i = i0; i <= i1; i++) {
        const x = (i + 0.5) * res
        let t = L2 ? ((x - ax) * dx + (y - ay) * dy) / L2 : 0
        t = t < 0 ? 0 : t > 1 ? 1 : t
        const ex = ax + t * dx - x; const ey = ay + t * dy - y
        if (ex * ex + ey * ey <= r * r) put(j * nx + i, v)
      }
    }
  }
}

// 点：丸い山（球の一部。高さが半径より大きいときは、円柱の上に半球）。flat なら平らな円
/** @param {{ x: number, y: number, r: number }} it @param {Grid} g @param {PutFn} put @param {number} v @param {boolean} [flat] */
function paintDot (it, g, put, v, flat = false) {
  const { nx, ny, res } = g
  const r = it.r
  const [i0, i1] = span(it.x - r, it.x + r, nx, res)
  const [j0, j1] = span(it.y - r, it.y + r, ny, res)
  const R = v <= r ? (r * r + v * v) / (2 * v) : r // 球の半径
  for (let j = j0; j <= j1; j++) {
    const y = (j + 0.5) * res
    for (let i = i0; i <= i1; i++) {
      const x = (i + 0.5) * res
      const d2 = (x - it.x) ** 2 + (y - it.y) ** 2
      if (d2 > r * r) continue
      if (flat || !(v > 0)) { put(j * nx + i, v); continue }
      const z = v <= r ? Math.sqrt(R * R - d2) - (R - v) : v - r + Math.sqrt(r * r - d2)
      put(j * nx + i, quant(Math.max(THERMO.quantum, z)))
    }
  }
}

// 面：偶奇規則で、中心が内側にある格子
/** @param {Point[][]} rings @param {Grid} g @param {(i: number) => void} fn */
function fillRings (rings, g, fn) {
  const { nx, ny, res } = g
  let minY = Infinity; let maxY = -Infinity
  for (const r of rings) for (const q of r) { if (q[1] < minY) minY = q[1]; if (q[1] > maxY) maxY = q[1] }
  if (!(maxY > minY)) return
  const [j0, j1] = span(minY, maxY, ny, res)
  /** @type {number[]} */
  const xs = []
  for (let j = j0; j <= j1; j++) {
    const y = (j + 0.5) * res
    xs.length = 0
    for (const ring of rings) {
      for (let k = 0; k < ring.length; k++) {
        const p = ring[k]; const q = ring[(k + 1) % ring.length]
        if ((p[1] <= y) !== (q[1] <= y)) xs.push(p[0] + (y - p[1]) * (q[0] - p[0]) / (q[1] - p[1]))
      }
    }
    xs.sort((a, b) => a - b)
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const i0 = Math.max(0, Math.ceil(xs[k] / res - 0.5)); const i1 = Math.min(nx - 1, Math.floor(xs[k + 1] / res - 0.5))
      for (let i = i0; i <= i1; i++) fn(j * nx + i)
    }
  }
}

// ---- 立体（三角形の網）：格子ごとの柱の集まり。上面は同じ高さの長方形にまとめ、側面は垂直。
// 頂点を共有する閉じた網にする（長方形の辺の上で、ほかの面が頂点を持つ格子点も頂点にして、扇形に三角形に分ける）

/**
 * 高さの図 → 三角形の網。座標は mm、X 右・Y 奥（用紙の上）・Z 上。台の底面が Z = 0。
 * 戻り値 { positions: Float64Array（x, y, z の並び）, triangles: Uint32Array（頂点の番号 3 つずつ、外から見て左回り） }
 * @param {HeightMap} hm
 * @param {{ base?: number, holes?: Uint8Array | null }} [opts]
 * @returns {Mesh}
 */
export function meshFromHeights (hm, { base = THERMO.base, holes = null } = {}) {
  const { nx, ny, res } = hm
  const Q = THERMO.quantum
  const Z = new Int32Array(nx * ny) // 行 k は下（用紙の下端）から。0 は穴（柱がない）
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) Z[(ny - 1 - j) * nx + i] = holes && holes[j * nx + i] ? 0 : Math.round((base + hm.h[j * nx + i]) / Q)
  /** @param {number} i @param {number} k */
  const zAt = (i, k) => (i < 0 || k < 0 || i >= nx || k >= ny) ? 0 : Z[k * nx + i]
  /** @type {number[]} */
  const P = []
  /** @type {number[]} */
  const T = []
  /** @type {Map<number, number>} */
  const vmap = new Map()
  /** @param {number} i @param {number} k @param {number} z */
  const V = (i, k, z) => {
    const key = (k * (nx + 1) + i) * 8192 + z
    let n = vmap.get(key)
    if (n === undefined) { n = P.length / 3; vmap.set(key, n); P.push(i * res, k * res, z * Q) }
    return n
  }
  /** @param {number} x @param {number} y @param {number} z */
  const C = (x, y, z) => { P.push(x, y, z); return P.length / 3 - 1 }
  /** @param {number[]} poly @param {() => number} center */
  const fan = (poly, center) => {
    if (poly.length === 4) { T.push(poly[0], poly[1], poly[2], poly[0], poly[2], poly[3]); return }
    const c = center()
    for (let m = 0; m < poly.length; m++) T.push(c, poly[m], poly[(m + 1) % poly.length])
  }
  // 格子点 (i, k) の縦の線で、側面を分ける高さ（周りの 4 つの柱の高さ。外は 0）
  /** @param {number} i @param {number} k @param {number} lo @param {number} hi @param {boolean} up */
  const splits = (i, k, lo, hi, up) => {
    const s = [...new Set([zAt(i - 1, k - 1), zAt(i, k - 1), zAt(i - 1, k), zAt(i, k)])].filter(z => z > lo && z < hi).sort((a, b) => a - b)
    return up ? s : s.reverse()
  }
  // 上面：同じ高さの格子を長方形にまとめる（先に長方形を決め、角の位置を覚える）
  const done = new Uint8Array(nx * ny)
  /** @type {number[]} */
  const rects = []
  /** @type {Set<number>} */
  const corners = new Set()
  /** @param {number} i @param {number} k @param {number} z */
  const ckey = (i, k, z) => (k * (nx + 1) + i) * 8192 + z
  for (let k = 0; k < ny; k++) {
    for (let i = 0; i < nx; i++) {
      if (done[k * nx + i]) continue
      const z = Z[k * nx + i]
      let i1 = i + 1
      while (i1 < nx && !done[k * nx + i1] && Z[k * nx + i1] === z) i1++
      let k1 = k + 1
      grow: while (k1 < ny) {
        for (let ii = i; ii < i1; ii++) if (done[k1 * nx + ii] || Z[k1 * nx + ii] !== z) break grow
        k1++
      }
      for (let kk = k; kk < k1; kk++) done.fill(1, kk * nx + i, kk * nx + i1)
      if (z === 0) continue // 穴
      rects.push(i, k, i1, k1, z)
      for (const [a, b] of [[i, k], [i1, k], [i1, k1], [i, k1]]) corners.add(ckey(a, b, z))
    }
  }
  // 長方形の辺の上の格子点のうち、ほかの面が頂点を持つ所（ほかの長方形の角、周りの柱の高さが違う所）だけを頂点にする
  /** @param {number} i @param {number} k @param {number} z */
  const needed = (i, k, z) => corners.has(ckey(i, k, z)) || zAt(i - 1, k - 1) !== z || zAt(i, k - 1) !== z || zAt(i - 1, k) !== z || zAt(i, k) !== z
  for (let r = 0; r < rects.length; r += 5) {
    const i = rects[r]; const k = rects[r + 1]; const i1 = rects[r + 2]; const k1 = rects[r + 3]; const z = rects[r + 4]
    /** @type {number[]} */
    const poly = []
    /** @param {number} a @param {number} b */
    const at = (a, b) => { if ((a === i || a === i1) && (b === k || b === k1)) poly.push(V(a, b, z)); else if (needed(a, b, z)) poly.push(V(a, b, z)) }
    for (let ii = i; ii < i1; ii++) at(ii, k)
    for (let kk = k; kk < k1; kk++) at(i1, kk)
    for (let ii = i1; ii > i; ii--) at(ii, k1)
    for (let kk = k1; kk > k; kk--) at(i, kk)
    fan(poly, () => C((i + i1) / 2 * res, (k + k1) / 2 * res, z * Q))
  }
  // 底面（Z = 0、下向き）。穴がなければ 1 つの面、穴があれば穴でない格子を長方形にまとめる
  if (!holes) {
    /** @type {number[]} */
    const poly = []
    for (let i = 0; i < nx; i++) poly.push(V(i, 0, 0))
    for (let k = 0; k < ny; k++) poly.push(V(nx, k, 0))
    for (let i = nx; i > 0; i--) poly.push(V(i, ny, 0))
    for (let k = ny; k > 0; k--) poly.push(V(0, k, 0))
    poly.reverse()
    fan(poly, () => C(nx * res / 2, ny * res / 2, 0))
  } else {
    /** @param {number} i @param {number} k */
    const solid = (i, k) => zAt(i, k) > 0
    const seen = new Uint8Array(nx * ny)
    /** @type {number[]} */
    const brs = []
    /** @type {Set<number>} */
    const bc = new Set()
    for (let k = 0; k < ny; k++) {
      for (let i = 0; i < nx; i++) {
        if (seen[k * nx + i] || !solid(i, k)) continue
        let i1 = i + 1
        while (i1 < nx && !seen[k * nx + i1] && solid(i1, k)) i1++
        let k1 = k + 1
        grow: while (k1 < ny) {
          for (let ii = i; ii < i1; ii++) if (seen[k1 * nx + ii] || !solid(ii, k1)) break grow
          k1++
        }
        for (let kk = k; kk < k1; kk++) seen.fill(1, kk * nx + i, kk * nx + i1)
        brs.push(i, k, i1, k1)
        for (const [a, b] of [[i, k], [i1, k], [i1, k1], [i, k1]]) bc.add(b * (nx + 1) + a)
      }
    }
    // 底の頂点が要る格子点：ほかの長方形の角か、周りに穴（外）と柱がまじる所（側面が Z = 0 まで下りる）
    /** @param {number} i @param {number} k */
    const need0 = (i, k) => {
      if (bc.has(k * (nx + 1) + i)) return true
      const a = solid(i - 1, k - 1); return a !== solid(i, k - 1) || a !== solid(i - 1, k) || a !== solid(i, k)
    }
    for (let r = 0; r < brs.length; r += 4) {
      const i = brs[r]; const k = brs[r + 1]; const i1 = brs[r + 2]; const k1 = brs[r + 3]
      /** @type {number[]} */
      const poly = []
      /** @param {number} a @param {number} b */
      const at = (a, b) => { if (((a === i || a === i1) && (b === k || b === k1)) || need0(a, b)) poly.push(V(a, b, 0)) }
      for (let ii = i; ii < i1; ii++) at(ii, k)
      for (let kk = k; kk < k1; kk++) at(i1, kk)
      for (let ii = i1; ii > i; ii--) at(ii, k1)
      for (let kk = k1; kk > k; kk--) at(i, kk)
      poly.reverse()
      fan(poly, () => C((i + i1) / 2 * res, (k + k1) / 2 * res, 0))
    }
  }
  // 側面：x 方向の境（格子の線 i）と y 方向の境（格子の線 k）
  for (let i = 0; i <= nx; i++) {
    for (let k = 0; k < ny; k++) {
      const zl = zAt(i - 1, k); const zr = zAt(i, k)
      if (zl === zr) continue
      const lo = Math.min(zl, zr); const hi = Math.max(zl, zr)
      const poly = [V(i, k, lo), V(i, k + 1, lo), ...splits(i, k + 1, lo, hi, true).map(z => V(i, k + 1, z)), V(i, k + 1, hi), V(i, k, hi), ...splits(i, k, lo, hi, false).map(z => V(i, k, z))]
      if (zl < zr) poly.reverse() // 高い柱から低い柱のほうを向く
      fan(poly, () => C(i * res, (k + 0.5) * res, (lo + hi) / 2 * Q))
    }
  }
  for (let k = 0; k <= ny; k++) {
    for (let i = 0; i < nx; i++) {
      const zb = zAt(i, k - 1); const zt = zAt(i, k)
      if (zb === zt) continue
      const lo = Math.min(zb, zt); const hi = Math.max(zb, zt)
      const poly = [V(i, k, lo), V(i + 1, k, lo), ...splits(i + 1, k, lo, hi, true).map(z => V(i + 1, k, z)), V(i + 1, k, hi), V(i, k, hi), ...splits(i, k, lo, hi, false).map(z => V(i, k, z))]
      if (zb > zt) poly.reverse()
      fan(poly, () => C((i + 0.5) * res, k * res, (lo + hi) / 2 * Q))
    }
  }
  return { positions: Float64Array.from(P), triangles: Uint32Array.from(T) }
}

/** 三角形の網 → バイナリ STL（単位 mm） @param {Mesh} mesh @param {string} [name] */
export function meshToSTL (mesh, name = 'tenzoo thermoform master') {
  const { positions: P, triangles: T } = mesh
  const n = T.length / 3
  const buf = new ArrayBuffer(84 + 50 * n)
  const bytes = new Uint8Array(buf)
  const head = new TextEncoder().encode(String(name).replace(/[^\x20-\x7e]/g, '_').slice(0, 79))
  bytes.set(head, 0)
  const dv = new DataView(buf)
  dv.setUint32(80, n, true)
  let o = 84
  for (let t = 0; t < n; t++) {
    const a = T[t * 3] * 3; const b = T[t * 3 + 1] * 3; const c = T[t * 3 + 2] * 3
    const ux = P[b] - P[a]; const uy = P[b + 1] - P[a + 1]; const uz = P[b + 2] - P[a + 2]
    const vx = P[c] - P[a]; const vy = P[c + 1] - P[a + 1]; const vz = P[c + 2] - P[a + 2]
    let nx = uy * vz - uz * vy; let ny = uz * vx - ux * vz; let nz = ux * vy - uy * vx
    const L = Math.hypot(nx, ny, nz) || 1
    nx /= L; ny /= L; nz /= L
    for (const v of [nx, ny, nz, P[a], P[a + 1], P[a + 2], P[b], P[b + 1], P[b + 2], P[c], P[c + 1], P[c + 2]]) { dv.setFloat32(o, v, true); o += 4 }
    dv.setUint16(o, 0, true); o += 2
  }
  return bytes
}

/**
 * 文書 → STL。opts: { res（格子 mm）, base（台の厚さ mm）, page, layerIds, holes（空気穴。3D プリント触図では使わない） }
 * 戻り値 { bytes, triangles, size: { w, h, z }（mm）, max（いちばん高い所、台の上面から mm） }
 * @param {TzDocument} doc
 * @param {{ res?: number, base?: number, page?: number, layerIds?: string[], holes?: boolean | AirHoleOptions }} [opts]
 */
export function documentToSTL (doc, opts = {}) {
  const hm = heightMap(doc, opts)
  const base = opts.base != null ? +opts.base : THERMO.base
  const direct = isDirectDoc(doc)
  const ah = opts.holes && !direct ? airHoles(hm, opts.holes === true ? {} : opts.holes) : null
  const mesh = meshFromHeights(hm, { base, holes: ah && ah.mask })
  const title = (doc.meta && doc.meta.title) || 'tenzoo'
  return { bytes: meshToSTL(mesh, `tenzoo ${direct ? 'tactile print' : 'thermoform master'}: ${title}`), triangles: mesh.triangles.length / 3, size: { w: hm.nx * hm.res, h: hm.ny * hm.res, z: base + hm.max }, max: hm.max, holes: ah ? ah.count : 0 }
}

/**
 * 空気穴の位置。Edman：厚い・詰まった台紙では、真空がシート全体に効くよう空気穴を開ける。穴は細い針で、形のできるだけ
 * そばに開ければ、プラスチックの写しで触っても分からない。せまい所（小さい穴・急な曲がり）にも要る。
 * 台の高さの所のうち、形の縁から gap 離れた所に、一辺 size の四角い穴を、間隔 spacing 以上あけて置く（値は tenzoo の目安）。
 * 戻り値 { mask: Uint8Array（高さの図と同じ並び。1 が穴）, count, centers: [[x, y], …]（mm、y は下向き） }
 * @typedef {{ size?: number, spacing?: number, gap?: number, edge?: number }} AirHoleOptions
 * @param {HeightMap} hm
 * @param {AirHoleOptions} [opts]
 */
export function airHoles (hm, { size = THERMO.hole.size, spacing = THERMO.hole.spacing, gap = THERMO.hole.gap, edge = 1 } = {}) {
  const { nx, ny, res, h } = hm
  const N = nx * ny
  // 高い所からの距離（格子の数 × 10。3-4 の近似で、斜めは 14）
  const D = new Float32Array(N).fill(1e9)
  for (let n = 0; n < N; n++) if (h[n] > 0) D[n] = 0
  /** @param {number} n @param {number} m @param {number} c */
  const relax = (n, m, c) => { if (D[m] + c < D[n]) D[n] = D[m] + c }
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const n = j * nx + i
      if (i > 0) relax(n, n - 1, 10)
      if (j > 0) { relax(n, n - nx, 10); if (i > 0) relax(n, n - nx - 1, 14); if (i < nx - 1) relax(n, n - nx + 1, 14) }
    }
  }
  for (let j = ny - 1; j >= 0; j--) {
    for (let i = nx - 1; i >= 0; i--) {
      const n = j * nx + i
      if (i < nx - 1) relax(n, n + 1, 10)
      if (j < ny - 1) { relax(n, n + nx, 10); if (i < nx - 1) relax(n, n + nx + 1, 14); if (i > 0) relax(n, n + nx - 1, 14) }
    }
  }
  const cells = Math.max(1, Math.round(size / res))
  const half = cells * res / 2
  const want = gap + half // 穴の中心から形の縁まで
  const lo = want / res * 10; const hi = (want + res * 1.5) / res * 10
  const mask = new Uint8Array(N)
  /** @type {Point[]} */
  const centers = []
  const bucket = new Map()
  /** @param {number} x @param {number} y */
  const bk = (x, y) => Math.floor(x / spacing) + ',' + Math.floor(y / spacing)
  /** @param {number} x @param {number} y */
  const far = (x, y) => {
    const bx = Math.floor(x / spacing); const by = Math.floor(y / spacing)
    for (let a = bx - 1; a <= bx + 1; a++) for (let b = by - 1; b <= by + 1; b++) for (const [px, py] of bucket.get(a + ',' + b) || []) if (Math.hypot(px - x, py - y) < spacing) return false
    return true
  }
  const i0 = Math.floor(cells / 2)
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const d = D[j * nx + i]
      if (d < lo || d > hi) continue
      const a = i - i0; const b = j - i0 // 穴の格子の左上
      if (a < 0 || b < 0 || a + cells > nx || b + cells > ny) continue
      const x = (a + cells / 2) * res; const y = (b + cells / 2) * res
      if (x < edge + half || y < edge + half || x > nx * res - edge - half || y > ny * res - edge - half) continue
      let ok = true
      for (let bb = b; bb < b + cells && ok; bb++) for (let aa = a; aa < a + cells; aa++) if (h[bb * nx + aa] > 0 || D[bb * nx + aa] < gap / res * 10 - 1e-3) { ok = false; break }
      if (!ok || !far(x, y)) continue
      for (let bb = b; bb < b + cells; bb++) mask.fill(1, bb * nx + a, bb * nx + a + cells)
      centers.push([x, y])
      const key = bk(x, y)
      if (!bucket.has(key)) bucket.set(key, [])
      bucket.get(key).push([x, y])
    }
  }
  return { mask, count: centers.length, centers }
}

// ---- 画面の表示：高さの図を、高いほど濃い灰色と陰影で描く（RGBA）。台の高さの所は透明（paper を渡すとその色）
/** @param {HeightMap} hm @param {{ paper?: number[] | null }} [opts] */
export function heightImage (hm, { paper = null } = {}) {
  const { nx, ny, h } = hm
  const px = new Uint8ClampedArray(nx * ny * 4)
  const top = Math.max(3, hm.max)
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i
      const z = h[k]
      /** @type {number[] | null} */
      let c = paper
      let a = paper ? 255 : 0
      if (z > 0) {
        a = 255
        // 高さ → 灰色（低い 0.5mm で薄い灰色、3mm 以上でほぼ黒）。左上から光を当てた陰影を足す
        const g = 200 - 170 * Math.min(1, z / top)
        const zl = i > 0 ? h[k - 1] : 0; const zu = j > 0 ? h[k - nx] : 0
        const shade = Math.max(-40, Math.min(40, ((z - zl) + (z - zu)) * 40))
        const v = Math.max(0, Math.min(255, g + shade))
        c = [v, v, v]
      }
      if (c) { px[k * 4] = c[0]; px[k * 4 + 1] = c[1]; px[k * 4 + 2] = c[2] }
      px[k * 4 + 3] = a
    }
  }
  return px
}
