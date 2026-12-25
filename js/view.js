// キャンバスへの描画と、画面座標 ⇔ 用紙座標（mm）の変換
import { state, shownLayer } from './store.js'
import { documentDots } from './raster.js'
import { outlineOf, bboxOf } from './model.js'
import { hiddenIds, memberIds, regionPolygon } from './groups.js'
import { DOT_SIZES, getProfile, edlPaperOf, PAPERS, printArea, isLandscape, cellLineUnits, isSwellDoc, isThermoDoc, isInkDoc } from './profiles.js'
import { documentInk } from './swell.js'
import { heightMap, heightImage } from './thermo.js'
import { inkToCanvas } from './io/export.js'
import { EDL_UNIT_X, EDL_UNIT_Y } from './io/edl.js'
import { rulerTicks } from './viewcalc.js'

export const canvas = document.getElementById('canvas')
const ctx = canvas.getContext('2d')
const wrap = document.getElementById('canvas-wrap')
let W = 0; let H = 0; let dpr = 1
const images = new Map() // 下絵の Image キャッシュ

export const toScreen = (x, y) => [x * state.view.zoom + state.view.panX, y * state.view.zoom + state.view.panY]
export const toDoc = (sx, sy) => [(sx - state.view.panX) / state.view.zoom, (sy - state.view.panY) / state.view.zoom]

export function resize () {
  const r = wrap.getBoundingClientRect()
  dpr = window.devicePixelRatio || 1
  W = r.width; H = r.height
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr)
  requestRender()
}
export const viewSize = () => [W, H]

export function zoomTo (z, cx = W / 2, cy = H / 2) {
  if (!Number.isFinite(z)) return
  z = Math.max(0.5, Math.min(60, z))
  const [x, y] = toDoc(cx, cy)
  state.view.zoom = z
  state.view.panX = cx - x * z
  state.view.panY = cy - y * z
  requestRender()
}
/** Show the point (x, y) mm at the middle of the view, keeping the zoom (at least `minZoom`). */
export function centerOn (x, y, minZoom = 9) {
  state.view.zoom = Math.max(state.view.zoom, minZoom)
  state.view.panX = W / 2 - x * state.view.zoom
  state.view.panY = H / 2 - y * state.view.zoom
  requestRender()
}
export function fitPage () {
  const p = state.doc.page
  const m = 24
  const z = Math.min((W - m * 2) / p.width, (H - m * 2) / p.height)
  state.view.zoom = Math.max(0.5, z)
  state.view.panX = (W - p.width * state.view.zoom) / 2
  state.view.panY = (H - p.height * state.view.zoom) / 2
  requestRender()
}

// 道具が描く一時的な図形（描きかけ）
export const overlay = { draw: null }

let pending = false
export function requestRender () {
  if (pending) return
  pending = true
  requestAnimationFrame(() => { pending = false; render() })
}

// 点の計算結果の保持。文書が変わったら bumpVersion() で捨てる
let dotsCache = { ver: -1, dots: [] }
let version = 0
export function bumpVersion () { version++; requestRender() }

export function currentDots () {
  if (dotsCache.ver === version && dotsCache.doc === state.doc && dotsCache.snap === state.previewSnap && dotsCache.page === state.viewPage) return dotsCache.dots
  const dots = documentDots(state.doc, { snap: state.previewSnap, merge: state.previewSnap, aux: state.showAux !== false, page: state.viewPage || 1 })
  dotsCache = { ver: version, doc: state.doc, dots, snap: state.previewSnap, page: state.viewPage }
  return dots
}

// 立体コピーの描画モードのインク（文書が変わったら捨てる）
let inkCache = { ver: -1, ink: [] }
export function currentInk () {
  if (inkCache.ver === version && inkCache.doc === state.doc && inkCache.page === state.viewPage) return inkCache.ink
  const ink = documentInk(state.doc, { page: state.viewPage || 1 })
  inkCache = { ver: version, doc: state.doc, ink, page: state.viewPage }
  return ink
}

