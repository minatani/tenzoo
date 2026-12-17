// @ts-check
// 図（tenzoo の文書）を、同じ図を作る tenzoo スクリプト（.tzs）にする。
// 図形は、できるだけ図形の関数（line、rect、circle、braille など）で書く。関数で書いて同じ図形にならないもの
// （手描きの線、エーデルから読んだ図形、拡張の項目を持つ図形など）は shape({ ... }) でデータのまま書く。
// どちらで書いたかは、実際に関数を呼んで、元の図形と同じになるかで決める。
import { defaultStyle, defaultFill, LAYER_COLORS } from '../model.js'
import { PAPERS, paperDefaultSize } from '../profiles.js'
import { DEFAULT_BRAILLE_METRICS } from '../braille.js'
import { EDL_UNIT_Y } from '../io/edl.js'
import { ROLES, applyRole, FILL_ROLES, applyFillRole } from '../roles.js'
import { createApi, SCRIPT_LANGUAGE, toScriptShape } from './api.js'
/** @import { TzDocument, Shape, LooseShape, Group } from '../../types/tenzoo.js' */

// 数は丸めずに、そのまま（最短の表記で）書く。わずかな誤差でも、点の格子のちょうど境目にある点（例：drawArea().cx は
// B5 で 239.5 目盛り）が隣の格子に移ってしまうため。計算で出た数は 82.72330000000001 のように長くなることがある
/** @param {any} v */
const r4 = v => Object.is(v, -0) ? 0 : v
/** @param {number} v */
const num = v => String(r4(v))
/** @param {any} s */
const str = s => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029') + "'"
const IDENT = /^[A-Za-z_$][\w$]*$/

/** 値を JavaScript の式にする（数は丸める） @param {any} v @returns {string} */
function lit (v) {
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'number') return Number.isFinite(v) ? num(v) : 'null'
  if (typeof v === 'string') return str(v)
  if (typeof v === 'boolean') return String(v)
  if (Array.isArray(v)) return '[' + v.map(lit).join(', ') + ']'
  const parts = Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => `${IDENT.test(k) ? k : str(k)}: ${lit(x)}`)
  return parts.length ? `{ ${parts.join(', ')} }` : '{}'
}
// 点の並び。長いときは折り返す
/** @param {any[][]} pts @param {string} indent */
function pointsLit (pts, indent) {
  const items = pts.map(p => '[' + p.map(v => typeof v === 'number' ? num(v) : lit(v)).join(', ') + ']')
  const one = '[' + items.join(', ') + ']'
  if (one.length <= 100) return one
  /** @type {string[]} */
  const lines = []
  for (let i = 0; i < items.length; i += 6) lines.push(indent + '  ' + items.slice(i, i + 6).join(', '))
  return '[\n' + lines.join(',\n') + '\n' + indent + ']'
}

// ---- 比べる：関数で作った図形が、元の図形と同じか
const DEF = defaultStyle()
/** @param {any} st @param {boolean} isBraille */
function normStyle (st, isBraille) {
  /** @type {Record<string, any>} */
  const s = { ...DEF, ...(st || {}) }
  if (!s.clear) delete s.clear
  if (s.fill) s.fill = { ...defaultFill(), ...s.fill }
  else s.fill = null
  if (isBraille) return s.clear ? { clear: s.clear } : {}
  return s
}
/** @param {any} o */
function norm (o) {
  const c = JSON.parse(JSON.stringify(o))
  delete c.id
  c.style = normStyle(c.style, c.type === 'braille')
  if (c.type === 'braille') { if (!c.text) delete c.text; if (c.text) delete c.cells; if (!c.dot) c.dot = 'M' }
  if (c.type === 'marker' && !c.style.clear) delete c.style.clear
  return c
}
/** @param {any} a @param {any} b @returns {boolean} */
function same (a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a === b
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]))
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a).filter(k => a[k] !== undefined); const kb = Object.keys(b).filter(k => b[k] !== undefined)
    return ka.length === kb.length && ka.every(k => same(a[k], b[k]))
  }
  return a === b
}

// 面の角度は、保存形式（画面の向き＝時計回り）とスクリプト（反時計回り）で符号が逆
/** @param {string} k @param {any} v */
const scriptFillValue = (k, v) => k === 'angle' ? (v ? -v : 0) : v

