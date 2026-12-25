// @ts-check
// 図形のグループ：いくつかの図形を、ひとまとまり（一体）として扱う。
// 種類（kind）は 3 つ。何をまとめるかで扱い方が違うので区別する。
//   set     散在：同じ表現で図全体に散らばるもの（地図の道・線路など）。図形を名指しで集める。
//           クリックすると全体が選ばれ、表現の一括変更・表示の切り替えに向く
//   region  領域：特定の範囲にまとまるもの（池・公園・建物など）。範囲（area）を持つ。
//           範囲は、輪郭になる図形（area.object）か、点の列（area.points）。auto なら、範囲の中に入った図形も自動でメンバーになる。
//           クリックすると全体が選ばれ、動かすと範囲もいっしょに動く
//   style   表現：同じ種類の表現すべて（粗い大点の面、2点おきの破線など）。メンバーは規則（rule）で決まり、図形を描き足すと自動で入る。
//           表現を一括で置き換えるのに使う（置き換えると規則も新しい表現に変わる）。クリックしても全体は選ばない（分類なので）
// 保存形式は docs/tenzoo-format.md の「グループ」。
import { bboxOf, newId, MARKERS } from './model.js'
import { PATTERNS } from './patterns.js'
import { ROLES, applyRole, clearRole, FILL_ROLES, applyFillRole, clearFillRole } from './roles.js'
/** @import { TzDocument, Layer, Shape, LooseShape, Group, Point, Style } from '../types/tenzoo.js' */
/** @typedef {NonNullable<Group['rule']>} GroupRule 表現のグループの規則 */
/** @typedef {Record<string, any>} Expression 図形のある表現の値（項目 → 値） */

/** @type {Record<string, { label: string, help: string }>} */
export const GROUP_KINDS = {
  set: { label: '散在', help: '同じ表現で図全体に散らばるもの（例：道、線路）。選んだ図形をまとめます。' },
  region: { label: '領域', help: '特定の範囲にまとまるもの（例：池、公園）。範囲を持ち、範囲の中の図形をまとめます。' },
  style: { label: '表現', help: '同じ種類の表現すべて（例：粗い大点の面）。表現が同じ図形は、あとから描いたものも自動で入ります。' }
}

// 表現の種類（規則の対象）と、比べる項目
/** @type {Record<string, { label: string, keys: Record<string, string> }>} */
export const RULE_TARGETS = {
  fill: { label: '面', keys: { role: '面の用途', pattern: '面の表現（パターン）', dot: '面の点の大きさ', spacing: '面の間隔' } },
  stroke: { label: '線', keys: { role: '線の用途', dot: '線の点の大きさ', line: '線の種類', spacing: '線の点の間隔' } },
  marker: { label: '記号', keys: { shape: '記号の形', dot: '記号の点の大きさ' } },
  braille: { label: '点字', keys: { dot: '点字の点の大きさ' } }
}

/** @param {unknown} a @param {unknown} b */
const near = (a, b) => typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-6 : a === b

/**
 * 図形のある表現の値（target ごと）。その表現を持たなければ null
 * @param {LooseShape} o
 * @param {string} target
 * @returns {Expression | null}
 */
export function expressionOf (o, target) {
  const st = o.style || {}
  if (target === 'fill') return st.fill ? { ...(st.fill.role ? { role: st.fill.role } : {}), pattern: st.fill.pattern, dot: st.fill.dot, spacing: st.fill.spacing } : null
  if (target === 'stroke') {
    if (o.type === 'marker' || o.type === 'braille' || o.type === 'dots' || o.type === 'mask' || st.stroke === false) return null
    return { ...(st.role ? { role: st.role } : {}), dot: st.dot, line: st.line || 'solid', spacing: st.spacing }
  }
  if (target === 'marker') return o.type === 'marker' ? { shape: o.shape, dot: st.dot } : null
  if (target === 'braille') return o.type === 'braille' ? { dot: o.dot || 'M' } : null
  return null
}

/**
 * 図形が持つ表現の種類の一覧（規則を作るときの候補）
 * @param {LooseShape} o
 */
export function targetsOf (o) { return Object.keys(RULE_TARGETS).filter(t => expressionOf(o, t)) }

/**
 * 図形 o の表現から規則を作る。keys: 比べる項目（省略ですべて）
 * @param {LooseShape} o
 * @param {string} target
 * @param {string[] | null} [keys]
 * @returns {GroupRule | null}
 */
export function ruleFrom (o, target, keys) {
  const e = expressionOf(o, target)
  if (!e) return null
  /** @type {Expression} */
  const match = {}
  for (const k of keys || Object.keys(RULE_TARGETS[target].keys)) if (e[k] !== undefined) match[k] = e[k]
  return { target, match }
}

/** @param {LooseShape} o @param {GroupRule | null | undefined} rule */
export function matchesRule (o, rule) {
  if (!rule) return false
  const e = expressionOf(o, rule.target)
  return !!e && Object.entries(rule.match || {}).every(([k, v]) => near(e[k], v))
}