// サーモフォームの原型モードの高さの図（0.25mm の格子。高いほど濃い灰色と陰影）を描いた canvas
let heightCache = { ver: -1, canvas: null }
export function currentHeightCanvas () {
  if (heightCache.ver === version && heightCache.doc === state.doc && heightCache.page === state.viewPage && heightCache.w === state.doc.page.width && heightCache.h === state.doc.page.height) return heightCache.canvas
  const hm = heightMap(state.doc, { res: 0.25, page: state.viewPage || 1 })
  const c = document.createElement('canvas')
  c.width = hm.nx; c.height = hm.ny
  c.getContext('2d').putImageData(new ImageData(heightImage(hm), hm.nx, hm.ny), 0, 0)
  heightCache = { ver: version, doc: state.doc, canvas: c, page: state.viewPage, max: hm.max, w: state.doc.page.width, h: state.doc.page.height }
  return c
}

// 下絵の色：白黒にしてから、暗い所をその色にする（白は白のまま）。点の黒と見分けやすくするため
const TINT_COLORS = { blue: '#2563eb', red: '#dc2626', green: '#16a34a' }
const tinted = new Map()
function tintedImage (u, img) {
  const srcLen = typeof u.src === 'string' ? u.src.length : 0
  const key = `${u.id}:${u.tint}:${srcLen}`
  if (tinted.has(key)) return tinted.get(key)
  const c = document.createElement('canvas')
  c.width = img.naturalWidth || 1; c.height = img.naturalHeight || 1
  const g = c.getContext('2d')
  g.filter = u.tint === 'invert' ? 'grayscale(1) invert(1)' : 'grayscale(1)'
  g.drawImage(img, 0, 0)
  g.filter = 'none'
  if (TINT_COLORS[u.tint]) { g.globalCompositeOperation = 'lighten'; g.fillStyle = TINT_COLORS[u.tint]; g.fillRect(0, 0, c.width, c.height) }
  for (const k of tinted.keys()) if (k.startsWith(u.id + ':')) tinted.delete(k)
  tinted.set(key, c)
  return c
}
export function render () {
  const { doc, view } = state
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, W, H)
  const z = view.zoom
  // 用紙
  const [px, py] = toScreen(0, 0)
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 2
  ctx.fillStyle = '#fff'
  ctx.fillRect(px, py, doc.page.width * z, doc.page.height * z)
  ctx.restore()

  ctx.save()
  ctx.beginPath(); ctx.rect(px, py, doc.page.width * z, doc.page.height * z); ctx.clip()

  // 下絵：いま見ているページの、表示している下絵レイヤの画像（レイヤの順に、奥から）
  const liveUnderlays = new Set(doc.layers.filter(l => l.role === 'underlay').flatMap(l => (l.images || []).map(u => u.id)))
  for (const id of images.keys()) if (!liveUnderlays.has(id)) images.delete(id)
  for (const k of tinted.keys()) if (!liveUnderlays.has(k.split(':', 1)[0])) tinted.delete(k)
  for (const u of doc.layers.filter(l => l.role === 'underlay' && shownLayer(l)).flatMap(l => l.images || [])) {
    if (u.visible === false || typeof u.src !== 'string' || !/^data:image\//i.test(u.src)) continue
    let img = images.get(u.id)
    if (!img || img.src !== u.src) {
      img = new Image(); img.onload = requestRender; img.src = u.src
      images.set(u.id, img)
    }
    if (!img.complete || !img.naturalWidth) continue
    ctx.save()
    ctx.globalAlpha = u.opacity != null ? u.opacity : 0.4
    const [ux, uy] = toScreen(u.x, u.y)
    const W0 = u.w * z; const H0 = u.h * z
    if (u.rotate) { const cx = ux + W0 / 2; const cy = uy + H0 / 2; ctx.translate(cx, cy); ctx.rotate(u.rotate * Math.PI / 180); ctx.translate(-cx, -cy) }
    const src = u.tint && u.tint !== 'none' ? tintedImage(u, img) : img
    const c = u.crop || { l: 0, t: 0, r: 0, b: 0 }
    const iw = img.naturalWidth || 1; const ih = img.naturalHeight || 1
    const fw = Math.max(0.01, 1 - c.l - c.r); const fh = Math.max(0.01, 1 - c.t - c.b)
    ctx.drawImage(src, c.l * iw, c.t * ih, fw * iw, fh * ih, ux + c.l * W0, uy + c.t * H0, fw * W0, fh * H0)
    ctx.restore()
  }

  // まねて描く練習の見本（薄い橙の点。印刷・書き出しはしない）
  if (state.practice && state.practice.show && state.practice.dots) {
    ctx.save(); ctx.fillStyle = 'rgba(234,88,12,.28)'
    for (const d of state.practice.dots) {
      const r = (DOT_SIZES[d.size] || DOT_SIZES.M).d / 2 * z * 1.25
      const [sx, sy] = toScreen(d.x, d.y)
      ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.5, r), 0, Math.PI * 2); ctx.fill()
    }
    ctx.restore()
  }
  // 方眼
  if (state.showGrid && Number.isFinite(state.gridSize) && state.gridSize > 0) {
    const g = state.gridSize
    ctx.strokeStyle = 'rgba(29,78,216,.12)'; ctx.lineWidth = 1
    ctx.beginPath()
    for (let x = 0; x <= doc.page.width; x += g) { const [sx] = toScreen(x, 0); ctx.moveTo(Math.round(sx) + 0.5, py); ctx.lineTo(Math.round(sx) + 0.5, py + doc.page.height * z) }
    for (let y = 0; y <= doc.page.height; y += g) { const [, sy] = toScreen(0, y); ctx.moveTo(px, Math.round(sy) + 0.5); ctx.lineTo(px + doc.page.width * z, Math.round(sy) + 0.5) }
    ctx.stroke()
  }
  // 中心線
  if (state.showCenter) {
    ctx.save(); ctx.strokeStyle = 'rgba(220,38,38,.35)'; ctx.setLineDash([6, 4]); ctx.lineWidth = 1
    const [cx, cy] = toScreen(doc.page.width / 2, doc.page.height / 2)
    ctx.beginPath(); ctx.moveTo(Math.round(cx) + 0.5, py); ctx.lineTo(Math.round(cx) + 0.5, py + doc.page.height * z)
    ctx.moveTo(px, Math.round(cy) + 0.5); ctx.lineTo(px + doc.page.width * z, Math.round(cy) + 0.5); ctx.stroke(); ctx.restore()
  }
  // 点字のマス目（1マス=15目盛り、1行=31目盛り）と行・マスの番号（エーデルの定規のように）。横置きでは、点を打てる範囲の左上から
  if (state.showCells) {
    const cw = 15 * EDL_UNIT_X; const lh = cellLineUnits(doc.settings) * EDL_UNIT_Y // 1マス 15・1行 31 ドット（両面タイプは 39）
    const pp = PAPERS[doc.page.paper] || {}
    const land = isLandscape(doc.page)
    const pa = land ? printArea(doc.page) : { x: 0, y: 0 }
    const gw = land ? Math.floor(pa.w / cw + 1e-6) * cw : Math.min(doc.page.width, pp.cols ? pp.cols * cw : doc.page.width) // 点字用紙なら 32（40）マス × 22（24）行まで
    const gh = land ? Math.floor(pa.h / lh + 1e-6) * lh : Math.min(doc.page.height, pp.rows ? pp.rows * lh : doc.page.height)
    const [gx0, gy0] = toScreen(pa.x, pa.y)
    ctx.save()
    ctx.strokeStyle = 'rgba(190,24,93,.18)'; ctx.lineWidth = 1
    ctx.beginPath()
    for (let x = 0; x <= gw + 0.01; x += cw) { const [sx] = toScreen(pa.x + x, 0); ctx.moveTo(Math.round(sx) + 0.5, gy0); ctx.lineTo(Math.round(sx) + 0.5, gy0 + gh * z) }
    for (let y = 0; y <= gh + 0.01; y += lh) { const [, sy] = toScreen(0, pa.y + y); ctx.moveTo(gx0, Math.round(sy) + 0.5); ctx.lineTo(gx0 + gw * z, Math.round(sy) + 0.5) }
    ctx.stroke()
    if (lh * z > 9) {
      ctx.fillStyle = 'rgba(190,24,93,.7)'; ctx.font = `${Math.min(12, lh * z * 0.45)}px system-ui`; ctx.textBaseline = 'middle'
      for (let r = 0, y = 0; y + lh <= gh + 0.01; y += lh, r++) { const [, sy] = toScreen(0, pa.y + y + lh / 2); ctx.fillText(String(r + 1), gx0 + 2, sy) }
      ctx.textAlign = 'center'; ctx.textBaseline = 'top'
      for (let c = 0, x = 0; x + cw <= gw + 0.01; x += cw, c++) { if ((c + 1) % 5 === 0) { const [sx] = toScreen(pa.x + x + cw / 2, 0); ctx.fillText(String(c + 1), sx, gy0 + 2) } }
    }
    ctx.restore()
  }

  // ESA721 で点を打てる範囲（横置きなら、回した範囲）
  const profile = getProfile(doc.profile)
  if (profile.id === 'esa721' && state.showPrintArea !== false) {
    const a = printArea(doc.page)
    const hx = profile.grid.dx / 2; const hy = profile.grid.dy / 2
    if (a.x > 0.01 || a.y > 0.01 || a.x + a.w + hx < doc.page.width || a.y + a.h + hy < doc.page.height) {
      ctx.save(); ctx.setLineDash([4, 4]); ctx.strokeStyle = 'rgba(200,60,60,.5)'
      const [ax, ay] = toScreen(a.x, a.y); const [bx, by] = toScreen(a.x + a.w + hx, a.y + a.h + hy)
      ctx.strokeRect(ax + 0.5, ay + 0.5, bx - ax, by - ay)
      ctx.restore()
    }
  }


  const layerColor = new Map(doc.layers.map(l => [l.id, l.color]))
  const multi = doc.layers.filter(l => shownLayer(l) && l.role !== 'underlay').length > 1
  // 図形の線
  if (state.display === 'vector' || state.display === 'both') {
    ctx.lineWidth = 1.2
    const hidden = hiddenIds(doc)
    for (const l of doc.layers) {
      if (!shownLayer(l)) continue
      ctx.strokeStyle = state.display === 'vector' ? l.color : 'rgba(80,90,110,.55)'
      if (l.clip) { // 分図：打つ範囲の外は描かない。範囲の縁を破線で示す
        const [cx0, cy0] = toScreen(l.clip.x, l.clip.y)
        ctx.save(); ctx.beginPath(); ctx.rect(cx0, cy0, l.clip.w * z, l.clip.h * z); ctx.clip()
        for (const o of l.objects) if (!hidden.has(o.id)) drawOutline(o)
        ctx.restore()
      } else for (const o of l.objects) if (!hidden.has(o.id)) drawOutline(o)
    }
  }
  // サーモフォームの原型：高さの図（高いほど濃い）
  if (state.display !== 'vector' && isThermoDoc(doc)) {
    const c = currentHeightCanvas()
    ctx.save()
    ctx.imageSmoothingEnabled = z < 4
    ctx.drawImage(c, px, py, doc.page.width * z, doc.page.height * z)
    ctx.restore()
  }
  // 立体コピー：黒い線・面・点（インク）
  if (state.display !== 'vector' && isSwellDoc(doc)) {
    ctx.save()
    ctx.translate(px, py); ctx.scale(z, z)
    inkToCanvas(ctx, currentInk(), { color: state.display === 'tactile' ? '#6b7280' : '#111' })
    ctx.restore()
  }
  // 点
  if (state.display !== 'vector' && !isInkDoc(doc)) {
    const dots = currentDots()
    const tactile = state.display === 'tactile'
    for (const d of dots) {
      const r = (DOT_SIZES[d.size] || DOT_SIZES.M).d / 2 * z
      const [sx, sy] = toScreen(d.x, d.y)
      if (sx < -r || sy < -r || sx > W + r || sy > H + r) continue
      if (tactile) {
        const gr = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.35, r * 0.1, sx, sy, r * 1.1)
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#d6d9de'); gr.addColorStop(1, '#8b9099')
        ctx.fillStyle = gr
      } else {
        ctx.fillStyle = multi ? layerColor.get(d.layer) || '#111' : '#111'
      }
      ctx.beginPath()
      ctx.arc(sx, sy, Math.max(0.8, r), 0, Math.PI * 2)
      if (d.size === 'A') { // 補点：印刷しない目印。灰色の小さな輪
        ctx.strokeStyle = 'rgba(120,120,140,.8)'; ctx.lineWidth = 1; ctx.stroke()
      } else if (d.side === 'back') { // 裏面の点は輪で表す（表から触るとへこみ）
        ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = Math.max(1, r * 0.35); ctx.stroke()
      } else ctx.fill()
    }
  }
  // 分図の範囲の縁（打つのはこの中だけ）
  for (const l of doc.layers) {
    if (!shownLayer(l) || !l.clip) continue
    const [cx0, cy0] = toScreen(l.clip.x, l.clip.y)
    ctx.save(); ctx.setLineDash([8, 4]); ctx.strokeStyle = 'rgba(126,34,206,.6)'; ctx.lineWidth = 1.5
    ctx.strokeRect(cx0, cy0, l.clip.w * z, l.clip.h * z); ctx.restore()
  }
  // 点字の読み（墨字）を重ねて表示
  if (state.showReading) {
    ctx.save()
    ctx.font = `${Math.max(10, Math.min(16, 3 * z))}px system-ui`; ctx.textBaseline = 'bottom'
    for (const l of doc.layers) {
      if (!shownLayer(l)) continue
      for (const o of l.objects) {
        if (o.type !== 'braille' || !o.text) continue
        const b = bboxOf(o, doc)
        const [sx, sy] = toScreen(b.minX, b.minY - 0.8)
        const t = o.text.replace(/\n/g, ' ')
        const w = ctx.measureText(t).width
        ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(sx - 2, sy - 16, w + 4, 16)
        ctx.fillStyle = '#7e22ce'; ctx.fillText(t, sx, sy)
      }
    }
    ctx.restore()
  }
  ctx.restore()

  // 選んだ図形が属する領域グループの範囲（破線の緑）
  if (state.selection.size && doc.groups && doc.groups.length) {
    ctx.save()
    ctx.strokeStyle = '#059669'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4])
    for (const g of doc.groups) {
      if (g.kind !== 'region') continue
      const ids = memberIds(doc, g)
      if (!ids.some(id => state.selection.has(id))) continue
      const poly = regionPolygon(doc, g)
      if (!poly) continue
      ctx.beginPath()
      poly.forEach((p, i) => { const [sx, sy] = toScreen(p[0], p[1]); i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy) })
      ctx.closePath(); ctx.stroke()
    }
    ctx.restore()
  }
  // 選択
  if (state.selection.size) {
    ctx.save()
    ctx.strokeStyle = '#2563eb'; ctx.lineWidth = 1.5
    for (const l of doc.layers) if (shownLayer(l)) for (const o of l.objects) if (state.selection.has(o.id)) drawOutline(o)
    const b = selectionScreenBox()
    if (b) {
      ctx.setLineDash([5, 4]); ctx.lineWidth = 1
      ctx.strokeRect(b.x, b.y, b.w, b.h)
      ctx.setLineDash([])
      ctx.fillStyle = '#fff'
      for (const h of handles(b)) {
        ctx.beginPath()
        if (h.id === 'rot') ctx.arc(h.x, h.y, 6, 0, Math.PI * 2)
        else ctx.rect(h.x - 5, h.y - 5, 10, 10)
        ctx.fill(); ctx.stroke()
      }
    }
    ctx.restore()
  }

  // 検査・比較の印（near: 近すぎる点など、only-a: この図だけにある点、only-b: 比べた図だけにある点）
  if (state.marks && state.marks.length) {
    ctx.save(); ctx.lineWidth = 2
    const col = { check: '#ea580c', a: '#dc2626', b: '#2563eb' }
    for (const m of state.marks) {
      const [sx, sy] = toScreen(m.x, m.y)
      ctx.strokeStyle = col[m.kind] || '#ea580c'
      ctx.beginPath(); ctx.arc(sx, sy, Math.max(6, 1.6 * z), 0, Math.PI * 2); ctx.stroke()
      if (m.x2 != null) { // 2 点を結ぶ印（点字と、いちばん近い線の点）
        const [tx, ty] = toScreen(m.x2, m.y2)
        ctx.setLineDash([5, 3]); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke(); ctx.setLineDash([])
        ctx.beginPath(); ctx.rect(tx - 5, ty - 5, 10, 10); ctx.stroke()
      }
    }
    ctx.restore()
  }

  // ガイド（画面いっぱいの細い線。動かしている線は破線。定規の上で離すと消えるときは赤）
  if (state.showGuides !== false && ((state.guides && state.guides.length) || state.guidePreview)) {
    ctx.save(); ctx.lineWidth = 1
    const line = (g) => {
      ctx.beginPath()
      if (g.axis === 'x') { const x = Math.round(toScreen(g.at, 0)[0]) + 0.5; ctx.moveTo(x, 0); ctx.lineTo(x, H) } else { const y = Math.round(toScreen(0, g.at)[1]) + 0.5; ctx.moveTo(0, y); ctx.lineTo(W, y) }
      ctx.stroke()
    }
    ctx.strokeStyle = state.lockGuides ? 'rgba(8,145,178,.45)' : 'rgba(8,145,178,.85)'
    for (const g of state.guides || []) line(g)
    if (state.guidePreview) { ctx.setLineDash([5, 3]); ctx.strokeStyle = state.guidePreview.remove ? '#dc2626' : '#0891b2'; line(state.guidePreview) }
    ctx.restore()
  }

  // 描きかけ
  if (overlay.draw) { ctx.save(); overlay.draw(ctx); ctx.restore() }

  // キーボードカーソル
  if (state.cursor) {
    const [cx, cy] = toScreen(state.cursor[0], state.cursor[1])
    ctx.save(); ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.moveTo(cx - 10, cy); ctx.lineTo(cx + 10, cy); ctx.moveTo(cx, cy - 10); ctx.lineTo(cx, cy + 10); ctx.stroke()
    ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.stroke()
    ctx.restore()
  }

  if (state.showRuler) drawRulers()
}

