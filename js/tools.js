// 道具（マウス・ペン・タッチの操作）
import {
  state, commit, notify, addObject, replaceObject, selectedObjects, transformSelection, selectedRegionAreas, setRegionAreas, shownLayer, matchesFilter
} from './store.js'
import { unitGroupOf, memberIds, hiddenIds, describeGroup } from './groups.js'
import {
  canvas, toDoc, toScreen, requestRender, overlay, zoomTo, selectionScreenBox, handles, currentDots,
  strokePath, drawDots, bumpVersion, RULER
} from './view.js'
import { snapToGuides, guideNear, addGuide, roundGuide, describeGuide } from './viewcalc.js'
import { hitTest, outlineOf, maskFromGrid, defaultStyle, activeLayer, transformObject } from './model.js'
import { simplify, mTranslate, mScale, mRotate, dist } from './geometry.js'
import { objectDots } from './raster.js'
import { eraserRadius as sizeOfEraser } from './eraser.js'
import { snapToGrid, getProfile, printArea, isLandscape, cellLineUnits } from './profiles.js'
import { EDL_UNIT_X, EDL_UNIT_Y } from './io/edl.js'
import { typeName, describeObject, describeAt } from './a11y.js'
import { DOT_MM, mmToDots, applyRole, roleTable } from './roles.js'
import { findCorner, cornerMarkObject, angleBetween } from './marks.js'
import { FULL } from './edition.js'
import { KB_STEP_DEFAULT, moveBy, crossedObjects, crossesOwnStroke, strokeShape, nextStep, coordText } from './kbdraw.js'

let ui = null // app.js から渡される UI の関数（点字の入力ダイアログなど）
export function initTools (uiApi) { ui = uiApi; bindPointer() }

export const TOOL_HINTS = {
  select: 'クリックで選択、ドラッグで移動。何もない所からドラッグして囲むと、囲みに入った図形をすべて選ぶ。四隅で拡大縮小、上の丸で回転。Shift で追加選択。',
  dot: 'クリックで点を打ちます。ドラッグで連続して打てます。矢印キー＋スペースでも打てます。',
  line: 'ドラッグで直線。Shift で 15° ごと。',
  polyline: 'クリックで頂点を追加。ダブルクリックか Enter で終了、始点をクリックで閉じた図形に。',
  curve: 'クリックで通る点を追加。ダブルクリックか Enter で終了、始点をクリックで閉じます。',
  freehand: 'ドラッグで自由に描きます。始点の近くで離すと閉じた図形になります。' + (FULL ? 'キーボードでは h j k l y u b n（テンキー・矢印も）で動かし、i で描き始め、Esc で描き終えます。p で位置、s で 1 回に動く長さを変えます。' : ''), // キーボードの手描きは FULL のときだけ（持ち主が明示的に決めるまで）
  rect: 'ドラッグで四角形。Shift で正方形。',
  ellipse: 'ドラッグで楕円。Shift で正円。',
  fillrect: 'ドラッグした四角の範囲を、選んだ面の表現で塗ります。',
  fillellipse: 'ドラッグした楕円の範囲を塗ります。',
  filllasso: '囲むようにドラッグした範囲を塗ります。',
  fillpoly: 'クリックで範囲の頂点を置き、ダブルクリックか Enter で塗ります。',
  bucket: '線で囲まれた所をクリックすると、その内側を塗ります。',
  polygon: '中心から頂点へドラッグすると正多角形を描きます。角の数は図形のパネルで変えられます。',
  table: 'ドラッグした長方形を、行と列に等分した枠線（表・方眼）を描きます。交点には必ず点が来ます。',
  marker: 'クリックした所に記号（星・十字・地点など）を置きます。図形のパネルで「直角マーク」「角度マーク」にすると、2 本の線が交わる角の内側をクリックして印を置けます。',
  arc: '始点・終点・ふくらみの位置の順に3回クリックすると円弧になります。',
  braille: '点字を置きたい場所をクリックします。既存の点字をクリックすると編集します。',
  eraser: 'ドラッグで点を消します（図形は点に変換してから消します）。',
  pan: 'ドラッグで表示を動かします。ピンチ・ホイールで拡大縮小。'
}

const tol = () => 6 / state.view.zoom // 当たり判定の幅（画面で 6px）

function snapPt (p) {
  // すでにある点に吸着（エーデルの「点の右下からその点の位置を指定」の代わり）
  if (state.snapDots) {
    const lim = Math.max(1.5, 10 / state.view.zoom)
    let best = null; let bd = lim
    for (const d of currentDots()) { const e = Math.hypot(d.x - p[0], d.y - p[1]); if (e < bd) { bd = e; best = d } }
    if (best) return [best.x, best.y]
  }
  let q = p
  if (state.snapGrid) {
    const g = state.gridSize
    q = [Math.round(p[0] / g) * g, Math.round(p[1] / g) * g]
  }
  // ガイドに吸着（x・y それぞれ。画面で 8 ピクセル以内）。方眼より優先
  if (state.snapGuides !== false && state.showGuides !== false && state.guides && state.guides.length) {
    const s = snapToGuides(p, state.guides, 8 / state.view.zoom)
    q = [s.x != null ? s.x : q[0], s.y != null ? s.y : q[1]]
  }
  return q
}
function angleSnap (a, b) {
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0])
  const st = Math.PI / 12
  const s = Math.round(ang / st) * st
  const L = dist(a, b)
  return [a[0] + L * Math.cos(s), a[1] + L * Math.sin(s)]
}

// 長さを 1 ドット（0.3454mm）ごとにそろえる（設定）
const snapLen = v => state.snapLength ? Math.round(v / DOT_MM) * DOT_MM : v
function lengthSnap (a, b) {
  if (!state.snapLength) return b
  const L = dist(a, b)
  if (L < 1e-9) return b
  const k = snapLen(L) / L
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
}

// ---- 長さ・角度の表示（描いている間・動かしている間）
const r1 = v => Math.round(v * 10) / 10
/** 長さを「30 ドット（10.4 mm）」のように。単位の設定がドットならドットを先に */
export function lengthText (mm) {
  const d = `${r1(mmToDots(mm))} ドット`; const m = `${r1(mm)} mm`
  return state.unit === 'dot' ? `${d}（${m}）` : `${m}（${d}）`
}
/** a から b への向き：右が 0°、反時計回り（画面の上が 90°） */
export function angleOf (a, b) {
  let d = r1(Math.atan2(-(b[1] - a[1]), b[0] - a[0]) * 180 / Math.PI)
  if (d <= -180) d += 360
  return d
}
function measureOf (o) {
  if (o.type === 'rect' || o.type === 'table') return `幅 ${lengthText(o.w)}・高さ ${lengthText(o.h)}`
  if (o.type === 'ellipse') return Math.abs(o.rx - o.ry) < 1e-9 ? `直径 ${lengthText(o.rx * 2)}` : `幅 ${lengthText(o.rx * 2)}・高さ ${lengthText(o.ry * 2)}`
  if (o.type === 'arc') return `弦 ${lengthText(dist(o.points[0], o.points[1]))}`
  const pts = o.points || []
  if (o.type === 'path' && state.tool === 'polygon' && pts.length > 2) {
    const c = [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length]
    return `半径 ${lengthText(dist(c, pts[0]))}・角度 ${angleOf(c, pts[0])}°`
  }
  if ((o.type === 'path' || o.type === 'curve') && pts.length >= 2) {
    const a = pts[pts.length - 2]; const b = pts[pts.length - 1]
    return `長さ ${lengthText(dist(a, b))}・角度 ${angleOf(a, b)}°`
  }
  return ''
}
// 画面に、ポインタの近くに寸法を出す
function drawMeasure (c, text, at) {
  if (!text || !at) return
  const [sx, sy] = toScreen(at[0], at[1])
  c.font = '13px system-ui, sans-serif'
  const w = c.measureText(text).width + 12
  const x = Math.min(sx + 14, c.canvas.width / (window.devicePixelRatio || 1) - w - 4); const y = sy + 16
  c.fillStyle = 'rgba(255,255,255,.94)'; c.strokeStyle = '#1e3a8a'; c.lineWidth = 1
  c.fillRect(x, y, w, 22); c.strokeRect(x + 0.5, y + 0.5, w - 1, 21)
  c.fillStyle = '#111827'; c.textBaseline = 'middle'; c.fillText(text, x + 6, y + 11)
}
function showMeasure (text, at) {
  ui.measure(text || null)
  return c => drawMeasure(c, text, at)
}

