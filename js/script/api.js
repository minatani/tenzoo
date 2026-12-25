// @ts-check
// tenzoo スクリプト（.tzs）：JavaScript で点図を書く形式の、関数と実行。
// スクリプトは普通の JavaScript。ここで用意する関数（図形を作る・変形する・まとめる）を呼び、
//   function main (params) { return [ 図形, ... ] }
// の戻り値か draw() に渡した図形が図になる（JSCAD と同じ考え方）。仕様と関数の一覧は docs/tenzoo-script.md。
// このファイルは DOM を使わない（ブラウザのワーカーと Node の両方で動く）。
import { defaultStyle, defaultFill, newDocument, newLayer, bboxOf, transformObject, MARKERS, LAYER_COLORS } from '../model.js'
import { paperAvailable, profileAvailable } from '../profiles.js'
import { PAPERS, PROFILES, printArea, isLandscape, CELL_LINE_UNITS, clampAdjustable, MIN_ADJUSTABLE, paperDefaultSize } from '../profiles.js'
import { PATTERNS } from '../patterns.js'
import { kanaToBraille, DEFAULT_BRAILLE_METRICS, dotsToBits } from '../braille.js'
import { mTranslate, mScale, mRotate, unionBox, rng, roundCorners } from '../geometry.js'
import { EDL_UNIT_X, EDL_UNIT_Y } from '../io/edl.js'
import { documentDots } from '../raster.js'
import { readingArrow } from '../layout.js'
import { boundingBox, totalArea, totalLength, centerOfMass, boundingCircle } from './measure.js'
import { ROLES, ROLE_IDS, applyRole, clearRole, DOT_MM, FILL_ROLES, FILL_ROLE_IDS, applyFillRole, clearFillRole } from '../roles.js'
import { cornerMarkObject, parseAngleList } from '../marks.js'
import { buildChart, CHART_TYPES, GUIDES, chartSignature, defaultGuide } from '../chart.js'
import { FULL } from '../edition.js'
/** @import { ChartSpec, Page, Style, Group, BBox } from '../../types/tenzoo.js' */

/**
 * スクリプトを動かすときの状態（出力と設定）。スクリプトの関数がここに書き込む
 * @typedef {{ page: Page, title: string | null, profile: string, minDist: number | null, duplex?: boolean, cellLayout?: 'single' | 'double' | string, style: Style, out: any[], log: string[], made: number }} ScriptContext
 */

// 2：座標を、用紙の左下を原点、y を上向きにした（1 は左上が原点で y が下向き）
export const SCRIPT_LANGUAGE = 'tenzoo-script-2'

/**
 * スクリプトの座標（用紙の左下が原点、x は右、y は上が正）と、保存形式の座標（左上が原点、y は下が正）の変換。
 * y → 用紙の高さ − y の鏡映で、自分自身が逆変換。図形は transformObject で変換する（長方形の回転・点字の位置なども正しく写る）
 */
export const flipMatrix = (/** @type {{ height: number }} */ page) => [1, 0, 0, -1, 0, page.height]
/** 図形を上下に鏡映する（y → H − y）。長方形・表は角を左上 ⇔ 左下に付け替え、回転の向き（rot）は符号を変える。数は変換のたびに計算し直さない */
export function flipShape (/** @type {any} */ o, /** @type {number} */ H) {
  const t = structuredClone(o)
  const fp = (/** @type {any[]} */ q) => q.length > 2 ? [q[0], H - q[1], ...q.slice(2)] : [q[0], H - q[1]]
  const neg = (/** @type {number | undefined} */ r) => r ? -r : 0
  switch (t.type) {
    case 'dots': case 'path': case 'freehand': case 'curve': case 'arc':
      t.points = t.points.map(fp)
      if (t.mark && t.mark.corner) t.mark = { ...t.mark, corner: fp(t.mark.corner), toward: t.mark.toward.map(fp) }
      break
    case 'rect': t.y = H - t.y - t.h; t.rot = neg(t.rot); break
    case 'table': t.y = H - t.y - t.h; break
    case 'ellipse': t.cy = H - t.cy; t.rot = neg(t.rot); break
    case 'graph': t.y = H - t.y; t.sy = -t.sy; break
    default: if (typeof t.y === 'number') t.y = H - t.y // braille・marker・mask
  }
  return t
}
export const toDocShape = (/** @type {any} */ o, /** @type {{ height: number }} */ page) => flipShape(o, page.height)
export const toScriptShape = toDocShape
// 処理系が保存形式の座標で作った図形（グラフ・直角マークなど）の、元の図形。スクリプトの座標に直したものを
// そのまま図に入れるときは元の図形を使う（往復の変換で、数の最後の桁がずれないように）
const DOC_ORIGIN = new WeakMap()
const fromDoc = (/** @type {any} */ o, /** @type {{ height: number }} */ page) => { const s = toScriptShape(o, page); DOC_ORIGIN.set(s, o); return s }
const docShapeOf = (/** @type {any} */ o, /** @type {{ height: number }} */ page) => DOC_ORIGIN.get(o) || toDocShape(o, page)
export const LIMITS = { objects: 20000, points: 50000, log: 500 }

/** スクリプトの誤り（利用者に見せる文）。line: スクリプトの行（分かるとき） */
export class ScriptError extends Error {
  /** @param {string} message @param {number | null} [line] */
  constructor (message, line) { super(message); this.name = 'ScriptError'; this.line = line || null }
}

const SHAPE_TYPES = new Set(['dots', 'path', 'freehand', 'curve', 'arc', 'rect', 'ellipse', 'table', 'graph', 'braille', 'marker', 'mask'])
const isShape = (/** @type {any} */ v) => !!v && typeof v === 'object' && !Array.isArray(v) && SHAPE_TYPES.has(v.type)
const isPoint = (/** @type {any} */ v) => Array.isArray(v) && v.length >= 2 && typeof v[0] === 'number' && typeof v[1] === 'number'
const isOpts = (/** @type {any} */ v) => !!v && typeof v === 'object' && !Array.isArray(v) && !isShape(v) && !v.$
/** @type {Record<string, string>} */
const DOT_NAMES = { S: 'S', M: 'M', L: 'L', A: 'A', s: 'S', m: 'M', l: 'L', a: 'A', small: 'S', medium: 'M', large: 'L', aux: 'A', 1: 'S', 2: 'M', 3: 'L', 小: 'S', 中: 'M', 大: 'L', 補: 'A' }
const LINE_NAMES = new Set(['solid', 'dash2', 'dash3', 'dash4', 'dashed', 'dotted', 'double'])
const ARROW_NAMES = new Set(['none', 'end', 'start', 'both'])
const ARROW_HEAD_NAMES = new Set(['narrow', 'wide', 'solid', 'slim'])
/** @type {Record<string, string>} */
const PAPER_NAMES = { B5: 'EB5', EB5: 'EB5', A4: 'EA4', EA4: 'EA4', 'INK-B5': 'B5', 'INK-B5L': 'B5L', 'INK-A4': 'A4', 'INK-A4L': 'A4L', 'INK-A3': 'A3', 'SWELL-B5': 'SB5', 'SWELL-B4': 'SB4', 'SWELL-A4': 'SA4', 'SWELL-A3': 'SA3', 'THERMO-DT2': 'TDT2', 'PRINT-3D': 'T3D' }

const preview = (/** @type {any} */ v) => { try { const s = typeof v === 'function' ? 'function' : JSON.stringify(v); return s && s.length > 60 ? s.slice(0, 60) + '…' : String(s) } catch (e) { return String(v) } }

/**
 * スクリプトから見える関数の一式を作る。ctx に出力と設定がたまる。
 */