// 定規（上と左。用紙の左上が 0 の mm 目盛り）。マウス・キーボードのカーソルの位置に印
export const RULER = 18 // 定規の幅（ピクセル）
function drawRulers () {
  const { zoom, panX, panY } = state.view
  const dark = getComputedStyle(document.documentElement).getPropertyValue('--surface').trim()
  ctx.save()
  ctx.fillStyle = dark || '#f8fafc'
  ctx.fillRect(0, 0, W, RULER); ctx.fillRect(0, 0, RULER, H)
  const fg = getComputedStyle(document.documentElement).getPropertyValue('--text-2').trim() || '#64748b'
  ctx.strokeStyle = fg; ctx.fillStyle = fg; ctx.lineWidth = 1
  ctx.font = '10px system-ui'
  // 用紙の範囲を色で
  ctx.save(); ctx.globalAlpha = 0.12; ctx.fillStyle = '#2563eb'
  ctx.fillRect(panX, 0, state.doc.page.width * zoom, RULER); ctx.fillRect(0, panY, RULER, state.doc.page.height * zoom)
  ctx.restore()
  const tx = rulerTicks(zoom, panX, W); const ty = rulerTicks(zoom, panY, H)
  ctx.beginPath()
  for (const v of tx.minor) { const x = Math.round(panX + v * zoom) + 0.5; if (x > RULER) { ctx.moveTo(x, RULER); ctx.lineTo(x, RULER - 4) } }
  for (const v of tx.major) { const x = Math.round(panX + v * zoom) + 0.5; if (x > RULER) { ctx.moveTo(x, RULER); ctx.lineTo(x, 2) } }
  for (const v of ty.minor) { const y = Math.round(panY + v * zoom) + 0.5; if (y > RULER) { ctx.moveTo(RULER, y); ctx.lineTo(RULER - 4, y) } }
  for (const v of ty.major) { const y = Math.round(panY + v * zoom) + 0.5; if (y > RULER) { ctx.moveTo(RULER, y); ctx.lineTo(2, y) } }
  ctx.moveTo(0, RULER + 0.5); ctx.lineTo(W, RULER + 0.5); ctx.moveTo(RULER + 0.5, 0); ctx.lineTo(RULER + 0.5, H)
  ctx.stroke()
  ctx.textBaseline = 'top'
  for (const v of tx.major) { const x = panX + v * zoom; if (x > RULER + 2) ctx.fillText(String(v), x + 2, 1) }
  for (const v of ty.major) {
    const y = panY + v * zoom
    if (y <= RULER + 2) continue
    ctx.save(); ctx.translate(1, y + 2); ctx.rotate(Math.PI / 2); ctx.fillText(String(v), 0, -RULER + 2); ctx.restore()
  }
  // 位置の印（カーソル、なければマウスの位置）
  const p = state.cursor || state.hoverPos
  if (p) {
    ctx.fillStyle = '#dc2626'
    const x = panX + p[0] * zoom; const y = panY + p[1] * zoom
    if (x > RULER) { ctx.beginPath(); ctx.moveTo(x, RULER); ctx.lineTo(x - 4, RULER - 6); ctx.lineTo(x + 4, RULER - 6); ctx.fill() }
    if (y > RULER) { ctx.beginPath(); ctx.moveTo(RULER, y); ctx.lineTo(RULER - 6, y - 4); ctx.lineTo(RULER - 6, y + 4); ctx.fill() }
  }
  ctx.fillStyle = dark || '#f8fafc'; ctx.fillRect(0, 0, RULER, RULER)
  ctx.fillStyle = fg; ctx.fillText('mm', 1, 4)
  ctx.restore()
}