// 新しい図形のスタイル
function drawStyle () { return structuredClone(state.drawStyle) }
function fillShapeStyle () {
  return { ...structuredClone(state.drawStyle), stroke: state.fillOutline, fill: structuredClone(state.fillStyle) }
}

function findLayerOf (id) { return state.doc.layers.find(l => l.objects.some(o => o.id === id)) }
let lastGroupSaid = null
function announceGroup (g) {
  if (lastGroupSaid === g.id) return
  lastGroupSaid = g.id
  setTimeout(() => { if (lastGroupSaid === g.id) lastGroupSaid = null }, 4000)
  ui.announce(`${describeGroup(state.doc, g)}を選びました。1 つだけ選ぶときは Alt を押しながらクリック（キーボードでは Alt+Enter）。`)
}

function hitObject (p) {
  const hidden = hiddenIds(state.doc)
  const layers = [...state.doc.layers].reverse()
  // 作業中のレイヤを優先
  const act = activeLayer(state.doc)
  layers.sort((a, b) => (b === act) - (a === act))
  for (const l of layers) {
    if (!shownLayer(l) || l.locked) continue
    for (let i = l.objects.length - 1; i >= 0; i--) {
      const o = l.objects[i]
      if (!hidden.has(o.id) && (state.tool !== 'select' || matchesFilter(o)) && hitTest(o, p, tol(), state.doc)) return { layer: l, object: o }
    }
  }
  return null
}

// 点字のマス目（エーデルの片面タイプ定位置：1マス=15目盛り、1行=31目盛り、行 r の1の点は y = 8 + 31r）
export function snapCell (p) {
  const ux = EDL_UNIT_X; const uy = EDL_UNIT_Y
  const o = isLandscape(state.doc.page) ? printArea(state.doc.page) : { x: 0, y: 0 } // 横置きは、点を打てる範囲の左上から
  const L = cellLineUnits(state.doc.settings) // 1 行：片面 31、両面 39 ドット
  return [o.x + Math.round((p[0] - o.x) / (15 * ux)) * 15 * ux, o.y + Math.round((p[1] - o.y - 8 * uy) / (L * uy)) * L * uy + 8 * uy]
}
// 直角マーク・角度マーク：p の近くで 2 本の線が交わる角を探し、その角の内側に置く
function placeCornerMark (p) {
  const hidden = hiddenIds(state.doc)
  const objs = state.doc.layers.filter(shownLayer).flatMap(l => l.objects.filter(o => !hidden.has(o.id)))
  const c = findCorner(objs, p, Math.max(10, 30 / state.view.zoom)) // 印を置く辺り（角から 7mm ほど内側）をクリックしても見つかるように
  if (!c) { ui.toast('近くに、2 本の線が交わる角が見つかりません。角の内側の近くをクリックしてください。'); return }
  const cm = state.cornerMark || { length: 15, radius: 20, gap: 5 }
  const style = applyRole(defaultStyle(), 'outline2', roleTable(state.doc))
  const deg = Math.round(angleBetween(c.u, c.v))
  const right = state.markMode === 'right'
  const k = 10 // mm：線の上の点（向きを表す）を、角から 10mm の所に取る
  const r2 = v => Math.round(v * 1000) / 1000
  const corner = c.corner.map(r2)
  const p2 = [r2(corner[0] + c.u[0] * k), r2(corner[1] + c.u[1] * k)]; const q2 = [r2(corner[0] + c.v[0] * k), r2(corner[1] + c.v[1] * k)]
  const o = cornerMarkObject(right ? 'right' : 'angle', corner, p2, q2, right ? { gap: cm.gap, length: cm.length } : { gap: cm.gap, radius: cm.radius }, style)
  finishShape(o)
  const where = `x ${Math.round(c.corner[0] * 10) / 10} y ${Math.round(c.corner[1] * 10) / 10}`
  ui.announce(right
    ? `${where} の角に直角マークを置きました。${Math.abs(deg - 90) > 2 ? `この角は約 ${deg}° で、直角ではありません。` : ''}`
    : `${where} の角（約 ${deg}°）に角度マークを置きました。`, true)
}

function markerAt (p) {
  const style = { ...defaultStyle(), dot: state.markerDot || 'L', clear: state.markerClear != null ? state.markerClear : 3.5 }
  const m = /^tzk:(\d+)$/.exec(state.markerShape || '')
  if (m && state.tzk) { // エーデルの点図記号（.tzk）
    const sym = state.tzk.symbols[+m[1] - 1]
    return { type: 'marker', x: p[0], y: p[1], shape: 'custom', name: `${state.tzk.name} ${sym.index}`, pts: sym.pts.map(q => q.slice()), style }
  }
  return { type: 'marker', x: p[0], y: p[1], shape: state.markerShape || 'star', style }
}

// ---- 各道具の振る舞い
let drag = null // ドラッグ中の情報
let poly = null // 折れ線・曲線の描きかけ
let kbAnchor = null // キーボードで置いた始点（直線・四角・円など）

function preview (o, at) {
  // 描きかけの図形を点で見せる。長さ・角度も出す
  let label = null
  if (o.type !== 'dots' && o.type !== 'freehand') {
    const pts = o.points
    label = showMeasure(measureOf(o), at || (pts ? pts[pts.length - 1] : o.type === 'ellipse' ? [o.cx + o.rx, o.cy + o.ry] : [o.x + o.w, o.y + o.h]))
  }
  overlay.draw = (c) => {
    try {
      const dots = objectDots({ ...o, id: '_' }, state.doc)
      drawDots(c, dots)
      if (o.type !== 'dots') {
        const { paths, closed } = outlineOf(o)
        for (const p of paths) strokePath(c, p, closed, 'rgba(37,99,235,.5)', [4, 4])
      }
    } catch (e) { /* 描きかけの不完全な図形は無視 */ }
    if (label) label(c)
  }
  requestRender()
}

function finishShape (o) {
  overlay.draw = null
  ui.measure(null)
  const obj = addObject(o)
  if (obj) {
    // 円・正多角形の中心に補点（印刷しない目印）を置く（設定）
    if (state.auxCenter && (state.tool === 'ellipse' || state.tool === 'polygon') && (o.type === 'ellipse' || o.type === 'path')) {
      const c = o.type === 'ellipse' ? [o.cx, o.cy] : [o.points.reduce((a, q) => a + q[0], 0) / o.points.length, o.points.reduce((a, q) => a + q[1], 0) / o.points.length]
      addObject({ type: 'dots', points: [[c[0], c[1], 'A']], style: { ...defaultStyle(), dot: 'A' }, note: '中心' })
    }
    commit()
    if (ui.afterCreate) ui.afterCreate(obj)
    ui.announce(`${typeName(obj)}を追加しました。点 ${objectDots(obj, state.doc).length} 個。`)
  }
  requestRender()
}