/**
 * 図形 o の表現 target を values で置き換えたもの
 * @param {LooseShape} o
 * @param {string} target
 * @param {Expression} values
 * @returns {LooseShape}
 */
export function withExpression (o, target, values, roles = ROLES) {
  const n = structuredClone(o)
  if (target === 'fill') {
    if (n.style && n.style.fill) {
      const { role, ...rest } = values
      if (role) n.style.fill = applyFillRole(n.style.fill, role)
      else {
        const changed = Object.entries(rest).some(([k, v]) => !near(/** @type {Record<string, unknown>} */ (/** @type {Style} */ (n.style).fill)[k], v))
        n.style.fill = { ...n.style.fill, ...rest }
        if (changed || role === '') n.style.fill = clearFillRole(n.style.fill)
      }
    }
  } else if (target === 'stroke') {
    // 用途を選んだら用途の値に。用途なし（''）か、点の大きさ・間隔・種類を手で変えたら用途を外す
    const { role, ...rest } = values
    if (role) n.style = applyRole(n.style || {}, role, roles)
    else {
      const changed = Object.entries(rest).some(([k, v]) => !near(/** @type {Record<string, unknown>} */ (n.style || {})[k], v))
      n.style = { ...n.style, ...rest }
      if (changed || role === '') n.style = clearRole(n.style)
    }
  } else if (target === 'marker') {
    if (values.shape !== undefined) n.shape = values.shape
    if (values.dot !== undefined) n.style = { ...n.style, dot: values.dot }
  } else if (target === 'braille') {
    if (values.dot !== undefined) n.dot = values.dot
  }
  return n
}

// ---- 範囲（領域グループ）
/** @param {Point} p @param {Point[]} poly */
function pointInPolygon (p, poly) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]; const [xj, yj] = poly[j]
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** @param {TzDocument} doc @param {string} id @returns {{ layer: Layer, object: Shape } | null} */
function findObj (doc, id) {
  for (const l of doc.layers) { const o = l.objects.find(o => o.id === id); if (o) return { layer: l, object: o } }
  return null
}

/**
 * 領域グループの範囲（点の列、mm）。範囲の図形が消えたときなどは null
 * @param {TzDocument} doc
 * @param {Group} g
 * @returns {Point[] | null}
 */
export function regionPolygon (doc, g) {
  if (g.kind !== 'region' || !g.area) return null
  if (g.area.points && g.area.points.length >= 3) return g.area.points
  if (g.area.object) {
    const f = findObj(doc, g.area.object)
    if (!f) return null
    const o = /** @type {LooseShape} */ (f.object)
    if (o.type === 'rect') {
      const { x, y, w, h } = o; const r = o.rot || 0; const cx = x + w / 2; const cy = y + h / 2
      return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([px, py]) => [cx + (px - cx) * Math.cos(r) - (py - cy) * Math.sin(r), cy + (px - cx) * Math.sin(r) + (py - cy) * Math.cos(r)])
    }
    if (o.type === 'ellipse') {
      const r = o.rot || 0
      return Array.from({ length: 48 }, (_, i) => { const t = 2 * Math.PI * i / 48; const px = o.rx * Math.cos(t); const py = o.ry * Math.sin(t); return [o.cx + px * Math.cos(r) - py * Math.sin(r), o.cy + px * Math.sin(r) + py * Math.cos(r)] })
    }
    if (o.points && o.points.length >= 3) return o.points.map((/** @type {Point} */ q) => [q[0], q[1]])
    const b = bboxOf(o, doc)
    return b ? [[b.minX, b.minY], [b.maxX, b.minY], [b.maxX, b.maxY], [b.minX, b.maxY]] : null
  }
  return null
}

/**
 * 図形が範囲の中にあるか（外接する長方形の 4 隅と中心がすべて中、少しの余裕あり）
 * @param {TzDocument} doc
 * @param {Shape} o
 * @param {Point[] | null} poly
 */