function drawOutline (o) {
  if (o.type === 'dots' || o.type === 'braille' || o.type === 'marker') {
    const b = bboxOf(o, state.doc)
    if (!b) return
    const [x0, y0] = toScreen(b.minX - 1, b.minY - 1); const [x1, y1] = toScreen(b.maxX + 1, b.maxY + 1)
    ctx.save(); ctx.setLineDash([2, 3]); ctx.strokeRect(x0, y0, x1 - x0, y1 - y0); ctx.restore()
    return
  }
  const { paths, closed } = outlineOf(o)
  ctx.beginPath()
  for (const p of paths) {
    p.forEach((q, i) => { const [sx, sy] = toScreen(q[0], q[1]); i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy) })
    if (closed) ctx.closePath()
  }
  ctx.stroke()
}

export function selectionScreenBox () {
  let b = null
  for (const l of state.doc.layers) {
    for (const o of l.objects) {
      if (!state.selection.has(o.id)) continue
      const ob = bboxOf(o, state.doc)
      if (!ob) continue
      b = b ? { minX: Math.min(b.minX, ob.minX), minY: Math.min(b.minY, ob.minY), maxX: Math.max(b.maxX, ob.maxX), maxY: Math.max(b.maxY, ob.maxY) } : ob
    }
  }
  if (!b) return null
  const [x0, y0] = toScreen(b.minX, b.minY); const [x1, y1] = toScreen(b.maxX, b.maxY)
  const pad = 6
  return { x: x0 - pad, y: y0 - pad, w: Math.max(1, x1 - x0) + pad * 2, h: Math.max(1, y1 - y0) + pad * 2, doc: b }
}