function shapeFromDrag (tool, a, b, shift) {
  if (tool === 'line') {
    if (shift) b = angleSnap(a, b)
    return { type: 'path', closed: false, points: [a, lengthSnap(a, b)], style: drawStyle() }
  }
  if (tool === 'polygon' && shift) b = angleSnap(a, b)
  let w = snapLen(Math.abs(b[0] - a[0])); let h = snapLen(Math.abs(b[1] - a[1]))
  if (shift && tool !== 'polygon') { const s = Math.max(w, h); w = h = s }
  const x = b[0] < a[0] ? a[0] - w : a[0]; const y = b[1] < a[1] ? a[1] - h : a[1]
  const style = tool.startsWith('fill') ? fillShapeStyle() : drawStyle()
  if (tool === 'polygon') { // 正多角形：中心から頂点へ
    const n = Math.max(3, Math.min(24, state.polySides || 6))
    const r = snapLen(dist(a, b)); const a0 = Math.atan2(b[1] - a[1], b[0] - a[0])
    return { type: 'path', closed: true, points: Array.from({ length: n }, (_, i) => [a[0] + r * Math.cos(a0 + 2 * Math.PI * i / n), a[1] + r * Math.sin(a0 + 2 * Math.PI * i / n)]), style }
  }
  if (tool === 'table') return { type: 'table', x, y, w, h, rows: Math.max(1, state.tableRows || 3), cols: Math.max(1, state.tableCols || 4), style }
  if (tool === 'rect' || tool === 'fillrect') return { type: 'rect', x, y, w, h, rot: 0, style }
  return { type: 'ellipse', cx: x + w / 2, cy: y + h / 2, rx: w / 2, ry: h / 2, rot: 0, style }
}