export function insideRegion (doc, o, poly) {
  const b = bboxOf(o, doc)
  if (!b || !poly) return false
  const ex = Math.min(0.3, Math.max(0, (b.maxX - b.minX) / 2))
  const ey = Math.min(0.3, Math.max(0, (b.maxY - b.minY) / 2))
  const pts = [[b.minX + ex, b.minY + ey], [b.maxX - ex, b.minY + ey], [b.maxX - ex, b.maxY - ey], [b.minX + ex, b.maxY - ey], [(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2]]
  return pts.every(p => pointInPolygon(p, poly))
}

/**
 * グループのメンバー: [{ layer, object }]（文書の順）
 * @param {TzDocument} doc
 * @param {Group} g
 */
export function groupMembers (doc, g) {
  /** @type {{ layer: Layer, object: Shape }[]} */
  const out = []
  if (g.kind === 'style') {
    for (const l of doc.layers) for (const o of l.objects) if (matchesRule(o, g.rule)) out.push({ layer: l, object: o })
    return out
  }
  const ids = new Set(g.members || [])
  /** @type {number | null} */
  let regionPage = null
  if (g.kind === 'region' && g.area && g.area.object) {
    ids.add(g.area.object)
    const f = findObj(doc, g.area.object)
    if (f) regionPage = f.layer.page || 1
  }
  const poly = g.kind === 'region' && g.auto ? regionPolygon(doc, g) : null
  for (const l of doc.layers) {
    const samePage = regionPage == null || (l.page || 1) === regionPage
    for (const o of l.objects) if (ids.has(o.id) || (poly && samePage && insideRegion(doc, o, poly))) out.push({ layer: l, object: o })
  }
  return out
}
/** @param {TzDocument} doc @param {Group} g */
export const memberIds = (doc, g) => groupMembers(doc, g).map(m => m.object.id)

/**
 * 図形が属するグループ（kinds の種類だけ）
 * @param {TzDocument} doc
 * @param {string} id
 * @returns {Group[]}
 */
export function groupsOf (doc, id, kinds = ['set', 'region', 'style']) {
  return (doc.groups || []).filter(g => kinds.includes(g.kind) && memberIds(doc, g).includes(id))
}

/** クリックで「一体として」選ぶグループ（散在・領域のうち最初のもの） */
/** @param {TzDocument} doc @param {string} id */
export const unitGroupOf = (doc, id) => groupsOf(doc, id, ['set', 'region'])[0] || null

/**
 * 隠したグループのメンバーの id（表示・書き出し・検査から除く）
 * @param {TzDocument} doc
 */
export function hiddenIds (doc) {
  /** @type {Set<string>} */
  const s = new Set()
  for (const g of doc.groups || []) if (g.hidden) for (const id of memberIds(doc, g)) s.add(id)
  return s
}

/**
 * グループを作る
 * @param {Group['kind']} kind
 * @param {string} name
 * @param {{ members?: Iterable<string>, area?: Group['area'], auto?: boolean, rule?: GroupRule }} [opts]
 */
export function makeGroup (kind, name, opts = {}) {
  /** @type {Group} */
  const g = { id: newId('g'), name, kind }
  if (kind === 'set') g.members = [...(opts.members || [])]
  if (kind === 'region') { g.members = [...(opts.members || [])]; g.area = opts.area || null; g.auto = !!opts.auto }
  if (kind === 'style') g.rule = opts.rule
  return g
}

/**
 * 読み込んだ文書のグループを整える（形の悪いものは捨てる）
 * @param {any} groups 読み込んだもの（ここで確かめる）
 * @returns {Group[]}
 */
export function normalizeGroups (groups) {
  if (!Array.isArray(groups)) return []
  return groups.filter((/** @type {any} */ g) => g && GROUP_KINDS[g.kind] && (g.kind !== 'style' || (g.rule && RULE_TARGETS[g.rule.target]))).map((/** @type {any} */ g) => ({
    ...g,
    id: g.id || newId('g'),
    name: g.name || GROUP_KINDS[g.kind].label,
    ...(g.kind !== 'style' ? { members: Array.isArray(g.members) ? g.members : [] } : {})
  }))
}

/**
 * 文の説明（読み上げ・一覧用）
 * @param {TzDocument} doc
 * @param {Group} g
 */
export function describeGroup (doc, g) {
  const n = groupMembers(doc, g).length
  let s = `${GROUP_KINDS[g.kind].label}のグループ「${g.name}」、図形 ${n} 個`
  if (g.kind === 'region') s += g.auto ? '（範囲の中の図形を自動で含む）' : ''
  if (g.kind === 'style') s += `（${describeRule(g.rule)}）`
  if (g.hidden) s += '、隠している'
  return s
}

/** @type {Record<string, string>} */
const DOT_LABEL = { L: '大', M: '中', S: '小', A: '補' }
/** @type {Record<string, string>} */
export const LINE_LABEL = { solid: '実線', dash2: '破線（2点おき）', dash3: '破線（3点おき）', dash4: '破線（4点おき）', dashed: '破線', dotted: '点線', double: '二重線' }
/**
 * 表現の値を、ことばにする
 * @param {string} k
 * @param {any} val
 */
export function valueLabel (k, val) {
  if (k === 'dot') return DOT_LABEL[val] || val
  if (k === 'pattern') return (PATTERNS[val] || {}).label || val
  if (k === 'line') return LINE_LABEL[val] || val
  if (k === 'shape') return (MARKERS[val] || {}).label || val
  if (k === 'spacing') return `${val} mm`
  if (k === 'role') return (ROLES[val] || FILL_ROLES[val] || {}).label || '自由'
  return String(val)
}

/** @param {GroupRule | null | undefined} rule */
export function describeRule (rule) {
  if (!rule) return ''
  const t = RULE_TARGETS[rule.target]
  const m = rule.match || {}
  const v = Object.entries(m).map(([k, val]) => `${t.keys[k] || k}「${valueLabel(k, val)}」`)
  return `${t.label}：${v.join('、') || 'すべて'}`
}
