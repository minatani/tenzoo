// @ts-check
// エーデルのデータ（.edl・.ezi・.sebk）と .edlx を、tenzoo の図（レイヤと図形）にする。アプリとコマンドライン版で使う（DOM を使わない）
import { newDocument, newLayer, newId, defaultStyle } from '../model.js'
import { parseEDL } from './edl.js'
import { combineEdlEzi, parseSEBK, sebkFigures } from './ezi.js'
/** @import { EdlDot, DotsShape, ImportedLayer } from '../../types/tenzoo.js' */
/** @typedef {{ name?: string, legacy?: boolean | null }} EdelReadOptions */

/**
 * edlText・eziText（どちらかは null でもよい）から、レイヤの並びを作る。opts: { name: ファイル名（.edlx か）、legacy }
 * 戻り値: { paper: 'B5'|'A4', layers: [{ name, visible, side, objects }], message }
 * @param {string | null} edlText
 * @param {string | null} eziText
 * @param {EdelReadOptions} [opts]
 */
export function edelLayers (edlText, eziText, title = 'エーデル', opts = {}) {
  /** @type {ImportedLayer[]} */
  const layers = []
  if (edlText && !eziText) {
    const edl = parseEDL(edlText, opts)
    const firstNonEmpty = edl.pages.findIndex(pg => pg.dots.length > 0)
    const visibleIdx = firstNonEmpty >= 0 ? firstNonEmpty : 0
    edl.pages.forEach((pg, i) => {
      const pre = edl.pages.length > 1 ? `${title} ${i + 1}ページ` : title
      const front = pg.dots.filter(d => d.side === 'front'); const back = pg.dots.filter(d => d.side === 'back')
      /** @param {EdlDot[]} ds @returns {DotsShape} */
      const mk = ds => ({ id: newId(), type: 'dots', source: 'edl', points: ds.map(d => [d.x, d.y, d.size]), style: defaultStyle() })
      // 複数ページ（.edlx・.sebk の図）：レイヤにページの番号を付けておき、書き出すときに同じページに戻す
      const page = edl.pages.length > 1 ? { page: i + 1 } : {}
      if (front.length) layers.push({ name: pre, visible: i === visibleIdx, objects: [mk(front)], ...page })
      if (back.length) layers.push({ name: pre + '（裏面）', visible: i === visibleIdx, side: 'back', objects: [mk(back)], ...page })
    })
    const n = edl.pages.reduce((a, p) => a + p.dots.length, 0)
    const aux = edl.pages.reduce((a, p) => a + p.dots.filter(d => d.size === 'A').length, 0)
    return {
      paper: edl.paper,
      layers,
      message: `エーデルの点図（点 ${n} 個${aux ? `、うち補点 ${aux} 個（印刷しない）` : ''}${edl.pages.length > 1 ? `、${edl.pages.length} ページ。2ページ目以降は隠したレイヤです` : ''}）を読み込みました。` +
        (edl.legacy ? '以前の両面用 .edl（裏の点を大きさ 4～6 で書いたもの）として読みました。保存し直すときは .edlx にしてください。' : '')
    }
  }
  const c = combineEdlEzi(edlText, eziText, opts)
  for (const l of c.layers) layers.push({ ...l, name: `${title}：${l.name}` })
  return {
    paper: c.paper,
    layers,
    message: `エーデルの図を読み込みました。線 ${c.stats.elements} 本から図形 ${c.stats.shown} 個` +
      (edlText ? `、.edl だけにある点 ${c.stats.restDots} 個` : '') + (c.stats.hidden ? `、.edl に無い図形 ${c.stats.hidden} 個（隠したレイヤ）` : '') + '。'
  }
}

/**
 * エーデルのデータから、新しい図を作る。戻り値: { document, message }
 * @param {string | null} edlText
 * @param {string | null} eziText
 * @param {EdelReadOptions} [opts]
 */
export function edelDocument (edlText, eziText, title = 'エーデル', opts = {}) {
  const r = edelLayers(edlText, eziText, title, opts)
  const doc = newDocument(r.paper === 'A4' ? 'EA4' : 'EB5')
  doc.meta = { ...doc.meta, title }
  doc.profile = 'esa721'
  doc.layers = r.layers.map((g, i) => ({ ...newLayer(g.name, i), visible: g.visible !== false, side: g.side || 'front', objects: g.objects, ...(g.page ? { page: g.page } : {}) }))
  if (!doc.layers.length) doc.layers.push(newLayer('レイヤ 1'))
  doc.activeLayer = doc.layers[0].id
  doc.settings = { ...doc.settings, minDist: 0 } // 取り込んだ点の位置関係を保つ
  if (doc.layers.some(l => l.side === 'back')) doc.page.duplex = true // .edlx（裏の点がある）：裏点使用モード
  return { document: doc, message: r.message }
}

/**
 * .sebk（.edl と .ezi の入れ物）の文字列から、新しい図を作る。
 * opts.ezi = false：.ezi を使わず、.edl の点だけを読む（点はエーデルとまったく同じ。線や円は図形にならない）
 * @param {string} text
 * @param {{ ezi?: boolean }} [opts]
 */
export function sebkDocument (text, title = 'エーデル', opts = {}) {
  const entries = parseSEBK(text)
  const figs = sebkFigures(entries)
  if (figs.length > 1) { // 複数の図（Zu_1.edl, Zu_2.edl, …）：ページの順に、1 図 1 ページとして読む（.ezi は使わない）
    const r = edelDocument(figs.map(f => f.edl).join('\r\n'), null, title)
    return { ...r, message: r.message + `.sebk の図 ${figs.length} つ（${figs.map(f => f.name).join('、')}）を、ページの順に読みました。` }
  }
  const edl = (entries.find(e => /\.edl$/i.test(e.name)) || {}).body || null
  const ezi = opts.ezi === false && edl ? null : (entries.find(e => /\.ezi$/i.test(e.name)) || {}).body || null
  return edelDocument(edl, ezi, title)
}