const tools = {
  select: {
    down (p, e) {
      const b = selectionScreenBox()
      const [sx, sy] = toScreen(p[0], p[1])
      if (b) {
        const h = handles(b).find(h => Math.abs(h.x - sx) < 9 && Math.abs(h.y - sy) < 9)
        if (h) {
          // ロックしたレイヤの図形は、大きさも向きも変えない
          const orig = selectedObjects().filter(o => { const l = findLayerOf(o.id); return !(l && l.locked) }).map(o => structuredClone(o))
          if (!orig.length) { ui.announce('選んだ図形は、ロックしたレイヤにあるので変えられません。'); return }
          drag = { mode: h.id === 'rot' ? 'rotate' : 'scale', handle: h.id, start: p, box: b.doc, orig, areas: selectedRegionAreas() }
          return
        }
      }
      const hit = hitObject(p)
      if (hit) {
        // 散在・領域のグループの図形は、グループ全体を一体として選ぶ（Alt を押しながらなら、その図形だけ）
        // 選ぶ対象を絞っているときは、グループでなく図形を 1 つずつ選ぶ
        const g = e.altKey || (state.selectFilter && state.selectFilter !== 'all') ? null : unitGroupOf(state.doc, hit.object.id)
        const unit = g ? memberIds(state.doc, g).filter(id => { const f = findLayerOf(id); return f && f.visible && !f.locked }) : [hit.object.id]
        if (e.shiftKey) {
          if (state.selection.has(hit.object.id)) unit.forEach(id => state.selection.delete(id))
          else unit.forEach(id => state.selection.add(id))
        } else if (!state.selection.has(hit.object.id)) {
          state.selection = new Set(unit)
        }
        if (g && !e.shiftKey) announceGroup(g)
        state.doc.activeLayer = hit.layer.id
        drag = { mode: 'move', start: p, last: p, moved: false }
        notify('selection')
      } else {
        if (!e.shiftKey) state.selection.clear()
        drag = { mode: 'marquee', start: p, cur: p }
        notify('selection')
      }
    },
    move (p, e) {
      if (!drag) return
      if (drag.mode === 'move') {
        let q = p
        if (e.shiftKey) { // 縦横に限定
          const dx = Math.abs(p[0] - drag.start[0]); const dy = Math.abs(p[1] - drag.start[1])
          q = dx > dy ? [p[0], drag.start[1]] : [drag.start[0], p[1]]
        }
        const dx = q[0] - drag.last[0]; const dy = q[1] - drag.last[1]
        if (dx || dy) {
          transformSelection(mTranslate(dx, dy)); drag.last = q; drag.moved = true
          const mx = q[0] - drag.start[0]; const my = q[1] - drag.start[1]
          const side = (v, plus, minus) => `${v < 0 ? minus : plus} ${lengthText(Math.abs(v))}`
          overlay.draw = showMeasure(`${side(mx, '右へ', '左へ')}・${side(my, '下へ', '上へ')}`, q)
          bumpVersion(); notify('transient')
        }
      } else if (drag.mode === 'marquee') {
        drag.cur = p
        const a = drag.start
        overlay.draw = (c) => strokePath(c, [a, [p[0], a[1]], p, [a[0], p[1]]], true, '#2563eb', [4, 3])
        requestRender()
      } else if (drag.mode === 'scale' || drag.mode === 'rotate') {
        const b = drag.box
        let m
        if (drag.mode === 'rotate') {
          const cx = (b.minX + b.maxX) / 2; const cy = (b.minY + b.maxY) / 2
          let a = Math.atan2(p[1] - cy, p[0] - cx) - Math.atan2(drag.start[1] - cy, drag.start[0] - cx)
          if (e.shiftKey) a = Math.round(a / (Math.PI / 12)) * (Math.PI / 12)
          m = mRotate(a, cx, cy)
          let deg = r1(a * 180 / Math.PI); if (deg > 180) deg -= 360; if (deg <= -180) deg += 360
          overlay.draw = showMeasure(deg >= 0 ? `右回りに ${deg}°` : `左回りに ${-deg}°`, p)
        } else {
          const hd = drag.handle
          const ax = hd.includes('w') ? b.maxX : hd.includes('e') ? b.minX : (b.minX + b.maxX) / 2
          const ay = hd.includes('n') ? b.maxY : hd.includes('s') ? b.minY : (b.minY + b.maxY) / 2
          const bw = Math.max(1e-6, b.maxX - b.minX); const bh = Math.max(1e-6, b.maxY - b.minY)
          let sx = hd.includes('e') ? (p[0] - b.minX) / bw : hd.includes('w') ? (b.maxX - p[0]) / bw : 1
          let sy = hd.includes('s') ? (p[1] - b.minY) / bh : hd.includes('n') ? (b.maxY - p[1]) / bh : 1
          if (e.shiftKey || (hd.length === 2 && !e.altKey && state.keepAspect)) { const s = Math.max(Math.abs(sx), Math.abs(sy)); sx = Math.sign(sx || 1) * s; sy = Math.sign(sy || 1) * s }
          if (Math.abs(sx) < 0.02) sx = 0.02 * Math.sign(sx || 1)
          if (Math.abs(sy) < 0.02) sy = 0.02 * Math.sign(sy || 1)
          m = mScale(sx, sy, ax, ay)
        }
        for (const o of drag.orig) replaceObject(o.id, transformObject(o, m))
        setRegionAreas(drag.areas || [], m)
        bumpVersion(); notify('transient')
      }
    },
    up (p) {
      if (!drag) return
      if (drag.mode === 'marquee') {
        overlay.draw = null
        const a = drag.start; const b = drag.cur
        const x0 = Math.min(a[0], b[0]); const x1 = Math.max(a[0], b[0]); const y0 = Math.min(a[1], b[1]); const y1 = Math.max(a[1], b[1])
        if (x1 - x0 > 0.5 || y1 - y0 > 0.5) {
          const hidden = hiddenIds(state.doc)
          for (const l of state.doc.layers) {
            if (!shownLayer(l) || l.locked) continue
            for (const o of l.objects) {
              const ob = !hidden.has(o.id) && matchesFilter(o) && ui.bboxOf(o)
              if (ob && ob.minX >= x0 && ob.maxX <= x1 && ob.minY >= y0 && ob.maxY <= y1) state.selection.add(o.id)
            }
          }
        }
        notify('selection')
      } else if (drag.mode === 'move') {
        overlay.draw = null; ui.measure(null)
        if (drag.moved) commit()
      } else {
        overlay.draw = null; ui.measure(null)
        commit()
      }
      drag = null
      requestRender()
    },
    dbl (p) {
      const hit = hitObject(p)
      if (hit && hit.object.type === 'braille') ui.editBraille(hit.object)
    }
  },

  dot: {
    down (p) {
      p = snapPt(p)
      state.cursor = p.slice() // キーボードでの続きはここから
      drag = { pts: [[...p, state.dotSize]], last: p }
      preview({ type: 'dots', points: drag.pts })
    },
    move (p) {
      if (!drag) return
      p = snapPt(p)
      const sp = Math.max(1, +state.drawStyle.spacing || 2)
      while (dist(drag.last, p) >= sp) {
        const L = dist(drag.last, p)
        const q = [drag.last[0] + (p[0] - drag.last[0]) * sp / L, drag.last[1] + (p[1] - drag.last[1]) * sp / L]
        drag.pts.push([...q, state.dotSize]); drag.last = q
      }
      preview({ type: 'dots', points: drag.pts })
    },
    up () {
      if (!drag) return
      finishShape({ type: 'dots', points: drag.pts, style: { ...defaultStyle(), dot: state.dotSize } })
      drag = null
    }
  },

  // 直線・四角・楕円・範囲塗り（四角・楕円）
  ...Object.fromEntries(['line', 'rect', 'ellipse', 'fillrect', 'fillellipse', 'polygon', 'table'].map(t => [t, {
    down (p) { drag = { start: snapPt(p) } },
    move (p, e) { if (drag) preview(shapeFromDrag(t, drag.start, snapPt(p), e.shiftKey)) },
    up (p, e) {
      if (!drag) return
      const o = shapeFromDrag(t, drag.start, snapPt(p), e.shiftKey)
      drag = null
      const small = o.type === 'path' ? dist(o.points[0], o.points[1]) < 0.5 : (o.w != null ? Math.min(o.w, o.h) : Math.min(o.rx, o.ry) * 2) < 0.5
      if (small) { overlay.draw = null; ui.measure(null); requestRender(); return }
      finishShape(o)
    }
  }])),

  freehand: {
    down (p) { drag = { pts: [p] } },
    move (p) {
      if (!drag) return
      if (dist(drag.pts[drag.pts.length - 1], p) > 0.3) drag.pts.push(p)
      preview({ type: 'freehand', points: drag.pts, closed: false, style: drawStyle() })
    },
    up () {
      if (!drag) return
      let pts = simplify(drag.pts, 0.25)
      const closed = pts.length > 3 && dist(pts[0], pts[pts.length - 1]) < 4 / Math.max(0.5, state.view.zoom / 3)
      if (closed) pts = pts.slice(0, -1)
      drag = null
      if (pts.length < 2) { overlay.draw = null; requestRender(); return }
      finishShape({ type: 'freehand', points: pts, closed, style: drawStyle() })
    }
  },

  filllasso: {
    down (p) { drag = { pts: [p] } },
    move (p) {
      if (!drag) return
      if (dist(drag.pts[drag.pts.length - 1], p) > 0.3) drag.pts.push(p)
      preview({ type: 'freehand', points: drag.pts, closed: true, style: fillShapeStyle() })
    },
    up () {
      if (!drag) return
      const pts = simplify(drag.pts, 0.25)
      drag = null
      if (pts.length < 3) { overlay.draw = null; requestRender(); return }
      finishShape({ type: 'freehand', points: pts, closed: true, style: fillShapeStyle() })
    }
  },

  ...Object.fromEntries(['polyline', 'curve', 'fillpoly', 'arc'].map(t => [t, {
    down (p, e) {
      p = snapPt(p)
      if (!poly) { poly = { tool: t, pts: [p] }; polyPreview(p); return }
      const last = poly.pts[poly.pts.length - 1]
      if (t === 'arc') { // 始点・終点・ふくらみの3点で決まる
        if (dist(p, last) > 0.2 || poly.pts.length === 2) poly.pts.push(p)
        if (poly.pts.length === 3) finishPoly(false)
        else polyPreview(p)
        return
      }
      if (e.shiftKey) p = angleSnap(last, p)
      p = lengthSnap(last, p)
      // 始点の近くをクリック → 閉じて終了
      if (poly.pts.length >= 3 && dist(p, poly.pts[0]) < tol() * 1.5) { finishPoly(true); return }
      if (dist(p, last) > 0.2) poly.pts.push(p)
      polyPreview(p)
    },
    hover (p, e) {
      if (!poly) return
      p = snapPt(p)
      if (e.shiftKey) p = angleSnap(poly.pts[poly.pts.length - 1], p)
      if (t !== 'arc') p = lengthSnap(poly.pts[poly.pts.length - 1], p)
      polyPreview(p)
    },
    dbl () { if (poly && t !== 'arc') finishPoly(t === 'fillpoly') }
  }])),

  bucket: {
    down (p) { bucketFill(p) }
  },

  braille: {
    down (p) {
      const hit = hitObject(p)
      if (hit && hit.object.type === 'braille') { ui.editBraille(hit.object); return }
      ui.editBraille(null, state.snapCells ? snapCell(p) : snapPt(p))
    }
  },

  eraser: {
    down (p) {
      if (state.eraserMode === 'rect') { drag = { rect: true, start: p, cur: p }; return }
      drag = { changed: false }; erase(p)
    },
    move (p) {
      if (drag && drag.rect) {
        drag.cur = p
        const a = drag.start
        overlay.draw = (c) => strokePath(c, [a, [p[0], a[1]], p, [a[0], p[1]]], true, '#dc2626', [4, 3])
        requestRender()
        return
      }
      if (drag) erase(p)
      eraserCursor(p)
    },
    hover (p) { if (state.eraserMode !== 'rect') eraserCursor(p) },
    up (p) {
      if (drag && drag.rect) {
        const a = drag.start; drag = null; overlay.draw = null
        const n = eraseRect(a, p)
        ui.announce(n ? `範囲の点を ${n} 個消しました。` : '範囲に点はありません。')
        requestRender()
        return
      }
      if (drag && drag.changed) commit(); drag = null
    }
  },

  marker: {
    down (p) {
      if (state.markMode === 'right' || state.markMode === 'angle') { placeCornerMark(p); return }
      const hit = hitObject(p)
      if (hit && hit.object.type === 'marker' && state.tool === 'marker') { state.selection = new Set([hit.object.id]); notify('selection'); return }
      finishShape(markerAt(snapPt(p)))
    }
  },

  pan: {} // パンは共通処理
}