// ---- 表現のオプション（既定と違うものだけ）
/** @param {any} st */
function styleOpts (st) {
  /** @type {Record<string, any>} */
  const s = { ...DEF, ...(st || {}) }
  /** @type {Record<string, any>} */
  const o = {}
  // 用途スタイルの図形は role を書き、用途から決まる値と違うものだけを足す
  /** @type {Record<string, any>} */
  let base = DEF
  if (s.role && ROLES[s.role]) {
    o.role = s.role
    if (s.tighten === false) o.tighten = false
    base = applyRole({ ...DEF, ...(s.tighten === false ? { tighten: false } : {}) }, s.role)
  }
  if (s.dot !== base.dot) o.dot = s.dot
  if (s.spacing !== base.spacing) o.spacing = s.spacing
  for (const k of ['spacingDiagonal', 'spacingCurve']) if (s[k] !== undefined && s[k] !== base[k]) o[k] = s[k]
  if ((s.line || 'solid') !== (base.line || 'solid')) o.line = s.line
  if (s.arrow && s.arrow !== 'none') o.arrow = s.arrow
  if (s.arrowHead && s.arrowHead !== 'narrow') o.arrowHead = s.arrowHead
  if (s.stroke === false) o.stroke = false
  if (s.width !== undefined && s.width !== base.width) o.width = s.width
  if (s.lineWidth !== undefined) o.lineWidth = s.lineWidth
  if (s.height !== undefined) o.height = s.height
  if (s.clear) o.clear = s.clear
  if (s.fill) {
    /** @type {Record<string, any>} */
    const f = { ...defaultFill(), ...s.fill }
    if (f.role && FILL_ROLES[f.role]) { // 面の用途：role と、用途から決まる値と違うものだけ
      /** @type {Record<string, any>} */
      const d = applyFillRole(defaultFill(), f.role)
      const keys = ['pattern', 'spacing', 'dot', 'angle', 'pitch', 'inset', 'height'].filter(k => f[k] !== d[k])
      o.fill = keys.length ? { role: f.role, ...Object.fromEntries(keys.map(k => [k, scriptFillValue(k, f[k])])) } : f.role
    } else {
      /** @type {Record<string, any>} */
      const d = defaultFill()
      const keys = ['pattern', 'spacing', 'dot', 'angle', 'pitch', 'inset', 'height'].filter(k => f[k] !== d[k] || k === 'pattern')
      o.fill = keys.length === 1 ? f.pattern : Object.fromEntries(keys.map(k => [k, scriptFillValue(k, f[k])]))
    }
  }
  return o
}
// スクリプトの座標の図形の rot（ラジアン、反時計回り）→ rotate オプション（度）。rotate(30) のように短く書けて、
// 関数がまったく同じ rot に戻す値があれば、それを使う
const deg = (/** @type {number} */ rad) => {
  const d = rad * 180 / Math.PI
  for (let k = 0; k <= 9; k++) { const f = 10 ** k; const x = Math.round(d * f) / f; if (x * Math.PI / 180 === rad) return x }
  return d
}