export function handles (b) {
  const { x, y, w, h } = b
  return [
    { id: 'nw', x, y }, { id: 'n', x: x + w / 2, y }, { id: 'ne', x: x + w, y },
    { id: 'e', x: x + w, y: y + h / 2 }, { id: 'se', x: x + w, y: y + h },
    { id: 's', x: x + w / 2, y: y + h }, { id: 'sw', x, y: y + h }, { id: 'w', x, y: y + h / 2 },
    { id: 'rot', x: x + w / 2, y: y - 22 }
  ]
}

// 道具から使う描画補助
export function strokePath (c, pts, closed = false, color = '#2563eb', dash = null) {
  if (!pts.length) return
  c.strokeStyle = color; c.lineWidth = 1.5
  if (dash) c.setLineDash(dash)
  c.beginPath()
  pts.forEach((q, i) => { const [sx, sy] = toScreen(q[0], q[1]); i ? c.lineTo(sx, sy) : c.moveTo(sx, sy) })
  if (closed) c.closePath()
  c.stroke()
  c.setLineDash([])
}
export function drawDots (c, dots, color = 'rgba(37,99,235,.85)') {
  c.fillStyle = color
  for (const d of dots) {
    const [sx, sy] = toScreen(d.x, d.y)
    const r = Math.max(0.8, (DOT_SIZES[d.size] || DOT_SIZES.M).d / 2 * state.view.zoom)
    c.beginPath(); c.arc(sx, sy, r, 0, Math.PI * 2); c.fill()
  }
}