function polyPreview (cur) {
  const t = poly.tool
  const pts = [...poly.pts, cur]
  const o = t === 'arc'
    ? (pts.length >= 3 ? { type: 'arc', points: pts.slice(0, 3), style: drawStyle() } : { type: 'path', points: pts, closed: false, style: drawStyle() })
    : t === 'curve'
    ? { type: 'curve', points: pts, closed: false, style: drawStyle() }
    : { type: 'path', points: pts, closed: t === 'fillpoly', style: t === 'fillpoly' ? fillShapeStyle() : drawStyle() }
  preview(o)
  const prev = overlay.draw
  overlay.draw = (c) => {
    prev(c)
    for (const q of poly.pts) { const [sx, sy] = toScreen(q[0], q[1]); c.strokeStyle = '#2563eb'; c.strokeRect(sx - 3, sy - 3, 6, 6) }
  }
}

export function finishPoly (closed) {
  if (!poly) return
  const t = poly.tool
  let pts = poly.pts
  // ダブルクリックで同じ点が二重になっているのを除く（円弧は3点をそのまま使う）
  if (t !== 'arc') pts = pts.filter((q, i) => i === 0 || dist(q, pts[i - 1]) > 0.2)
  poly = null
  overlay.draw = null
  ui.measure(null)
  if (t === 'arc') {
    if (poly === null && pts.length < 3) { requestRender(); return }
  }
  if (pts.length < 2 || (t === 'fillpoly' && pts.length < 3)) { requestRender(); return }
  if (t === 'arc') finishShape(pts.length >= 3 ? { type: 'arc', points: pts.slice(0, 3), style: drawStyle() } : { type: 'path', points: pts.slice(0, 2), closed: false, style: drawStyle() })
  else if (t === 'curve') finishShape({ type: 'curve', points: pts, closed, style: drawStyle() })
  else if (t === 'fillpoly') finishShape({ type: 'path', points: pts, closed: true, style: fillShapeStyle() })
  else finishShape({ type: 'path', points: pts, closed, style: drawStyle() })
}
export function cancelTool () {
  if (drag && drag.changed) commit()
  poly = null; drag = null; kbAnchor = null; kbPen = null; overlay.draw = null; ui.measure(null); requestRender()
}
export const isDrawingPoly = () => !!poly

// ---- 消しゴム
const eraserRadius = () => sizeOfEraser(state.eraserSize)
function eraserCursor (p) {
  const r = eraserRadius()
  overlay.draw = (c) => {
    const [sx, sy] = toScreen(p[0], p[1])
    c.strokeStyle = '#dc2626'; c.lineWidth = 1
    c.beginPath(); c.arc(sx, sy, r * state.view.zoom, 0, Math.PI * 2); c.stroke()
  }
  requestRender()
}
function erase (p) {
  const r = eraserRadius()
  eraseWhere(q => Math.hypot(q[0] - p[0], q[1] - p[1]) <= r)
}
// 条件 inside に当てはまる点を消す（図形は、かかるものだけ点に変換してから消す）
function eraseWhere (inside) {
  let n = 0
  const hidden = hiddenIds(state.doc)
  for (const l of state.doc.layers) {
    if (!shownLayer(l) || l.locked) continue
    const c = l.clip
    const hit = c
      ? q => q[0] >= c.x && q[0] <= c.x + c.w && q[1] >= c.y && q[1] <= c.y + c.h && inside(q)
      : inside
    for (const o of [...l.objects]) {
      if (hidden.has(o.id)) continue
      let dots
      if (o.type === 'dots') dots = o.points
      else {
        const od = objectDots(o, state.doc)
        if (!od.some(d => hit([d.x, d.y]))) continue
        dots = od.map(d => [d.x, d.y, d.size])
        if (!state.__eraseWarned) { state.__eraseWarned = true; ui.toast('図形を点に変換して消しています（元に戻すで戻せます）。') }
      }
      const keep = dots.filter(q => !hit(q))
      if (keep.length === dots.length && o.type === 'dots') continue
      n += dots.length - keep.length
      if (drag) drag.changed = true
      if (!keep.length) {
        l.objects = l.objects.filter(x => x.id !== o.id)
        state.selection.delete(o.id)
      } else replaceObject(o.id, { type: 'dots', points: keep, style: o.type === 'dots' ? o.style : { ...defaultStyle() } })
    }
  }
  if (n > 0) bumpVersion()
  return n
}
export function eraseRect (a, b) {
  const x0 = Math.min(a[0], b[0]); const x1 = Math.max(a[0], b[0]); const y0 = Math.min(a[1], b[1]); const y1 = Math.max(a[1], b[1])
  drag = { changed: false }
  const n = eraseWhere(q => q[0] >= x0 && q[0] <= x1 && q[1] >= y0 && q[1] <= y1)
  if (drag.changed) commit()
  drag = null
  return n
}