// 図形（スクリプトの座標に直したもの）を、関数の呼び出し [名前, 引数...] にする（候補。同じになるかは呼んで確かめる）
/** @param {LooseShape} o @returns {any[] | null} */
function callOf (o) {
  /** @type {Record<string, any>} */
  const st = o.style || {}
  const so = styleOpts(st)
  /** @param {any[]} args @param {Record<string, any>} [extra] */
  const withOpts = (args, extra = {}) => { const opts = { ...extra, ...so }; return Object.keys(opts).length ? [...args, opts] : args }
  const P = (/** @type {number[][]} */ pts) => pts.map(p => [p[0], p[1]])
  if (o.tag === 'readingArrow') return ['readingArrow'] // 読む向きの矢印（形・位置は用紙で決まる）
  // 直角マーク・角度マーク：角と、2 本の線の上の点から作り直す（寸法は標準と違うときだけ）
  if (o.mark && o.mark.corner && Array.isArray(o.mark.toward) && (o.type === 'path' || o.type === 'arc')) {
    const m = o.mark; const right = m.type === 'right'
    const dims = right ? { ...(m.gap !== 5 ? { gap: m.gap } : {}), ...(m.length !== 15 ? { length: m.length } : {}) } : { ...(m.gap !== 5 ? { gap: m.gap } : {}), ...(m.radius !== 20 ? { radius: m.radius } : {}) }
    /** @type {Record<string, any>} */
    const opts = { ...dims, ...so }
    if (opts.role === 'outline2') delete opts.role // 直角・角度マークは、もともと第2輪郭線
    return [right ? 'rightAngle' : 'angleMark', m.corner, m.toward[0], m.toward[1], ...(Object.keys(opts).length ? [opts] : [])]
  }
  switch (o.type) {
    case 'path':
      if (!o.closed && o.points.length === 2) return ['line', ...withOpts([o.points[0][0], o.points[0][1], o.points[1][0], o.points[1][1]])]
      if (o.closed && o.points.length >= 3) return ['polygon', ...withOpts([{ $points: P(o.points) }])]
      if (!o.closed && o.points.length >= 2) return ['polyline', ...withOpts([{ $points: P(o.points) }])]
      return null
    case 'curve': return o.points.length >= 2 ? ['curve', ...withOpts([{ $points: P(o.points) }], o.closed ? { closed: true } : {})] : null
    case 'arc': return ['arc', ...withOpts([P(o.points)[0], P(o.points)[1], P(o.points)[2]])]
    case 'rect': return ['rect', ...withOpts([o.x, o.y, o.w, o.h], o.rot ? { rotate: deg(o.rot) } : {})]
    case 'ellipse':
      if (o.rx === o.ry && !o.rot) return ['circle', ...withOpts([o.cx, o.cy, o.rx])]
      return ['ellipse', ...withOpts([o.cx, o.cy, o.rx, o.ry], o.rot ? { rotate: deg(o.rot) } : {})]
    case 'table': return ['table', ...withOpts([o.x, o.y, o.w, o.h, o.rows, o.cols])]
    case 'dots': {
      const size = (st.dot || 'M')
      const hgt = +st.height > 0 ? { height: +st.height } : null
      if (o.points.length === 1 && !hgt) { const p = o.points[0]; return ['dot', p[0], p[1], p[2] || size] }
      const pts = o.points.map(p => (p[2] && p[2] !== size) ? [p[0], p[1], p[2]] : [p[0], p[1]])
      const opts = { ...(size !== 'M' ? { dot: size } : {}), ...(hgt || {}) }
      return ['dots', { $points: pts }, ...(Object.keys(opts).length ? [opts] : [])]
    }
    case 'braille': {
      /** @type {Record<string, any>} */
      const opts = {}
      if (o.dot && o.dot !== 'M') opts.dot = o.dot
      if (o.metrics && o.metrics.scale) opts.size = o.metrics.scale === 1.3 ? 'L' : o.metrics.scale === 1.7 ? '2L' : o.metrics.scale
      if (o.metrics && opts.size === 'L' && o.dot === 'M') delete opts.dot
      if (o.metrics && opts.size === '2L' && o.dot === 'L') delete opts.dot
      if (st.clear) opts.clear = st.clear
      if (o.checkSpacing === false) opts.checkSpacing = false
      const tail = Object.keys(opts).length ? [opts] : []
      if (o.text) return ['braille', o.text, o.x, o.y, ...tail]
      if (Array.isArray(o.cells)) return ['brailleRaw', o.cells.map(c => String.fromCharCode(0x2800 + (c & 63))).join(''), o.x, o.y, ...tail]
      return null
    }
    case 'marker': {
      if (Array.isArray(o.pts) || !o.shape) return null
      /** @type {Record<string, any>} */
      const opts = {}
      if ((st.dot || 'L') !== 'L') opts.dot = st.dot
      if (o.scale) opts.scale = o.scale
      if (st.clear) opts.clear = st.clear
      if (+st.height > 0) opts.height = +st.height
      return ['marker', o.shape, o.x, o.y, ...(Object.keys(opts).length ? [opts] : [])]
    }
    default: return null
  }
}

// 呼び出しの引数を、実際の値に（$points を外す）
/** @param {any[]} args */
const realArgs = args => args.map(a => a && a.$points ? a.$points : a)
// 引数を丸めた値に（書き出す式と同じ値で確かめるため）
/** @param {any} v @returns {any} */
const rounded = v => typeof v === 'number' ? r4(v) : Array.isArray(v) ? v.map(rounded) : (v && typeof v === 'object') ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, rounded(x)])) : v

/** @param {any[]} call @param {string} indent */
function exprOf (call, indent) {
  const [fn, ...args] = call
  return `${fn}(${args.map(a => a && a.$points ? pointsLit(a.$points, indent) : lit(a)).join(', ')})`
}
/** @param {any} o @param {string} indent */
function shapeExpr (o, indent) {
  const c = JSON.parse(JSON.stringify(o))
  delete c.id
  const parts = Object.entries(c).map(([k, v]) => `${IDENT.test(k) ? k : str(k)}: ${k === 'points' && Array.isArray(v) ? pointsLit(v, indent + '  ') : lit(v)}`)
  return `shape({ ${parts.join(', ')} })`
}