/** @param {ScriptContext} ctx */
export function createApi (ctx) {
  /** @type {(fn: string, msg: string) => never} */
  const fail = (fn, msg) => { throw new ScriptError(`${fn}：${msg}`) }
  const num = (/** @type {string} */ fn, /** @type {any} */ v, /** @type {string} */ what) => { if (typeof v !== 'number' || !Number.isFinite(v)) fail(fn, `${what}は数で指定してください（${preview(v)}）`); return v }
  const pos = (/** @type {string} */ fn, /** @type {any} */ v, /** @type {string} */ what) => { num(fn, v, what); if (!(v > 0)) fail(fn, `${what}は 0 より大きい数にしてください（${v}）`); return v }
  const pt = (/** @type {string} */ fn, /** @type {any} */ v, what = '点') => { if (!isPoint(v) || !Number.isFinite(v[0]) || !Number.isFinite(v[1])) fail(fn, `${what}は [x, y] の形で指定してください（${preview(v)}）`); return [v[0], v[1]] }
  const ptList = (/** @type {string} */ fn, /** @type {any} */ v, min = 2) => {
    if (!Array.isArray(v)) fail(fn, `点の並びは [[x, y], [x, y], ...] の形で指定してください（${preview(v)}）`)
    if (v.length < min) fail(fn, `点が ${min} 個以上必要です（${v.length} 個）`)
    if (v.length > LIMITS.points) fail(fn, `点が多すぎます（${v.length} 個。上限 ${LIMITS.points}）`)
    return v.map((p, i) => pt(fn, p, `${i + 1} 番目の点`))
  }
  const dotName = (/** @type {string} */ fn, /** @type {any} */ v) => { const d = DOT_NAMES[v]; if (!d) fail(fn, `点の大きさは 'S'（小）'M'（中）'L'（大）'A'（補点）のどれかにしてください（${preview(v)}）`); return d }

  // 引数の最後がオプション（{ ... }）なら取り出す
  const split = (/** @type {any[]} */ args) => { const a = [...args]; const opts = a.length && isOpts(a[a.length - 1]) ? a.pop() : {}; return [a, opts] }
  // 座標の引数：数を並べても、[x, y] でもよい。n 個の点を取り出す
  const points = (/** @type {string} */ fn, /** @type {any[]} */ a, /** @type {number} */ n) => {
    const out = []
    let i = 0
    while (out.length < n) {
      if (isPoint(a[i])) { out.push(pt(fn, a[i])); i++ } else if (typeof a[i] === 'number') { out.push([num(fn, a[i], '座標'), num(fn, a[i + 1], '座標')]); i += 2 } else fail(fn, `座標が足りないか、形が違います（${preview(a[i])}）`)
    }
    return [out, a.slice(i)]
  }

  // ---- 表現（スタイル）
  const fillOf = (/** @type {string} */ fn, /** @type {any} */ v, /** @type {any} */ base) => {
    if (v == null || v === false) return null
    let f = { ...defaultFill(), ...(base || {}) }
    const o = v === true ? {} : typeof v === 'string' ? (FILL_ROLES[v] ? { role: v } : { pattern: v }) : v
    if (typeof o !== 'object') fail(fn, `fill は表現の名前か { pattern, spacing, ... } で指定してください（${preview(v)}）`)
    // 面の用途（領域記号）：先に用途の値を入れ、あとに書いた pattern・spacing などで上書きする
    if (o.role !== undefined) {
      if (o.role === null || o.role === 'free') f = clearFillRole(f)
      else if (!FILL_ROLES[o.role]) fail(fn, `面の用途「${preview(o.role)}」はありません（${FILL_ROLE_IDS.join('、')}）`)
      else if (FILL_ROLES[o.role].back && !ctx.duplex) fail(fn, `面の用途「${FILL_ROLES[o.role].label}」は裏から打つ面なので、裏点使用モードでだけ使えます。先に duplex() か paper('B5', { duplex: true }) を書いてください`)
      else f = applyFillRole(f, o.role)
    }
    if (o.pattern !== undefined) { if (!PATTERNS[o.pattern]) fail(fn, `面の表現「${o.pattern}」はありません（${Object.keys(PATTERNS).join('、')}）`); f.pattern = o.pattern }
    if (o.spacing !== undefined) f.spacing = pos(fn, o.spacing, '面の間隔')
    if (o.pitch !== undefined) f.pitch = pos(fn, o.pitch, '面の線の中の点の間隔')
    // 面の角度：スクリプトはほかの角度と同じく反時計回り（紙の上で見て）。保存形式の angle は画面の向き（時計回り）なので符号を変える
    if (o.angle !== undefined) { const a = num(fn, o.angle, '面の角度'); f.angle = a ? -a : 0 }
    if (o.dot !== undefined) f.dot = dotName(fn, o.dot)
    if (o.inset !== undefined) f.inset = num(fn, o.inset, '輪郭からの余白')
    if (o.height !== undefined) f.height = pos(fn, o.height, '面の高さ（サーモフォームの原型・3D プリント触図）')
    return f
  }
  const applyStyle = (/** @type {string} */ fn, /** @type {any} */ st, /** @type {any} */ o) => {
    let s = { ...st }
    // 用途スタイル：先に用途の値を入れ、あとに書いた dot・spacing などで上書きする
    if (o.tighten !== undefined) s.tighten = !!o.tighten
    if (o.role !== undefined) {
      if (o.role === null || o.role === false || o.role === 'free') s = clearRole(s)
      else if (!ROLES[o.role]) fail(fn, `用途「${preview(o.role)}」はありません（${ROLE_IDS.join('、')}）`)
      else s = applyRole(s, o.role)
    } else if (o.tighten !== undefined && s.role && ROLES[s.role]) s = applyRole(s, s.role)
    if (s.tighten !== false) delete s.tighten
    if (o.dot !== undefined) s.dot = dotName(fn, o.dot)
    if (o.spacing !== undefined) s.spacing = pos(fn, o.spacing, '点の間隔')
    if (o.spacingDiagonal !== undefined) s.spacingDiagonal = pos(fn, o.spacingDiagonal, '斜めの点の間隔')
    if (o.spacingCurve !== undefined) s.spacingCurve = pos(fn, o.spacingCurve, '曲線の点の間隔')
    if (o.line !== undefined) { if (!LINE_NAMES.has(o.line)) fail(fn, `線の種類は ${[...LINE_NAMES].join('、')} のどれかにしてください（${preview(o.line)}）`); s.line = o.line }
    if (o.arrow !== undefined) { const a = o.arrow === true ? 'end' : o.arrow === false ? 'none' : o.arrow; if (!ARROW_NAMES.has(a)) fail(fn, `矢印は none・end・start・both のどれかにしてください（${preview(o.arrow)}）`); s.arrow = a }
    if (o.arrowHead !== undefined) { if (!ARROW_HEAD_NAMES.has(o.arrowHead)) fail(fn, `矢じりは narrow・wide・solid・slim のどれかにしてください（${preview(o.arrowHead)}）`); if (o.arrowHead === 'narrow') delete s.arrowHead; else s.arrowHead = o.arrowHead }
    if (o.stroke !== undefined) s.stroke = !!o.stroke
    if (o.width !== undefined) s.width = pos(fn, o.width, '二重線の幅')
    if (o.lineWidth !== undefined) s.lineWidth = pos(fn, o.lineWidth, '線の太さ（立体コピー・サーモフォームの原型）')
    if (o.height !== undefined) s.height = pos(fn, o.height, '高さ（サーモフォームの原型・3D プリント触図）')
    if (o.fill !== undefined) s.fill = fillOf(fn, o.fill, st.fill)
    if (o.clear !== undefined) s.clear = num(fn, o.clear, '周りの点を消す余白')
    return s
  }
  const styleFor = (/** @type {string} */ fn, /** @type {any} */ opts) => applyStyle(fn, ctx.style, opts)
  const made = (/** @type {any} */ o) => { if (++ctx.made > LIMITS.objects * 5) throw new ScriptError(`図形を作りすぎています（${ctx.made} 個）。ループの回数を確かめてください。`); return o }

  // ---- 図形の集まりを扱う
  const flat = (/** @type {string} */ fn, /** @type {any} */ v, /** @type {any} */ out = []) => {
    if (v == null || v === false) return out
    if (Array.isArray(v)) { for (const x of v) flat(fn, x, out); return out }
    if (v.$ === 'layer' || v.$ === 'group') return flat(fn, v.items, out)
    if (isShape(v)) { out.push(v); return out }
    fail(fn, `図形ではないものが渡されました（${preview(v)}）`)
  }
  // 図形・配列・レイヤ・グループの形を保ったまま、図形ごとに f を当てる
  /** @param {string} fn @param {any} v @param {(o: any) => any} f @returns {any} */
  const mapShapes = (fn, v, f) => {
    if (v == null || v === false) return v
    if (Array.isArray(v)) return v.map(x => mapShapes(fn, x, f))
    if (v.$ === 'layer' || v.$ === 'group') return { ...v, items: mapShapes(fn, v.items, f) }
    if (isShape(v)) return f(v)
    fail(fn, `図形ではないものが渡されました（${preview(v)}）`)
  }
  const docLike = () => ({ settings: { braille: { ...DEFAULT_BRAILLE_METRICS } } })
  // 外接する長方形（スクリプトの座標）。点字などの大きさは保存形式の向きで測ってから戻す
  const boxOf = (/** @type {string} */ fn, /** @type {any} */ v) => {
    /** @type {import('../../types/tenzoo.js').BBox | null} */
    let b = null
    for (const o of flat(fn, v)) b = unionBox(b, bboxOf(docShapeOf(o, ctx.page), docLike()))
    return b && { minX: b.minX, maxX: b.maxX, minY: ctx.page.height - b.maxY, maxY: ctx.page.height - b.minY }
  }
  const transform = (/** @type {string} */ fn, /** @type {any} */ v, /** @type {(b: BBox) => number[]} */ mOf) => {
    const b = boxOf(fn, v)
    if (!b) return v
    const m = mOf(b)
    // 領域グループの範囲に使う図形は、変形後の図形に付け替える
    const map = new Map()
    const out = mapShapes(fn, v, (/** @type {any} */ o) => { const n = made(transformObject(o, m)); delete n.id; map.set(o, n); return n })
    const fix = (/** @type {any} */ x) => { if (Array.isArray(x)) x.forEach(fix); else if (x && x.$) { if (x.$ === 'group' && x.opts && isShape(x.opts.area) && map.has(x.opts.area)) x.opts = { ...x.opts, area: map.get(x.opts.area) }; fix(x.items) } }
    fix(out)
    return out
  }

  const api = {}
  // 座標の変換（スクリプト：左下が原点で y は上 ⇔ 保存形式：左上が原点で y は下）
  const flipY = (/** @type {number} */ y) => ctx.page.height - y
  const flipPt = (/** @type {number[]} */ p) => [p[0], flipY(p[1])]
  const toDoc = (/** @type {any} */ o) => docShapeOf(o, ctx.page)
  const toScript = (/** @type {any} */ o) => toScriptShape(o, ctx.page)
  const flipBox = (/** @type {BBox | null} */ b) => b && { minX: b.minX, maxX: b.maxX, minY: flipY(b.maxY), maxY: flipY(b.minY) }
  /** 点を打てる範囲（保存形式の座標） */
  const docArea = () => {
    const p = PAPERS[ctx.page.paper]
    if (p && p.area && isLandscape(ctx.page)) {
      const r = printArea(ctx.page)
      return { ...r, cols: Math.floor(r.w / (15 * EDL_UNIT_X) + 1e-6), rows: Math.floor((r.h - 8 * EDL_UNIT_Y) / (CELL_LINE_UNITS[ctx.cellLayout || 'single'] * EDL_UNIT_Y) + 1e-6) + 1 }
    }
    return p && p.area
      ? { x: 0, y: 0, w: p.area.x * EDL_UNIT_X, h: p.area.y * EDL_UNIT_Y, cols: p.cols, rows: ctx.cellLayout === 'double' ? Math.floor((p.area.y - 8) / 39) + 1 : p.rows }
      : { x: 0, y: 0, w: ctx.page.width, h: ctx.page.height, cols: Math.floor(ctx.page.width / (15 * EDL_UNIT_X)), rows: Math.floor(ctx.page.height / (31 * EDL_UNIT_Y)) }
  }
  /** 保存形式の座標のマス目の位置 */
  const docCell = (/** @type {any} */ col, /** @type {any} */ row) => {
    const o = isLandscape(ctx.page) ? printArea(ctx.page) : { x: 0, y: 0 }
    const L = CELL_LINE_UNITS[ctx.cellLayout || 'single']
    return [o.x + (num('cellPos', col, 'マス') - 1) * 15 * EDL_UNIT_X, o.y + (8 + L * (num('cellPos', row, '行') - 1)) * EDL_UNIT_Y]
  }

  // ============ 文書の設定 ============
  api.paper = (/** @type {any[]} */ ...a) => {
    // ESA721 だけの版（js/edition.js）は点字用紙（B5・A4）だけ
    const onlyBraillePaper = () => fail('paper', `この版の用紙は 'B5'・'A4'（点字用紙）だけです（${preview(a[0])}）`)
    if (!paperAvailable('CUSTOM') && (typeof a[0] === 'number' || (a[0] && typeof a[0] === 'object'))) onlyBraillePaper()
    if (typeof a[0] === 'number') { ctx.page = { paper: 'CUSTOM', width: pos('paper', a[0], '幅'), height: pos('paper', a[1], '高さ') }; return }
    if (a[0] && typeof a[0] === 'object') { ctx.page = { paper: 'CUSTOM', width: pos('paper', a[0].width, '幅'), height: pos('paper', a[0].height, '高さ') }; return }
    const key = PAPER_NAMES[String(a[0]).toUpperCase()]
    if (!key) fail('paper', FULL ? `用紙は 'B5'・'A4'（点字用紙）、'SWELL-A4' など（立体コピー用紙）、'THERMO-DT2'（サーモフォームの原型）、'PRINT-3D'（3D プリント触図）か、幅と高さ（mm）で指定してください（${preview(a[0])}）` : `用紙は 'B5' か 'A4'（点字用紙）で指定してください（${preview(a[0])}）`)
    if (!paperAvailable(key)) onlyBraillePaper()
    const ds = paperDefaultSize(key)
    ctx.page = { paper: key, width: ds.w, height: ds.h }
    // サーモフォームの原型の大きさ：paper('THERMO-DT2', { width: 200, height: 150 })。DT2 の成形範囲 280×200mm 以下
    // 3D プリント触図：paper('PRINT-3D', { width: 200, height: 200 })。400×400mm 以下（省いた辺は 300mm）
    if (PAPERS[key].adjustable && a[1] && typeof a[1] === 'object' && (a[1].width !== undefined || a[1].height !== undefined)) {
      const p = PAPERS[key]
      const size = (/** @type {any} */ v, /** @type {number} */ max, /** @type {string} */ what, /** @type {number} */ def) => {
        if (v === undefined) return def
        const n = num('paper', v, what)
        if (n < MIN_ADJUSTABLE || n > max) fail('paper', p.direct ? `3D プリント触図の${what}は ${MIN_ADJUSTABLE}〜${max}mm にしてください（幅 ${p.w}mm × 高さ ${p.h}mm まで）（${preview(v)}）` : `サーモフォームの原型の${what}は ${MIN_ADJUSTABLE}〜${max}mm にしてください（Vaquform DT2 の成形範囲は幅 ${p.w}mm × 高さ ${p.h}mm）（${preview(v)}）`)
        return n
      }
      Object.assign(ctx.page, clampAdjustable(key, size(a[1].width, p.w, '幅', ds.w), size(a[1].height, p.h, '高さ', ds.h)))
    } else if (a[1] && typeof a[1] === 'object' && (a[1].width !== undefined || a[1].height !== undefined)) fail('paper', FULL ? '幅・高さのオプションは、サーモフォームの原型（\'THERMO-DT2\'）と 3D プリント触図（\'PRINT-3D\'）だけで使えます。ほかの大きさは paper(幅, 高さ) で指定してください' : '点字用紙では幅・高さのオプションは指定できません')
    if (PAPERS[key].swell) ctx.profile = 'swell' // 立体コピー用紙：立体コピーの描画モード（線・面で描く）
    if (PAPERS[key].thermo) ctx.profile = 'thermo' // サーモフォームの原型・3D プリント触図：高さのある線・面・点（STL）
    // 点字用紙の横置き：paper('B5', { orientation: 'landscape', topTo: 'left' | 'right' })
    const o = a[1]
    if (o !== undefined) {
      if (!o || typeof o !== 'object') fail('paper', "2 つ目は { orientation: 'landscape' } のようなオプションにしてください")
      if (o.orientation !== undefined && o.orientation !== 'portrait' && o.orientation !== 'landscape') fail('paper', "orientation は 'portrait'（縦置き）か 'landscape'（横置き）にしてください")
      if (o.topTo !== undefined && o.topTo !== 'left' && o.topTo !== 'right') fail('paper', "topTo は 'left' か 'right' にしてください")
      if (o.duplex !== undefined && typeof o.duplex !== 'boolean') fail('paper', 'duplex は true（裏点使用モード）か false にしてください')
      if (o.duplex !== undefined) ctx.duplex = o.duplex
      if (o.orientation === 'landscape') {
        if (PAPERS[key].thermo) fail('paper', PAPERS[key].direct ? "3D プリント触図（'PRINT-3D'）は向きを変えられません。大きさは { width, height } で、400×400mm 以下にしてください（縦長・横長は幅と高さで決めます）" : "サーモフォームの原型（'THERMO-DT2'）は向きを変えられません。大きさは { width, height } で、Vaquform DT2 の成形範囲 280×200mm 以下にしてください")
        if (!PAPERS[key].area && !PAPERS[key].swell) fail('paper', '横置きは点字用紙（B5・A4）・立体コピー用紙だけです。墨字の横の用紙は INK-B5L・INK-A4L を使ってください')
        ctx.page = { paper: key, width: PAPERS[key].h, height: PAPERS[key].w, orientation: 'landscape', ...(o.topTo === 'right' && PAPERS[key].area ? { topTo: 'right' } : {}) }
      }
    }
  }
  /** 裏点使用モード（両面印刷）：裏の面のレイヤ・凹線方眼・裏の大点の面を使えるようにする。ESA721 では紙を裏返して裏から打つ */
  api.duplex = (on = true) => { if (typeof on !== 'boolean') fail('duplex', 'true か false にしてください'); ctx.duplex = on }
  api.title = (/** @type {any} */ t) => { ctx.title = String(t) }
  api.profile = (/** @type {any} */ id) => {
    if (PROFILES[id] && !profileAvailable(id)) fail('profile', `この版の出力先は ${Object.keys(PROFILES).filter(profileAvailable).join('、')} だけです（${preview(id)}）`)
    if (!PROFILES[id]) fail('profile', `出力先は ${Object.keys(PROFILES).filter(profileAvailable).join('、')} のどれかにしてください（${preview(id)}）`)
    ctx.profile = id
  }
  api.minDistance = (/** @type {any} */ mm) => { ctx.minDist = mm == null ? null : num('minDistance', mm, '距離') }
  api.pageWidth = () => ctx.page.width
  api.pageHeight = () => ctx.page.height
  /** 点字用紙の、点を打てる範囲（mm。x, y は左下の角） */
  api.drawArea = () => {
    const a = docArea()
    const y = ctx.page.height - (a.y + a.h)
    return { x: a.x, y, w: a.w, h: a.h, cols: a.cols, rows: a.rows, cx: a.x + a.w / 2, cy: y + a.h / 2 }
  }
  const middle = () => { const a = api.drawArea(); return [a.cx, a.cy] }
  /** 読む向きの矢印（Edman『Tactile Graphics』）：点を打てる範囲の右上の角から決まった距離に、読む人のほう（下）を指す、決まった形の矢印 */
  api.readingArrow = () => { const o = /** @type {import('../../types/tenzoo.js').PolylineShape} */ (readingArrow(ctx.page)); return made({ ...o, points: o.points.map(([x, y]) => [x, ctx.page.height - y]) }) }

  // ============ 表現 ============
  /** これから作る図形の既定の表現を変える。戻り値は変える前の表現（style(前の値) で戻せる） */
  api.style = (/** @type {any} */ opts = {}) => { const prev = structuredClone(ctx.style); ctx.style = applyStyle('style', ctx.style, opts); return prev }
  api.resetStyle = () => { ctx.style = defaultStyle() }
  /** 図形（の集まり）の表現を変えたものを返す */
  api.restyle = (/** @type {any} */ shapes, /** @type {any} */ opts = {}) => mapShapes('restyle', shapes, (/** @type {any} */ o) => {
    const n = structuredClone(o)
    if (n.type === 'braille') { if (opts.dot !== undefined) n.dot = dotName('restyle', opts.dot); if (opts.clear !== undefined) n.style = { ...n.style, clear: num('restyle', opts.clear, '余白') }; return made(n) }
    n.style = applyStyle('restyle', n.style || defaultStyle(), opts)
    return made(n)
  })
  /** 閉じた図形の内側を面で塗ったものを返す。fill(図形, 'grid', { spacing: 3, dot: 'S' }) */
  api.fill = (/** @type {any} */ shapes, /** @type {any} */ pattern = 'grid', /** @type {any} */ opts = {}) => api.restyle(shapes, { fill: { ...(typeof pattern === 'object' ? pattern : FILL_ROLES[pattern] ? { role: pattern } : { pattern }), ...opts } }) // 面の用途の名前（'region1' など）も使える
  api.PATTERNS = Object.freeze(Object.keys(PATTERNS))
  api.MARKERS = Object.freeze(Object.keys(MARKERS))
  api.ROLES = Object.freeze([...ROLE_IDS])

  // ============ 図形 ============
  api.dot = (/** @type {any[]} */ ...args) => {
    const [a, opts] = split(args)
    const [[p], rest] = points('dot', a, 1)
    const size = dotName('dot', rest[0] !== undefined ? rest[0] : (opts.dot !== undefined ? opts.dot : ctx.style.dot))
    return made({ type: 'dots', points: [[p[0], p[1], size]], style: { ...defaultStyle(), dot: size } })
  }
  api.dots = (/** @type {any} */ list, /** @type {any} */ opts = {}) => {
    if (!Array.isArray(list)) fail('dots', `点の並びは [[x, y], ...] の形で指定してください（${preview(list)}）`)
    if (list.length > LIMITS.points) fail('dots', `点が多すぎます（${list.length} 個）`)
    const size = dotName('dots', opts.dot !== undefined ? opts.dot : ctx.style.dot)
    const style = { ...defaultStyle(), dot: size }
    if (opts.height !== undefined) style.height = pos('dots', opts.height, '高さ（サーモフォームの原型・3D プリント触図）')
    return made({ type: 'dots', points: list.map((p, i) => { const q = pt('dots', p, `${i + 1} 番目の点`); return [q[0], q[1], p[2] !== undefined ? dotName('dots', p[2]) : size] }), style })
  }
  api.line = (/** @type {any[]} */ ...args) => {
    const [a, opts] = split(args)
    const [[p, q]] = points('line', a, 2)
    return made({ type: 'path', closed: false, points: [p, q], style: styleFor('line', opts) })
  }
  api.polyline = (/** @type {any} */ list, /** @type {any} */ opts = {}) => made({ type: 'path', closed: false, points: ptList('polyline', list), style: styleFor('polyline', opts) })
  api.polygon = (/** @type {any} */ list, /** @type {any} */ opts = {}) => made({ type: 'path', closed: true, points: ptList('polygon', list, 3), style: styleFor('polygon', opts) })
  api.rect = (/** @type {any[]} */ ...args) => {
    const [a, opts] = split(args)
    const [[p], rest] = points('rect', a, 1)
    const w = pos('rect', rest[0], '幅'); const h = pos('rect', rest[1], '高さ')
    const x = opts.center ? p[0] - w / 2 : p[0]; const y = opts.center ? p[1] - h / 2 : p[1]
    return made({ type: 'rect', x, y, w, h, rot: opts.rotate !== undefined ? num('rect', opts.rotate, '回転') * Math.PI / 180 : 0, style: styleFor('rect', opts) }) // x, y は左下の角。rot は反時計回り（スクリプトの座標で）
  }
  api.circle = (/** @type {any[]} */ ...args) => {
    const [a, opts] = split(args)
    const [[c], rest] = points('circle', a, 1)
    const r = pos('circle', rest[0], '半径')
    return made({ type: 'ellipse', cx: c[0], cy: c[1], rx: r, ry: r, rot: 0, style: styleFor('circle', opts) })
  }
  api.ellipse = (/** @type {any[]} */ ...args) => {
    const [a, opts] = split(args)
    const [[c], rest] = points('ellipse', a, 1)
    return made({ type: 'ellipse', cx: c[0], cy: c[1], rx: pos('ellipse', rest[0], '横の半径'), ry: pos('ellipse', rest[1], '縦の半径'), rot: opts.rotate !== undefined ? num('ellipse', opts.rotate, '回転') * Math.PI / 180 : 0, style: styleFor('ellipse', opts) })
  }
  /** 3 点の円弧（始点、終点、ふくらみの点）。エーデルの弓線と同じ */
  // 直角マーク・角度マーク：角 c と、2 本の線の上の点 p・q（線の向き）。寸法はドット。線は第2輪郭線
  const cornerMark = (/** @type {string} */ fn, /** @type {any[]} */ args, /** @type {any} */ make) => {
    const [a, opts] = split(args)
    const [[c, p, q]] = points(fn, a, 3)
    if (Math.hypot(p[0] - c[0], p[1] - c[1]) < 1e-9 || Math.hypot(q[0] - c[0], q[1] - c[1]) < 1e-9) fail(fn, '線の上の点が、角と同じ位置です')
    const { gap, length, radius, ...style } = opts
    const size = { gap: gap === undefined ? undefined : num(fn, gap, '線からの間'), length: length === undefined ? undefined : pos(fn, length, '長さ'), radius: radius === undefined ? undefined : pos(fn, radius, '半径') }
    return made(fromDoc(make(flipPt(c), flipPt(p), flipPt(q), size, applyStyle(fn, applyRole(ctx.style, 'outline2'), style)), ctx.page)) // 印の形は保存形式の向きで作って戻す
  }
  api.rightAngle = (/** @type {any[]} */ ...args) => cornerMark('rightAngle', args, (/** @type {any} */ c, /** @type {any} */ p, /** @type {any} */ q, /** @type {any} */ d, /** @type {any} */ st) => cornerMarkObject('right', c, p, q, d, st))
  api.angleMark = (/** @type {any[]} */ ...args) => cornerMark('angleMark', args, (/** @type {any} */ c, /** @type {any} */ p, /** @type {any} */ q, /** @type {any} */ d, /** @type {any} */ st) => cornerMarkObject('angle', c, p, q, d, st))
  api.arc = (/** @type {any[]} */ ...args) => {
    const [a, opts] = split(args)
    const [[p, q, r]] = points('arc', a, 3)
    return made({ type: 'arc', points: [p, q, r], style: styleFor('arc', opts) })
  }
  /** 中心・半径・角度の円弧。角度は度、右が 0、反時計回り（紙の上で見て） */
  api.arcOf = (/** @type {any[]} */ ...args) => {
    const [a, opts] = split(args)
    const [[c], rest] = points('arcOf', a, 1)
    const r = pos('arcOf', rest[0], '半径'); const a0 = num('arcOf', rest[1], '始めの角度'); const a1 = num('arcOf', rest[2], '終わりの角度')
    if (Math.abs(a1 - a0) >= 360) return api.circle(c[0], c[1], r, opts)
    const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 3))
    const pts = Array.from({ length: n + 1 }, (_, i) => api.polar(r, a0 + (a1 - a0) * i / n, c))
    return made({ type: 'freehand', closed: false, points: pts, style: styleFor('arcOf', opts) })
  }
  /** 点を通るなめらかな曲線 */
  api.curve = (/** @type {any} */ list, /** @type {any} */ opts = {}) => made({ type: 'curve', closed: !!opts.closed, points: ptList('curve', list), style: styleFor('curve', opts) })
  api.regularPolygon = (/** @type {any[]} */ ...args) => {
    const [a, opts] = split(args)
    const [[c], rest] = points('regularPolygon', a, 1)
    const r = pos('regularPolygon', rest[0], '半径'); const n = Math.round(num('regularPolygon', rest[1], '角の数'))
    if (n < 3 || n > 360) fail('regularPolygon', `角の数は 3～360 にしてください（${n}）`)
    const a0 = 90 + (opts.rotate || 0)
    return made({ type: 'path', closed: true, points: Array.from({ length: n }, (_, i) => api.polar(r, a0 + 360 * i / n, c)), style: styleFor('regularPolygon', opts) })
  }
  api.star = (/** @type {any[]} */ ...args) => {
    const [a, opts] = split(args)
    const [[c], rest] = points('star', a, 1)
    const r1 = pos('star', rest[0], '外側の半径'); const r2 = pos('star', rest[1] !== undefined ? rest[1] : r1 * 0.4, '内側の半径'); const n = Math.round(rest[2] !== undefined ? num('star', rest[2], '角の数') : 5)
    if (n < 2 || n > 180) fail('star', `角の数は 2～180 にしてください（${n}）`)
    const a0 = 90 + (opts.rotate || 0)
    return made({ type: 'path', closed: true, points: Array.from({ length: n * 2 }, (_, i) => api.polar(i % 2 ? r2 : r1, a0 + 180 * i / n, c)), style: styleFor('star', opts) })
  }
  /** 枠線（表・方眼）。交点に必ず点が来る */
  api.table = (/** @type {any[]} */ ...args) => {
    const [a, opts] = split(args)
    const [[p], rest] = points('table', a, 1)
    const rows = Math.round(num('table', rest[2], '行の数')); const cols = Math.round(num('table', rest[3], '列の数'))
    if (rows < 1 || cols < 1 || rows > 200 || cols > 200) fail('table', `行と列の数は 1～200 にしてください（${rows} 行 ${cols} 列）`)
    return made({ type: 'table', x: p[0], y: p[1], w: pos('table', rest[0], '幅'), h: pos('table', rest[1], '高さ'), rows, cols, style: styleFor('table', opts) })
  }
  /**
   * 関数のグラフ。f は x から y を返す関数。上が正（数学の向き）。
   * opts: origin [x, y]（原点の位置 mm）、unit（1 目盛りの長さ mm。数か [横, 縦]）、from・to（x の範囲）、
   *       ymin・ymax（これを越える所は描かない）、samples（計算する点の数）
   * 戻り値は図形の配列（切れ目ごとに 1 つ）
   */
  api.plot = (/** @type {any} */ f, /** @type {any} */ opts = {}) => {
    if (typeof f !== 'function') fail('plot', '最初の引数は関数にしてください（例：x => x * x）')
    const o = pt('plot', opts.origin || middle(), 'origin')
    const u = Array.isArray(opts.unit) ? pt('plot', opts.unit, 'unit') : [pos('plot', opts.unit !== undefined ? opts.unit : 10, 'unit'), pos('plot', opts.unit !== undefined ? opts.unit : 10, 'unit')]
    const x0 = num('plot', opts.from !== undefined ? opts.from : -5, 'from'); const x1 = num('plot', opts.to !== undefined ? opts.to : 5, 'to')
    const ymin = opts.ymin !== undefined ? num('plot', opts.ymin, 'ymin') : -Infinity; const ymax = opts.ymax !== undefined ? num('plot', opts.ymax, 'ymax') : Infinity
    const n = Math.min(LIMITS.points, Math.max(2, Math.round(opts.samples !== undefined ? num('plot', opts.samples, 'samples') : Math.max(40, Math.abs(x1 - x0) * u[0] / 0.5))))
    const st = styleFor('plot', opts)
    /** @type {any[]} */
    const out = []
    /** @type {number[][]} */
    let cur = []
    const flush = () => { if (cur.length > 1) out.push(made({ type: 'freehand', closed: false, points: cur, style: st })); cur = [] }
    /** @type {number | null} */
    let prev = null
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n
      const y = f(x)
      if (typeof y !== 'number' || !Number.isFinite(y) || y < ymin || y > ymax) { flush(); prev = null; continue }
      // 漸近線をまたぐ飛び（符号が変わる大きな変化）では線を切る
      if (prev != null && Math.abs(y - prev) * u[1] > Math.max(40, ctx.page.height / 3) && Math.sign(y) !== Math.sign(prev)) flush()
      cur.push([o[0] + x * u[0], o[1] + y * u[1]]); prev = y
    }
    flush()
    return out
  }
  /**
   * 座標軸。opts: origin、unit、x: [最小, 最大]、y: [最小, 最大]（目盛りの数）、ticks（目盛りの印の間隔。false で付けない）、arrows
   * 戻り値は図形の配列
   */
  api.axes = (/** @type {any} */ opts = {}) => {
    const o = pt('axes', opts.origin || middle(), 'origin')
    const u = Array.isArray(opts.unit) ? pt('axes', opts.unit, 'unit') : [pos('axes', opts.unit !== undefined ? opts.unit : 10, 'unit'), pos('axes', opts.unit !== undefined ? opts.unit : 10, 'unit')]
    const xr = pt('axes', opts.x || [-5, 5], 'x'); const yr = pt('axes', opts.y || [-5, 5], 'y')
    const st = styleFor('axes', { dot: 'S', ...opts })
    const arrow = opts.arrows === false ? 'none' : 'end'
    const out = [
      made({ type: 'path', closed: false, points: [[o[0] + xr[0] * u[0], o[1]], [o[0] + xr[1] * u[0], o[1]]], style: { ...st, arrow } }),
      made({ type: 'path', closed: false, points: [[o[0], o[1] + yr[0] * u[1]], [o[0], o[1] + yr[1] * u[1]]], style: { ...st, arrow } })
    ]
    const step = opts.ticks === false ? 0 : (typeof opts.ticks === 'number' ? Math.abs(opts.ticks) : 1)
    if (step) {
      const t = 1.8 // 目盛りの印：軸の両側に 1 点ずつ
      const pts = []
      for (let k = Math.ceil(xr[0] / step); k * step <= xr[1] - 0.5 * step; k++) if (k) pts.push([o[0] + k * step * u[0], o[1] - t], [o[0] + k * step * u[0], o[1] + t])
      for (let k = Math.ceil(yr[0] / step); k * step <= yr[1] - 0.5 * step; k++) if (k) pts.push([o[0] - t, o[1] + k * step * u[1]], [o[0] + t, o[1] + k * step * u[1]])
      if (pts.length) out.push(made({ type: 'dots', points: pts.map(p => [p[0], p[1], st.dot]), style: { ...defaultStyle(), dot: st.dot } }))
    }
    return out
  }

  // ---- 点字
  const brailleOpts = (/** @type {string} */ fn, /** @type {any} */ opts) => {
    /** @type {Record<string, any>} */
    const o = { dot: dotName(fn, opts.dot !== undefined ? opts.dot : 'M') }
    const k = opts.size === 'L' ? 1.3 : opts.size === '2L' ? 1.7 : typeof opts.size === 'number' ? pos(fn, opts.size, '大きさ') : 1
    if (opts.size === 'L' && opts.dot === undefined) o.dot = 'M'
    if (opts.size === '2L' && opts.dot === undefined) o.dot = 'L'
    if (k !== 1) { const b = DEFAULT_BRAILLE_METRICS; o.metrics = { scale: k, dotPitchX: b.dotPitchX * k, dotPitchY: b.dotPitchY * k, cellPitch: b.cellPitch * k, linePitch: b.linePitch * k } }
    o.style = { ...defaultStyle(), clear: opts.clear !== undefined ? num(fn, opts.clear, '周りの点を消す余白') : (ctx.style.clear || 0) }
    if (opts.checkSpacing === false) o.checkSpacing = false // 題・凡例：文字と線の間の検査から外す
    return o
  }
  /** かな・英数字の文を点字にして置く。(x, y) は最初のマスの 1 の点の位置。改行（\n）で次の行 */
  api.braille = (/** @type {any} */ text, /** @type {any[]} */ ...args) => {
    const [a, opts] = split(args)
    const [[p]] = points('braille', a, 1)
    return made({ type: 'braille', x: p[0], y: p[1], text: String(text), ...brailleOpts('braille', opts) })
  }
  /** 点の番号で点字を置く。cells: '135'（1・3・5 の点）のような文字列の配列、点字の文字（⠁⠃…）の文字列、6 ビットの数の配列 */
  api.brailleRaw = (/** @type {any} */ cells, /** @type {any[]} */ ...args) => {
    const [a, opts] = split(args)
    const [[p]] = points('brailleRaw', a, 1)
    let list
    if (typeof cells === 'string') list = [...cells].map(ch => { const c = ch.charCodeAt(0); if (ch === ' ' || ch === '　') return 0; if (c < 0x2800 || c > 0x283f) fail('brailleRaw', `点字の文字（⠀～⠿）か空白で指定してください（${ch}）`); return c - 0x2800 })
    else if (Array.isArray(cells)) list = cells.map(c => typeof c === 'number' ? (c & 63) : dotsToBits(String(c)))
    else fail('brailleRaw', `マスは '135' のような文字列の配列か、点字の文字で指定してください（${preview(cells)}）`)
    return made({ type: 'braille', x: p[0], y: p[1], text: '', cells: list, ...brailleOpts('brailleRaw', opts) })
  }
  /** 文を点字にしたときのマスの数と大きさ（mm） */
  api.brailleSize = (/** @type {any} */ text, /** @type {any} */ opts = {}) => {
    const k = opts.size === 'L' ? 1.3 : opts.size === '2L' ? 1.7 : typeof opts.size === 'number' ? opts.size : 1
    const lines = String(text).split('\n').map(t => kanaToBraille(t).cells.length)
    const cells = Math.max(0, ...lines); const b = DEFAULT_BRAILLE_METRICS
    return { cells, lines: lines.length, width: cells ? ((cells - 1) * b.cellPitch + b.dotPitchX) * k : 0, height: ((lines.length - 1) * b.linePitch + 2 * b.dotPitchY) * k }
  }
  api.CELL_W = 15 * EDL_UNIT_X // 1 マスの幅（mm）
  api.LINE_H = 31 * EDL_UNIT_Y // 1 行の高さ（mm、片面）
  /** 点字用紙のマス目の位置（mm。そのマスの 1 の点の位置）。col: 左から 1、2、…。row: 上から 1、2、…（1 行目はページ行） */
  api.cellPos = (/** @type {any} */ col, /** @type {any} */ row) => flipPt(docCell(col, row))
  /** 点字の定位置：'single'（片面タイプ。1 行 31 ドット。既定）か 'double'（両面タイプ。1 行 39 ドット）。cellPos・点字の行の間隔が従う */
  api.cellLayout = (/** @type {any} */ kind) => {
    if (kind !== 'single' && kind !== 'double') fail('cellLayout', "定位置は 'single'（片面タイプ）か 'double'（両面タイプ）にしてください")
    ctx.cellLayout = kind
  }

  /** 記号（星・十字など） */
  api.marker = (/** @type {any} */ shape, /** @type {any[]} */ ...args) => {
    const [a, opts] = split(args)
    const [[p]] = points('marker', a, 1)
    if (!MARKERS[shape]) fail('marker', `記号は ${Object.keys(MARKERS).join('、')} のどれかにしてください（${preview(shape)}）`)
    /** @type {Record<string, any>} */
    const o = { type: 'marker', x: p[0], y: p[1], shape, style: { ...defaultStyle(), dot: dotName('marker', opts.dot !== undefined ? opts.dot : 'L'), clear: opts.clear !== undefined ? num('marker', opts.clear, '余白') : (ctx.style.clear || 0) } }
    if (opts.scale !== undefined) o.scale = pos('marker', opts.scale, '倍率')
    if (opts.height !== undefined) o.style.height = pos('marker', opts.height, '高さ（サーモフォームの原型・3D プリント触図）')
    return made(o)
  }

  /** タートルグラフィックス。向きは度（右が 0、反時計回り） */
  api.turtle = (/** @type {any[]} */ ...args) => {
    const [a] = split(args)
    let p = middle(); let h = 0
    if (a.length) { const [[q], rest] = points('turtle', a, 1); p = q; if (rest[0] !== undefined) h = num('turtle', rest[0], '向き') }
    let down = true
    /** @type {number[][][]} */
    const paths = []
    let cur = [p]
    const cut = () => { if (cur.length > 1) paths.push(cur); cur = [p] }
    const t = {
      forward (/** @type {any} */ d) { num('turtle.forward', d, '距離'); p = api.polar(d, h, p); if (down) { cur.push(p); if (cur.length > LIMITS.points) throw new ScriptError('turtle：線が長すぎます') } else cur = [p]; return t },
      back (/** @type {any} */ d) { return t.forward(-d) },
      left (/** @type {any} */ deg) { h += num('turtle.left', deg, '角度'); return t },
      right (/** @type {any} */ deg) { h -= num('turtle.right', deg, '角度'); return t },
      heading (/** @type {any} */ deg) { if (deg === undefined) return h; h = num('turtle.heading', deg, '角度'); return t },
      penUp () { cut(); down = false; return t },
      penDown () { down = true; cur = [p]; return t },
      moveTo (/** @type {any[]} */ ...b) { const q = points('turtle.moveTo', b, 1)[0][0]; cut(); p = q; cur = [p]; return t },
      lineTo (/** @type {any[]} */ ...b) { const q = points('turtle.lineTo', b, 1)[0][0]; p = q; cur.push(p); return t },
      position () { return [p[0], p[1]] },
      /** これまでに描いた線（図形の配列） */
      shapes (/** @type {any} */ opts = {}) { const all = cur.length > 1 ? [...paths, cur] : paths; const st = styleFor('turtle.shapes', opts); return all.map(pts => made({ type: 'path', closed: false, points: pts.map((/** @type {any} */ q) => [q[0], q[1]]), style: st })) }
    }
    return t
  }

  /**
   * tenzoo 形式の図形のデータ（docs/tenzoo-format.md 4 章）を、そのまま図形にする。
   * 図形の関数で表せないもの（手描きの線、エーデルから読んだ図形など）を、そのまま再現するために使う。
   * 図をスクリプトに書き出すとき（tenzoo -o 図.tzs）にも使われる
   */
  api.shape = (/** @type {any} */ data) => {
    const fn = 'shape'
    if (!data || typeof data !== 'object' || Array.isArray(data)) fail(fn, `図形のデータ（{ type: 'path', ... } の形）を渡してください（${preview(data)}）`)
    if (!SHAPE_TYPES.has(data.type)) fail(fn, `図形の種類「${preview(data.type)}」はありません（${[...SHAPE_TYPES].join('、')}）`)
    let o
    try { o = JSON.parse(JSON.stringify(data)) } catch (e) { fail(fn, '図形のデータを読めません（循環しているか、使えない値があります）') }
    delete o.id
    const n = (/** @type {string} */ k) => num(fn, o[k], k)
    switch (o.type) {
      case 'dots': case 'path': case 'freehand': case 'curve': case 'arc':
        if (!Array.isArray(o.points)) fail(fn, `${o.type} には points（[[x, y], ...]）が必要です`)
        if (o.points.length > LIMITS.points) fail(fn, `点が多すぎます（${o.points.length} 個）`)
        o.points.forEach((/** @type {any} */ p, /** @type {any} */ i) => pt(fn, p, `points の ${i + 1} 番目`))
        if (o.type === 'arc' && o.points.length !== 3) fail(fn, 'arc の points は 3 点（始点・終点・ふくらみの点）にしてください')
        break
      case 'rect': case 'table':
        n('x'); n('y'); n('w'); n('h')
        if (o.type === 'table') {
          const rows = Math.round(n('rows')); const cols = Math.round(n('cols'))
          if (rows < 1 || cols < 1 || rows > 200 || cols > 200) fail(fn, 'table の rows・cols は 1〜200 の整数にしてください')
          o.rows = rows; o.cols = cols
        }
        break
      case 'ellipse': n('cx'); n('cy'); n('rx'); n('ry'); break
      case 'mask':
        n('x'); n('y'); n('w'); n('h'); n('cell')
        if (!(o.cell > 0 && o.w >= 0 && o.h >= 0 && Array.isArray(o.rows))) fail(fn, 'mask には正の cell と rows 配列が必要です')
        break
      default: n('x'); n('y')
    }
    if (o.style !== undefined && (typeof o.style !== 'object' || o.style === null || Array.isArray(o.style))) fail(fn, 'style はオブジェクトにしてください')
    return made(o)
  }

  // ============ 変形 ============
  api.translate = (/** @type {any} */ d, /** @type {any} */ shapes) => { const v = pt('translate', d, '移動量'); return transform('translate', shapes, () => mTranslate(v[0], v[1])) }
  /** 回転（度、反時計回り）。center を省くと、図形全体の中心のまわり */
  api.rotate = (/** @type {any} */ deg, /** @type {any} */ shapes, /** @type {any} */ center) => { num('rotate', deg, '角度'); return transform('rotate', shapes, (/** @type {any} */ b) => { const c = center ? pt('rotate', center, '中心') : [(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2]; return mRotate(deg * Math.PI / 180, c[0], c[1]) }) }
  /** 折れ線・多角形の角を、半径 radius（mm）の円弧で丸めた新しい図形。ほかの図形はそのまま */
  api.roundCorners = (/** @type {any} */ shapes, /** @type {any} */ radius, /** @type {any} */ opts = {}) => {
    const r = pos('roundCorners', radius, '半径')
    return mapShapes('roundCorners', shapes, (/** @type {any} */ o) => o.type === 'path' && o.points.length >= 3
      ? made({ ...structuredClone(o), points: roundCorners(o.points, !!o.closed, r, { minTurn: opts.minTurn !== undefined ? num('roundCorners', opts.minTurn, '角度') : 10 }) })
      : o)
  }
  /** 角度を並べて回した複製の配列（元の図形は含まない）。角度は度か '25%'（一周に対する割合）。opts.clockwise で時計回り */
  api.rotateCopies = (/** @type {any} */ angles, /** @type {any} */ shapes, /** @type {any} */ center, /** @type {any} */ opts = {}) => {
    if (!Array.isArray(angles) || !angles.length) fail('rotateCopies', '角度は [90, 180] や [\'25%\', \'50%\'] のような配列で指定してください')
    const list = angles.map((a, i) => {
      if (typeof a === 'string') { const v = parseAngleList(a); if (!v || v.length !== 1) fail('rotateCopies', `${i + 1} 番目の角度「${a}」が読めません（90 や '25%' のように）`); return v[0] }
      return num('rotateCopies', a, `${i + 1} 番目の角度`)
    })
    const sign = opts.clockwise ? -1 : 1
    return list.map(a => api.rotate(sign * a, shapes, center))
  }
  /** 拡大・縮小。k は倍率（数か [横, 縦]）。点の間隔は変わらない */
  api.scale = (/** @type {any} */ k, /** @type {any} */ shapes, /** @type {any} */ center) => { const s = Array.isArray(k) ? pt('scale', k, '倍率') : [num('scale', k, '倍率'), num('scale', k, '倍率')]; if (!s[0] || !s[1]) fail('scale', '倍率は 0 以外にしてください'); return transform('scale', shapes, (/** @type {any} */ b) => { const c = center ? pt('scale', center, '中心') : [(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2]; return mScale(s[0], s[1], c[0], c[1]) }) }
  /** 反転。axis 'x'：左右を入れ替える、'y'：上下を入れ替える。at を省くと図形全体の中心 */
  api.mirror = (/** @type {any} */ axis, /** @type {any} */ shapes, /** @type {any} */ at) => {
    if (axis !== 'x' && axis !== 'y') fail('mirror', "向きは 'x'（左右を入れ替える）か 'y'（上下を入れ替える）にしてください")
    return transform('mirror', shapes, (/** @type {any} */ b) => axis === 'x' ? mScale(-1, 1, at !== undefined ? num('mirror', at, '位置') : (b.minX + b.maxX) / 2, 0) : mScale(1, -1, 0, at !== undefined ? num('mirror', at, '位置') : (b.minY + b.maxY) / 2))
  }
  /** 図形全体を囲む長方形 */
  // ============ 測る（JSCAD の measurements の 2 次元版） ============
  // どれも、図形 1 つ・図形の並び・レイヤ・グループを受け取り、全体を測る（1 つずつ測るときは shapes.map(measureArea) など）
  const shapesOf = (/** @type {string} */ fn, /** @type {any} */ v) => { const list = flat(fn, v); return list }
  const docShapes = (/** @type {string} */ fn, /** @type {any} */ v) => shapesOf(fn, v).map(toDoc) // 測るときは保存形式の座標で（結果の位置はスクリプトの座標に戻す）
  /** 外接する長方形 [[minX, minY], [maxX, maxY]]。図形が無ければ null */
  api.measureBoundingBox = (/** @type {any} */ shapes) => { const b = flipBox(boundingBox(docShapes('measureBoundingBox', shapes))); return b ? [[b.minX, b.minY], [b.maxX, b.maxY]] : null }
  /** 幅と高さ [w, h] */
  api.measureDimensions = (/** @type {any} */ shapes) => { const b = boundingBox(docShapes('measureDimensions', shapes)); return b ? [b.maxX - b.minX, b.maxY - b.minY] : [0, 0] }
  /** 外接する長方形の中心 [x, y] */
  api.measureCenter = (/** @type {any} */ shapes) => { const b = flipBox(boundingBox(docShapes('measureCenter', shapes))); return b ? [(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2] : null }
  /** 重心 [x, y]。閉じた図形があれば面積、なければ線の長さ、それもなければ点の位置で重みを付ける */
  api.measureCenterOfMass = (/** @type {any} */ shapes) => { const c = centerOfMass(docShapes('measureCenterOfMass', shapes)); return c && flipPt(c) }
  /** 閉じた図形の面積の合計（mm²）。線・点・点字・記号は 0 */
  api.measureArea = (/** @type {any} */ shapes) => totalArea(docShapes('measureArea', shapes))
  /** 線の長さの合計（mm）。閉じた図形は周の長さ。点・点字・記号は 0 */
  api.measureLength = (/** @type {any} */ shapes) => totalLength(docShapes('measureLength', shapes))
  /** すべてを囲むいちばん小さい円 { center: [x, y], radius }（JSCAD の measureBoundingSphere にあたる） */
  api.measureBoundingCircle = (/** @type {any} */ shapes) => { const c = boundingCircle(docShapes('measureBoundingCircle', shapes)); return c && c.center ? { ...c, center: flipPt(c.center) } : c }
  /**
   * 点の数：印刷・書き出しと同じように点にしたときの点 { count, S, M, L, aux, front, back, dots: [{ x, y, size, side }] }。
   * 出力先（profile）の格子に合わせ、近すぎる点をまとめ、点字・記号の余白（clear）の点を消した後の数。
   * opts: merge（近すぎる点をまとめる。既定 true）、snap（格子に合わせる。既定 true）
   */
  api.measureDots = (/** @type {any} */ shapes, /** @type {any} */ opts = {}) => {
    shapesOf('measureDots', shapes)
    const { doc } = assemble({ page: ctx.page, profile: ctx.profile, minDist: ctx.minDist, title: null, duplex: ctx.duplex }, [shapes])
    const all = documentDots(doc, { merge: opts.merge !== false, snap: opts.snap !== false, aux: true })
    const printed = all.filter(d => d.size !== 'A')
    return {
      count: printed.length,
      S: printed.filter(d => d.size === 'S').length,
      M: printed.filter(d => d.size === 'M').length,
      L: printed.filter(d => d.size === 'L').length,
      aux: all.length - printed.length,
      front: printed.filter(d => d.side !== 'back').length,
      back: printed.filter(d => d.side === 'back').length,
      dots: printed.map(d => ({ x: d.x, y: flipY(d.y), size: d.size, side: d.side }))
    }
  }
  /** 外接する長方形（measureBoundingBox の別の形）{ x, y, w, h, minX, minY, maxX, maxY, cx, cy } */
  api.bounds = (/** @type {any} */ shapes) => { const b = boxOf('bounds', shapes); if (!b) return null; return { x: b.minX, y: b.minY, w: b.maxX - b.minX, h: b.maxY - b.minY, minX: b.minX, minY: b.minY, maxX: b.maxX, maxY: b.maxY, cx: (b.minX + b.maxX) / 2, cy: (b.minY + b.maxY) / 2 } }

  // ============ まとめる・出力する ============
  /** レイヤ。opts: side 'back'（裏面）、visible、locked、color、page（複数ページの .edl のページ番号）、clip（打つ範囲。分図） */
  api.layer = (/** @type {any} */ name, /** @type {any} */ shapes, /** @type {any} */ opts = {}) => { flat('layer', shapes); return { $: 'layer', name: String(name), items: shapes, opts } }
  /**
   * グループ。opts.kind 'set'（散在。既定）か 'region'（領域）。
   * 領域の opts.area：範囲にする図形（shapes の中の 1 つ）か、点の並び。省くと、全体を囲む長方形。opts.auto：範囲の中の図形も自動で含める
   */
  api.group = (/** @type {any} */ name, /** @type {any} */ shapes, /** @type {any} */ opts = {}) => {
    flat('group', shapes)
    const kind = opts.kind || (opts.area !== undefined || opts.auto ? 'region' : 'set')
    if (kind !== 'set' && kind !== 'region') fail('group', "種類は 'set'（散在）か 'region'（領域）にしてください。同じ表現をまとめるには styleGroup を使います")
    return { $: 'group', name: String(name), items: shapes, opts: { ...opts, kind } }
  }
  // ---- グラフ（棒・折れ線・散布図・円）。図形をまとめたグループを返す。グループに入力（chart）を残す
  // data：{ 名前: 値 } か [[名前, 値, 値…], …]（系列が複数のときは opts.series に系列の名前）。散布図は [[x, y], …] か { 系列の名前: [[x, y], …] }
  // グラフの info の位置を、スクリプトの座標に
  const infoToScript = (/** @type {any} */ i) => {
    if (i.axis) i.axis = { x: i.axis.x, y: flipY(i.axis.y) }
    if (i.origin) i.origin = flipPt(i.origin)
    if (i.center) i.center = flipPt(i.center)
    if (i.volume) i.volume = { ...i.volume, axisY: flipY(i.volume.axisY), top: flipY(i.volume.top) }
    return i
  }
  /** @param {string} fn @param {string} type @param {any} data @param {Record<string, any>} [opts] */
  const chartOf = (fn, type, data, opts = {}) => {
    if (opts === null || typeof opts !== 'object' || Array.isArray(opts)) fail(fn, 'オプションは { box, title, guide, … } で指定してください')
    let categories; let series
    if (type === 'scatter') {
      if (Array.isArray(data)) series = [{ name: (opts.series && opts.series[0]) || undefined, values: data }]
      else if (data && typeof data === 'object') series = Object.entries(data).map(([name, values]) => ({ name, values }))
      else fail(fn, '散布図のデータは [[x, y], …] か { 系列の名前: [[x, y], …] } にしてください')
    } else if (type !== 'function') {
      const rows = Array.isArray(data) ? data : (data && typeof data === 'object' ? Object.entries(data) : null)
      if (!rows || !rows.length) fail(fn, 'データは { 名前: 値 } か [[名前, 値, …], …] にしてください')
      if (!rows.every(r => Array.isArray(r) && r.length >= 2)) fail(fn, 'データの各行は [名前, 値, …] にしてください')
      categories = rows.map(r => String(r[0]))
      const m = Math.max(...rows.map(r => r.length)) - 1
      series = Array.from({ length: m }, (_, j) => ({ name: opts.series && opts.series[j] !== undefined ? String(opts.series[j]) : undefined, values: rows.map(r => r[j + 1]) }))
    }
    let box = opts.box
    if (box === undefined) { const a = docArea(); const top = docCell(1, 3)[1]; box = { x: a.x, y: top, w: a.w, h: a.y + a.h - top } } // 保存形式の座標
    else {
      if (Array.isArray(box) && box.length === 4) box = { x: box[0], y: box[1], w: box[2], h: box[3] }
      if (!box || ['x', 'y', 'w', 'h'].some(k => typeof box[k] !== 'number')) fail(fn, 'box は { x, y, w, h } か [x, y, w, h]（mm。x, y は左下の角）で指定してください')
      box = { x: box.x, y: flipY(box.y + box.h), w: box.w, h: box.h } // 左下の角 → 保存形式の左上の角
    }
    if (opts.guide !== undefined && !GUIDES[opts.guide]) fail(fn, `guide は ${Object.keys(GUIDES).join('・')} のどれかにしてください`)
    if (opts.guide === 'back' && !ctx.duplex) fail(fn, "凹線方眼（guide: 'back'）は裏から打つので、裏点使用モードでだけ使えます。先に duplex() か paper('B5', { duplex: true }) を書いてください")
    /** @type {ChartSpec} */
    const spec = { type, box: { x: box.x, y: box.y, w: box.w, h: box.h }, ...(type === 'function' ? {} : { categories, series }) }
    for (const k of ['title', 'yLabel', 'xLabel', 'guide', 'labels']) if (opts[k] !== undefined) spec[k] = String(opts[k])
    if (opts.guide === undefined && ctx.duplex) spec.guide = defaultGuide(type, true) // 裏点使用モード：補助線は凹線（裏から打つ線）。棒は横、折れ線・散布図・関数は縦横
    for (const k of ['ticks', 'yMax', 'yMin', 'yStep', 'xMax', 'xMin', 'xStep', 'step']) if (opts[k] !== undefined) spec[k] = num(fn, opts[k], k)
    if (opts.arrows !== undefined) spec.arrows = !!opts.arrows
    if (opts.legend !== undefined) spec.legend = !!opts.legend
    if (opts.legendSpacing !== undefined) spec.legendSpacing = num(fn, opts.legendSpacing, 'legendSpacing')
    if (opts.volume !== undefined) { if (!Array.isArray(opts.volume)) fail(fn, 'volume は、項目ごとの出来高の配列にしてください'); spec.volume = opts.volume.map((/** @type {any} */ v) => num(fn, v, 'volume')) }
    if (opts.volumeLabel !== undefined) spec.volumeLabel = String(opts.volumeLabel)
    if (opts.volumeTicks !== undefined) spec.volumeTicks = num(fn, opts.volumeTicks, 'volumeTicks')
    if (opts.roles !== undefined) spec.lineRoles = opts.roles
    if (type === 'function') { if (typeof data === 'function') spec.fnImpl = data; else if (typeof data === 'string') spec.fn = data; else fail(fn, "関数は '2x + 1' のような式か、x => 2 * x + 1 のような関数にしてください") }
    /** @type {ReturnType<typeof buildChart>} */
    let r
    try { r = buildChart(spec) } catch (e) { fail(fn, e.message) }
    if (!opts.quiet) { // quiet：注意を表示しない（大きさを比べるために試しに作るとき）
      if (r.advice.level !== 'ok') ctx.log.push(`注意（${fn}）：${r.advice.text}`)
      for (const w of r.warnings) ctx.log.push(`注意（${fn}）：${w}`)
    }
    const shapes = r.shapes.map(o => made(fromDoc(o, ctx.page)))
    const backs = r.back.map(o => made(fromDoc(o, ctx.page)))
    const { fnImpl, ...saved } = spec // スクリプトの関数は保存できない（アプリでは作り直せない）
    const chart = JSON.parse(JSON.stringify({ ...saved, guide: r.spec.guide, sig: chartSignature([...r.shapes, ...r.back]) }))
    if (fnImpl) chart.scriptFunction = true
    const name = String(opts.name || spec.title || CHART_TYPES[type])
    const items = backs.length ? [shapes, api.layer(`${name}（凹線方眼・裏）`, backs, { side: 'back' })] : shapes
    return { $: 'group', name, items, opts: { kind: 'set', chart }, info: infoToScript(JSON.parse(JSON.stringify(r.info || {}))) } // info：軸の位置・目盛りの幅・項目の x（xs）など（スクリプトの座標）
  }
  api.barChart = (/** @type {any} */ data, /** @type {any} */ opts) => chartOf('barChart', 'bar', data, opts)
  api.lineChart = (/** @type {any} */ data, /** @type {any} */ opts) => chartOf('lineChart', 'line', data, opts)
  api.scatterChart = (/** @type {any} */ data, /** @type {any} */ opts) => chartOf('scatterChart', 'scatter', data, opts)
  api.pieChart = (/** @type {any} */ data, /** @type {any} */ opts) => chartOf('pieChart', 'pie', data, opts)
  /** 関数のグラフ：f は '2x + 1' のような式か、x => … の関数。opts：xMin・xMax・yMin・yMax・step・labels（'ends'・'all'）・arrows・guide など */
  api.functionChart = (/** @type {any} */ f, /** @type {any} */ opts) => chartOf('functionChart', 'function', f, opts)
  /** 格子点：範囲 box（{ x, y, w, h } か [x, y, w, h]。x, y は左下の角）に、間隔 step（mm。数か [横, 縦]）で小点を、左下の角から並べる */
  api.gridDots = (/** @type {any} */ box, /** @type {any} */ step, /** @type {any} */ opts = {}) => {
    const b = Array.isArray(box) ? { x: box[0], y: box[1], w: box[2], h: box[3] } : box
    if (!b || ['x', 'y', 'w', 'h'].some(k => typeof b[k] !== 'number' || !Number.isFinite(b[k])) || b.w < 0 || b.h < 0) fail('gridDots', '範囲は { x, y, w, h } か [x, y, w, h]（mm）で指定してください')
    let sx, sy
    if (Array.isArray(step)) {
      if (step.length !== 2) fail('gridDots', '間隔の配列は [横, 縦] の 2 つにしてください')
      sx = pos('gridDots', step[0], '間隔'); sy = pos('gridDots', step[1], '間隔')
    } else {
      sx = sy = pos('gridDots', step, '間隔')
    }
    const nx = Math.floor(b.w / sx + 1e-9); const ny = Math.floor(b.h / sy + 1e-9)
    if ((nx + 1) * (ny + 1) > 20000) fail('gridDots', '点が多すぎます。間隔を広げてください')
    const size = dotName('gridDots', opts.dot !== undefined ? opts.dot : 'S')
    const pts = []
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) pts.push([b.x + i * sx, b.y + j * sy, size])
    return made({ type: 'dots', points: pts, style: { ...defaultStyle(), dot: size } })
  }
  /** 表現のグループ：表現が match と同じ図形すべて。target は 'fill'・'stroke'・'marker'・'braille' */
  api.styleGroup = (/** @type {any} */ name, /** @type {any} */ target, /** @type {any} */ match = {}, /** @type {any} */ opts = {}) => {
    if (!['fill', 'stroke', 'marker', 'braille'].includes(target)) fail('styleGroup', "対象は 'fill'・'stroke'・'marker'・'braille' のどれかにしてください")
    /** @type {Record<string, any>} */
    const m = { ...match }
    if (m.dot !== undefined) m.dot = dotName('styleGroup', m.dot)
    const g = { $: 'styleGroup', name: String(name), rule: { target, match: m }, hidden: !!opts.hidden }
    ctx.out.push(g)
    return g
  }
  /** 図形を図に加える（main の戻り値にしてもよい） */
  api.draw = (/** @type {any[]} */ ...shapes) => { flat('draw', shapes); ctx.out.push(shapes); return shapes.length === 1 ? shapes[0] : shapes }

  // ============ 計算 ============
  api.PI = Math.PI
  api.dotsToMm = (/** @type {any} */ n) => num('dotsToMm', n, 'ドット') * DOT_MM
  api.mmToDots = (/** @type {any} */ mm) => num('mmToDots', mm, 'mm') / DOT_MM
  api.rad = (/** @type {any} */ d) => d * Math.PI / 180
  api.deg = (/** @type {any} */ r) => r * 180 / Math.PI
  // 名前で分かる別名（dotsToMm・mmToDots と同じ形）
  api.degToRad = api.rad
  api.radToDeg = api.deg
  api.sind = (/** @type {any} */ d) => Math.sin(d * Math.PI / 180)
  api.cosd = (/** @type {any} */ d) => Math.cos(d * Math.PI / 180)
  api.tand = (/** @type {any} */ d) => Math.tan(d * Math.PI / 180)
  /** 中心 origin から、角度 deg（右が 0、反時計回り）の向きに r 離れた点 */
  api.polar = (/** @type {any} */ r, /** @type {any} */ deg, origin = [0, 0]) => [origin[0] + r * Math.cos(deg * Math.PI / 180), origin[1] + r * Math.sin(deg * Math.PI / 180)]
  api.lerp = (/** @type {any} */ a, /** @type {any} */ b, /** @type {any} */ t) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t
  api.dist = (/** @type {any} */ p, /** @type {any} */ q) => Math.hypot(q[0] - p[0], q[1] - p[1])
  /** range(n)：0～n-1。range(a, b)：a～b-1。range(a, b, step) */
  api.range = (/** @type {any} */ a, /** @type {any} */ b, step = 1) => {
    if (b === undefined) { b = a; a = 0 }
    if (!step) fail('range', '刻みは 0 以外にしてください')
    const n = Math.max(0, Math.ceil((b - a) / step))
    if (n > 1e6) fail('range', `数が多すぎます（${n} 個）`)
    return Array.from({ length: n }, (_, i) => a + i * step)
  }
  /** 種（seed）で決まる乱数。戻り値の関数を呼ぶたびに 0 以上 1 未満の数を返す（同じ種なら毎回同じ並び） */
  api.random = (seed = 1) => rng(seed)
  api.inch = (/** @type {any} */ v) => v * 25.4
  /** エーデルの目盛り（ドット）を mm に。edel(ux, uy) → [x, y] */
  api.edel = (/** @type {any} */ ux, /** @type {any} */ uy) => [ux * EDL_UNIT_X, flipY(uy * EDL_UNIT_Y)] // エーデルの目盛りは用紙の左上から下向き
  /** mm の点をエーデルの目盛りに（edel の逆）。mmToEdel(x, y) か mmToEdel([x, y]) → [ux, uy]（丸めない） */
  api.mmToEdel = (/** @type {any[]} */ ...a) => { const [[p]] = points('mmToEdel', a, 1); return [p[0] / EDL_UNIT_X, flipY(p[1]) / EDL_UNIT_Y] }
  api.EDEL_X = EDL_UNIT_X
  api.EDEL_Y = EDL_UNIT_Y

  // ============ 確かめる ============
  const say = (/** @type {any[]} */ ...a) => { if (ctx.log.length < LIMITS.log) ctx.log.push(a.map(v => typeof v === 'string' ? v : preview(v)).join(' ')); else if (ctx.log.length === LIMITS.log) ctx.log.push('（出力が多いので、ここまでにします）') }
  api.print = say
  api.console = Object.freeze({ log: say, info: say, warn: say, error: say, debug: say })
  api.assert = (/** @type {any} */ cond, msg = '') => { if (!cond) throw new ScriptError(`assert：条件が成り立ちません${msg ? `（${msg}）` : ''}`) }
  return api
}

/** @returns {ScriptContext} */
function newContext () {
  return { page: { paper: 'EB5', width: PAPERS.EB5.w, height: PAPERS.EB5.h }, title: null, profile: 'esa721', minDist: null, style: defaultStyle(), out: [], log: [], made: 0 }
}

// ---- パラメータ（JSCAD の getParameterDefinitions と同じ形）
const PARAM_TYPES = new Set(['int', 'float', 'number', 'slider', 'text', 'checkbox', 'choice', 'group'])

/**
 * スクリプトで使える名前と、オプションに書ける値の一覧（エディタの補完に使う。VS Code の拡張機能 vscode/ など）。
 * 戻り値: { names: 関数・定数の名前, papers, dots, lines, arrows, arrowHeads, markers, patterns, roles, fillRoles, profiles, paramTypes }
 */
export function scriptVocabulary () {
  const api = createApi(newContext())
  return {
    names: Object.keys(api),
    papers: Object.keys(PAPER_NAMES).filter(k => paperAvailable(PAPER_NAMES[k])),
    dots: ['S', 'M', 'L', 'A'],
    lines: [...LINE_NAMES],
    arrows: [...ARROW_NAMES],
    arrowHeads: [...ARROW_HEAD_NAMES],
    markers: [...api.MARKERS],
    patterns: [...api.PATTERNS],
    roles: [...api.ROLES],
    fillRoles: [...FILL_ROLE_IDS],
    profiles: Object.keys(PROFILES).filter(profileAvailable),
    paramTypes: [...PARAM_TYPES]
  }
}
export function normalizeParameters (/** @type {any} */ defs) {
  if (defs == null) return []
  if (!Array.isArray(defs)) throw new ScriptError('getParameterDefinitions は配列を返してください。')
  return defs.map((d, i) => {
    if (!d || typeof d !== 'object' || typeof d.name !== 'string' || !d.name) throw new ScriptError(`パラメータの ${i + 1} 番目に name がありません。`)
    const type = d.type || (typeof d.initial === 'boolean' ? 'checkbox' : typeof d.initial === 'string' ? 'text' : 'float')
    if (!PARAM_TYPES.has(type)) throw new ScriptError(`パラメータ「${d.name}」の type「${type}」は使えません（${[...PARAM_TYPES].join('、')}）。`)
    /** @type {Record<string, any>} */
    const p = { name: d.name, type, caption: String(d.caption != null ? d.caption : d.name) }
    if (type === 'choice') {
      if (!Array.isArray(d.values) || !d.values.length) throw new ScriptError(`パラメータ「${d.name}」（choice）には values が必要です。`)
      p.values = d.values.slice(); p.captions = (Array.isArray(d.captions) ? d.captions : d.values).map(String)
      p.initial = d.initial !== undefined ? d.initial : p.values[0]
    } else if (type === 'checkbox') p.initial = !!(d.initial !== undefined ? d.initial : d.checked)
    else if (type === 'text') p.initial = String(d.initial != null ? d.initial : '')
    else if (type !== 'group') {
      for (const k of ['min', 'max', 'step']) if (typeof d[k] === 'number') p[k] = d[k]
      p.initial = typeof d.initial === 'number' ? d.initial : (p.min != null ? p.min : 0)
    }
    return p
  })
}
/** 与えられた値を、定義の型に合わせる（文字列で来てもよい）。足りないものは初期値 */
export function parameterValues (/** @type {any} */ defs, /** @type {any} */ given = {}) {
  /** @type {Record<string, any>} */
  const out = {}
  for (const d of defs) {
    if (d.type === 'group') continue
    let v = given && Object.hasOwn(given, d.name) ? given[d.name] : undefined
    if (v === undefined) { out[d.name] = d.initial; continue }
    if (d.type === 'checkbox') v = v === true || v === 'true' || v === '1' || v === 1
    else if (d.type === 'text') v = String(v)
    else if (d.type === 'choice') { const i = d.values.findIndex((/** @type {any} */ x) => x === v || String(x) === String(v)); v = i >= 0 ? d.values[i] : d.initial } else {
      v = typeof v === 'number' ? v : parseFloat(v)
      if (!Number.isFinite(v)) v = d.initial
      if (d.type === 'int') v = Math.round(v)
      if (d.min != null) v = Math.max(d.min, v)
      if (d.max != null) v = Math.min(d.max, v)
    }
    out[d.name] = v
  }
  return out
}

// ---- 出力を文書にまとめる
/** @param {Pick<ScriptContext, 'page' | 'profile' | 'minDist' | 'title' | 'duplex' | 'cellLayout'>} ctx @param {any} items */
function assemble (ctx, items) {
  const doc = newDocument(ctx.page.paper)
  doc.page = { ...ctx.page }
  if (ctx.duplex) doc.page.duplex = true
  doc.profile = ctx.profile
  if (ctx.title != null) doc.meta = { ...doc.meta, title: ctx.title }
  if (ctx.minDist != null) doc.settings = { ...doc.settings, minDist: ctx.minDist }
  if (ctx.cellLayout === 'double') doc.settings = { ...doc.settings, cellLayout: 'double', braille: { ...(doc.settings && doc.settings.braille), linePitch: +(39 * EDL_UNIT_Y).toFixed(4) } }
  doc.layers = []
  const layers = new Map(); const idOf = new Map(); const byId = new Map()
  /** @type {{ desc: any, ids: string[], box: BBox | null }[]} */
  const groups = []
  /** @type {any[]} */
  const rules = []
  let n = 0; let nl = 0
  const layerOf = (/** @type {any} */ name, /** @type {any} */ opts = {}) => {
    const side = opts.side === 'back' ? 'back' : 'front'
    if (side === 'back' && !ctx.duplex) {
      throw new ScriptError(`layer「${name}」：裏の面（side: 'back'）は、裏点使用モードでだけ使えます。duplex() か paper('B5', { duplex: true }) を書いてください。`)
    }
    if (opts.page !== undefined && !(Number.isInteger(opts.page) && opts.page >= 1)) {
      throw new ScriptError(`layer「${name}」：page は 1 以上の整数にしてください（${preview(opts.page)}）。`)
    }
    const page = opts.page !== undefined ? opts.page : 1
    const key = `${name}\0${page}\0${side}`
    let l = layers.get(key)
    if (!l) {
      l = { ...newLayer(name, layers.size), id: 'SL' + (++nl) }
      layers.set(key, l); doc.layers.push(l)
    }
    if (side === 'back') l.side = 'back'
    if (opts.visible === false) l.visible = false
    if (opts.locked) l.locked = true
    if (typeof opts.color === 'string') l.color = opts.color
    if (opts.page !== undefined) l.page = opts.page
    if (opts.clip !== undefined) { // 打つ範囲（分図）：{ x, y, w, h } か [x, y, w, h]
      const c = Array.isArray(opts.clip) ? { x: opts.clip[0], y: opts.clip[1], w: opts.clip[2], h: opts.clip[3] } : opts.clip
      if (!c || ['x', 'y', 'w', 'h'].some(k => typeof c[k] !== 'number' || !isFinite(c[k])) || c.w < 0 || c.h < 0) throw new ScriptError(`layer「${name}」：clip は { x, y, w, h } か [x, y, w, h]（mm）にしてください。`)
      l.clip = { x: c.x, y: ctx.page.height - c.y - c.h, w: c.w, h: c.h } // 左下の角 → 保存形式の左上の角
    }
    return l
  }
  const emit = (/** @type {any} */ v, /** @type {any} */ layer, /** @type {{ desc: any, ids: string[], box: BBox | null }[]} */ stack) => {
    if (v == null || v === false) return
    if (Array.isArray(v)) { for (const x of v) emit(x, layer, stack); return }
    if (v.$ === 'layer') { emit(v.items, layerOf(v.name, v.opts), stack); return }
    if (v.$ === 'group') { const g = { desc: v, ids: [], box: null }; groups.push(g); emit(v.items, layer, [...stack, g]); return }
    if (v.$ === 'styleGroup') { if (!rules.includes(v)) rules.push(v); return }
    if (!isShape(v)) throw new ScriptError(`図形ではないものが出力されました（${preview(v)}）。main の戻り値や draw() には、図形を作る関数の戻り値を渡してください。`)
    // 同じ図形（同じ値）を 2 回以上渡しても、図には 1 つだけ入れる。グループには、すでに図に入れた図形を渡せる（メンバーになるだけ）
    if (idOf.has(v)) { const id = idOf.get(v); for (const g of stack) { if (!g.ids.includes(id)) { g.ids.push(id); g.box = unionBox(g.box, bboxOf(byId.get(id), doc)) } } return }
    if (++n > LIMITS.objects) throw new ScriptError(`図形が多すぎます（上限 ${LIMITS.objects} 個）。`)
    const o = JSON.parse(JSON.stringify(docShapeOf(v, ctx.page))) // スクリプトの座標 → 保存形式の座標
    o.id = 's' + n
    if (o.type !== 'braille') o.style = { ...defaultStyle(), ...(o.style || {}) }
    else o.style = { ...defaultStyle(), ...(o.style || {}) }
    ;(layer || layerOf('レイヤ 1')).objects.push(o)
    idOf.set(v, o.id); byId.set(o.id, o)
    for (const g of stack) { g.ids.push(o.id); g.box = unionBox(g.box, bboxOf(o, doc)) }
  }
  emit(items, null, [])
  if (!doc.layers.length) layerOf('レイヤ 1')
  doc.activeLayer = doc.layers[0].id
  let ng = 0
  doc.groups = []
  for (const g of groups) {
    const { name, opts } = g.desc
    /** @type {Group} */
    const out = { id: 'sg' + (++ng), name, kind: opts.kind, members: g.ids }
    if (opts.kind === 'region') {
      if (isShape(opts.area)) {
        const id = idOf.get(opts.area)
        if (!id) throw new ScriptError(`group「${name}」：area の図形が図の中にありません（shapes に入れた図形そのものを指定してください）。`)
        out.area = { object: id }
      } else if (Array.isArray(opts.area)) {
        if (opts.area.length < 3 || !opts.area.every(isPoint)) throw new ScriptError(`group「${name}」：area の点の並びは 3 点以上の [[x, y], ...] にしてください。`)
        out.area = { points: opts.area.map((/** @type {any} */ p) => [p[0], ctx.page.height - p[1]]) }
      } else if (g.box) out.area = { points: [[g.box.minX, g.box.minY], [g.box.maxX, g.box.minY], [g.box.maxX, g.box.maxY], [g.box.minX, g.box.maxY]] }
      out.auto = !!opts.auto
    }
    if (opts.hidden) out.hidden = true
    if (opts.chart && typeof opts.chart === 'object') out.chart = JSON.parse(JSON.stringify(opts.chart)) // グラフの入力（アプリで作り直すため）
    doc.groups.push(out)
  }
  for (const r of rules) doc.groups.push({ id: 'sg' + (++ng), name: r.name, kind: 'style', rule: r.rule, ...(r.hidden ? { hidden: true } : {}) })
  return { doc, objects: n }
}

// スクリプトから隠す名前（ブラウザ・Node の大域の物。ワーカー側でも消すが、念のため見えなくする）
const SHADOWED = ['window', 'self', 'globalThis', 'global', 'document', 'process', 'require', 'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'importScripts', 'indexedDB', 'caches', 'localStorage', 'sessionStorage', 'navigator', 'postMessage', 'Worker', 'SharedWorker', 'BroadcastChannel', 'Function']

/** 構文の誤りの行を探す（エンジンが行を教えてくれないときのため）：先頭から何行目まで入れると同じ誤りになるか */
function syntaxErrorLine (/** @type {string} */ source, /** @type {string} */ message, /** @type {(src: string) => Function} */ compile) {
  const lines = source.split('\n')
  if (lines.length > 3000) return null
  for (let k = 1; k <= lines.length; k++) {
    try { compile(lines.slice(0, k).join('\n')) } catch (e) { if (e && e.message === message) return k }
  }
  return null
}

/** 実行時の誤りが、スクリプトの何行目で起きたか（スタックから。分からなければ null） */
function runtimeErrorLine (/** @type {any} */ e, /** @type {number} */ total) {
  const st = String((e && e.stack) || '')
  const m = /<anonymous>:(\d+):\d+/.exec(st) || /> Function:(\d+):\d+/.exec(st) || /Function code:(\d+)/.exec(st)
  if (!m) return null
  const line = +m[1] - 2 // new Function の先頭 2 行ぶん
  return line >= 1 && line <= total ? line : null
}

/**
 * スクリプトを実行して文書を作る。
 * opts: { params: 与えるパラメータの値, name: 題名の既定 }
 * 戻り値: { document, log, parameters（定義）, values（使った値）, objects }
 * 誤りは ScriptError（line に行）を投げる。
 */
export function runScript (/** @type {any} */ source, /** @type {any} */ opts = {}) {
  if (typeof source !== 'string') throw new ScriptError('スクリプトは文字列で渡してください。')
  source = source.replace(/^﻿/, '').replace(/\r\n?/g, '\n')
  const ctx = newContext()
  if (opts.name) ctx.title = opts.name
  const api = createApi(ctx)
  const names = Object.keys(api)
  /** @type {{ exports: any }} */
  const module = { exports: {} }
  const tail = '\n;return { main: typeof main === "function" ? main : undefined, getParameterDefinitions: typeof getParameterDefinitions === "function" ? getParameterDefinitions : undefined }'
  const compile = (/** @type {string} */ src) => new Function(...names, ...SHADOWED, 'module', 'exports', '"use strict"; ' + src + tail) // eslint-disable-line no-new-func
  const total = source.split('\n').length
  let fn
  try { fn = compile(source) } catch (e) {
    // 閉じていない括弧：閉じる括弧を足すと通るなら、それが足りない
    for (const close of ['}', ')', ']', '}}', '})', ')}', ']}', '])', '}}}']) {
      try { compile(source + '\n' + close) } catch (e2) { continue }
      throw new ScriptError(`書き方の誤り（構文エラー）：括弧が閉じていません（最後に「${close}」が足りません）。開いた括弧と閉じた括弧の数を確かめてください。`, null)
    }
    const line = (typeof e.lineNumber === 'number' && e.lineNumber > 2 ? e.lineNumber - 2 : null) || syntaxErrorLine(source, e.message, compile)
    throw new ScriptError(`書き方の誤り（構文エラー）：${e.message}`, line && line <= total ? line : null)
  }
  const wrap = (/** @type {any} */ e) => {
    if (e instanceof ScriptError) { if (!e.line) e.line = runtimeErrorLine(e, total); return e }
    const msg = e instanceof RangeError && /call stack/i.test(e.message) ? '関数の呼び出しが深すぎます（自分自身を呼び続けていませんか）' : (e && e.message) || String(e)
    return new ScriptError(`実行中の誤り：${e && e.name && e.name !== 'Error' ? e.name + '：' : ''}${msg}`, runtimeErrorLine(e, total))
  }
  /** @type {any[]} */
  let parameters = []
  /** @type {Record<string, any>} */
  let values = {}
  let ret
  try {
    const defs = fn(...names.map(n => /** @type {Record<string, any>} */ (api)[n]), ...SHADOWED.map(() => undefined), module, module.exports)
    const main = defs.main || (typeof module.exports === 'function' ? module.exports : module.exports.main)
    const getDefs = defs.getParameterDefinitions || module.exports.getParameterDefinitions
    if (getDefs) parameters = normalizeParameters(getDefs())
    values = parameterValues(parameters, opts.params || {})
    if (main) {
      ret = main(values)
      if (ret && typeof ret.then === 'function') throw new ScriptError('main は図形（の配列）をそのまま返してください（async・Promise は使えません）。')
    }
  } catch (e) { throw wrap(e) }
  const { doc, objects } = assemble(ctx, [ctx.out, ret])
  doc.script = { language: SCRIPT_LANGUAGE, source, params: values }
  return { document: doc, log: ctx.log, parameters, values, objects }
}