// ---- 囲まれた所を塗る（塗りつぶし）
function bucketFill (p) {
  const cell = 0.5 // mm
  const page = state.doc.page
  const w = Math.ceil(page.width / cell); const h = Math.ceil(page.height / cell)
  const wall = new Uint8Array(w * h)
  // 見えている図形の輪郭と点を壁として描く
  const plot = (x, y, rad) => {
    const r = Math.ceil(rad / cell)
    const ci = Math.floor(x / cell); const cj = Math.floor(y / cell)
    for (let j = cj - r; j <= cj + r; j++) {
      for (let i = ci - r; i <= ci + r; i++) {
        if (i < 0 || j < 0 || i >= w || j >= h) continue
        if ((i - ci) ** 2 + (j - cj) ** 2 <= r * r) wall[j * w + i] = 1
      }
    }
  }
  const lineTo = (a, b, rad) => {
    const L = dist(a, b); const n = Math.max(1, Math.ceil(L / (cell * 0.7)))
    for (let k = 0; k <= n; k++) plot(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, rad)
  }
  for (const l of state.doc.layers) {
    if (!shownLayer(l)) continue
    for (const o of l.objects) {
      if (o.type === 'dots' || o.type === 'braille') {
        // 点の並びは、近い点どうしをつないで壁にする
        const ds = objectDots(o, state.doc)
        for (const d of ds) plot(d.x, d.y, 0.6)
        if (o.type === 'dots' && ds.length < 4000) {
          const lim = Math.max(2.6, (+state.drawStyle.spacing || 2) * 1.6)
          const grid = new Map()
          for (const d of ds) { const k = Math.floor(d.x / lim) + ',' + Math.floor(d.y / lim); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(d) }
          for (const d of ds) {
            const gi = Math.floor(d.x / lim); const gj = Math.floor(d.y / lim)
            for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const e of grid.get((gi + a) + ',' + (gj + b)) || []) if (e !== d && Math.hypot(e.x - d.x, e.y - d.y) <= lim) lineTo([d.x, d.y], [e.x, e.y], 0.4)
          }
        }
        continue
      }
      const { paths, closed } = outlineOf(o)
      for (const path of paths) {
        for (let i = 1; i < path.length; i++) lineTo(path[i - 1], path[i], 0.5)
        if (closed && path.length > 2) lineTo(path[path.length - 1], path[0], 0.5)
      }
    }
  }
  const si = Math.floor(p[0] / cell); const sj = Math.floor(p[1] / cell)
  if (si < 0 || sj < 0 || si >= w || sj >= h || wall[sj * w + si]) { ui.toast('線の上ではなく、囲まれた内側をクリックしてください。'); return }
  const fill = new Uint8Array(w * h)
  const stack = [sj * w + si]
  let count = 0; let leaked = false
  while (stack.length) {
    const k = stack.pop()
    if (fill[k] || wall[k]) continue
    fill[k] = 1; count++
    const i = k % w; const j = (k - i) / w
    if (i === 0 || j === 0 || i === w - 1 || j === h - 1) leaked = true
    if (i > 0) stack.push(k - 1)
    if (i < w - 1) stack.push(k + 1)
    if (j > 0) stack.push(k - w)
    if (j < h - 1) stack.push(k + w)
  }
  if (leaked && count > w * h * 0.6) { ui.toast('囲まれていない所です。線のすき間を閉じるか、範囲塗りの道具を使ってください。'); return }
  // 壁の分だけ外へ広げて、輪郭線に近づける
  const grown = fill.slice()
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    const k = j * w + i
    if (!fill[k] && wall[k] && (fill[k - 1] || fill[k + 1] || fill[k - w] || fill[k + w])) grown[k] = 1
  }
  // 範囲を切り出す
  let i0 = w; let j0 = h; let i1 = -1; let j1 = -1
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (grown[j * w + i]) { i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j) }
  const cw = i1 - i0 + 1; const ch = j1 - j0 + 1
  const sub = new Uint8Array(cw * ch)
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) sub[j * cw + i] = grown[(j + j0) * w + (i + i0)]
  const mask = maskFromGrid(sub, cw, ch, i0 * cell, j0 * cell, cell)
  // 塗りつぶしでは輪郭線は既にあるので、輪郭は描かない（ただし内側の余白は保つ）
  mask.style = { ...fillShapeStyle(), stroke: false }
  mask.style.fill.inset = 0
  // 余白：壁からの距離が inset 未満のセルを外す
  const inset = +state.fillStyle.inset || 0
  if (inset > 0) {
    const r = Math.ceil(inset / cell)
    const sub2 = sub.slice()
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
      if (!sub[j * cw + i]) continue
      let near = false
      for (let b = -r; b <= r && !near; b++) for (let a = -r; a <= r && !near; a++) {
        if (a * a + b * b > r * r) continue
        const gi = i + i0 + a; const gj = j + j0 + b
        if (gi < 0 || gj < 0 || gi >= w || gj >= h || wall[gj * w + gi]) near = true
      }
      if (near) sub2[j * cw + i] = 0
    }
    const m2 = maskFromGrid(sub2, cw, ch, i0 * cell, j0 * cell, cell)
    mask.rows = m2.rows
  }
  finishShape(mask)
}

// ---- ポインタの共通処理（ピンチ・パンを含む）
const pointers = new Map()
let gesture = null
let spaceDown = false
export const setSpace = v => { spaceDown = v; canvas.style.cursor = v ? 'grab' : '' }

function evPt (e) {
  const r = canvas.getBoundingClientRect()
  return [e.clientX - r.left, e.clientY - r.top]
}

// ---- ガイド：定規から引き出して置く。選択の道具で、図形のない所のガイドをつかんで動かす（定規へ戻すと消える）
let guideDrag = null // { axis, index（動かしているガイドの番号。新しいものは -1）, at }
function inRuler (sp, axis) { return axis === 'y' ? sp[1] < RULER : sp[0] < RULER }
function guideDown (sp, e) {
  if (state.showRuler && (sp[0] < RULER) !== (sp[1] < RULER)) { // 角（両方の定規が重なる所）は除く
    if (state.showGuides === false) { state.showGuides = true; notify('view') }
    return { axis: sp[1] < RULER ? 'y' : 'x', index: -1, at: null }
  }
  if (state.tool !== 'select' || state.showGuides === false || state.lockGuides || !(state.guides || []).length) return null
  const p = toDoc(...sp)
  const b = selectionScreenBox()
  if (b && handles(b).some(h => Math.abs(h.x - sp[0]) < 9 && Math.abs(h.y - sp[1]) < 9)) return null
  if (hitObject(p)) return null // 図形の上では、図形を選ぶほうを先に
  const i = guideNear(state.guides, p, 5 / state.view.zoom)
  if (i < 0) return null
  return { axis: state.guides[i].axis, index: i, at: state.guides[i].at }
}
function guideMove (sp) {
  const p = toDoc(...sp)
  const g = guideDrag
  g.at = roundGuide(g.axis === 'x' ? p[0] : p[1], state.snapGrid ? state.gridSize : 0)
  state.guidePreview = inRuler(sp, g.axis) ? { axis: g.axis, at: g.at, remove: true } : { axis: g.axis, at: g.at }
  measureGuide(g)
  requestRender()
}
function measureGuide (g) { ui.measure(g.at == null ? '' : describeGuide(g)) }
function guideUp (sp) {
  const g = guideDrag
  guideDrag = null; state.guidePreview = null
  ui.measure('')
  const guides = [...(state.guides || [])]
  const old = g.index >= 0 ? guides[g.index] : null
  if (old) guides.splice(g.index, 1)
  if (g.at == null || inRuler(sp, g.axis)) { // 定規の上で離した：新しいものは置かない、動かしていたものは消す
    if (old) { state.guides = guides; notify('view'); ui.announce(`${describeGuide(old)}を消しました。`) }
    requestRender(); return
  }
  state.guides = addGuide(guides, g.axis, g.at)
  notify('view'); requestRender()
  ui.announce(`${describeGuide({ axis: g.axis, at: g.at })}を${old ? 'ここへ動かしました' : '置きました'}。`)
}