/**
 * 図を、同じ図を作るスクリプトにする。
 * opts: { from: 元のファイルの名前（説明の行に書く） }
 * 戻り値: { source, stats: { objects, functions, raw, notes: [スクリプトでは表せないものの説明] } }
 * @param {TzDocument} doc
 * @param {{ from?: string }} [opts]
 */
export function documentToScript (doc, opts = {}) {
  const ctx = { page: { ...doc.page }, title: null, profile: 'esa721', minDist: null, duplex: !!doc.page.duplex, style: defaultStyle(), out: [], log: [], made: 0 }
  const api = createApi(ctx)
  /** @type {string[]} */
  const notes = []
  let functions = 0; let raw = 0
  /** @type {string[]} */
  const L = []
  const fromSafe = opts.from ? String(opts.from).replace(/[\r\n\u2028\u2029]+/g, ' ') : ''
  L.push(`// tenzoo スクリプト（${SCRIPT_LANGUAGE}）。${fromSafe ? `「${fromSafe}」から` : ''}tenzoo が書き出しました。`)
  L.push('// 図形をそのまま再現します。関数で表せない図形は shape({ ... }) で、データのまま書いています。')
  L.push('// 仕様と関数の一覧：docs/tenzoo-script.md')
  L.push('')
  // 用紙
  const pg = doc.page || {}
  /** @type {string | undefined} */
  const stdKey = /** @type {Record<string, string>} */ ({ EB5: 'B5', EA4: 'A4', B5: 'INK-B5', B5L: 'INK-B5L', A4: 'INK-A4', A4L: 'INK-A4L', A3: 'INK-A3', SB5: 'SWELL-B5', SB4: 'SWELL-B4', SA4: 'SWELL-A4', SA3: 'SWELL-A3', TDT2: 'THERMO-DT2', T3D: 'PRINT-3D' })[pg.paper]
  const std = stdKey && PAPERS[pg.paper]
  const dup = pg.duplex ? ', duplex: true' : '' // 裏点使用モード
  if (std && pg.orientation === 'landscape' && Math.abs(std.w - pg.height) < 1e-6 && Math.abs(std.h - pg.width) < 1e-6) L.push(`paper(${str(stdKey)}, { orientation: 'landscape'${pg.topTo === 'right' ? ", topTo: 'right'" : ''}${dup} })`)
  else if (std && std.adjustable) L.push(Math.abs(paperDefaultSize(pg.paper).w - pg.width) < 1e-6 && Math.abs(paperDefaultSize(pg.paper).h - pg.height) < 1e-6 ? `paper(${str(stdKey)})` : `paper(${str(stdKey)}, { width: ${num(pg.width)}, height: ${num(pg.height)} })`)
  else if (std && Math.abs(std.w - pg.width) < 1e-6 && Math.abs(std.h - pg.height) < 1e-6) L.push(`paper(${str(stdKey)}${pg.duplex ? ', { duplex: true }' : ''})`)
  else { L.push(`paper(${num(pg.width)}, ${num(pg.height)})`); if (pg.duplex) L.push('duplex()') }
  if (doc.meta && doc.meta.title) L.push(`title(${str(doc.meta.title)})`)
  if (doc.profile && doc.profile !== 'esa721' && !(doc.profile === 'swell' && std && std.swell) && !(doc.profile === 'thermo' && std && std.thermo)) L.push(`profile(${str(doc.profile)})`)
  if (doc.settings && doc.settings.minDist != null) L.push(`minDistance(${num(doc.settings.minDist)})`)
  const dbl = doc.settings && doc.settings.cellLayout === 'double'
  if (dbl) L.push("cellLayout('double')")
  const bm = /** @type {Record<string, number | undefined> | undefined} */ (doc.settings && doc.settings.braille)
  /** @type {Record<string, number>} */
  const expect = { ...DEFAULT_BRAILLE_METRICS, ...(dbl ? { linePitch: +(39 * EDL_UNIT_Y).toFixed(4) } : {}) }
  if (bm && Object.keys(expect).some(k => Math.abs((bm[k] || 0) - expect[k]) > 1e-9)) notes.push('点字の寸法の設定（図全体）は、スクリプトでは表せないので既定の寸法になります。')
  const nImg = doc.layers.filter(l => l.role === 'underlay').reduce((n, l) => n + (l.images || []).length, 0)
  if (nImg) notes.push(`下絵レイヤの画像（なぞるための画像）${nImg} 枚は、スクリプトには入りません。`)

  // グループから参照される図形には、変数の名前を付ける
  const groups = (doc.groups || [])
  const allIds = new Set(doc.layers.flatMap(l => l.objects.map(o => o.id)))
  /** @type {Set<string>} */
  const refs = new Set()
  for (const g of groups) {
    if (g.kind === 'style') continue
    for (const id of g.members || []) if (allIds.has(id)) refs.add(id)
    if (g.area && g.area.object && allIds.has(g.area.object)) refs.add(g.area.object)
  }
  /** @type {Map<string, string>} */
  const varOf = new Map()
  let nv = 0
  for (const l of doc.layers) for (const o of l.objects) if (refs.has(o.id)) varOf.set(o.id, `s${++nv}`)

  /** @param {Shape} od @param {string} indent */
  const exprFor = (od, indent) => {
    const o = toScriptShape(od, doc.page) // スクリプトの座標（左下が原点、y は上）に直してから書く
    const call = callOf(o)
    if (call) {
      try {
        const made = /** @type {Record<string, any>} */ (api)[call[0]](...rounded(realArgs(call.slice(1))))
        if (made && same(norm(made), norm(rounded(o)))) { functions++; return exprOf(call, indent) }
      } catch (e) { /* 関数では表せない → データのまま */ }
    }
    raw++
    return shapeExpr(rounded(o), indent)
  }

  /** @type {string[]} */
  const body = []
  /** @type {string[]} */
  const decls = []
  for (const l of doc.layers) for (const o of l.objects) if (varOf.has(o.id)) decls.push(`  const ${varOf.get(o.id)} = ${exprFor(o, '  ')}`)
  doc.layers.filter(l => l.role !== 'underlay').forEach((l, i) => { // 下絵レイヤはスクリプトに入れない
    const items = l.objects.map(o => varOf.has(o.id) ? varOf.get(o.id) : exprFor(o, '      '))
    /** @type {Record<string, any>} */
    const lo = {}
    if (l.side === 'back') lo.side = 'back'
    if (l.visible === false) lo.visible = false
    if (l.locked) lo.locked = true
    if (l.color && l.color !== LAYER_COLORS[i % LAYER_COLORS.length]) lo.color = l.color
    if (l.page) lo.page = l.page
    if (l.clip) lo.clip = { x: l.clip.x, y: r4(doc.page.height - l.clip.y - l.clip.h), w: l.clip.w, h: l.clip.h } // 左下の角
    const optStr = Object.keys(lo).length ? `, ${lit(lo)}` : ''
    if (!items.length) body.push(`    layer(${str(l.name)}, []${optStr})`)
    else body.push(`    layer(${str(l.name)}, [\n${items.map(e => '      ' + e).join(',\n')}\n    ]${optStr})`)
  })
  for (const g of groups) {
    if (g.kind === 'style') continue
    const members = (g.members || []).filter(id => varOf.has(id)).map(id => varOf.get(id))
    /** @type {string[]} */
    const parts = []
    if (g.kind === 'region') {
      if (g.area && g.area.object && varOf.has(g.area.object)) parts.push(`area: ${varOf.get(g.area.object)}`)
      else if (g.area && g.area.points) parts.push(`area: ${pointsLit(g.area.points.map(p => [p[0], r4(doc.page.height - p[1])]), '    ')}`)
      else parts.push("kind: 'region'")
      if (g.auto) parts.push('auto: true')
    }
    if (g.hidden) parts.push('hidden: true')
    if (g.chart) parts.push(`chart: ${lit(g.chart)}`) // グラフの入力（アプリの「グラフを編集」で使う）
    body.push(`    group(${str(g.name)}, [${members.join(', ')}]${parts.length ? `, { ${parts.join(', ')} }` : ''})`)
  }
  const styleGroups = groups.filter(g => g.kind === 'style')

  L.push('')
  L.push('function main () {')
  for (const g of styleGroups) L.push(`  styleGroup(${str(g.name)}, ${str(/** @type {NonNullable<Group['rule']>} */ (g.rule).target)}, ${lit(/** @type {NonNullable<Group['rule']>} */ (g.rule).match || {})}${g.hidden ? ', { hidden: true }' : ''})`)
  if (decls.length) { L.push('  // グループで使う図形'); L.push(...decls) }
  L.push('  return [')
  L.push(body.join(',\n'))
  L.push('  ]')
  L.push('}')
  if (notes.length) { L.splice(3, 0, ...notes.map(n => '// 注意：' + n)) }
  const objects = doc.layers.reduce((n, l) => n + l.objects.length, 0)
  return { source: L.join('\n') + '\n', stats: { objects, functions, raw, notes } }
}