function bindPointer () {
  let lastTap = 0; let lastTapPt = null
  canvas.addEventListener('pointerdown', (e) => {
    canvas.focus({ preventScroll: true })
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, evPt(e))
    if (pointers.size === 2) {
      // 2本指：描きかけを取り消してピンチへ
      if (guideDrag) { guideDrag = null; state.guidePreview = null; ui.measure('') }
      if (drag) {
        if ((state.tool === 'select' && (drag.mode === 'scale' || drag.mode === 'rotate' || (drag.mode === 'move' && drag.moved))) || drag.changed) commit()
        drag = null
        overlay.draw = null
        ui.measure(null)
      }
      const [a, b] = [...pointers.values()]
      gesture = { d: dist(a, b), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], zoom: state.view.zoom }
      return
    }
    if (pointers.size > 2) return
    const sp = evPt(e)
    if (!(e.button !== 0 && e.pointerType === 'mouse') && !spaceDown && state.tool !== 'pan') {
      const g = guideDown(sp, e)
      if (g) { guideDrag = g; return }
    }
    if (state.tool === 'pan' || spaceDown || e.button === 1) {
      gesture = { pan: true, last: sp }
      canvas.style.cursor = 'grabbing'
      return
    }
    if (e.button !== 0 && e.pointerType === 'mouse') return
    if (state.tool !== 'dot') state.cursor = null // マウス・タッチを使ったらキーボードのカーソルは消す
    kbAnchor = null
    const p = toDoc(...sp)
    const t = tools[state.tool]
    // ダブルクリック／ダブルタップ
    const now = performance.now()
    const isDbl = lastTapPt && now - lastTap < 350 && dist(lastTapPt, sp) < 12
    lastTap = now; lastTapPt = sp
    if (isDbl && t.dbl) { t.dbl(p, e); lastTapPt = null; return }
    if (t.down) t.down(p, e)
  })
  canvas.addEventListener('pointermove', (e) => {
    const sp = evPt(e)
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, sp)
    if (gesture && gesture.pan) {
      state.view.panX += sp[0] - gesture.last[0]; state.view.panY += sp[1] - gesture.last[1]
      gesture.last = sp
      requestRender(); notify('view')
      return
    }
    if (gesture && pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      state.view.panX += mid[0] - gesture.mid[0]; state.view.panY += mid[1] - gesture.mid[1]
      gesture.mid = mid
      if (gesture.d > 1e-6) zoomTo(gesture.zoom * dist(a, b) / gesture.d, mid[0], mid[1])
      else requestRender()
      notify('view')
      return
    }
    const p = toDoc(...sp)
    ui.status(p)
    if (guideDrag) { guideMove(sp); return }
    const t = tools[state.tool]
    if (pointers.has(e.pointerId)) { if (t.move) t.move(p, e) } else if (t.hover) t.hover(p, e)
  })
  const end = (e) => {
    const had = pointers.has(e.pointerId)
    pointers.delete(e.pointerId)
    if (gesture) {
      if (pointers.size === 0) { gesture = null; canvas.style.cursor = spaceDown ? 'grab' : '' }
      return
    }
    if (!had) return
    if (guideDrag) { guideUp(evPt(e)); return }
    const t = tools[state.tool]
    if (t.up) t.up(toDoc(...evPt(e)), e)
  }
  canvas.addEventListener('pointerup', end)
  canvas.addEventListener('pointercancel', (e) => { pointers.delete(e.pointerId); gesture = null; if (guideDrag) { guideDrag = null; state.guidePreview = null; requestRender() } if (drag) { if (drag.changed) commit(); drag = null; overlay.draw = null; requestRender() } })
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault()
    const sp = evPt(e)
    if (e.ctrlKey || e.metaKey || !e.shiftKey) {
      // ホイール＝拡大縮小（トラックパッドの2本指スクロールは移動）
      if (!e.ctrlKey && Math.abs(e.deltaX) > 0 && e.deltaMode === 0 && Math.abs(e.deltaY) < 50 && !Number.isInteger(e.deltaY)) {
        state.view.panX -= e.deltaX; state.view.panY -= e.deltaY; requestRender(); notify('view'); return
      }
      zoomTo(state.view.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), sp[0], sp[1])
    } else {
      state.view.panX -= e.deltaY; requestRender()
    }
    notify('view')
  }, { passive: false })
  canvas.addEventListener('contextmenu', e => e.preventDefault())
}

// ---- キーボードで描く（エーデルのようにカーソルを動かして点・頂点を置く）
// 矢印: 1mm（Shift 5mm、Ctrl 10mm。方眼に吸着するときは方眼の間隔）
export function keyboardCursor (key, mods = {}) {
  const step = mods.ctrl ? 10 : mods.shift ? 5 : (state.snapGrid ? state.gridSize : 1)
  if (!state.cursor) state.cursor = [Math.round(state.doc.page.width / 2), Math.round(state.doc.page.height / 2)]
  const c = state.cursor
  if (key === 'ArrowLeft') c[0] -= step
  else if (key === 'ArrowRight') c[0] += step
  else if (key === 'ArrowUp') c[1] -= step
  else if (key === 'ArrowDown') c[1] += step
  c[0] = Math.round(Math.max(0, Math.min(state.doc.page.width, c[0])) * 100) / 100
  c[1] = Math.round(Math.max(0, Math.min(state.doc.page.height, c[1])) * 100) / 100
  keyboardPreview()
  ui.status(c)
  ui.cursorMoved(c)
  requestRender()
}
export function setCursor (p) {
  state.cursor = [p[0], p[1]]
  keyboardPreview()
  ui.status(state.cursor)
  requestRender()
}
function keyboardPreview () {
  const c = state.cursor
  if (!c) return
  if (kbAnchor && state.tool === 'eraser') { const a = kbAnchor; overlay.draw = (cx) => strokePath(cx, [a, [c[0], a[1]], c, [a[0], c[1]]], true, '#dc2626', [4, 3]) } else if (kbAnchor) preview(shapeFromDrag(state.tool, kbAnchor, c, false))
  else if (poly) polyPreview(c)
}
export const cursorInfo = () => state.cursor ? describeAt(state.doc, state.cursor, (o, p) => hitTest(o, p, 1.0, state.doc)) : ''

const TWO_POINT = ['line', 'rect', 'ellipse', 'fillrect', 'fillellipse', 'polygon', 'table']
/**
 * カーソルの位置で道具を使う。
 * mode: 'put'（Enter・Space）| 'finish'（Shift+Enter：開いたまま終える）| 'close'（Ctrl+Enter：閉じて終える）| 'back'（Backspace）
 */
export function keyboardAction (mode = 'put', opts = {}) {
  if (!state.cursor) state.cursor = [Math.round(state.doc.page.width / 2), Math.round(state.doc.page.height / 2)]
  const c = state.cursor.slice()
  const t = state.tool
  const say = ui.announce
  if (t === 'dot') { keyboardDot(mode === 'back'); return }
  if (TWO_POINT.includes(t)) {
    if (mode === 'back') { kbAnchor = null; overlay.draw = null; requestRender(); say('始点を取り消しました。'); return }
    if (!kbAnchor) { kbAnchor = c; preview(shapeFromDrag(t, c, c, false)); say(`始点 x ${c[0]} y ${c[1]}。終点へ動かして Enter。`); return }
    const o = shapeFromDrag(t, kbAnchor, c, false)
    kbAnchor = null
    const small = o.type === 'path' ? dist(o.points[0], o.points[1]) < 0.5 : (o.w != null ? Math.min(o.w, o.h) : Math.min(o.rx, o.ry) * 2) < 0.5
    if (small) { overlay.draw = null; ui.measure(null); requestRender(); say('始点と同じ位置なので取り消しました。'); return }
    finishShape(o)
    return
  }
  if (['polyline', 'curve', 'fillpoly', 'arc'].includes(t)) {
    if (mode === 'finish' || mode === 'close') {
      if (!poly) { say('描きかけの線はありません。'); return }
      finishPoly(mode === 'close' || t === 'fillpoly')
      return
    }
    if (mode === 'back') {
      if (poly && poly.pts.length > 1) { poly.pts.pop(); keyboardPreview(); say(`頂点を1つ取り消しました。残り ${poly.pts.length} 個。`) } else { cancelTool(); say('取り消しました。') }
      return
    }
    tools[t].down(c, { shiftKey: false })
    if (poly) {
      const n = poly.pts.length
      say(t === 'arc'
        ? ['', '始点を置きました。終点へ動かして Enter。', '終点を置きました。ふくらみの位置へ動かして Enter。'][n]
        : `頂点 ${n} 個目。Shift+Enter で終える${t === 'fillpoly' ? '' : '、Ctrl+Enter で閉じて終える'}。`)
    }
    return
  }
  if (t === 'bucket') { bucketFill(c); return }
  if (t === 'braille') { tools.braille.down(c); return }
  if (t === 'marker') { if (state.markMode === 'right' || state.markMode === 'angle') placeCornerMark(c); else finishShape(markerAt(c)); return }
  if (t === 'eraser' && state.eraserMode === 'rect') {
    if (mode === 'back') { kbAnchor = null; overlay.draw = null; requestRender(); return }
    if (!kbAnchor) { kbAnchor = c; ui.announce(`消す範囲の始点 x ${c[0]} y ${c[1]}。反対の角へ動かして Enter。`); return }
    const a = kbAnchor; kbAnchor = null; overlay.draw = null
    const n = eraseRect(a, c)
    ui.announce(n ? `範囲の点を ${n} 個消しました。` : '範囲に点はありません。')
    requestRender()
    return
  }
  if (t === 'eraser') {
    drag = { changed: false }; erase(c)
    if (drag.changed) { commit(); say('消しました。') } else say('消す点がありません。')
    drag = null
    return
  }
  if (t === 'select') {
    const hit = hitObject(c)
    if (!hit) { say('ここには図形がありません。'); return }
    if (mode !== 'finish') state.selection.clear()
    const g = opts.single ? null : unitGroupOf(state.doc, hit.object.id)
    const unit = g ? memberIds(state.doc, g).filter(id => { const f = findLayerOf(id); return f && f.visible && !f.locked }) : [hit.object.id]
    unit.forEach(id => state.selection.add(id))
    state.doc.activeLayer = hit.layer.id
    notify('selection')
    say(g ? `選択：${describeGroup(state.doc, g)}。この図形だけを選ぶときは Alt+Enter。` : `選択：${describeObject(hit.object, state.doc)}`)
  }
}
export function keyboardDot (remove = false) {
  if (!state.cursor) return
  const c = snapToGrid(getProfile(state.doc.profile), state.cursor[0], state.cursor[1])
  const layer = activeLayer(state.doc)
  if (remove) {
    if (layer.locked) { ui.announce(`レイヤ「${layer.name}」はロックされています。`); return }
    let n = 0
    for (const o of layer.objects) {
      if (o.type !== 'dots') continue
      const keep = o.points.filter(q => Math.hypot(q[0] - c[0], q[1] - c[1]) > 0.8)
      n += o.points.length - keep.length
      if (keep.length !== o.points.length) replaceObject(o.id, { ...o, points: keep })
    }
    layer.objects = layer.objects.filter(o => o.type !== 'dots' || o.points.length)
    if (n) commit()
    ui.announce(n ? `点を ${n} 個消しました。` : 'ここに点はありません。')
    return
  }
  const last = layer.objects[layer.objects.length - 1]
  // 続けて打つ点は同じ図形にまとめる
  if (last && last.type === 'dots' && last.kbd && !layer.locked) {
    replaceObject(last.id, { ...last, points: [...last.points, [c[0], c[1], state.dotSize]] })
    commit()
    ui.announce('点')
    return
  }
  const obj = addObject({ type: 'dots', kbd: true, points: [[c[0], c[1], state.dotSize]], style: { ...defaultStyle(), dot: state.dotSize } })
  if (obj) { commit(); ui.announce('点') }
}
export const hasKeyboardDraft = () => !!(kbAnchor || poly)

// ---- キーボードの手描き（計算は kbdraw.js）。手描きの道具で、h j k l y u b n・テンキー・矢印で動かし、
// i で描き始め（ペンを下ろす）、Esc で描き終える（vi のように）。動かして線と交わったら知らせる
/** @type {{ pts: number[][] } | null} */
let kbPen = null
export const isKeyboardPenDown = () => !!kbPen
const KB_STEP_KEY = 'tenzoo:kbstep'
/** 1 回のキーで動く長さ（mm。前に選んだものを覚えている） */
export function kbStep () {
  if (state.kbStep == null) {
    let v = NaN
    try { v = Number(localStorage.getItem(KB_STEP_KEY)) } catch (e) { /* 保存できない環境 */ }
    state.kbStep = v > 0 ? v : KB_STEP_DEFAULT
  }
  return state.kbStep
}
const kbCursor = () => {
  if (!state.cursor) state.cursor = [Math.round(state.doc.page.width / 2), Math.round(state.doc.page.height / 2)]
  return state.cursor
}
const penPreview = () => { if (kbPen) preview({ type: 'freehand', points: kbPen.pts, closed: false, style: drawStyle() }) }
/**
 * 向き d に、1 回の長さ（の mult 倍）だけ動かす。描いているときは線を伸ばす
 * @param {[number, number]} d
 * @param {number} [mult]
 */
export function freeMove (d, mult = 1) {
  const a = kbCursor().slice()
  const b = moveBy(a, d, kbStep() * mult, state.doc.page)
  if (b[0] === a[0] && b[1] === a[1]) { ui.announce(`用紙の端です。${coordText(a)}。`); return }
  const lead = []
  const crossed = crossedObjects(state.doc, a, b)
  if (crossed.length) lead.push(`${crossed.slice(0, 3).map(o => typeName(o)).join('、')}${crossed.length > 3 ? ` ほか ${crossed.length - 3} 個` : ''}と交わりました`)
  if (kbPen && crossesOwnStroke(kbPen.pts, b)) lead.push('描いている線と交わりました')
  state.cursor = b
  if (kbPen) { kbPen.pts.push(b); penPreview() }
  ui.status(b)
  ui.cursorMoved(b, lead.join('。'))
  requestRender()
}
/** i：描き始める（ペンを下ろす） */
export function freePenDown () {
  const c = kbCursor().slice()
  if (kbPen) { ui.announce('もう描いています。Esc で描き終えます。'); return }
  const layer = activeLayer(state.doc)
  if (layer.locked) { ui.announce(`レイヤ「${layer.name}」はロックされています。`); return }
  kbPen = { pts: [c] }
  penPreview()
  requestRender()
  ui.announce(`描き始めました。${coordText(c)}。動かすと線を描きます。Esc で描き終えます。`)
}
/** Esc：描き終える（ペンを上げる）。描いた線を手描きの線として加える */
export function freePenUp () {
  if (!kbPen) return false
  const { points, closed } = strokeShape(kbPen.pts)
  kbPen = null
  if (points.length < 2) { overlay.draw = null; requestRender(); ui.announce('線を描かずに描き終えました。'); return true }
  finishShape({ type: 'freehand', points, closed, style: drawStyle() })
  if (closed) setTimeout(() => ui.announce('始点に戻ったので、閉じた図形にしました。'), 900)
  return true
}
/** Backspace：描いているときに、最後に動いた 1 回を取り消す */
export function freeBack () {
  if (!kbPen) return false
  if (kbPen.pts.length < 2) { ui.announce('描き始めた位置です。これより前には戻せません。'); return true }
  kbPen.pts.pop()
  state.cursor = kbPen.pts[kbPen.pts.length - 1].slice()
  penPreview()
  ui.status(state.cursor)
  requestRender()
  ui.announce(`1 回戻しました。${coordText(state.cursor)}。`)
  return true
}
/**
 * s・Shift+S：1 回のキーで動く長さを変える
 * @param {1 | -1} dir
 */
export function freeStep (dir) {
  state.kbStep = nextStep(kbStep(), dir)
  try { localStorage.setItem(KB_STEP_KEY, String(state.kbStep)) } catch (e) { /* 保存できない環境 */ }
  ui.announce(`1 回に動く長さ：${state.kbStep} ミリ。`)
}
/** p：今の位置を読み上げる */
export function freeSay () {
  const c = kbCursor()
  const info = cursorInfo()
  ui.announce(`${coordText(c)}。${kbPen ? '描いています' : '描いていません'}。1 回に動く長さ ${kbStep()} ミリ。${info ? info + '。' : ''}`)
  ui.status(c)
  requestRender()
}
