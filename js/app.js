// tenzoo のアプリ本体：パネル、ダイアログ、ファイル操作、キー操作
import {
  state, on, commit, notify, undo, redo, canUndo, canRedo, loadDocument as storeLoadDocument, selectedObjects, replaceObject,
  deleteSelection, copySelection, paste, duplicateSelection, selectAll, arrange, flattenSelection,
  cutSelection, setClipboard, hasClipboard, clipboardObjects, pasteInPlace, selectInverse, selectNone, alignSelection, distributeSelection, arrangeStep,
  addLayer, deleteLayer, duplicateLayer, moveLayer, mergeLayers, moveSelectionToLayer, addObject, transformSelection, shownLayer, pagesOf,
  selectionBox, historyList, gotoHistory, exportHistory, replaceDocument, addGroup, updateGroup, removeGroup, selectGroup, replaceGroupExpression
} from './store.js'
import { GROUP_KINDS, RULE_TARGETS, makeGroup, groupMembers, memberIds, hiddenIds, groupsOf, describeGroup, describeRule, targetsOf, expressionOf, ruleFrom, matchesRule, regionPolygon, insideRegion, valueLabel, LINE_LABEL } from './groups.js'
import { buildProject, readProject, isProject, isNewerFormat, finishedDocument, workspaceOf, applyWorkspace, PROJECT_VERSION } from './project.js'
import { APP_VERSION } from './version.js'
import * as storage from './storage.js'
import { SAVE_FORMATS, KEEP_ALL, formatOfName, fileNameFor, fileText, windowTitle, fileLabel, pushRecent, overwriteTarget, isLibraryFile, restoredFile } from './files.js'
import { ALIGN_MODES, clipboardText, parseClipboard, selectionUnits } from './edit.js'
import { SHORTCUTS, searchCommands, filterShortcuts, DOC_LIST, EXAMPLE_FIGURES, FULL_ONLY_EXAMPLES, CHANGES, formatBytes, reportText, swVersion, compareVersions } from './help.js'
import { canRevert, revertReason, copyName, describeExport, rememberExport, EXPORT_DEFAULT, PRINT_WHICH, PRINT_SIDES, printPages, printSide, printHTML, printSummary, fileInfoRows, usableRecent, recentLibraryIndex, recentEntry, syncRecent, removeRecent, describeRecent } from './filemenu.js'
import { brfToLines, textToLines, besToLines, layoutLines, brailleObjects, csvToChartTable, geojsonToObjects, decodeText } from './importing.js'
import { isBES, parseBES } from './io/bes.js'
import { figureOf, figureArea, CENTER_MODES, centerOffset, fitFactor, moveFigure, scaleFigure, outsideObjects, tidyDocument, figureStats, describeStats } from './figure.js'
import { TITLE_ALIGNS, cellGrid, titlePlacement, pageNumberPlacement, legendItems, buildLegend, buildNumberLine, buildNorthArrow, NORTH_LABELS } from './insert.js'
import { listLibrary, saveToLibrary, loadEntry, duplicateEntries, deleteEntries, renameEntry, sortEntries, describeEntry, projectFromFile, copyName as libCopyName, LIB_THUMB_W } from './library.js'
import { runScriptInWorker } from './script/run.js'
import { edelLayers } from './io/edel-doc.js'
import { canvas, resize, fitPage, zoomTo, requestRender, bumpVersion, viewSize, currentDots, centerOn } from './view.js'
import { REAL_ZOOM, zoomPercent, zoomOfPercent, fitBox, dotsBox, adjacentPage, DISPLAY_MODES, nextDisplay, addGuide, sortGuides, describeGuide, panStep } from './viewcalc.js'
import { snapCell, initTools, TOOL_HINTS, finishPoly, cancelTool, isDrawingPoly, keyboardCursor, keyboardAction, setCursor, cursorInfo, hasKeyboardDraft, setSpace, freeMove, freePenDown, freePenUp, freeBack, freeStep, freeSay, isKeyboardPenDown } from './tools.js'
import { dirOfKey } from './kbdraw.js'
import { ERASER_SIZES, ERASER_MIN, ERASER_LABELS, ERASER_NOTE, eraserPreset, eraserRadius } from './eraser.js'
import { say, describeObject, docSummary as summaryText, typeName } from './a11y.js'
import { newDocument, newLayer, newId, defaultStyle, defaultFill, bboxOf, activeLayer, isClosed, MARKERS, GRAPH_FUNCS, transformObject, normalizeDocument, stampDocument, FORMAT_VERSION, isDuplex, backObjectCount, isUnderlayLayer, drawingLayers, pageUnderlay, underlayImages, brailleCells } from './model.js'
import { PATTERNS, PATTERN_IDS, generatePattern } from './patterns.js'
import { PROFILES, PAPERS, DOT_SIZES, getProfile, edlPaperOf, paperChoices, paperDevices, printArea, isLandscape, cellLineUnits, CELL_LINE_UNITS, isSwellDoc, isThermoDoc, isInkDoc, inkProfileOf, clampAdjustable, MIN_ADJUSTABLE, isDirectDoc, thermoName, paperDefaultSize, PRINTERS_3D, matchPrinter3D } from './profiles.js'
import { SWELL, SWELL_WIDTHS, lineWidthOf, documentInk, objectInk } from './swell.js'
import { THERMO, THERMO_HEIGHTS, heightOf, documentToSTL } from './thermo.js'
import { documentDots, deviceDots, objectDots } from './raster.js'
import { thumbOf, THUMB_W, THUMB_H } from './thumb.js'
import { kanaToBraille, bitsToUnicode, SIX_KEY, brailleToKana } from './braille.js'
import { FULL } from './edition.js'
import { profileChoices, paperAvailable, editionIssue } from './profiles.js'
import { kanjiToKana, kanjiModelsReady, canKeepModels, hasKanji, KANJI_MODEL_MB } from './kanji.js'
import { parseEDL, bytesToLatin1, latin1ToBytes, isEDL, EDL_UNIT_X, EDL_UNIT_Y } from './io/edl.js'
import { isEZI, parseSEBK, writeSEBK, writeSEBKFigures, sebkFigures, combineEdlEzi, buildEdelFiles, UNIT_AVG } from './io/ezi.js'
import { encodeESA } from './io/esa.js'
import { parseEBK } from './io/ebk.js'
import { parseHEBK } from './io/hebk.js'
import { parseTZK } from './io/tzk.js'
import { checkDocument, withoutDot, mergeCount, CHECK, BANA } from './check.js'
import { parseAngleList } from './marks.js'
import { splitDocument, auxGridObject, auxLineObjects, removeAux, moveLayerToPage, copyLayerToPage, toggleReadingArrow, READING_ARROW, copyPageAsStep, pageFocus, deletePage, nextLayerName } from './layout.js'
import { EXERCISES, exerciseDots, compareWithModel, practiceAdvice } from './practice.js'
import { buildChart, parseChartTable, chartTableText, chartSignature, guideAdvice, CHART_TYPES, GUIDES, guideChoices, defaultGuide } from './chart.js'
import { dotsToSVG, dotsToPNG, dotsToPDF, inkToSVG, inkToPNG, inkToPDF, inkToCanvas, AREA_GRAY } from './io/export.js'
import { loadImageFile, imageDataOf, imageToDots, fitPlacement, svgToObjects } from './io/import.js'
import { mScale, mRotate, mTranslate, unionBox, roundCorners } from './geometry.js'
import { documentToESADuplex, documentToESAPages, documentToEDL, documentToDots } from './io/print.js'
import { BACK_SIDE_BUTTON, BACK_SIDE_MESSAGE, SERIAL_BAUDS, SERIAL_FLOWS, SERIAL_DEFAULTS, serialSupported, normalizeSerialPrefs, sendSeconds, formatSeconds, flowBytesIn, describePort, sendToPort, SendAborted } from './serial.js'
import { NET_FLOWS, NET_DEFAULTS, NET_HOST, NET_PORT, NET_LIST, normalizeNetPrefs, bridgeUrl, blockedReason, bridgeCandidates, loadPrinterList, findBridges, sendToBridge } from './netprinter.js'
import { ROLES, ROLE_IDS, roleTable, roleOverrides, roleSummary, applyRole, clearRole, uniformSpacing, mmToDots, dotsToMm, parseLength, DOT_MM, FILL_ROLES, FILL_ROLE_IDS, BACK_FILL_ROLE_IDS, applyFillRole, clearFillRole, fillRoleSummary } from './roles.js'

const $ = (s, el = document) => el.querySelector(s)
const $$ = (s, el = document) => [...el.querySelectorAll(s)]
// 子要素を入れ替える。null・false（条件付きの部品）は飛ばす（DOM の replaceChildren はそれを文字にしてしまう）
const setKids = (el, ...kids) => el.replaceChildren(...kids.flat().filter(c => c != null && c !== false))
const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v)
    else if (k === 'class') el.className = v
    else if (k === 'html') el.innerHTML = v
    else if (k in el && typeof v !== 'string') el[k] = v
    else el.setAttribute(k, v === true ? '' : v)
  }
  for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c))
  return el
}

// ---- 共通の小物
let toastTimer
let cursorSayTimer
// カーソルを動かしたときの先に読む知らせ（線と交わったなど）。続けて動かしても消えないよう、読むまでためておく
/** @type {string[]} */
let cursorLead = []
// 画面に短く表示する（読み上げは announce で）
function showToast (msg, ms = 3200) {
  const t = $('#toast')
  t.textContent = msg
  t.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => t.classList.remove('show'), ms)
}
// スクリーンリーダで読み上げる。visual=true なら画面にも表示
function announce (msg, visual = false, ms) {
  clearTimeout(cursorSayTimer) // 待っているカーソル位置の読み上げで上書きしない
  const head = cursorLead.length ? cursorLead.join('。') + '。' : '' // 待っていた知らせ（線と交わったなど）は先に読む
  cursorLead = []
  say(head + msg)
  if (visual) showToast(msg, ms || Math.max(3200, msg.length * 90))
}
const toast = (msg, ms) => announce(msg, true, ms)
function hint (msg) {
  const el = $('#hint')
  el.textContent = msg || ''
  el.classList.toggle('show', !!msg)
  clearTimeout(hint.t)
  if (msg) hint.t = setTimeout(() => el.classList.remove('show'), 5000)
}
let lastPos = null
let measureText = ''
let measureTimer = null
function status (p) {
  if (p) { lastPos = p; state.hoverPos = p; if (state.showRuler) requestRender() } else p = lastPos
  const n = currentDots().length
  // 座標の単位がドットなら、エーデルの目盛り（横 0.3454mm・縦 約 0.3356mm）で出す
  const pos = !p ? '' : state.unit === 'dot'
    ? `x ${Math.round(p[0] / EDL_UNIT_X)}  y ${Math.round(p[1] / EDL_UNIT_Y)} ドット　`
    : `x ${p[0].toFixed(1)}  y ${p[1].toFixed(1)} mm　`
  const pages = pagesOf(state.doc)
  const pg = pages.length > 1 ? `${state.viewPage || 1} 枚目（全 ${pages.length} 枚）　` : ''
  $('#status').textContent = pg + (measureText ? measureText + '　' : '') + pos + `点 ${n}`
}
// 描いている図形の長さ・角度。画面の状態欄に出し、スクリーンリーダには動きが止まってから読む
function measure (text) {
  const t = text || ''
  clearTimeout(measureTimer)
  if (t !== measureText) { measureText = t; status() }
  if (t) measureTimer = setTimeout(() => say(t), 900)
}
const docSummary = () => summaryText(state.doc, currentDots().length)
const TOOL_NAMES = {
  select: '選択', dot: '点', line: '直線', polyline: '折れ線', curve: '曲線', arc: '円弧', freehand: '手描き', rect: '四角形', ellipse: '円・楕円',
  fillrect: '四角の範囲を塗る', fillellipse: '楕円の範囲を塗る', filllasso: '投げ縄の範囲を塗る', fillpoly: '多角形の範囲を塗る', bucket: '囲まれた所を塗る',
  braille: '点字', marker: '記号', polygon: '正多角形', table: '枠線（表・方眼）', eraser: '消しゴム', pan: '表示の移動'
}

function download (data, name, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type })
  const a = h('a', { href: URL.createObjectURL(blob), download: name })
  document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}
const baseName = () => (state.doc.meta.title || 'tenzoo').replace(/[\\/:*?"<>|]/g, '_')

// ---- ファイル：今の図を結び付けたファイル（上書き保存の先）。形は files.js
let currentFile = null
let projectVersion = PROJECT_VERSION
const fsAccess = typeof window !== 'undefined' && 'showOpenFilePicker' in window && 'showSaveFilePicker' in window
/** 図を読み込む（今の図のファイルは外れる。.tenzoo・.tenzooproj を開いたときは、読み込んだあとで結び付ける） */
function loadDocument (doc, opts) {
  const issue = editionIssue(doc) // この版で開けない図（立体コピー・3D プリント）。呼ぶ側が「開けませんでした」と知らせる
  if (issue) throw new Error(issue)
  currentFile = null
  projectVersion = (opts && opts.projectVersion) || PROJECT_VERSION
  storeLoadDocument(doc, opts)
}
let savedAt = null // 今の図のファイルを最後に開いた・保存した時刻（ファイルの情報に出す）
function setCurrentFile (f, time = Date.now()) {
  currentFile = f
  savedAt = f ? time : null
  updateChrome()
  scheduleAutosave()
  if (f && (f.handle || isLibraryFile(f))) rememberRecent(f)
}
/** ファイルに書く。取っ手があればそのファイルへ、なければダウンロード。戻り値 'file' | 'download' */
async function writeToFile (f, text) {
  if (f.handle) {
    const mode = { mode: 'readwrite' }
    if (f.handle.queryPermission && await f.handle.queryPermission(mode) !== 'granted' && await f.handle.requestPermission(mode) !== 'granted') throw new Error('ファイルに書き込む許可がありません。')
    const w = await f.handle.createWritable()
    await w.write(text)
    await w.close()
    return 'file'
  }
  download(text, f.name, 'application/json')
  return 'download'
}
const currentText = (format, fin) => fileText(format, { doc: state.doc, history: exportHistory(), workspace: workspaceOf(state, { tab: currentTab() }), fin })
function savedNow () { state.dirty = false; savedAt = Date.now(); updateChrome(); scheduleAutosave() }

/** 上書き保存（Ctrl+S）：今の図のファイルに書く。ファイルがなければ「名前を付けて保存」 */
async function saveOverwrite () {
  const f = overwriteTarget(currentFile)
  if (!f) return saveAs()
  if (isLibraryFile(f)) return saveToLibraryNow(f.id, f.name)
  try {
    const how = await writeToFile(f, currentText(f.format, f.fin))
    savedNow()
    announce(how === 'file' ? `「${f.name}」に上書き保存しました。` : `「${f.name}」を保存しました（このブラウザはファイルに直接書き込めないので、ダウンロードのフォルダに保存されます）。`, true)
  } catch (e) { toast('保存できませんでした：' + e.message, 6000) }
}

/** 名前を付けて保存（Ctrl+Shift+S）：形式（プロジェクト・完成データ）と保存先を選ぶ */
async function saveAs () {
  const inLib = isLibraryFile(currentFile)
  // 図の一覧の図を、名前を付けて一覧に保存するときは「… のコピー」を出す（同じ名前の図が 2 つ並ぶと、どちらが元か分からない。α版の報告）
  const libNames = inLib ? (await listLibrary(storage).catch(() => [])).map(e => e.name) : []
  const opts = { dest: inLib ? 'library' : 'file', format: (currentFile && SAVE_FORMATS[currentFile.format] && currentFile.format) || 'tenzooproj', name: currentFile ? currentFile.name : baseName(), libName: inLib ? libCopyName(currentFile.name, libNames) : (state.doc.meta.title || '無題'), fin: { ...((currentFile && currentFile.fin) || { hidden: false, underlays: false, merge: false }) } }
  const body = h('div', {})
  const where = currentFile ? `「${currentFile.name}」${inLib ? '（図の一覧）' : ''}` : ''
  const about = () => h('p', { class: 'note', role: 'note' }, currentFile
    ? `今の図${where}は、そのまま残ります。ここで保存すると、中身が同じ図がもう 1 つ（別の名前で）できます。以後の上書き保存（Ctrl+S）は、新しく保存したほうに書きます。`
    : `この図「${state.doc.meta.title || '無題'}」は、まだどこにも保存していません（題はファイルの名前ではありません）。ここで保存すると、はじめて保存されます。`)
  const draw = () => opts.dest === 'library'
    ? setKids(body,
      about(),
      segRow('保存先', opts.dest, SAVE_DESTS, v => { opts.dest = v; draw() }),
      textRow('名前', opts.libName, v => { opts.libName = v }),
      h('p', { class: 'note' }, '図の一覧に、新しい図として保管します（変更履歴も含みます）。同じ名前の図があっても上書きはしません。以後の上書き保存（Ctrl+S）は、一覧のその図に書きます。一覧はメニューの「図の一覧…」で開き、絵を見て選んで開く・複製・削除できます。ブラウザのデータを消すと一覧も消えるので、大事な図はファイルにも保存してください。'))
    : setKids(body,
    about(),
    segRow('保存先', opts.dest, SAVE_DESTS, v => { opts.dest = v; draw() }),
    selRow('形式', opts.format, Object.fromEntries(Object.entries(SAVE_FORMATS).map(([k, v]) => [k, v.label])), v => { opts.format = v; draw() }),
    !fsAccess && textRow('ファイル名', opts.name, v => { opts.name = v }),
    h('p', { class: 'note' }, opts.format === 'tenzooproj'
      ? '作業の続きにはプロジェクトがおすすめです。開くと、変更履歴（元に戻す・やり直す）も続けて使えます。'
      : '図の受け渡しに向いた形です。変更履歴は含みません。'),
    opts.format === 'tenzoo' && checkRow('隠したレイヤも含める', opts.fin.hidden, v => { opts.fin.hidden = v }),
    opts.format === 'tenzoo' && checkRow('下絵レイヤ（なぞるための画像）も含める', opts.fin.underlays, v => { opts.fin.underlays = v }),
    opts.format === 'tenzoo' && checkRow('レイヤを1枚にまとめる（表と裏は別々）', opts.fin.merge, v => { opts.fin.merge = v }),
    h('p', { class: 'note' }, fsAccess ? '「保存」を押すと、保存する場所とファイル名を選べます。以後の上書き保存（Ctrl+S）は、そのファイルに書きます。' : 'このブラウザでは、ダウンロードのフォルダに保存されます。以後の上書き保存（Ctrl+S）も、同じ名前でダウンロードします。')
  )
  draw()
  if (await dialog('名前を付けて保存', body, [{ label: 'キャンセル', value: 'no' }, { label: '保存', value: 'ok', primary: true }]) !== 'ok') return
  if (opts.dest === 'library') return saveToLibraryNow(null, opts.libName.trim() || state.doc.meta.title || '無題')
  const fin = opts.format === 'tenzoo' ? opts.fin : undefined
  let f
  try {
    if (fsAccess) {
      let handle
      try { handle = await window.showSaveFilePicker({ suggestedName: fileNameFor(opts.name, opts.format), types: [SAVE_FORMATS[opts.format].picker] }) } catch (e) { if (e && e.name === 'AbortError') return; throw e }
      f = { name: handle.name, format: formatOfName(handle.name) || opts.format, handle, fin }
    } else f = { name: fileNameFor(opts.name, opts.format), format: opts.format, handle: null, fin }
    const how = await writeToFile(f, currentText(f.format, f.fin))
    setCurrentFile(f)
    savedNow()
    announce(`「${f.name}」に保存しました${how === 'download' ? '（ダウンロードのフォルダ）' : ''}。`, true)
  } catch (e) { toast('保存できませんでした：' + e.message, 6000) }
}

// ---- 図の一覧（このブラウザに保管した図。library.js）。UXレポート 1.1：サムネイル付きの一覧から開く・複製・削除
const SAVE_DESTS = { file: 'ファイル', library: 'このブラウザの図の一覧' }
/** 今の図を図の一覧に保管する。id があればその図に上書き、なければ新しい図。保管したら、今の図はその図に結び付く */
async function saveToLibraryNow (id, name) {
  try {
    const e = await saveToLibrary(storage, currentProject(), { id, name })
    setCurrentFile({ name: e.name, format: 'library', id: e.id })
    savedNow()
    announce(`図の一覧の「${e.name}」に${id ? '上書き' : ''}保存しました。`, true)
    return e
  } catch (err) { toast('図の一覧に保存できませんでした：' + err.message, 6000) }
}
const libDate = t => { try { return new Date(t).toLocaleString('ja-JP', { year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) } catch (e) { return '' } }
function libThumb (t) {
  const W = LIB_THUMB_W; const H = t ? Math.round(W * t.h / t.w) : W
  const svg = document.createElementNS(SVG_NS, 'svg')
  for (const [k, v] of Object.entries({ class: 'lib-thumb', width: W, height: H, viewBox: t ? `0 0 ${t.w} ${t.h}` : `0 0 ${W} ${H}`, 'aria-hidden': 'true', focusable: 'false' })) svg.setAttribute(k, v)
  if (!t) return svg
  const path = (d, attrs) => { if (!d) return; const p = document.createElementNS(SVG_NS, 'path'); p.setAttribute('d', d); for (const [k, v] of Object.entries(attrs)) p.setAttribute(k, v); svg.append(p) }
  path(t.solid, { fill: 'currentColor' })
  path(t.ring, { fill: 'none', stroke: 'currentColor', 'stroke-width': '1', 'vector-effect': 'non-scaling-stroke' })
  path(t.aux, { fill: 'none', class: 'aux', 'stroke-width': '1', 'vector-effect': 'non-scaling-stroke' })
  return svg
}
/** 図の一覧を開く。絵の付いた一覧から、チェックした図を開く・複製・削除・名前を変える・ファイルに書き出す */
async function libraryDialog () {
  let list = []
  const checked = new Set()
  let sortBy = 'updated'
  let msg = ''
  let renaming = null // 名前を変えている図の id（一覧の中に入力欄を出す。ダイアログは重ねられないので）
  let confirmDel = false // 削除の確かめを一覧の下に出している
  let focusKey = null // 描き直したあとでフォーカスを移す部品（data-k）
  const body = h('div', { class: 'lib' })
  const live = h('p', { class: 'note', role: 'status' })
  const reload = async () => { list = await listLibrary(storage); for (const id of [...checked]) if (!list.some(e => e.id === id)) checked.delete(id) }
  const sel = () => list.filter(e => checked.has(e.id))
  const tell = t => { msg = t; announce(t) }
  const act = async (fn) => { try { await fn() } catch (err) { toast(err.message, 6000) } await reload(); draw() }
  const openEntry = async (e) => {
    const data = await loadEntry(storage, e.id)
    if (!data) throw new Error(`「${e.name}」の中身が見つかりません。`)
    $('#dlg').close('done')
    if (!await canReplaceDocument(`図の一覧の「${e.name}」`)) return
    loadProject(data)
    setCurrentFile({ name: e.name, format: 'library', id: e.id })
    announce(`図の一覧の「${e.name}」を開きました。${docSummary()}`, true)
  }
  // 描き直しても、フォーカスとスクロールの位置を保つ（data-k で同じ部品を探す）
  const draw = () => {
    const ae = document.activeElement
    const key = focusKey || (ae && body.contains(ae) ? ae.dataset.k : null)
    focusKey = null
    const sc = $('#dlg-body'); const top = sc.scrollTop
    draw_()
    sc.scrollTop = top
    if (renaming || confirmDel) return
    const el = key && body.querySelector(`[data-k="${CSS.escape(key)}"]`)
    if (el && !el.disabled) el.focus({ preventScroll: true })
  }
  const draw_ = () => {
    const items = sortEntries(list, sortBy)
    const n = checked.size
    const one = n === 1 ? sel()[0] : null
    live.textContent = msg
    setKids(body,
      h('p', { class: 'note' }, 'このブラウザの中に保管した図です。絵を見て選び、開く・複製・削除できます。ブラウザのデータを消す（履歴の削除など）と一覧も消えるので、大事な図は「ファイルに書き出す」でも保存してください。'),
      h('div', { class: 'btns' },
        h('button', { class: 'btn primary', type: 'button', onclick: () => act(async () => { const e = await saveToLibraryNow(isLibraryFile(currentFile) ? currentFile.id : null, isLibraryFile(currentFile) ? currentFile.name : (state.doc.meta.title || '無題')); if (e) msg = `「${e.name}」を保存しました。` }) }, isLibraryFile(currentFile) ? `今の図を上書き保存（${currentFile.name}）` : '今の図をこの一覧に保存'),
        isLibraryFile(currentFile) && h('button', { class: 'btn', type: 'button', onclick: () => act(async () => { const e = await saveToLibraryNow(null, `${currentFile.name} の別の版`); if (e) msg = `「${e.name}」として保存しました。` }) }, '今の図を新しい図として保存'),
        h('button', { class: 'btn', type: 'button', onclick: () => pickFile('.tenzoo,.tenzooproj,.json', files => act(async () => {
          let k = 0
          for (const f of files) {
            try {
              const proj = projectFromFile(JSON.parse(await f.text()))
              const issue = editionIssue(proj.document)
              if (issue) throw new Error(issue)
              await saveToLibrary(storage, proj, { name: stem(f.name) }); k++
            } catch (err) { toast(`「${f.name}」を加えられませんでした：${err.message}`, 6000) }
          }
          tell(`ファイルを ${k} 個、一覧に加えました。`)
        }), true) }, 'ファイルを一覧に加える…')),
      list.length ? segRow('並べ方', sortBy, { updated: '新しい順', name: '名前順' }, v => { sortBy = v; draw() }) : null,
      list.length
        ? h('ul', { class: 'lib-list', 'aria-label': `図の一覧（${items.length} 個）` }, ...items.map(e => {
          const desc = describeEntry(e, libDate)
          const cb = h('input', { type: 'checkbox', 'aria-label': `選ぶ：${desc}`, 'data-k': 'lib:' + e.id })
          cb.checked = checked.has(e.id)
          cb.addEventListener('change', () => { if (cb.checked) checked.add(e.id); else checked.delete(e.id); msg = ''; draw() })
          const cur = isLibraryFile(currentFile) && currentFile.id === e.id
          return h('li', { class: 'lib-item' + (cb.checked ? ' checked' : ''), title: desc },
            h('label', { class: 'lib-pick' }, cb, libThumb(e.thumb)),
            h('div', { class: 'lib-meta' },
              h('strong', {}, e.name, cur ? '（今の図）' : ''),
              h('span', { class: 'note' }, `${libDate(e.updated)}・${e.paper}${e.pages > 1 ? `・${e.pages} ページ` : ''}・図形 ${e.objects} 個`)),
            renaming === e.id ? renameRow(e) : h('button', { class: 'btn', type: 'button', 'aria-label': `開く：${e.name}`, onclick: () => act(() => openEntry(e)) }, '開く'))
        }))
        : h('p', {}, 'まだ図はありません。「今の図をこの一覧に保存」か、名前を付けて保存で保存先を「このブラウザの図の一覧」にすると、ここに並びます。'),
      list.length ? h('div', { class: 'btns lib-acts', role: 'group', 'aria-label': `チェックした図（${n} 個）に` },
        h('span', { class: 'note' }, `チェックした図 ${n} 個：`),
        h('button', { class: 'btn', type: 'button', 'data-k': 'lib-open', disabled: !one, onclick: () => act(() => openEntry(one)) }, '開く'),
        h('button', { class: 'btn', type: 'button', 'data-k': 'lib-dup', disabled: !n, onclick: () => act(async () => { const made = await duplicateEntries(storage, sel().map(e => e.id)); checked.clear(); for (const e of made) checked.add(e.id); tell(`${made.length} 個を複製しました（${made.map(e => e.name).join('、')}）。複製した図を選んでいます。`) }) }, '複製'),
        h('button', { class: 'btn', type: 'button', 'data-k': 'lib-ren', disabled: !one, onclick: () => { renaming = one.id; confirmDel = false; msg = ''; draw() } }, '名前を変える…'),
        h('button', { class: 'btn', type: 'button', 'data-k': 'lib-exp', disabled: !n, onclick: () => act(async () => { for (const e of sel()) { const data = await loadEntry(storage, e.id); if (data) download(JSON.stringify(data), fileNameFor(e.name, 'tenzooproj'), 'application/json') } tell(`${n} 個をプロジェクト（.tenzooproj）としてダウンロードしました。`) }) }, 'ファイルに書き出す'),
        h('button', { class: 'btn danger', type: 'button', 'data-k': 'lib-del', disabled: !n, onclick: () => { confirmDel = true; renaming = null; msg = ''; draw() } }, '削除…'),
        h('button', { class: 'btn', type: 'button', 'data-k': 'lib-all', onclick: () => { if (checked.size === list.length) checked.clear(); else for (const e of list) checked.add(e.id); msg = ''; draw() } }, checked.size === list.length ? 'チェックを外す' : 'すべてチェック')) : null,
      confirmDel && n ? deleteRow() : null,
      live)
    if (renaming) { const inp = body.querySelector('.lib-rename input'); if (inp) { inp.focus(); inp.select() } }
    if (confirmDel) { const b = body.querySelector('.lib-confirm .danger'); if (b) b.focus() }
  }
  const renameRow = (e) => {
    const inp = h('input', { type: 'text', value: e.name, 'aria-label': `「${e.name}」の新しい名前` })
    const done = () => act(async () => {
      renaming = null; focusKey = 'lib-ren'
      if (!inp.value.trim() || inp.value.trim() === e.name) return
      const ne = await renameEntry(storage, e.id, inp.value)
      if (isLibraryFile(currentFile) && currentFile.id === e.id) { currentFile = { ...currentFile, name: ne.name }; state.doc.meta.title = ne.name; updateChrome(); scheduleAutosave() }
      tell(`名前を「${ne.name}」に変えました。`)
    })
    const cancel = () => { renaming = null; focusKey = 'lib-ren'; draw() }
    inp.addEventListener('keydown', ev => { // Enter でダイアログが閉じないように
      if (ev.key === 'Enter') { ev.preventDefault(); done() } else if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); cancel() }
    })
    return h('div', { class: 'lib-rename' }, inp, h('button', { class: 'btn primary', type: 'button', onclick: done }, '決定'), h('button', { class: 'btn', type: 'button', onclick: cancel }, 'やめる'))
  }
  const deleteRow = () => {
    const names = sel().map(e => `「${e.name}」`).join('、')
    return h('div', { class: 'lib-confirm', role: 'alert' },
      h('p', {}, `${names}を図の一覧から削除しますか？元に戻せません。`),
      h('div', { class: 'btns' },
        h('button', { class: 'btn', type: 'button', onclick: () => { confirmDel = false; focusKey = 'lib-del'; draw() } }, 'やめる'),
        h('button', { class: 'btn danger', type: 'button', onclick: () => act(async () => {
          confirmDel = false; focusKey = 'lib-all'
          const ids = sel().map(e => e.id)
          const k = await deleteEntries(storage, ids)
          if (isLibraryFile(currentFile) && ids.includes(currentFile.id)) { currentFile = null; updateChrome(); scheduleAutosave() }
          checked.clear()
          tell(`${k} 個を削除しました。`)
        }) }, '削除する')))
  }
  await reload()
  draw()
  await dialog('図の一覧（このブラウザに保管）', body, [{ label: '閉じる', value: 'close' }])
}

/** 開く（Ctrl+O）。File System Access が使えれば取っ手ごと開き、上書き保存できるようにする */
async function openDialog () {
  if (!fsAccess) return pickFile(OPEN_ACCEPT, openFiles, true)
  let handles
  try {
    handles = await window.showOpenFilePicker({ multiple: true, types: [{ description: 'tenzoo で開けるファイル', accept: { 'application/octet-stream': OPEN_EXTS, 'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.bmp', '.webp'] } }] })
  } catch (e) { if (e && e.name === 'AbortError') return; return pickFile(OPEN_ACCEPT, openFiles, true) }
  const files = await Promise.all(handles.map(x => x.getFile()))
  return openFiles(files, { handles })
}

// 最近使ったファイル（File System Access が使えるブラウザだけ。取っ手をこのブラウザに覚える）
// 図の一覧の図は、どのブラウザでも並ぶ（ファイルメニューのレポート）
async function rememberRecent (f) {
  try {
    const list = (await storage.get('recent')) || []
    let same = recentLibraryIndex(list, f)
    if (!isLibraryFile(f)) for (const [i, r] of list.entries()) { if (r && r.handle && await r.handle.isSameEntry(f.handle)) { same = i; break } }
    await storage.put('recent', pushRecent(list, recentEntry(f), same))
  } catch (e) { console.warn(e) }
}
async function recentDialog () {
  const lib = await listLibrary(storage).catch(() => null)
  let all = syncRecent((await storage.get('recent')) || [], lib) // 図の一覧から消した図は外し、名前を変えた図は新しい名前に
  await storage.put('recent', all)
  const fmt = t => { try { return new Date(t).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) } catch (e) { return '' } }
  let pick = null
  let msg = ''
  const body = h('div', {})
  const draw = () => {
    const list = usableRecent(all)
    if (!list.length) {
      setKids(body, h('p', {}, fsAccess ? 'まだありません。開いたり保存したりした .tenzooproj・.tenzoo と、図の一覧の図が、ここに並びます。' : 'まだありません。図の一覧（このブラウザに保管した図）から開いたり保存したりした図が、ここに並びます（このブラウザは、ファイルの場所を覚えられません）。'), h('p', { class: 'note', role: 'status' }, msg))
      return
    }
    setKids(body,
      h('p', { class: 'note' }, '名前を選ぶと開きます。ファイルを読む許可を、ブラウザが尋ねることがあります。「外す」は一覧から外すだけで、ファイルや図は消しません。'),
      h('ol', { class: 'obj-list', 'aria-label': `最近使ったファイル（新しい順、${list.length} 個）` }, ...list.map(r => {
        const i = all.indexOf(r)
        const desc = describeRecent(r, fmt)
        return h('li', { class: 'recent-item' },
          h('button', { type: 'button', class: 'obj', onclick: () => { pick = r; $('#dlg').close('open') } }, desc),
          h('button', { type: 'button', class: 'btn', 'aria-label': `一覧から外す：${r.name}`, onclick: async () => { all = removeRecent(all, i); await storage.put('recent', all); msg = `「${r.name}」を一覧から外しました。`; announce(msg); draw(); const b = body.querySelector('li .obj, .btn'); if (b) b.focus() } }, '外す'))
      })),
      h('div', { class: 'btns' }, h('button', { class: 'btn', type: 'button', onclick: async () => { await storage.put('recent', []); $('#dlg').close('cleared') } }, '一覧を消す')),
      h('p', { class: 'note', role: 'status' }, msg))
  }
  draw()
  const r = await dialog('最近使ったファイル', body, [{ label: '閉じる', value: 'close' }])
  if (r === 'cleared') { announce('最近使ったファイルの一覧を消しました。'); return }
  if (!pick) return
  const e = pick
  try {
    if (isLibraryFile(e)) {
      const data = await loadEntry(storage, e.id)
      if (!data) throw new Error('図の一覧に見つかりません')
      if (!await canReplaceDocument(`図の一覧の「${e.name}」`)) return
      loadProject(data)
      setCurrentFile({ name: e.name, format: 'library', id: e.id })
      announce(`図の一覧の「${e.name}」を開きました。${docSummary()}`, true)
      return
    }
    const mode = { mode: 'read' }
    if (e.handle.queryPermission && await e.handle.queryPermission(mode) !== 'granted' && await e.handle.requestPermission(mode) !== 'granted') throw new Error('ファイルを読む許可がありません。')
    await openFile(await e.handle.getFile(), { handle: e.handle })
  } catch (err) { toast(`「${e.name}」を開けませんでした（移動・削除されたかもしれません）：${err.message}`, 6000) }
}

// ---- 保存した状態に戻す・コピーを保存・ファイルの情報（ファイルメニュー。画面に依存しない部分は filemenu.js）
/** 保存した状態に戻す：今の図のファイル（このブラウザから読めるファイル・図の一覧の図）を読み直す。変更履歴は開いたときの状態になる */
async function revertFile () {
  const f = currentFile
  if (!canRevert(f)) { announce(`保存した状態に戻せません（${revertReason(f)}）。`, true); return }
  if (state.dirty && !await confirmDlg(`保存していない変更を捨てて、「${f.name}」を保存した状態に戻しますか？戻したあとは、捨てた変更を元に戻せません。`)) return
  try {
    if (isLibraryFile(f)) {
      const data = await loadEntry(storage, f.id)
      if (!data) throw new Error('図の一覧に見つかりません（削除されたかもしれません）')
      loadProject(data)
      setCurrentFile({ ...f })
    } else {
      const mode = { mode: 'read' }
      if (f.handle.queryPermission && await f.handle.queryPermission(mode) !== 'granted' && await f.handle.requestPermission(mode) !== 'granted') throw new Error('ファイルを読む許可がありません。')
      const file = await f.handle.getFile()
      const obj = JSON.parse(await file.text())
      if (isProject(obj)) loadProject(obj)
      else { loadDocument(obj); fitPage() }
      setCurrentFile({ ...f }, file.lastModified || Date.now())
    }
    announce(`「${f.name}」を保存した状態に戻しました。${docSummary()}`, true)
  } catch (e) { toast(`「${f.name}」を読み直せませんでした：${e.message}`, 6000) }
}

/** コピーを保存：今の図をファイルか図の一覧に保存する。今の図のファイル（上書き保存の先）と「未保存」の印は変えない */
async function saveCopy () {
  const opts = { dest: 'file', format: (currentFile && SAVE_FORMATS[currentFile.format] && currentFile.format) || 'tenzooproj', name: copyName(currentFile ? currentFile.name : baseName()), fin: { hidden: true, underlays: true, merge: false } }
  const body = h('div', {})
  const draw = () => setKids(body,
    segRow('保存先', opts.dest, SAVE_DESTS, v => { opts.dest = v; draw() }),
    opts.dest === 'file' && selRow('形式', opts.format, Object.fromEntries(Object.entries(SAVE_FORMATS).map(([k, v]) => [k, v.label])), v => { opts.format = v; draw() }),
    (opts.dest === 'library' || !fsAccess) && textRow(opts.dest === 'library' ? '名前' : 'ファイル名', opts.name, v => { opts.name = v }),
    h('p', { class: 'note' }, '今の図のコピーを保存します。上書き保存（Ctrl+S）の先は今のまま' + (currentFile ? `（${currentFile.name}）` : '') + 'で、保存していない変更の印も消えません。版を残しておきたいとき、人に渡す形を別に作りたいときに。'),
    opts.dest === 'file' && h('p', { class: 'note' }, fsAccess ? '「保存」を押すと、保存する場所とファイル名を選べます。' : 'このブラウザでは、ダウンロードのフォルダに保存されます。'))
  draw()
  if (await dialog('コピーを保存', body, OK_CANCEL('保存')) !== 'ok') return
  const name = opts.name.trim() || copyName(baseName())
  try {
    if (opts.dest === 'library') {
      const e = await saveToLibrary(storage, currentProject(), { name })
      announce(`図の一覧に「${e.name}」としてコピーを保存しました。今の図のファイルはそのままです。`, true)
      return
    }
    const fin = opts.format === 'tenzoo' ? opts.fin : undefined
    let f
    if (fsAccess) {
      let handle
      try { handle = await window.showSaveFilePicker({ suggestedName: fileNameFor(name, opts.format), types: [SAVE_FORMATS[opts.format].picker] }) } catch (e) { if (e && e.name === 'AbortError') return; throw e }
      f = { name: handle.name, format: formatOfName(handle.name) || opts.format, handle, fin }
    } else f = { name: fileNameFor(name, opts.format), format: opts.format, handle: null, fin }
    const how = await writeToFile(f, currentText(f.format, f.fin))
    if (f.handle) rememberRecent(f)
    announce(`「${f.name}」にコピーを保存しました${how === 'download' ? '（ダウンロードのフォルダ）' : ''}。今の図のファイルはそのままです。`, true)
  } catch (e) { toast('コピーを保存できませんでした：' + e.message, 6000) }
}

/** ファイルの情報：今の図のファイル・保存先・形式・状態・大きさなど */
async function fileInfoDialog () {
  const fmt = t => { try { return new Date(t).toLocaleString('ja-JP') } catch (e) { return '' } }
  let bytes = NaN
  try { bytes = new Blob([currentText('tenzooproj')]).size } catch (e) { }
  const layers = drawingLayers(state.doc)
  const rows = fileInfoRows({ file: currentFile, dirty: state.dirty, savedAt, bytes, title: state.doc.meta.title, pages: pagesOf(state.doc).length, layers: layers.length, objects: layers.reduce((n, l) => n + l.objects.length, 0), autosaveOk, lastExport: isThermoDoc(state.doc) || isSwellDoc(state.doc) ? null : lastExport }, fmt)
  const body = h('div', {},
    h('dl', { class: 'info-list' }, ...rows.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])),
    h('p', { class: 'note' }, '題・作者・説明は、メニューの「図」の「図の情報…」で書けます。'))
  const r = await dialog('ファイルの情報', body, [{ label: '図の情報…', value: 'figure' }, { label: '閉じる', value: 'close', primary: true }])
  if (r === 'figure') figureInfoDialog()
}

// ---- 取り込む（今の図に加える）
/** 別の図のレイヤ（下絵レイヤを除く）を、今の図の後ろに加える。図形・グループには新しい id を付ける */
function appendLayers (src, label) {
  const ids = new Map()
  const base = state.doc.layers.length
  const layers = drawingLayers(src)
  layers.forEach((l, i) => {
    state.doc.layers.push({ ...newLayer(l.name, base + i), side: l.side || 'front', visible: l.visible !== false, ...(l.page ? { page: l.page } : {}), objects: (l.objects || []).map(o => { const id = newId(); ids.set(o.id, id); return { ...o, id } }) })
  })
  for (const g of src.groups || []) {
    const n = { ...g, id: newId('g') }
    if (n.members) n.members = n.members.map(id => ids.get(id) || id)
    if (n.area && n.area.object) n.area = { object: ids.get(n.area.object) || n.area.object }
    state.doc.groups.push(n)
  }
  state.selection.clear()
  commit('layers', label)
  return { layers: layers.length, objects: ids.size }
}
async function importTenzoo (file) {
  try {
    const obj = JSON.parse(await file.text())
    const src = isProject(obj) ? readProject(obj).document : normalizeDocument(obj)
    const issue = editionIssue(src)
    if (issue) { toast(issue, 6000); return }
    const a = src.page; const b = state.doc.page
    if ((Math.abs(a.width - b.width) > 0.5 || Math.abs(a.height - b.height) > 0.5) && !await confirmDlg(`用紙の大きさが違います（取り込む図 ${a.width}×${a.height} mm、今の図 ${b.width}×${b.height} mm）。図形の位置はそのままで加えます。よろしいですか？`)) return
    const r = appendLayers(src, `「${file.name}」を取り込む`)
    announce(`「${file.name}」のレイヤ ${r.layers} 枚（図形 ${r.objects} 個）を今の図に加えました。${docSummary()}`, true)
  } catch (e) { toast('取り込めませんでした：' + e.message, 6000) }
}
async function importScriptFile (file) {
  const source = await file.text()
  try {
    const r = await runScriptInWorker(source, { name: stem(file.name) })
    announce(applyScriptResult(r, { add: true }), true, 6000)
  } catch (e) { scriptDialog({ source, error: e, name: file.name }) }
}

// ダイアログ（Promise で結果を返す）
// いま開いているダイアログを終える関数（ダイアログを開いたまま次のダイアログを開いたとき、前のものを空の値で終える）
/** @type {((v: string) => void) | null} */
let dlgFinish = null
function dialog (title, body, actions = [{ label: '閉じる', value: 'close' }]) {
  const dlg = $('#dlg')
  if (dlgFinish) dlgFinish('') // 前のダイアログは、Escape で閉じたのと同じ（空の値）で終える
  if (dlg.open) dlg.close('')
  $('#dlg-title').textContent = title
  const b = $('#dlg-body'); setKids(b, ...(Array.isArray(body) ? body : [body]))
  const act = $('#dlg-actions'); setKids(act, )
  for (const a of actions) act.append(h('button', { class: 'btn' + (a.primary ? ' primary' : ''), value: a.value, type: 'submit' }, a.label))
  dlg.returnValue = '' // Escape で閉じたとき、前のダイアログの値が残らないように
  dlg.showModal()
  // 中身が長くてスクロールするときは、キーボードでも本文に移ってスクロールできるように
  requestAnimationFrame(() => { if (b.scrollHeight > b.clientHeight + 2) { b.tabIndex = 0; b.setAttribute('aria-label', title) } else { b.removeAttribute('tabindex'); b.removeAttribute('aria-label') } })
  return new Promise(resolve => {
    // close は後から届く。前のダイアログを閉じたときの close が、開いたばかりのこのダイアログに届いたら（まだ開いている）、無視する
    const onClose = () => { if (!dlg.open) finish(dlg.returnValue) }
    const finish = v => { dlg.removeEventListener('close', onClose); if (dlgFinish === finish) dlgFinish = null; resolve(v) }
    dlgFinish = finish
    dlg.addEventListener('close', onClose)
  })
}

// 入力欄の部品
const SIZE_JA = { L: '大', M: '中', S: '小', A: '補' }
const trimNum = v => String(Math.round(v * 1000) / 1000)
// mm の値を「2.07mm（6ドット）」のように
const mmDots = v => `${+(+v).toFixed(2)}mm（${+mmToDots(v).toFixed(1)}ドット）`
function numRow (label, value, onChange, { min = 0, max = 100, step = 0.1, unit = 'mm' } = {}) {
  if (unit === 'mm') { // 長さ：mm のほか「22d」「22ドット」でドット（0.3454mm）でも入れられる
    let cur = +value
    const inp = h('input', { type: 'text', inputmode: 'decimal', value: trimNum(cur), spellcheck: 'false', autocomplete: 'off', 'aria-label': `${label}（mm。ドットで入れるときは数のあとに d）`, title: 'mm で入れます。22d・22ドットのように書くとドット（0.3454mm）で入れられます。', 'data-k': 'n:' + label })
    const set = v => { cur = Math.max(min, Math.min(max, v)); inp.value = trimNum(cur); onChange(cur) }
    inp.addEventListener('change', () => { const v = parseLength(inp.value); if (isNaN(v)) { inp.value = trimNum(cur); toast('長さは 7.6（mm）か 22d（ドット）のように入れてください。') } else set(v) })
    inp.addEventListener('keydown', e => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
      e.preventDefault()
      const v = parseLength(inp.value)
      set((isNaN(v) ? cur : v) + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? step * 10 : step))
    })
    return h('div', { class: 'row' }, h('label', { 'aria-hidden': 'true' }, label), inp, h('span', { class: 'val', 'aria-hidden': 'true' }, unit))
  }
  const inp = h('input', { type: 'number', min, max, step, value, 'aria-label': `${label}（${unit}）`, 'data-k': 'n:' + label })
  inp.addEventListener('change', () => { const v = parseFloat(inp.value); if (!isNaN(v)) onChange(Math.max(min, Math.min(max, v))) })
  return h('div', { class: 'row' }, h('label', { 'aria-hidden': 'true' }, label), inp, h('span', { class: 'val', 'aria-hidden': 'true' }, unit))
}
function rangeRow (label, value, onChange, { min = 0, max = 10, step = 0.1, unit = 'mm', live = false, fmt = null } = {}) {
  const text = v => fmt ? fmt(+v) : `${v}${unit}`
  const val = h('span', { class: 'val', 'aria-hidden': 'true' }, text(value))
  const inp = h('input', { type: 'range', min, max, step, value, 'aria-label': label, 'aria-valuetext': text(value), 'data-k': 'r:' + label })
  inp.addEventListener('input', () => { val.textContent = text(inp.value); inp.setAttribute('aria-valuetext', text(inp.value)); if (live) onChange(parseFloat(inp.value), true) })
  inp.addEventListener('change', () => onChange(parseFloat(inp.value), false))
  return h('div', { class: 'row' }, h('label', { 'aria-hidden': 'true' }, label), inp, val)
}
function selRow (label, value, options, onChange) {
  const sel = h('select', { 'aria-label': label, 'data-k': 's:' + label }, ...Object.entries(options).map(([v, t]) => h('option', { value: v, selected: v === value }, t)))
  sel.addEventListener('change', () => onChange(sel.value))
  return h('div', { class: 'row' }, h('label', { 'aria-hidden': 'true' }, label), sel)
}
function textRow (label, value, onChange) {
  const inp = h('input', { type: 'text', value: value || '', 'aria-label': label, 'data-k': 't:' + label, style: 'flex:1;min-width:0;height:32px;border:1px solid var(--border);border-radius:6px;padding:0 8px;background:var(--surface)' })
  inp.addEventListener('input', () => onChange(inp.value))
  return h('div', { class: 'row' }, h('label', { 'aria-hidden': 'true' }, label), inp)
}
function checkRow (label, value, onChange) {
  const id = 'c' + Math.random().toString(36).slice(2)
  const inp = h('input', { type: 'checkbox', id, checked: !!value, 'data-k': 'c:' + label })
  inp.addEventListener('change', () => onChange(inp.checked))
  return h('div', { class: 'row' }, inp, h('label', { for: id, style: 'min-width:0;color:inherit' }, label))
}
function segRow (label, value, options, onChange) {
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': label })
  for (const [v, t] of Object.entries(options)) {
    seg.append(h('button', { type: 'button', 'aria-pressed': String(v === value), 'data-k': `g:${label}:${v}`, 'aria-label': `${label}：${t}`, onclick: () => onChange(v) }, t))
  }
  return h('div', { class: 'row' }, h('label', { 'aria-hidden': 'true' }, label), seg)
}
const sec = (title, ...kids) => h('div', { class: 'sec' }, h('h2', {}, title), ...kids)

// パネルを作り直しても、キーボードのフォーカスを同じ部品に戻す（スクリーンリーダで迷わないように）
// 描き直しは少し遅らせてまとめる（Tab キーでの移動が終わってから描き直し、移動先と同じ部品にフォーカスを戻す）
const pendingRenders = new Set()
function withFocus (render) {
  if (pendingRenders.has(render)) return
  pendingRenders.add(render)
  setTimeout(() => {
    pendingRenders.delete(render)
    const ae = document.activeElement
    const key = ae && ae.closest && ae.closest('#panel') ? ae.dataset.k : null
    const scroller = ae && ae.closest && ae.closest('.tab-body')
    const top = scroller ? scroller.scrollTop : 0
    render()
    if (scroller) scroller.scrollTop = top
    if (key) {
      const el = document.querySelector(`#panel [data-k="${CSS.escape(key)}"]`)
      if (el && el !== document.activeElement) el.focus({ preventScroll: true })
    }
  }, 0)
}

// パターンの見本
function patternSwatch (id, fill) {
  const c = h('canvas', { width: 72, height: 72 })
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 72, 72)
  const k = 72 / 24 // 24mm 四方を描く
  const pts = generatePattern(id, { minX: 0, minY: 0, maxX: 24, maxY: 24 }, { ...fill, seed: 7 })
  ctx.fillStyle = '#111'
  for (const p of pts) {
    if (p[0] < 0.5 || p[1] < 0.5 || p[0] > 23.5 || p[1] > 23.5) continue
    ctx.beginPath(); ctx.arc(p[0] * k, p[1] * k, Math.max(1.2, (DOT_SIZES[fill.dot] || DOT_SIZES.S).d / 2 * k * 0.8), 0, Math.PI * 2); ctx.fill()
  }
  return c
}

// ---- 立体コピーの描画モード（swell.js）の、線と面の設定
const SWELL_LINES = { solid: '実線', dashed: '破線', double: '二重線', dotted: '点線（補助）' }
const swellLine = l => l === 'dash2' || l === 'dash3' || l === 'dash4' ? 'dashed' : (SWELL_LINES[l] ? l : 'solid')
// サーモフォームの原型モード：高さ（mm、台の上面から）の段と値
function heightRows (label, value, set, note) {
  const key = (THERMO_HEIGHTS.find(([k]) => Math.abs(k - value) < 1e-6) || [''])[0]
  return [
    segRow(label, 'h' + key, Object.fromEntries(THERMO_HEIGHTS.map(([k, v]) => ['h' + k, `${v} ${k}mm`])), v => set(+v.slice(1))),
    rangeRow(label + '（mm）', value, v => set(v), { min: 0.2, max: THERMO.maxHeight + 3, step: 0.1, unit: 'mm' }),
    note && h('p', { class: 'note' }, note)
  ]
}
const thermoHeightNote = () => `台の上面からの高さです。重なる所は高いほうになります。Edman『Tactile Graphics』は、面をいちばん低く、線をやや高く、点の記号をいちばん高くすることを勧めています（James の基準：面 0.5〜1mm、線 1mm、記号 1.5mm、点字 0.5mm${isDirectDoc(state.doc) ? '' : '。原型の厚さは 5mm まで'}）。用意した高さは隣どうしで 0.5mm 以上違います。`
function swellLineSection (st, setStyle) {
  const w = lineWidthOf(st)
  const wKey = (SWELL_WIDTHS.find(([k]) => Math.abs(k - w) < 1e-6) || [''])[0]
  const line = swellLine(st.line)
  const thermo = isThermoDoc(state.doc)
  return sec(thermo ? `線（${thermoName(state.doc)}）` : '線（立体コピー）',
    checkRow('輪郭線を描く', st.stroke !== false, v => setStyle({ stroke: v })),
    ...(thermo ? heightRows('線の高さ', +st.height > 0 ? +st.height : THERMO.line, v => setStyle({ height: v }), thermoHeightNote()) : []),
    segRow('線の太さ', 'w' + wKey, Object.fromEntries(SWELL_WIDTHS.map(([k, v]) => ['w' + k, `${v} ${k}mm`])), v => setStyle({ lineWidth: +v.slice(1) })),
    rangeRow('太さ（mm）', w, v => setStyle({ lineWidth: v }), { min: 0.3, max: 4, step: 0.1, unit: 'mm' }),
    h('p', { class: 'note' }, '線の太さを 25% 以上変えると、触って見分けられます。用意した 4 つの太さは、隣どうしで 45% 以上違います（Edman『Tactile Graphics』）。'),
    segRow('線の種類', line, SWELL_LINES, v => setStyle(s => ({ ...clearRole(s), line: v }))),
    h('p', { class: 'note' }, {
      solid: '実線：主な線。境界・道・グラフの線などに。',
      dashed: `破線：長さ ${SWELL.dash}mm の線を ${SWELL.gap}mm あけて並べます（Edman：線 6〜9mm、間はその半分ほど）。13mm より短いと実線と見分けにくくなります。`,
      double: '二重線：2 本の線の間を溝にします。溝の幅 5〜6.3mm が分かりやすいとされます。1 本の線のほうが分かりやすいので、使い分けが要るときだけに。',
      dotted: '点線は主な表現ではありません。細い補助の線（引き出し線・情報の矢印など）に使い、点線どうしは点の間隔で見分けます（Edman『Tactile Graphics』）。'
    }[line]),
    line === 'double' && rangeRow('二重線の幅（溝）', +st.width || SWELL.doubleWidth, v => setStyle({ width: v }), { min: 3, max: 10, step: 0.1, unit: 'mm' }),
    line === 'dotted' && rangeRow('点の間隔', Math.max(2, (+st.spacing || 2) * 2), v => setStyle(s => ({ ...clearRole(s), spacing: v / 2 })), { min: 2, max: 10, step: 0.5, unit: 'mm' }),
    !thermo && rangeRow('周りをあける余白', +(st.clear || 0), v => setStyle({ clear: v > 0 ? v : 0 }), { min: 0, max: 6, step: 0.5, unit: 'mm', fmt: v => v > 0 ? v + 'mm' : 'なし' }),
    h('p', { class: 'note' }, thermo ? `${isDirectDoc(state.doc) ? '3D プリント触図' : '真空成形の原型'}では、点図・立体コピーのように、交わる線の一方を手前で切る必要はありません。交わる所は高いほうの線がそのまま続きます（大事な線は高くします）。` : 'この線の周り（余白の内側）にある、下に描いた線・面を白く抜きます。優先する線と交わる線は手前で止まり、どちらの線かが分かります（Edman：交わる線は、優先する線の手前で止める）。'),
    segRow('矢印', st.arrow || 'none', { none: 'なし', end: '終点', start: '始点', both: '両端' }, v => setStyle({ arrow: v })),
    st.arrow && st.arrow !== 'none' && segRow('矢じり', st.arrowHead || 'narrow', { narrow: '細い', wide: '広い（直角）', solid: '塗る', slim: '塗る（細長い）' }, v => setStyle(s => { const t = { ...s }; if (v === 'narrow') delete t.arrowHead; else t.arrowHead = v; return t })),
    st.arrow && st.arrow !== 'none' && h('p', { class: 'note' }, '矢じりは、塗った・底の広い形（先が直角）が分かりやすいとされます（Edman『Tactile Graphics』）。矢じりと指す先の図形の間は少しあけます。'))
}
function swellFillRows (fill, setFill) {
  const grid = h('div', { class: 'pattern-grid', role: 'group', 'aria-label': '面の表現' })
  for (const id of PATTERN_IDS.filter(id => id !== 'dense')) {
    grid.append(h('button', { type: 'button', title: PATTERNS[id].label, 'aria-label': PATTERNS[id].label, 'data-k': 'p:' + id, 'aria-pressed': String(fill.pattern === id || (id === 'solid' && fill.pattern === 'dense')), onclick: () => setFill({ pattern: id }) }, swellSwatch({ ...fill, pattern: id })))
  }
  const solid = fill.pattern === 'solid' || fill.pattern === 'dense'
  const dotsP = ['grid', 'hex', 'random', 'vchidori', 'hchidori'].includes(fill.pattern)
  return [
    h('div', { class: 'note' }, `面の表現：${(PATTERNS[fill.pattern] || PATTERNS.grid).label}`), grid,
    h('p', { class: 'note' }, '塗りつぶし（実面）は、いちばんはっきり分かる面です。模様の面は輪郭で囲み、内側に 3mm ほどの余白をとると、輪郭と模様を触り分けられます。面は 13mm より細いと分かりにくく、20mm ほどあるとたいてい分かります（Edman『Tactile Graphics』）。'),
    !solid && rangeRow('線・点の間隔', fill.spacing, v => setFill({ spacing: v }), { min: 1.5, max: 12, step: 0.1, unit: 'mm' }),
    !solid && rangeRow('角度', fill.angle || 0, v => setFill({ angle: v }), { min: -90, max: 90, step: 5, unit: '°' }),
    dotsP && segRow('点の大きさ', fill.dot || 'S', { L: '大', M: '中', S: '小' }, v => setFill({ dot: v })),
    !solid && rangeRow('輪郭からの余白', fill.inset != null ? fill.inset : SWELL.inset, v => setFill({ inset: v }), { min: 0, max: 8, step: 0.5, unit: 'mm' })
  ]
}
// 立体コピーの面の見本（24mm 四方）
function swellSwatch (fill) {
  const c = h('canvas', { width: 72, height: 72 })
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 72, 72)
  ctx.setTransform(3, 0, 0, 3, 0, 0)
  const o = { id: 'swatch', type: 'rect', x: 1, y: 1, w: 22, h: 22, style: { stroke: false, fill: { ...fill, inset: 0 } } }
  inkToCanvas(ctx, objectInk(o, state.doc), { color: '#111' })
  return c
}

// ================= パネル：図形 =================
const renderStylePanel = () => withFocus(renderStylePanel_)
function renderStylePanel_ () {
  const box = $('#tab-style')
  const sel = selectedObjects()
  const kids = []
  // 編集対象：選択中の図形があればそれ、なければ次に描く図形の設定
  const target = sel.length ? sel[0] : null
  const st = target && target.style ? target.style : state.drawStyle
  // patch は変える値か、表現を受け取って新しい表現を返す関数
  const setStyle = (patch) => {
    const f = typeof patch === 'function' ? patch : s => ({ ...s, ...patch })
    if (sel.length) {
      for (const o of sel) {
        const ns = f(o.style || {})
        const n = { ...o, style: ns }
        // エーデル由来の線は、間隔を目盛りの整数に合わせて保つ。斜めと縦横で間隔が混じるときはエーデルの打ち方をやめる
        if (o.edel) {
          const sp = uniformSpacing(o, ns)
          if (sp == null) delete n.edel
          else if (sp !== uniformSpacing(o, o.style || {})) n.edel = { ...o.edel, s: Math.max(1, Math.round(sp / UNIT_AVG)) }
        }
        replaceObject(o.id, n)
      }
      commit()
    } else {
      const ns = f(state.drawStyle)
      for (const k of Object.keys(state.drawStyle)) if (!(k in ns)) delete state.drawStyle[k]
      Object.assign(state.drawStyle, ns)
      renderStylePanel()
    }
  }
  // 点の大きさ・間隔・線の種類を手で変えると、用途の指定は外れる（自由になる）
  const setFree = (patch) => setStyle(s => clearRole({ ...s, ...patch }))
  if (state.practice) kids.push(practiceSection())
  kids.push(h('p', { class: 'note' }, sel.length ? `選択中の図形 ${sel.length} 個を変更します。` : 'これから描く図形の設定です。図形を選ぶと、その図形を変更できます。'))

  const fillTools = ['fillrect', 'fillellipse', 'filllasso', 'fillpoly', 'bucket']
  const fillMode = !sel.length && fillTools.includes(state.tool)

  if (state.tool === 'select') {
    const table = roleTable(state.doc)
    const opts = { all: 'すべて', S: '小点の図形', M: '中点の図形', L: '大点の図形', A: '補点（印刷しない目印）', braille: '点字', marker: '記号', fill: '面（塗り）のある図形', ...Object.fromEntries(ROLE_IDS.map(id => ['role:' + id, `用途：${table[id].label}`])) }
    const ex = state.selectMode === 'except'
    const what = v => ex ? `「${opts[v]}」以外` : `「${opts[v]}」だけ`
    kids.push(sec('選ぶ対象',
      selRow('選ぶ対象', state.selectFilter || 'all', opts, v => { state.selectFilter = v; state.selection.clear(); notify('selection'); announce(v === 'all' ? 'すべての図形を選べます。' : `${what(v)}を選びます。Ctrl+A で、見えているレイヤのその図形をすべて選べます。`) }),
      (state.selectFilter || 'all') !== 'all' && segRow('絞り方', ex ? 'except' : 'only', { only: 'それだけを選ぶ', except: 'それを除いて選ぶ' }, v => { state.selectMode = v; state.selection.clear(); notify('selection'); announce(v === 'except' ? `「${opts[state.selectFilter]}」以外を選びます。` : `「${opts[state.selectFilter]}」だけを選びます。`) }),
      (state.selectFilter || 'all') !== 'all' && h('p', { class: 'note' }, `クリック・範囲の選択・Ctrl+A（すべて選択）で、${what(state.selectFilter)}が選ばれます（本の「指定点種のみ」「指定点種を除外」）。グループもまとめて選ばず、1 つずつ選びます。選んだものは、移動・複写・削除・表現の変更ができます。`)))
  }
  if (!sel.length && (state.tool === 'polygon' || state.tool === 'ellipse')) {
    kids.push(sec(state.tool === 'polygon' ? '正多角形' : '円・楕円',
      state.tool === 'polygon' && numRow('角の数', state.polySides || 6, v => { state.polySides = Math.round(v) }, { min: 3, max: 24, step: 1, unit: '角' }),
      checkRow('中心に補点を置く（印刷しない目印。回転の中心・寸法の基準に）', state.auxCenter, v => { state.auxCenter = v; savePrefs() })))
  }
  if (!sel.length && state.tool === 'table') {
    kids.push(sec('枠線（表・方眼）',
      numRow('行の数', state.tableRows || 3, v => { state.tableRows = Math.round(v) }, { min: 1, max: 40, step: 1, unit: '行' }),
      numRow('列の数', state.tableCols || 4, v => { state.tableCols = Math.round(v) }, { min: 1, max: 40, step: 1, unit: '列' })))
  }
  if (!sel.length && state.tool === 'dot') {
    kids.push(sec('点の道具',
      segRow('点の大きさ', state.dotSize, { L: '大', M: '中', S: '小', A: '補' }, v => { state.dotSize = v; renderStylePanel() }),
      numRow('連続の間隔', state.drawStyle.spacing, v => { state.drawStyle.spacing = v }, { min: 0.8, max: 20 })
    ))
  }
  if (!sel.length && state.tool === 'eraser') {
    kids.push(sec('消しゴム',
      segRow('消し方', state.eraserMode || 'brush', { brush: 'なぞって消す', rect: '四角の範囲を消す' }, v => { state.eraserMode = v; renderStylePanel() }),
      (state.eraserMode || 'brush') === 'brush' && segRow('大きさ', eraserPreset(state.eraserSize), ERASER_LABELS, v => { state.eraserSize = ERASER_SIZES[v]; renderStylePanel(); announce(`消しゴムの大きさ：半径 ${ERASER_SIZES[v]}mm`) }),
      (state.eraserMode || 'brush') === 'brush' && h('p', { class: 'note' }, ERASER_NOTE),
      (state.eraserMode || 'brush') === 'brush' && rangeRow('大きさ（半径）', eraserRadius(state.eraserSize), v => { state.eraserSize = v; renderStylePanel() }, { min: ERASER_MIN, max: 15, step: 0.1 })))
  }
  // 記号
  const markerSel = sel.filter(o => o.type === 'marker')
  if (markerSel.length || (!sel.length && state.tool === 'marker')) {
    const m0 = markerSel[0]
    const setM = (patch, stylePatch) => {
      if (markerSel.length) { for (const o of markerSel) replaceObject(o.id, { ...o, ...patch, style: { ...o.style, ...(stylePatch || {}) } }); commit() } else {
        if (patch.shape) state.markerShape = patch.shape
        if (stylePatch && stylePatch.dot) state.markerDot = stylePatch.dot
        if (stylePatch && stylePatch.clear != null) state.markerClear = stylePatch.clear
        renderStylePanel()
      }
    }
    const mode = markerSel.length ? 'symbol' : (state.markMode || 'symbol')
    const modeRow = !markerSel.length && segRow('置くもの', mode, { symbol: '記号', right: '直角マーク', angle: '角度マーク' }, v => { state.markMode = v; renderStylePanel() })
    if (mode !== 'symbol') {
      const cm = state.cornerMark
      kids.push(sec(mode === 'right' ? '直角マーク' : '角度マーク', modeRow,
        h('p', { class: 'note' }, mode === 'right'
          ? '2 本の線が交わる角の、内側の近くをクリックします（キーボードではカーソルを角の近くに置いて Enter）。本のとおり、角から「線からの間＋長さ」の所に L 字を置き、L の線は線の手前で止めます。線が斜めでも向きを合わせます。'
          : '2 本の線が交わる角の、内側の近くをクリックします。角のまわりに円弧を描き、線の手前で止めます。'),
        mode === 'right' && numRow('長さ', cm.length, v => { cm.length = Math.round(v) }, { min: 4, max: 60, step: 1, unit: 'ドット' }),
        mode === 'angle' && numRow('半径', cm.radius, v => { cm.radius = Math.round(v) }, { min: 6, max: 80, step: 1, unit: 'ドット' }),
        numRow('線からの間', cm.gap, v => { cm.gap = Math.round(v) }, { min: 0, max: 20, step: 1, unit: 'ドット' }),
        h('p', { class: 'note' }, '線は第2輪郭線（用途の表の値）で描きます。標準は長さ 15・半径 20・線からの間 5 ドット。')))
    } else kids.push(sec('記号', modeRow,
      segRow('形', m0 ? m0.shape : (state.markerShape || 'star'), Object.fromEntries(Object.entries(MARKERS).map(([k, v]) => [k, v.label])), v => setM({ shape: v })),
      segRow('点の大きさ', m0 ? m0.style.dot : (state.markerDot || 'L'), { L: '大', M: '中', S: '小', A: '補' }, v => setM({}, { dot: v })),
      rangeRow('周りの点を消す余白', m0 ? (m0.style.clear || 0) : (state.markerClear != null ? state.markerClear : 3.5), v => setM({}, { clear: v }), { min: 0, max: 8, step: 0.5 }),
      ...(isThermoDoc(state.doc) && m0 ? heightRows('記号の高さ', heightOf(m0, 'mark'), v => setM({}, { height: v }), '記号の、台の上面からの高さです（既定 ' + THERMO.mark + 'mm）。線より高くすると、線の上の記号が見つけやすくなります。') : []),
      state.tzk && !markerSel.length && tzkPalette(),
      h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => pickFile('.tzk', openTZK) }, 'エーデルの点図記号（.tzk）を開く…')),
      h('p', { class: 'note' }, '記号の形は navimap-assistant・edlprt の地図記号と同じです。エーデルの点図記号のパレット（.tzk）も使えます。余白の中にある、ほかの図形の点は書き出し・表示のときに消えます。')
    ))
  }

  // 点字
  if (target && target.type === 'braille') {
    kids.push(sec('点字',
      h('div', { class: 'braille-preview', 'aria-label': '点字の表示' }, brailleCells(target).map(c => c === -1 ? '\n' : bitsToUnicode(c)).join('')),
      h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => editBraille(target) }, '文字を編集…')),
      segRow('点の大きさ', target.dot || 'M', { L: '大', M: '中', S: '小' }, v => { replaceObject(target.id, { ...target, dot: v }); commit() }),
      selRow('点字の大きさ', target.metrics ? (target.metrics.scale === 1.7 ? '2L' : target.metrics.scale === 1.3 ? 'L' : 'custom') : 'N', { N: '標準', L: 'L（1.3倍・中点）', '2L': '2L（1.7倍・大点）' }, v => {
        const base = state.doc.settings.braille
        const k = v === 'L' ? 1.3 : v === '2L' ? 1.7 : 1
        const metrics = k === 1 ? undefined : { scale: k, dotPitchX: base.dotPitchX * k, dotPitchY: base.dotPitchY * k, cellPitch: base.cellPitch * k, linePitch: base.linePitch * k }
        const n = { ...target, dot: v === '2L' ? 'L' : 'M' }
        if (metrics) n.metrics = metrics; else delete n.metrics
        replaceObject(target.id, n); commit(); announce(`点字の大きさを${k === 1 ? '標準' : k + '倍'}にしました。`)
      }),
      rangeRow('周りの点を消す余白', (target.style && target.style.clear) || 0, v => { replaceObject(target.id, { ...target, style: { ...target.style, clear: v } }); commit() }, { min: 0, max: 6, step: 0.5 }),
      checkRow('文字と線の間隔を検査する（題・凡例なら外す）', target.checkSpacing !== false, v => { const n = { ...target }; if (v) delete n.checkSpacing; else n.checkSpacing = false; replaceObject(target.id, n); commit() }),
      h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => { const q = snapCell([target.x, target.y]); replaceObject(target.id, { ...target, x: q[0], y: q[1] }); commit(); announce('点字をマス目に合わせました。') } }, 'マス目に合わせる'))
    ))
  }

  const vectorSel = sel.filter(o => o.type !== 'dots' && o.type !== 'braille' && o.type !== 'marker')
  const showLine = !fillMode && (vectorSel.length || (!sel.length && !['dot', 'eraser', 'braille', 'marker', 'select', 'pan'].includes(state.tool)) || (!sel.length && state.tool === 'select'))
  if (showLine && isInkDoc(state.doc)) kids.push(swellLineSection(st, setStyle))
  else if (showLine) {
    const table = roleTable(state.doc)
    const role = st.role && table[st.role] ? st.role : ''
    const roleOpts = { '': '自由（点の大きさと間隔を自分で決める）', ...Object.fromEntries(ROLE_IDS.map(id => [id, `${ROLES[id].label}（${SIZE_JA[table[id].dot]}${table[id].straight}）`])) }
    kids.push(sec('輪郭線',
      checkRow('輪郭線を点で描く', st.stroke !== false, v => setStyle({ stroke: v })),
      selRow('用途', role, roleOpts, v => setStyle(s => v ? applyRole(s, v, table) : clearRole(s))),
      role && h('p', { class: 'note' }, `${ROLES[role].note}。${roleSummary(table[role])}。斜めの線と円・曲線は、縦横より詰めて打ちます。`),
      role && checkRow('斜め・曲線を詰める', st.tighten !== false, v => setStyle(s => { const t = { ...s }; if (v) delete t.tighten; else t.tighten = false; return applyRole(t, role, table) })),
      segRow('点の大きさ', st.dot || 'M', { L: '大', M: '中', S: '小', A: '補' }, v => setFree({ dot: v })),
      rangeRow('点の間隔', st.spacing || 2, v => setFree({ spacing: v }), { min: 1, max: 8, step: 0.1, fmt: mmDots }),
      selRow('線の種類', st.line || 'solid', { solid: '実線', dash2: '破線（2点おき：エーデル）', dash3: '破線（3点おき：エーデル）', dash4: '破線（4点おき：エーデル）', dashed: '破線（3点描いて2点あける）', dotted: '点線（間隔2倍）', double: '二重線' }, v => setFree({ line: v })),
      st.line === 'double' && rangeRow('二重線の幅', st.width || 2.8, v => setFree({ width: v }), { min: 1.5, max: 8, step: 0.1, fmt: mmDots }),
      rangeRow('周りの点を消す余白', +(st.clear || 0), v => setStyle({ clear: v > 0 ? v : 0 }), { min: 0, max: 5.2, step: DOT_MM, fmt: v => v > 0 ? mmDots(v) : 'なし' }),
      +(st.clear || 0) > 0 && h('p', { class: 'note' }, 'この図形の点から余白の内側にある、下に描いた図形の点を打ちません（印の周りの線の点を消す）。図形そのものは変わらないので、動かすと消えた点は戻ります。'),
      h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => roleTableDialog() }, '用途の表…')),
      segRow('矢印', st.arrow || 'none', { none: 'なし', end: '終点', start: '始点', both: '両端' }, v => setStyle({ arrow: v })),
      st.arrow && st.arrow !== 'none' && segRow('矢じり', st.arrowHead || 'narrow', { narrow: '細い', wide: '広い（直角）', solid: '塗る', slim: '塗る（細長い）' }, v => setStyle(s => { const t = { ...s }; if (v === 'narrow') delete t.arrowHead; else t.arrowHead = v; return t })),
      st.arrow && st.arrow !== 'none' && h('p', { class: 'note' }, '矢じりは底の広い形（先が直角）や塗った形のほうが、線と区別しやすく向きが分かります（Edman『Tactile Graphics』）。矢じりと指す先の図形の間は少しあけます。')
    ))
  }
  if (sel.some(o => o.type === 'dots')) {
    const dsel = sel.filter(o => o.type === 'dots')
    kids.push(sec('点の図形',
      segRow('すべての点を', '', { L: '大点に', M: '中点に', S: '小点に' }, v => {
        for (const o of dsel) replaceObject(o.id, { ...o, points: o.points.map(p => [p[0], p[1], v]) })
        commit()
      }),
      ...(isThermoDoc(state.doc) ? heightRows('点の高さ', heightOf(dsel[0], 'mark'), v => { for (const o of dsel) replaceObject(o.id, { ...o, style: { ...o.style, height: v } }); commit() }, '点は丸い山にします。台の上面からの高さです（既定 ' + THERMO.dots + 'mm。点字（' + THERMO.braille + 'mm）と取り違えないよう、点字と高さを変えます：Edman）。') : [])
    ))
  }

  // 面（塗り）
  const closedSel = sel.filter(o => isClosed(o))
  if (fillMode || closedSel.length || (!sel.length && ['rect', 'ellipse', 'polyline', 'curve', 'freehand'].includes(state.tool))) {
    const fill = sel.length ? (closedSel[0].style.fill || null) : (fillMode ? state.fillStyle : state.drawStyle.fill)
    // patch：変える値（面の模様・点・間隔を手で変えると、面の用途は外れる）か、面を受け取って新しい面を返す関数
    const nextFill = (old, patch) => {
      if (patch === null) return null
      const base = old || defaultFill()
      if (typeof patch === 'function') return patch(base)
      const n = { ...base, ...patch }
      return Object.keys(patch).some(k => k !== 'inset' && k !== 'height') ? clearFillRole(n) : n
    }
    const setFill = (patch) => {
      if (sel.length) {
        for (const o of closedSel) replaceObject(o.id, { ...o, style: { ...o.style, fill: nextFill(o.style.fill, patch) } })
        commit()
      } else if (fillMode) {
        const n = nextFill(state.fillStyle, patch)
        for (const k of Object.keys(state.fillStyle)) if (!(k in n)) delete state.fillStyle[k]
        Object.assign(state.fillStyle, n); renderStylePanel()
      } else {
        state.drawStyle.fill = nextFill(state.drawStyle.fill, patch)
        renderStylePanel()
      }
    }
    const fkids = []
    const swell = isInkDoc(state.doc)
    if (!fillMode) fkids.push(checkRow('内側を塗る', !!fill, v => setFill(v ? (swell ? { pattern: 'solid', inset: SWELL.inset } : {}) : null)))
    if (fillMode) {
      fkids.push(checkRow('輪郭線も描く', state.fillOutline, v => { state.fillOutline = v; renderStylePanel() }))
      if (state.fillOutline) {
        fkids.push(segRow('輪郭の点', state.drawStyle.dot, { L: '大', M: '中', S: '小' }, v => { state.drawStyle.dot = v; renderStylePanel() }))
        fkids.push(rangeRow('輪郭の間隔', state.drawStyle.spacing, v => { state.drawStyle.spacing = v }, { min: 1, max: 8 }))
      }
    }
    if (fill && swell && isThermoDoc(state.doc)) fkids.push(...heightRows('面の高さ', +fill.height > 0 ? +fill.height : THERMO.fill, v => setFill({ height: v }), '面（塗りつぶしの面、模様の線・点）の、台の上面からの高さです。線より低くすると、面の上の線を触り分けやすくなります。'))
    if (fill && swell) fkids.push(...swellFillRows(fill, setFill))
    else if (fill) {
      const fr = fill.role && FILL_ROLES[fill.role] ? fill.role : ''
      fkids.push(selRow('面の用途', fr, { '': '自由（模様と間隔を自分で決める）', ...Object.fromEntries(fillRoleIds().map(id => [id, `${FILL_ROLES[id].label}（${PATTERNS[FILL_ROLES[id].pattern].label}）`])) }, v => setFill(f => v ? applyFillRole(f, v) : clearFillRole(f))))
      if (fr) fkids.push(h('p', { class: 'note' }, `${FILL_ROLES[fr].note}。${fillRoleSummary(FILL_ROLES[fr])}。模様の名前は本のとおりで、点の間隔は本に数がないため推定です。`))
      const grid = h('div', { class: 'pattern-grid', role: 'group', 'aria-label': '面の表現' })
      for (const id of PATTERN_IDS.filter(id => id !== 'solid')) {
        grid.append(h('button', { type: 'button', title: PATTERNS[id].label, 'aria-label': PATTERNS[id].label, 'data-k': 'p:' + id, 'aria-pressed': String(fill.pattern === id), onclick: () => setFill({ pattern: id }) }, patternSwatch(id, { ...fill, pattern: id })))
      }
      fkids.push(h('div', { class: 'note' }, `面の表現：${(PATTERNS[fill.pattern] || PATTERNS.grid).label}`), grid)
      fkids.push(rangeRow('線・点の間隔', fill.spacing, v => setFill({ spacing: v }), { min: 1, max: 12, step: 0.1 }))
      fkids.push(rangeRow('線の中の点の間隔', fill.pitch, v => setFill({ pitch: v }), { min: 0.8, max: 5, step: 0.1 }))
      fkids.push(rangeRow('角度', fill.angle || 0, v => setFill({ angle: v }), { min: -90, max: 90, step: 5, unit: '°' }))
      fkids.push(segRow('点の大きさ', fill.dot || 'S', { L: '大', M: '中', S: '小' }, v => setFill({ dot: v })))
      fkids.push(rangeRow('輪郭からの余白', fill.inset != null ? fill.inset : 1.5, v => setFill({ inset: v }), { min: 0, max: 6, step: 0.1 }))
    }
    kids.push(sec(fillMode ? '範囲を塗る' : '面（塗り）', ...fkids))
  }

  if (sel.length === 1) kids.push(geometrySection(sel[0]))
  const selGroup = sel.length ? (state.doc.groups || []).find(g => g.kind !== 'style' && sameSet(memberIds(state.doc, g), sel.map(o => o.id))) : null
  if (selGroup) {
    kids.push(sec(`グループ「${selGroup.name}」`, h('p', { class: 'note' }, `${describeGroup(state.doc, selGroup)}を、ひとまとまりとして選んでいます。動かす・拡大縮小・回転・複製などは全体にかかります。1 つだけ選ぶときは Alt を押しながらクリック（キーボードでは Alt+Enter）。`),
      h('div', { class: 'btns' },
        h('button', { class: 'btn', onclick: () => expressionDialog(selGroup) }, '表現を一括で変える…'),
        selGroup.chart && h('button', { class: 'btn', onclick: () => chartDialog(selGroup) }, 'グラフを編集…'),
        h('button', { class: 'btn', onclick: () => showTab('list') }, 'グループの一覧へ'))))
  }
  if (sel.length) {
    const layers = Object.fromEntries(drawingLayers(state.doc).map(l => [l.id, l.name]))
    kids.push(sec('操作',
      h('div', { class: 'btns' },
        h('button', { class: 'btn', onclick: () => editDuplicate() }, '複製'),
        h('button', { class: 'btn', onclick: () => editTransform('flip-h') }, '左右反転'),
        h('button', { class: 'btn', onclick: () => editTransform('flip-v') }, '上下反転'),
        h('button', { class: 'btn', onclick: () => editTransform('rotate-r') }, '右に 90° 回転'),
        h('button', { class: 'btn', onclick: () => editTransform('rotate-l') }, '左に 90° 回転'),
        h('button', { class: 'btn', onclick: () => editOrder('front') }, 'いちばん手前へ'),
        h('button', { class: 'btn', onclick: () => editOrder('forward') }, '1 つ手前へ'),
        h('button', { class: 'btn', onclick: () => editOrder('backward') }, '1 つ奥へ'),
        h('button', { class: 'btn', onclick: () => editOrder('back') }, 'いちばん奥へ'),
        h('button', { class: 'btn', onclick: () => copyTransformed('mirrorX') }, '左右対称に複製'),
        h('button', { class: 'btn', onclick: () => copyTransformed('mirrorY') }, '上下対称に複製'),
        h('button', { class: 'btn', onclick: () => copyTransformed('point') }, '点対称に複製'),
        h('button', { class: 'btn', onclick: () => rotateCopyDialog() }, '回転して複製…'),
        h('button', { class: 'btn', onclick: () => scaleDialog() }, '拡大・縮小…'),
        sel.some(o => o.type === 'path' && o.points.length >= 3) && h('button', { class: 'btn', onclick: () => roundCornersDialog() }, '角を丸める…'),
        h('button', { class: 'btn', onclick: () => savePartDialog() }, '部品として登録…'),
        h('button', { class: 'btn', onclick: () => createGroupDialog() }, 'グループにする…'),
        sel.length === 1 && targetsOf(sel[0]).length ? h('button', { class: 'btn', onclick: () => styleGroupDialog(sel[0]) }, '同じ表現をグループに…') : null,
        h('button', { class: 'btn', onclick: () => { if (!selectionLocked()) { flattenSelection(); toast('点に変換しました。') } } }, '点に変換'),
        h('button', { class: 'btn danger', onclick: () => editDelete() }, '削除')
      ),
      selRow('レイヤへ移動', '', { '': '（選ぶ）', ...layers }, v => { if (v && !selectionLocked()) moveSelectionToLayer(v) })
    ))
    kids.push(sec('そろえる・等間隔に並べる', h('p', { class: 'note' }, sel.length === 1 ? '1 つだけのときは、用紙の点を打てる範囲にそろえます。' : '選んだ図形全体の外枠にそろえます。グループはまとめて動かします。'), alignButtons()))
  }
  setKids(box, ...kids)
}

// 選んだ図形の位置・大きさを数値で直す
const fmtPts = pts => pts.map(p => `${+p[0].toFixed(2)},${+p[1].toFixed(2)}`).join(' ')
function parsePts (text) {
  const nums = String(text).split(/[\s,;、　]+/).filter(Boolean).map(Number)
  if (nums.some(isNaN) || nums.length < 4 || nums.length % 2) return null
  const out = []
  for (let i = 0; i < nums.length; i += 2) out.push([nums[i], nums[i + 1]])
  return out
}
function geometrySection (o) {
  const set = (patch) => { if (selectionLocked()) { renderPanels(); return } const n = replaceObject(o.id, { ...o, ...patch }); commit(); if (n) announce(describeObject(n, state.doc, { detail: false })) }
  const num = (label, key, opts = {}) => numRow(label, +(+o[key]).toFixed(2), v => set({ [key]: v }), { min: -1000, max: 1000, step: 0.1, ...opts })
  const deg = (label = '回転') => numRow(label, Math.round((o.rot || 0) * 180 / Math.PI), v => set({ rot: v * Math.PI / 180 }), { min: -360, max: 360, step: 1, unit: '度' })
  const kids = [h('p', { class: 'note', 'aria-live': 'off' }, describeObject(o, state.doc))]
  if (o.type === 'table') kids.push(num('左', 'x'), num('上', 'y'), num('幅', 'w', { min: 1 }), num('高さ', 'h', { min: 1 }), numRow('行の数', o.rows, v => set({ rows: Math.round(v) }), { min: 1, max: 40, step: 1, unit: '行' }), numRow('列の数', o.cols, v => set({ cols: Math.round(v) }), { min: 1, max: 40, step: 1, unit: '列' }))
  else if (o.type === 'graph') kids.push(selRow('関数', o.fn, Object.fromEntries(Object.entries(GRAPH_FUNCS).map(([k, g]) => [k, g.label])), v => set({ fn: v, x0: undefined, x1: undefined })), num('原点 x', 'x'), num('原点 y', 'y'), num('横の1目盛り', 'sx', { min: 0.5 }), num('縦の1目盛り', 'sy', { min: 0.5 }), numRow('x の始まり', +(o.x0 != null ? o.x0 : GRAPH_FUNCS[o.fn].x0).toFixed(2), v => set({ x0: v }), { min: -100, max: 100, step: 0.1, unit: '' }), numRow('x の終わり', +(o.x1 != null ? o.x1 : GRAPH_FUNCS[o.fn].x1).toFixed(2), v => set({ x1: v }), { min: -100, max: 100, step: 0.1, unit: '' }))
  else if (o.type === 'rect') kids.push(num('左', 'x'), num('上', 'y'), num('幅', 'w', { min: 0.1 }), num('高さ', 'h', { min: 0.1 }), deg())
  else if (o.type === 'ellipse') kids.push(num('中心 x', 'cx'), num('中心 y', 'cy'), num('横半径', 'rx', { min: 0.1 }), num('縦半径', 'ry', { min: 0.1 }), deg())
  else if (o.type === 'braille') kids.push(num('左上 x', 'x'), num('左上 y', 'y'))
  else if (['path', 'curve', 'freehand', 'arc'].includes(o.type)) {
    const ta = h('textarea', { 'aria-label': o.type === 'arc' ? '円弧の3点（始点、終点、ふくらみの位置）。x,y を空白で区切る（mm）' : '頂点の座標。x,y を空白で区切る（mm）', 'data-k': 'pts' }, fmtPts(o.points))
    ta.addEventListener('change', () => {
      const pts = parsePts(ta.value)
      if (!pts || (o.type === 'arc' && pts.length !== 3)) { announce('座標の書き方が正しくありません。例：10,20 50,20 50,60', true); return }
      set({ points: pts })
    })
    kids.push(h('div', { class: 'geom' }, h('p', { class: 'note' }, o.type === 'arc' ? '3点の座標（始点 終点 ふくらみ）：' : '頂点の座標（mm、x,y を空白区切り）：'), ta))
    if (o.type !== 'arc') kids.push(checkRow('閉じた図形にする', !!o.closed, v => set({ closed: v })))
  } else if (o.type === 'dots' || o.type === 'mask') {
    const b = bboxOf(o, state.doc)
    if (b) {
      kids.push(numRow('左（移動）', +b.minX.toFixed(2), v => { if (selectionLocked()) { renderPanels(); return } transformSelection([1, 0, 0, 1, v - b.minX, 0]); commit() }, { min: -1000, max: 1000 }))
      kids.push(numRow('上（移動）', +b.minY.toFixed(2), v => { if (selectionLocked()) { renderPanels(); return } transformSelection([1, 0, 0, 1, 0, v - b.minY]); commit() }, { min: -1000, max: 1000 }))
    }
  }
  return sec('位置と大きさ（mm）', ...kids)
}

// ================= パネル：一覧（図形を絵で確認・選択。ことばの説明は読み上げとツールチップ） =================
const SVG_NS = 'http://www.w3.org/2000/svg'
// 図形の小さな絵（点にしたもの）。読み上げには出さない（ボタンの名前がことばの説明）
function objectThumb (o, layer) {
  const svg = document.createElementNS(SVG_NS, 'svg')
  for (const [k, v] of Object.entries({ class: 'obj-thumb', width: THUMB_W, height: THUMB_H, 'aria-hidden': 'true', focusable: 'false' })) svg.setAttribute(k, v)
  const t = thumbOf(objectDots(o, state.doc), layer.side === 'back')
  if (!t) { svg.setAttribute('viewBox', `0 0 ${THUMB_W} ${THUMB_H}`); svg.classList.add('empty'); return svg }
  svg.setAttribute('viewBox', t.viewBox)
  const path = (d, attrs) => { if (!d) return; const p = document.createElementNS(SVG_NS, 'path'); p.setAttribute('d', d); for (const [k, v] of Object.entries(attrs)) p.setAttribute(k, v); svg.append(p) }
  path(t.solid, { fill: 'currentColor' })
  path(t.ring, { fill: 'none', stroke: 'currentColor', 'stroke-width': '1', 'vector-effect': 'non-scaling-stroke' })
  path(t.aux, { fill: 'none', class: 'aux', 'stroke-width': '1', 'vector-effect': 'non-scaling-stroke' })
  return svg
}

// 絵の横に出す短い名前（数値は出さない。点字は文も）
function shortName (o) {
  const t = o.type === 'braille' && o.text ? o.text.replace(/\s+/g, ' ').trim() : ''
  return typeName(o) + (t ? `「${t.length > 16 ? t.slice(0, 16) + '…' : t}」` : '')
}

const renderListPanel = () => withFocus(renderListPanel_)
function renderListPanel_ () {
  const box = $('#tab-list')
  const kids = [
    h('p', { class: 'note' }, docSummary()),
    h('p', { class: 'note' }, '図形は用紙の上でも選べます：選択の道具（V）で図形の線をクリック（Shift＋クリックで足す）、何もない所からドラッグして囲むと、囲みにすっぽり入った図形をすべて選びます。Ctrl+A で作業中のレイヤの図形をすべて選びます。'),
    h('div', { class: 'btns' },
      h('button', { class: 'btn primary', 'data-k': 'b:numadd', onclick: () => addByNumbersDialog() }, '数値を指定して図形を追加…'),
      h('button', { class: 'btn', 'data-k': 'b:selnone', onclick: () => { state.selection.clear(); notify('selection'); announce('選択を解除しました。') } }, '選択を解除')),
    groupsSection()
  ]
  for (const l of [...state.doc.layers].reverse()) {
    kids.push(h('h2', { class: 'layer-head' }, `レイヤ「${l.name}」${l.id === state.doc.activeLayer ? '（作業中）' : ''}${l.visible ? '' : '（非表示）'}${l.locked ? '（ロック）' : ''}：図形 ${l.objects.length} 個`))
    if (!l.objects.length) continue
    const ul = h('ul', { class: 'obj-list', 'aria-label': `レイヤ「${l.name}」の図形` })
    l.objects.forEach((o, i) => {
      const selected = state.selection.has(o.id)
      const words = `${i + 1}. ${describeObject(o, state.doc)}${groupNote(o.id)}`
      ul.append(h('li', {},
        h('button', {
          class: 'obj', type: 'button', 'aria-pressed': String(selected), 'data-k': 'o:' + o.id, 'aria-label': words, title: words,
          onclick: (e) => {
            if (state.tool !== 'select') setTool('select')
            if (!e.shiftKey && !e.ctrlKey) state.selection.clear()
            selected && (e.shiftKey || e.ctrlKey) ? state.selection.delete(o.id) : state.selection.add(o.id)
            state.doc.activeLayer = l.id
            notify('selection')
            announce(state.selection.has(o.id) ? `選択しました。図形タブで編集できます。` : '選択を外しました。')
          }
        }, objectThumb(o, l), h('span', { class: 'obj-name' }, `${i + 1}. ${shortName(o)}${groupNote(o.id)}`)),
        h('button', { class: 'btn', type: 'button', 'aria-label': `${i + 1}番目の図形を編集`, onclick: () => {
          if (state.tool !== 'select') setTool('select')
          state.selection = new Set([o.id]); state.doc.activeLayer = l.id
          notify('selection'); showTab('style')
          setTimeout(() => { const f = $('#tab-style input, #tab-style textarea'); if (f) f.focus() }, 30)
        } }, '編集')
      ))
    })
    kids.push(ul)
  }
  setKids(box, ...kids)
}

// ================= スクリプト（.tzs：JavaScript で図を書く） =================
// 実行はワーカーで行う（js/script/run.js）。結果の図形は普通の図形なので、実行したあと手で直せる。
const SCRIPT_EXAMPLES = Object.fromEntries(Object.entries({ quickstart: 'クイックスタートの完成例（直角三角形の教材図。設定 → 図形を作る → return の流れ）', hello: 'はじめての図（四角・丸・三角と点字）', pattern: 'ループの模様（変数・for・if、パラメータ）', graph: '関数のグラフ（座標軸、関数を選ぶ）', map: '触地図（レイヤ・グループ・面・記号）', measure: '面積くらべ（大きさを測る measure* 関数）', turtle: 'かめのお絵かき（turtle と再帰：雪の結晶・木など）', transform: '形を動かす（変形：ずらす・回す・裏返す・拡大、万華鏡）', roles: '線の用途の見本（role：第1輪郭線・補助線・二重線など）', angles: '角の印と円グラフ（直角マーク・角度マーク・rotateCopies）', chart: 'グラフ（棒・折れ線・散布図・円。方眼・補助線の選び方）', landscape: '点字用紙の横置き（1 日の時間の数直線）', duplex: '裏点：川を裏から打つ地図（裏点使用モード）', 'duplex-align': '裏点：表と裏の位置合わせ' }).filter(([k]) => FULL || !FULL_ONLY_EXAMPLES.has(k))) // FULL_ONLY_EXAMPLES は FULL の版だけ
const scriptUI = { source: '', defs: [], values: {}, add: false }

// スクリプトが作った図を、今の図にする。add: 今の図に、新しいレイヤとして加える
function applyScriptResult (r, { add = false, fresh = false } = {}) {
  const d = r.document
  if (add) {
    state.doc.script = d.script
    appendLayers(d, 'スクリプトの図を加える')
  } else {
    if (!fresh) d.layers = [...state.doc.layers.filter(isUnderlayLayer), ...(d.layers || [])] // なぞり用の下絵レイヤは残す
    if (fresh) loadDocument(d); else replaceDocument(d, 'スクリプトを実行')
    fitPage()
  }
  const dots = currentDots().length
  return `スクリプトを実行しました。レイヤ ${d.layers.length} 枚、図形 ${r.objects} 個${add ? 'を今の図に加えました' : ''}。図全体の点 ${dots} 個。${r.log.length ? `出力：${r.log.slice(0, 5).join(' ／ ')}${r.log.length > 5 ? ' ほか' : ''}` : ''}`
}

async function openScriptFile (file) {
  if (!await canReplaceDocument(`スクリプト「${file.name}」`)) return
  const source = await file.text()
  scriptUI.source = source; scriptUI.defs = []; scriptUI.values = {}
  try {
    const r = await runScriptInWorker(source, { name: stem(file.name) })
    scriptUI.defs = r.parameters; scriptUI.values = r.values
    announce(`スクリプト「${file.name}」を開きました。` + applyScriptResult(r, { fresh: true }) + (r.parameters.length ? ' パラメータは、メニューの「スクリプト」（J）で変えられます。' : ''), true, 6000)
  } catch (e) {
    scriptDialog({ source, error: e, name: file.name })
  }
}

function scriptParamControls (onChange) {
  const kids = []
  for (const p of scriptUI.defs) {
    const v = scriptUI.values[p.name]
    const set = x => { scriptUI.values[p.name] = x; onChange && onChange() }
    if (p.type === 'group') kids.push(h('p', { class: 'note' }, p.caption))
    else if (p.type === 'checkbox') kids.push(checkRow(p.caption, !!v, set))
    else if (p.type === 'choice') kids.push(selRow(p.caption, String(p.values.indexOf(v)), Object.fromEntries(p.captions.map((c, i) => [i, c])), i => set(p.values[+i])))
    else if (p.type === 'text') { const inp = h('input', { type: 'text', value: v, 'aria-label': p.caption, class: 'script-text' }); inp.addEventListener('change', () => set(inp.value)); kids.push(h('label', { class: 'row' }, h('span', {}, p.caption), inp)) } else kids.push(numRow(p.caption, v, x => set(p.type === 'int' ? Math.round(x) : x), { min: p.min != null ? p.min : -1e9, max: p.max != null ? p.max : 1e9, step: p.step != null ? p.step : (p.type === 'int' ? 1 : 0.1), unit: '' }))
  }
  return kids
}

async function scriptDialog (init = {}) {
  if (init.source != null) scriptUI.source = init.source
  else if (state.doc.script && state.doc.script.source && !scriptUI.source) { scriptUI.source = state.doc.script.source; scriptUI.values = { ...(state.doc.script.params || {}) } }
  // 前の版（tenzoo-script-1）のスクリプト：原点が左上で y が下向きだった
  const oldScript = !!(state.doc.script && state.doc.script.language === 'tenzoo-script-1' && scriptUI.source === state.doc.script.source)
  const dlg = $('#dlg')
  const ta = h('textarea', { id: 'script-src', class: 'script-src', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', wrap: 'off', 'aria-label': 'スクリプト（JavaScript）', 'aria-describedby': 'script-help', rows: 14 })
  ta.value = scriptUI.source
  ta.addEventListener('input', () => { scriptUI.source = ta.value })
  const params = h('div', { class: 'script-params' })
  const out = h('div', { class: 'script-out', role: 'status', 'aria-live': 'polite' })
  const drawParams = () => setKids(params, ...(scriptUI.defs.length ? [h('h3', {}, 'パラメータ'), ...scriptParamControls()] : []))
  const gotoLine = (line) => {
    const lines = ta.value.split('\n')
    const start = lines.slice(0, line - 1).reduce((n, l) => n + l.length + 1, 0)
    ta.focus(); ta.setSelectionRange(start, start + (lines[line - 1] || '').length)
    ta.scrollTop = Math.max(0, (line - 4) * parseFloat(getComputedStyle(ta).lineHeight || 18))
  }
  const showError = (e) => {
    const line = e.line
    const text = `${line ? `${line} 行目：` : ''}${e.message}`
    setKids(out, ...[h('p', { class: 'script-error' }, '実行できませんでした。' + text), line ? h('button', { type: 'button', class: 'btn', onclick: () => gotoLine(line) }, `${line} 行目へ`) : null].filter(Boolean))
    announce('スクリプトの誤り。' + text)
  }
  let busy = false
  const run = async (apply) => {
    if (busy) return
    if (!ta.value.trim()) { setKids(out, h('p', {}, 'スクリプトが空です。「例を入れる」で例を見られます。')); return }
    busy = true
    setKids(out, h('p', {}, '実行しています…'))
    try {
      const r = await runScriptInWorker(ta.value, { params: scriptUI.values, name: state.doc.meta.title })
      scriptUI.defs = r.parameters; scriptUI.values = r.values
      if (!apply) { drawParams(); setKids(out, h('p', {}, r.parameters.length ? `パラメータ ${r.parameters.filter(p => p.type !== 'group').length} 個を読みました。値を変えて「実行」を押してください。` : 'このスクリプトにパラメータはありません。')); return }
      const msg = applyScriptResult(r, { add: scriptUI.add })
      dlg.close('ran')
      announce(msg, true, 6000)
    } catch (e) { showError(e) } finally { busy = false }
  }
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(true) } })
  const exSel = h('select', { 'aria-label': '例を入れる' }, h('option', { value: '' }, '例を入れる…'), ...Object.entries(SCRIPT_EXAMPLES).map(([k, t]) => h('option', { value: k }, t)))
  exSel.addEventListener('change', async () => {
    const k = exSel.value; exSel.value = ''
    if (!k) return
    if (ta.value.trim() && !window.confirm('今のスクリプトを、例に置き換えますか？')) return
    try {
      const res = await fetch(`examples/${k}.tzs`)
      if (!res.ok) throw new Error(String(res.status))
      ta.value = await res.text(); scriptUI.source = ta.value; scriptUI.defs = []; scriptUI.values = {}
      drawParams(); run(false)
    } catch (e) { setKids(out, h('p', { class: 'script-error' }, '例を読み込めませんでした。')) }
  })
  const body = h('div', { class: 'script-dialog' },
    h('p', { class: 'note', id: 'script-help' }, 'JavaScript で図を書きます。図形を作る関数（line、circle、braille など）を呼び、function main () { return [図形, …] } の戻り値にすると図になります。変数・計算・if・for・関数が使えます。単位は mm、原点は用紙の左下で、x は右、y は上が正（ふつうのグラフと同じ向き。画面のパネルの座標とは y の向きが逆）。Ctrl+Enter で実行。初めてのときは「はじめかた」、関数の説明は「関数リファレンス」から開けます（関数の名前で探せます）。'),
    ta, params,
    h('div', { class: 'btns' },
      h('button', { type: 'button', class: 'btn primary', onclick: () => run(true) }, '実行'),
      h('button', { type: 'button', class: 'btn', onclick: () => run(false) }, 'パラメータを読む'),
      exSel,
      h('button', { type: 'button', class: 'btn', onclick: () => pickFile('.tzs,.js,.txt', async f => { ta.value = await f.text(); scriptUI.source = ta.value; scriptUI.defs = []; scriptUI.values = {}; drawParams(); setKids(out, h('p', {}, `「${f.name}」を読み込みました。`)); run(false) }) }, 'ファイルから読む…'),
      h('button', { type: 'button', class: 'btn', onclick: () => { download(ta.value, baseName() + '.tzs', 'text/javascript'); setKids(out, h('p', {}, `${baseName()}.tzs を保存しました。`)) } }, 'ファイルに保存（.tzs）'),
      h('a', { class: 'btn', href: 'help.html?doc=quickstart', target: '_blank', rel: 'noopener' }, 'はじめかた（別のタブ）'),
      h('a', { class: 'btn', href: 'help.html?doc=reference', target: '_blank', rel: 'noopener' }, '関数リファレンス（別のタブ）'),
      h('a', { class: 'btn', href: 'help.html?doc=script', target: '_blank', rel: 'noopener' }, 'スクリプトの仕様（別のタブ）')),
    checkRow('今の図は残して、新しいレイヤとして加える（外すと、図をスクリプトの結果に置き換える。下絵は残る）', scriptUI.add, v => { scriptUI.add = v }),
    out)
  drawParams()
  dlg.classList.add('wide')
  // 開いただけでは実行しない（図に入っていたスクリプトは、利用者が「実行」か「パラメータを読む」を押したときに初めて動かす）
  setTimeout(() => { if (init.error) showError(init.error); else if (oldScript) setKids(out, h('p', { class: 'warn' }, 'この図に入っているスクリプトは前の版（原点は用紙の左上、y は下向き）で書かれています。今の版（原点は左下、y は上向き）で実行すると、図が上下にずれます。今の版のスクリプトは、コマンドの node bin/tenzoo.mjs 図.tenzoo -o 図.tzs で、図から書き直せます。')); else if (ta.value.trim() && !scriptUI.defs.length && /getParameterDefinitions/.test(ta.value)) setKids(out, h('p', {}, 'このスクリプトにはパラメータがあります。「パラメータを読む」を押すと、入力欄になります。')); ta.focus() }, 40)
  await dialog('スクリプト（プログラムで描く）', body, [{ label: '閉じる', value: 'close' }])
  dlg.classList.remove('wide')
}

// ================= グループ（散在・領域・表現） =================
const sameSet = (a, b) => a.length === b.length && a.every(x => b.includes(x))
function groupNote (id) {
  const gs = groupsOf(state.doc, id)
  return gs.length ? `（グループ：${gs.map(g => g.name).join('、')}）` : ''
}
function groupsSection () {
  const groups = state.doc.groups || []
  const kids = [h('p', { class: 'note' }, 'いくつかの図形をひとまとまりとして扱います。散在（道など、全体に散らばる同じ表現）・領域（池など、ある範囲にまとまるもの）・表現（粗い大点の面など、同じ種類の表現すべて）の 3 種類。図形を選んで「図形」タブの「グループにする…」「同じ表現をグループに…」で作ります。')]
  if (!groups.length) kids.push(h('p', {}, 'グループはまだありません。'))
  const ul = h('ul', { class: 'obj-list', 'aria-label': 'グループの一覧' })
  for (const g of groups) {
    const n = groupMembers(state.doc, g).length
    const btns = [
      h('button', { class: 'btn', type: 'button', 'data-k': 'gh:' + g.id, 'aria-pressed': String(!!g.hidden), onclick: () => { updateGroup(g.id, { hidden: !g.hidden }, `グループ「${g.name}」を${g.hidden ? '表示' : '隠す'}`); announce(`グループ「${g.name}」を${g.hidden ? '隠しました（表示・書き出し・検査から除きます）' : '表示しました'}。`) } }, g.hidden ? '表示する' : '隠す'),
      h('button', { class: 'btn', type: 'button', 'data-k': 'ge:' + g.id, disabled: !n, onclick: () => expressionDialog(g) }, '表現を一括で変える…'),
      h('button', { class: 'btn', type: 'button', 'data-k': 'gn:' + g.id, onclick: () => renameGroupDialog(g) }, '名前…')
    ]
    if (g.kind !== 'style') {
      btns.push(h('button', { class: 'btn', type: 'button', 'data-k': 'ga:' + g.id, disabled: !state.selection.size, onclick: () => { const add = [...state.selection].filter(id => !g.members.includes(id)); updateGroup(g.id, { members: [...g.members, ...add] }, `グループ「${g.name}」に加える`); announce(`選んでいる図形 ${add.length} 個をグループ「${g.name}」に加えました。`) } }, '選んだ図形を加える'))
      btns.push(h('button', { class: 'btn', type: 'button', 'data-k': 'gr:' + g.id, disabled: !state.selection.size, onclick: () => { const before = g.members.length; const rest = g.members.filter(id => !state.selection.has(id)); updateGroup(g.id, { members: rest }, `グループ「${g.name}」から外す`); announce(`${before - rest.length} 個をグループ「${g.name}」から外しました。${g.kind === 'region' && g.auto ? '範囲の中にある図形は自動で含まれたままです。' : ''}`) } }, '選んだ図形を外す'))
    }
    if (g.kind === 'region') {
      btns.push(h('button', { class: 'btn', type: 'button', 'data-k': 'gi:' + g.id, onclick: () => {
        const poly = regionPolygon(state.doc, g)
        if (!poly) { toast('範囲がありません（範囲の図形が消された可能性があります）。'); return }
        const add = []
        for (const l of state.doc.layers) for (const o of l.objects) if (!g.members.includes(o.id) && o.id !== (g.area && g.area.object) && insideRegion(state.doc, o, poly)) add.push(o.id)
        updateGroup(g.id, { members: [...g.members, ...add] }, `グループ「${g.name}」に範囲の中の図形を加える`)
        announce(add.length ? `範囲の中の図形 ${add.length} 個をグループ「${g.name}」に加えました。` : '範囲の中に、まだ入っていない図形はありません。')
      } }, '範囲の中の図形を加える'))
    }
    btns.push(h('button', { class: 'btn danger', type: 'button', 'data-k': 'gd:' + g.id, onclick: () => { removeGroup(g.id); announce(`グループ「${g.name}」を解除しました（図形はそのまま残ります）。`) } }, '解除'))
    const li = h('li', { class: 'group-item' },
      h('button', { class: 'obj', type: 'button', 'data-k': 'gs:' + g.id, onclick: () => {
        if (state.tool !== 'select') setTool('select', { quiet: true })
        const k = selectGroup(g.id)
        announce(k ? `${describeGroup(state.doc, g)}を選びました。` : 'このグループには、選べる図形がありません（ロックや非表示のレイヤにあるか、図形がありません）。')
      } }, `${describeGroup(state.doc, g)}を選ぶ`),
      h('div', { class: 'btns' }, ...btns))
    if (g.kind === 'region') li.append(checkRow('範囲の中に入った図形も自動で含める', !!g.auto, v => updateGroup(g.id, { auto: v }, `グループ「${g.name}」の自動の設定`)))
    ul.append(li)
  }
  if (groups.length) kids.push(ul)
  return sec(`グループ（${groups.length}）`, ...kids)
}

function nameInput (value, label) {
  const inp = h('input', { type: 'text', value, 'aria-label': label, style: 'width:100%;height:36px;border:1px solid var(--border);border-radius:6px;padding:0 8px;background:var(--surface)' })
  setTimeout(() => { inp.focus(); inp.select() }, 30)
  return inp
}

// 選んだ図形をグループにする（散在・領域）
async function createGroupDialog () {
  const sel = selectedObjects()
  if (!sel.length) return
  const closed = sel.filter(o => ['rect', 'ellipse'].includes(o.type) || ((o.type === 'path' || o.type === 'freehand' || o.type === 'curve') && o.closed))
  const v = { kind: closed.length ? 'region' : 'set', area: closed.length ? closed.sort((a, b) => boxArea(b) - boxArea(a))[0].id : 'box', auto: false }
  const inp = nameInput('', 'グループの名前')
  inp.placeholder = '例：道、池'
  const body = h('div', {})
  const draw = () => {
    const areaChoices = { box: '選んだ図形をちょうど囲む長方形' }
    for (const o of closed) areaChoices[o.id] = `輪郭：${describeObject(o, state.doc)}`
    setKids(body, inp,
      segRow('種類', v.kind, { set: '散在', region: '領域' }, k => { v.kind = k; draw() }),
      h('p', { class: 'note' }, GROUP_KINDS[v.kind].help + (v.kind === 'set' ? 'クリックすると全体が選ばれ、表現をまとめて変えたり、隠したりできます。' : '範囲を持ち、全体を動かすと範囲もいっしょに動きます。')),
      v.kind === 'region' ? selRow('範囲', v.area, areaChoices, a => { v.area = a }) : null,
      v.kind === 'region' ? checkRow('範囲の中に入った図形も自動で含める（あとから描いたものも）', v.auto, b => { v.auto = b }) : null,
      h('p', { class: 'note' }, `選んでいる図形：${sel.length} 個。同じ種類の表現すべてをまとめるときは、図形を 1 つ選んで「同じ表現をグループに…」を使います。`))
  }
  draw()
  const r = await dialog('グループにする', body, [{ label: 'キャンセル', value: 'no' }, { label: '作る', value: 'ok', primary: true }])
  if (r !== 'ok') return
  const name = inp.value.trim() || `${GROUP_KINDS[v.kind].label} ${(state.doc.groups || []).length + 1}`
  let area = null
  if (v.kind === 'region') {
    if (v.area === 'box') { const b = selectionBox(); area = { points: [[b.minX, b.minY], [b.maxX, b.minY], [b.maxX, b.maxY], [b.minX, b.maxY]] } } else area = { object: v.area }
  }
  const g = addGroup(makeGroup(v.kind, name, { members: sel.map(o => o.id), area, auto: v.auto }))
  announce(`${describeGroup(state.doc, g)}を作りました。図形をクリックすると全体が選ばれます。`, true)
}
const boxArea = o => { const b = bboxOf(o, state.doc); return b ? (b.maxX - b.minX) * (b.maxY - b.minY) : 0 }

// 同じ表現の図形をまとめる（表現グループ）
async function styleGroupDialog (o) {
  const targets = targetsOf(o)
  const v = { target: targets[0], keys: null }
  const inp = nameInput('', 'グループの名前')
  const body = h('div', {})
  const draw = () => {
    const t = RULE_TARGETS[v.target]
    if (!v.keys) v.keys = new Set(Object.keys(t.keys))
    const e = expressionOf(o, v.target)
    const rule = ruleFrom(o, v.target, [...v.keys])
    let n = 0
    for (const l of state.doc.layers) for (const x of l.objects) if (matchesRule(x, rule)) n++
    inp.placeholder = describeRule(rule)
    setKids(body, inp,
      targets.length > 1 ? segRow('どの表現で', v.target, Object.fromEntries(targets.map(k => [k, RULE_TARGETS[k].label])), k => { v.target = k; v.keys = null; draw() }) : null,
      h('p', { class: 'note' }, '比べる項目（チェックした項目が同じ図形をまとめます）'),
      ...Object.entries(t.keys).map(([k, label]) => checkRow(`${label}：${valueLabel(k, e[k])}`, v.keys.has(k), b => { b ? v.keys.add(k) : v.keys.delete(k); draw() })),
      h('p', { class: 'note', role: 'status' }, `いま当てはまる図形：${n} 個。あとから同じ表現で描いた図形も自動で入ります。「表現を一括で変える」で、まとめて別の表現にできます。`))
  }
  draw()
  const r = await dialog('同じ表現をグループにする', body, [{ label: 'キャンセル', value: 'no' }, { label: '作る', value: 'ok', primary: true }])
  if (r !== 'ok') return
  const rule = ruleFrom(o, v.target, [...v.keys])
  const g = addGroup(makeGroup('style', inp.value.trim() || describeRule(rule), { rule }))
  announce(`${describeGroup(state.doc, g)}を作りました。`, true)
}

// グループの図形の表現をまとめて変える（例：粗い大点の面を、細かい小点の面に）
async function expressionDialog (g) {
  const members = groupMembers(state.doc, g).map(m => m.object)
  const targets = g.kind === 'style' ? [g.rule.target] : Object.keys(RULE_TARGETS).filter(t => members.some(o => expressionOf(o, t)))
  if (!targets.length) { toast('変えられる表現がありません。'); return }
  const v = { target: targets[0], values: null, updateRule: true }
  const body = h('div', {})
  const draw = () => {
    const sample = members.find(o => expressionOf(o, v.target))
    if (!v.values) v.values = { ...expressionOf(sample, v.target) }
    const count = members.filter(o => expressionOf(o, v.target)).length
    const fields = []
    const vals = v.values
    if (v.target === 'fill') {
      const freeF = () => { if (vals.role) vals.role = '' }
      fields.push(selRow('面の用途', vals.role || '', { '': '自由', ...Object.fromEntries(fillRoleIds().map(id => [id, FILL_ROLES[id].label])) }, x => {
        vals.role = x
        if (x) { const r = applyFillRole({}, x); Object.assign(vals, { pattern: r.pattern, dot: r.dot, spacing: r.spacing }) }
        draw()
      }))
      fields.push(selRow('面の表現', vals.pattern, Object.fromEntries(PATTERN_IDS.map(id => [id, PATTERNS[id].label])), x => { vals.pattern = x; freeF(); draw() }))
      fields.push(segRow('面の点の大きさ', vals.dot || 'S', { L: '大', M: '中', S: '小' }, x => { vals.dot = x; freeF(); draw() }))
      fields.push(numRow('面の間隔', vals.spacing, x => { vals.spacing = x; freeF(); draw() }, { min: 1, max: 12, step: 0.1 }))
    } else if (v.target === 'stroke') {
      // 用途を選ぶと点の大きさ・種類・間隔はその用途の値に。手で変えると用途は外れる
      const table = roleTable(state.doc)
      const free = () => { if (vals.role) vals.role = '' }
      fields.push(selRow('線の用途', vals.role || '', { '': '自由', ...Object.fromEntries(ROLE_IDS.map(id => [id, ROLES[id].label])) }, x => {
        vals.role = x
        if (x) { const r = applyRole({}, x, table); Object.assign(vals, { dot: r.dot, line: r.line, spacing: r.spacing }) }
        draw()
      }))
      fields.push(segRow('線の点の大きさ', vals.dot || 'M', { L: '大', M: '中', S: '小', A: '補' }, x => { vals.dot = x; free(); draw() }))
      fields.push(selRow('線の種類', vals.line || 'solid', LINE_LABEL, x => { vals.line = x; free(); draw() }))
      fields.push(numRow('線の点の間隔', vals.spacing, x => { vals.spacing = x; free(); draw() }, { min: 1, max: 8, step: 0.1 }))
    } else if (v.target === 'marker') {
      fields.push(selRow('記号の形', vals.shape, Object.fromEntries(Object.entries(MARKERS).map(([k, m]) => [k, m.label])), x => { vals.shape = x }))
      fields.push(segRow('記号の点の大きさ', vals.dot || 'L', { L: '大', M: '中', S: '小' }, x => { vals.dot = x; draw() }))
    } else if (v.target === 'braille') {
      fields.push(segRow('点字の点の大きさ', vals.dot || 'M', { L: '大', M: '中', S: '小' }, x => { vals.dot = x; draw() }))
    }
    setKids(body, 
      targets.length > 1 ? segRow('変える表現', v.target, Object.fromEntries(targets.map(k => [k, RULE_TARGETS[k].label])), k => { v.target = k; v.values = null; draw() }) : null,
      ...fields,
      g.kind === 'style' ? checkRow('グループの規則も新しい表現にする（変えたあとも、このグループのまま）', v.updateRule, b => { v.updateRule = b }) : null,
      h('p', { class: 'note' }, `グループ「${g.name}」の図形のうち、${RULE_TARGETS[v.target].label}を持つ ${count} 個を変えます（ロックしたレイヤのものは除く）。元に戻すで戻せます。`))
  }
  draw()
  const r = await dialog(`表現を一括で変える：${g.name}`, body, [{ label: 'キャンセル', value: 'no' }, { label: '変える', value: 'ok', primary: true }])
  if (r !== 'ok') return
  const n = replaceGroupExpression(g.id, v.target, v.values, { updateRule: v.updateRule })
  announce(`グループ「${g.name}」の図形 ${n} 個の${RULE_TARGETS[v.target].label}を変えました。`, true)
}

// 用途の表：用途ごとの点の大きさと間隔（ドット）。文書に保存し、その用途の図形に当て直せる
async function roleTableDialog () {
  const table = roleTable(state.doc)
  const body = h('div', { class: 'role-table' })
  const draw = () => {
    setKids(body,
      h('p', { class: 'note' }, '間隔はドット（1 ドット 0.3454mm）。標準の値は『まねて覚える点図入門』の表です。変えた値はこの文書に保存されます。'),
      ...ROLE_IDS.map(id => {
        const r = table[id]
        return h('fieldset', { class: 'role-row' }, h('legend', {}, `${ROLES[id].label}：${ROLES[id].note}`),
          selRow('点の大きさ', r.dot, { L: '大点', M: '中点', S: '小点' }, x => { r.dot = x }),
          numRow('縦・横の間隔', r.straight, x => { r.straight = Math.round(x) }, { min: 2, max: 30, step: 1, unit: 'ドット' }),
          numRow('斜めの間隔', r.diagonal, x => { r.diagonal = Math.round(x) }, { min: 2, max: 30, step: 1, unit: 'ドット' }),
          numRow('円・曲線の間隔', r.curve, x => { r.curve = Math.round(x) }, { min: 2, max: 30, step: 1, unit: 'ドット' }),
          r.width != null && numRow('2 本の間', r.width, x => { r.width = Math.round(x) }, { min: 4, max: 30, step: 1, unit: 'ドット' }))
      }))
  }
  draw()
  const res = await dialog('用途の表', body, [{ label: 'キャンセル', value: 'no' }, { label: '標準に戻す', value: 'reset' }, { label: '決定', value: 'ok', primary: true }])
  if (res !== 'ok' && res !== 'reset') return
  const next = res === 'reset' ? roleTable(null) : table
  const over = roleOverrides(next)
  const d = state.doc
  if (Object.keys(over).length) d.settings.roles = over; else delete d.settings.roles
  const users = []
  for (const l of d.layers) for (const o of l.objects) if (o.style && o.style.role && ROLES[o.style.role] && !l.locked) users.push(o)
  let n = 0
  if (users.length) {
    const ok = await dialog('用途の表', h('p', {}, `用途を指定した図形が ${users.length} 個あります。新しい表の値を当て直しますか？`), [{ label: '当て直さない', value: 'no' }, { label: '当て直す', value: 'ok', primary: true }])
    if (ok === 'ok') {
      const t = roleTable(d)
      for (const o of users) {
        const ns = applyRole(o.style, o.style.role, t)
        const nw = { ...o, style: ns }
        if (o.edel) { const sp = uniformSpacing(o, ns); if (sp == null) delete nw.edel; else nw.edel = { ...o.edel, s: Math.max(1, Math.round(sp / UNIT_AVG)) } }
        replaceObject(o.id, nw); n++
      }
    }
  }
  commit('page', '用途の表を変える')
  renderStylePanel()
  announce(res === 'reset' ? `用途の表を標準に戻しました${n ? `。図形 ${n} 個に当て直しました` : ''}。` : `用途の表を変えました${n ? `。図形 ${n} 個に当て直しました` : ''}。`, true)
}

// ---- グラフのウィザード（棒・折れ線・散布図・円）。作った図形はグループにまとめ、入力をグループに残す（あとで作り直せる）
const CHART_SAMPLES = {
  bar: '項目, ひとくみ, ふたくみ\nりんご, 12, 8\nみかん, 7, 10\nぶどー, 5, 6',
  line: '月, とーきょー\n1, 6\n2, 7\n3, 10\n4, 15\n5, 20\n6, 23',
  scatter: 'x, y\n120, 25\n125, 27\n130, 30\n135, 31\n140, 36',
  pie: '項目, 割合\nとほ, 45\nじてんしゃ, 30\nばす, 15\nでんしゃ, 10'
}
function chartArea () {
  const p = PAPERS[state.doc.page.paper]
  const a = p && p.area ? printArea(state.doc.page) : { x: 10, y: 10, w: state.doc.page.width - 20, h: state.doc.page.height - 20 }
  const top = a.y + (8 + cellLineUnits(state.doc.settings) * 2) * EDL_UNIT_Y // 点字の 3 行目（1 行目はページ行、2 行目は題）から
  return { x: a.x, y: Math.max(a.y, top), w: a.w, h: a.y + a.h - Math.max(a.y, top) }
}
async function chartDialog (group = null, preset = null) {
  let old = group && group.chart
  if (old && old.scriptFunction) { toast('スクリプトの関数（x => …）で作ったグラフは、スクリプトで直してください。式（2x + 1 など）で作ったグラフは、ここで直せます。', 6000); return }
  if (old && !(old.type in CHART_TYPES)) { toast('この種類のグラフは、この版では編集できません。', 6000); return }
  // 動かしただけのグラフは、動かした所で作り直す（範囲 box をずらす）。動かしたことは「手で変えた」に数えない
  let moved = false
  if (old) {
    try {
      const cur = groupMembers(state.doc, group).map(m => m.object)
      const fresh = (r => [...r.shapes, ...r.back])(buildChart(old, roleTable(state.doc)))
      const bb = list => list.reduce((b, o) => unionBox(b, bboxOf(o, state.doc)), null)
      const a = bb(cur); const f = bb(fresh)
      if (a && f) {
        const dx = a.minX - f.minX; const dy = a.minY - f.minY
        if (Math.hypot(dx, dy) > 0.01 && chartSignature(cur.map(o => transformObject(o, mTranslate(-dx, -dy)))) === old.sig) {
          old = { ...old, box: { ...old.box, x: old.box.x + dx, y: old.box.y + dy }, sig: chartSignature(cur) }
          moved = true
        }
      }
    } catch (e) { /* 作り直せない入力なら、そのまま */ }
  }
  const sel = selectedObjects()
  const rectSel = !group && sel.length === 1 && sel[0].type === 'rect' && !sel[0].rot ? sel[0] : null
  const fnDefaults = { fn: '2x - 1', xMin: -4, xMax: 4, yMin: -4, yMax: 4, step: 1, labels: 'ends', arrows: true }
  const v = old
    ? { ...fnDefaults, type: old.type, title: old.title || '', yLabel: old.yLabel || '', xLabel: old.xLabel || '', table: old.type === 'function' ? CHART_SAMPLES.bar : chartTableText(old), ticks: old.ticks || 5, yMax: old.yMax || 0, guide: old.guide, where: 'keep', ...(old.type === 'function' ? { fn: old.fn ?? fnDefaults.fn, xMin: old.xMin ?? fnDefaults.xMin, xMax: old.xMax ?? fnDefaults.xMax, fyMin: old.yMin ?? fnDefaults.yMin, fyMax: old.yMax ?? fnDefaults.yMax, step: old.step ?? fnDefaults.step, labels: old.labels ?? fnDefaults.labels, arrows: old.arrows !== false } : {}) }
    : { ...fnDefaults, type: 'bar', title: (preset && preset.title) || '', yLabel: '', xLabel: '', table: (preset && preset.table) || CHART_SAMPLES.bar, ticks: 5, yMax: 0, guide: defaultGuide('bar', isDuplex(state.doc)), where: rectSel ? 'rect' : 'page' }
  if (v.fyMin === undefined) { v.fyMin = fnDefaults.yMin; v.fyMax = fnDefaults.yMax }
  const boxOf = () => v.where === 'keep' ? old.box : v.where === 'rect' ? { x: rectSel.x, y: rectSel.y, w: rectSel.w, h: rectSel.h } : chartArea()
  const specOf = () => {
    if (v.type === 'function') {
      const spec = { type: 'function', box: boxOf(), fn: v.fn, xMin: v.xMin, xMax: v.xMax, yMin: v.fyMin, yMax: v.fyMax, step: v.step, labels: v.labels, arrows: v.arrows, guide: v.guide }
      if (v.title.trim()) spec.title = v.title.trim()
      return spec
    }
    const t = parseChartTable(v.table, v.type)
    const spec = { type: v.type, box: boxOf(), ...t, ticks: v.ticks, guide: v.guide }
    if (v.title.trim()) spec.title = v.title.trim()
    if (v.yLabel.trim() && v.type !== 'pie') spec.yLabel = v.yLabel.trim()
    if (v.xLabel.trim() && v.type !== 'pie') spec.xLabel = v.xLabel.trim()
    if (v.yMax > 0) spec.yMax = v.yMax
    if (old && old.legendSpacing) spec.legendSpacing = old.legendSpacing // スクリプトで決めた凡例の行の間は、そのまま
    return spec
  }
  const body = h('div', { class: 'chart-wizard' })
  const status = h('div', { role: 'status', class: 'chart-status' })
  const adviceBox = h('div', { class: 'advice', role: 'status' })
  const refresh = () => {
    const a = guideAdvice(v.type, v.guide)
    adviceBox.className = 'advice advice-' + a.level
    setKids(adviceBox, h('strong', {}, a.level === 'warn' ? '注意：' : a.level === 'caution' ? '確かめてください：' : 'おすすめ：'), ' ' + a.text)
    let kids
    try {
      const r = buildChart(specOf(), roleTable(state.doc))
      const i = r.info
      kids = [h('p', {}, v.type === 'function'
        ? `1 目盛り（${i.step}）${i.tickDots} ドット（x と y で同じ、軸の点の間隔の倍数）。図形 ${r.shapes.length} 個${r.back.length ? `、裏の凹線 ${r.back.length} 本` : ''}。`
        : v.type === 'pie'
        ? `${(r.spec.categories || []).length} 項目（${i.shares.join('・')}%）、半径 ${Math.round(i.radius)}mm。`
        : `縦の目盛り：${i.yStep} ごと、1 目盛り ${i.tickDots} ドット（軸の点の間隔の倍数）。横：1 目盛り ${i.slotDots} ドット${i.xStep ? `（${i.xStep} ごと）` : ''}。図形 ${r.shapes.length} 個。`)]
      if (r.warnings.length) kids.push(h('ul', {}, ...r.warnings.map(w => h('li', {}, w))))
    } catch (e) { kids = [h('p', { class: 'error' }, '作れません：' + e.message)] }
    setKids(status, ...kids)
  }
  const draw = () => {
    const tableBox = h('textarea', { rows: 7, 'aria-label': 'データの表（1 行目は見出し。コンマかタブで区切る）', spellcheck: 'false', 'data-k': 'chart-table' }, v.table)
    tableBox.addEventListener('input', () => { v.table = tableBox.value; refresh() })
    const text = (label, key) => { const inp = h('input', { type: 'text', value: v[key], 'aria-label': label, 'data-k': 'chart-' + key }); inp.addEventListener('input', () => { v[key] = inp.value; refresh() }); return h('div', { class: 'row' }, h('label', { 'aria-hidden': 'true' }, label), inp) }
    const guides = guideChoices(v.type, isDuplex(state.doc)) // 凹線（裏から打つ線）は裏点使用モードだけ。裏点使用モードでは凹線がおすすめ（いちばん上）
    setKids(body,
      segRow('グラフの種類', v.type, CHART_TYPES, x => {
        if (x === v.type) return
        if (!old && v.table === CHART_SAMPLES[v.type]) v.table = CHART_SAMPLES[x]
        v.type = x; v.guide = defaultGuide(x, isDuplex(state.doc)); draw()
      }),
      text('題（点字）', 'title'),
      ...(v.type === 'function' ? [
        text('関数の式（y = は省いてよい）', 'fn'),
        h('p', { class: 'note' }, '例：2x - 1、x^2 - 2、-x/2 + 3、2sin(x)（ラジアン）、sqrt(x)。かけ算の記号は省けます。'),
        numRow('x の最小', v.xMin, x => { v.xMin = x; refresh() }, { min: -1000, max: 1000, step: 1, unit: '' }),
        numRow('x の最大', v.xMax, x => { v.xMax = x; refresh() }, { min: -1000, max: 1000, step: 1, unit: '' }),
        numRow('y の最小', v.fyMin, x => { v.fyMin = x; refresh() }, { min: -1000, max: 1000, step: 1, unit: '' }),
        numRow('y の最大', v.fyMax, x => { v.fyMax = x; refresh() }, { min: -1000, max: 1000, step: 1, unit: '' }),
        numRow('目盛りの刻み', v.step, x => { v.step = x; refresh() }, { min: 0.01, max: 1000, step: 0.01, unit: '' }),
        selRow('目盛りの数字', v.labels, { ends: '両端だけ（本の例）', all: 'すべて' }, x => { v.labels = x; refresh() }),
        checkRow('軸の先に矢印', v.arrows, b => { v.arrows = b; refresh() })
      ] : [
        v.type !== 'pie' && text('縦軸の名前・単位（点字）', 'yLabel'),
        v.type !== 'pie' && text('横軸の名前・単位（点字。軸の右端の右）', 'xLabel'),
        h('div', { class: 'row' }, h('label', { 'aria-hidden': 'true' }, 'データ'), tableBox)]),
      v.type !== 'function' && h('p', { class: 'note' }, v.type === 'scatter' ? '1 行に「x, y」。系列を分けるときは「x, y, 系列の名前」（3 つまで）。' : v.type === 'pie' ? '1 行に「項目, 値」。値は割合でも数でもよい（合計に対する割合で分けます）。' : v.type === 'candle' ? '1 行目は見出し。2 行目から「名前, 始値, 高値, 安値, 終値」。陽線（終値 ≧ 始値）は中が空き、陰線は大点の輪郭で中を塗ります。' : '1 行目は見出し「項目, 系列 1, 系列 2…」（系列は 3 つまで）。2 行目から「項目の名前, 値…」。表計算ソフトからの貼り付けもできます。'),
      v.type !== 'pie' && v.type !== 'function' && numRow('目盛りの数（目安）', v.ticks, x => { v.ticks = Math.round(x); refresh() }, { min: 2, max: 12, step: 1, unit: '個' }),
      v.type !== 'pie' && v.type !== 'function' && numRow('縦の最大値（0 で自動）', v.yMax, x => { v.yMax = x; refresh() }, { min: 0, max: 1e9, step: 1, unit: '' }),
      v.type !== 'pie' && selRow('方眼・補助線', v.guide, Object.fromEntries(guides.map((g, i) => [g, GUIDES[g] + (i === 0 ? '（おすすめ）' : '')])), x => { v.guide = x; refresh() }),
      v.type !== 'pie' && adviceBox,
      selRow('置く所', v.where, { ...(old ? { keep: '今と同じ範囲' } : {}), page: '用紙の題の下（点字の 3 行目から下）', ...(rectSel ? { rect: '選んだ四角の範囲（四角は消す）' } : {}) }, x => { v.where = x; refresh() }),
      status,
      h('p', { class: 'note' }, '目盛りの幅・目盛り点（軸から 6 ドット）・数字の右ぞろえ・点字と線の間（22 ドット前後）・円グラフの区切り（12 時から時計回り、円周の 5 ドット手前まで）・関数のグラフの「x」「y」「O」の位置は『まねて覚える点図入門』の決まりで自動で決めます。凹線方眼は、裏の面のレイヤに入ります（両面印刷）。'))
    refresh()
  }
  draw()
  for (;;) {
    const r = await dialog(old ? 'グラフを編集' : 'グラフを作る', body, [{ label: 'キャンセル', value: 'no' }, { label: old ? '作り直す' : '作る', value: 'ok', primary: true }])
    if (r !== 'ok') return
    let built
    try { built = buildChart(specOf(), roleTable(state.doc)) } catch (e) { toast('作れません：' + e.message, 5000); continue }
    if (built.advice.level === 'warn') {
      const a = await dialog('方眼・補助線の注意', h('div', {}, h('p', {}, built.advice.text)), [{ label: '戻って変える', value: 'back', primary: true }, { label: 'このまま作る', value: 'go' }])
      if (a !== 'go') { draw(); continue }
    }
    if (group) {
      const cur = groupMembers(state.doc, group).map(m => m.object)
      if (old.sig && chartSignature(cur) !== old.sig && !moved) {
        const a = await dialog('グラフを作り直す', h('p', {}, 'このグラフの図形は、作ったあとで手で変えられています。作り直すと、その変更はなくなります（元に戻すで戻せます）。'), [{ label: 'キャンセル', value: 'no' }, { label: '作り直す', value: 'go', primary: true }])
        if (a !== 'go') return
      }
    }
    placeChart(built, group, v.where === 'rect' ? rectSel : null)
    return
  }
}
function placeChart (built, group, removeRect) {
  const d = state.doc
  let layer = activeLayer(d)
  const ids = group ? new Set(memberIds(d, group)) : null
  if (ids) {
    const first = d.layers.find(l => l.objects.some(o => ids.has(o.id)))
    if (first) layer = first
  }
  if (layer.locked) { toast('レイヤがロックされています。'); return }
  if (ids) for (const l of d.layers) if (!l.locked) l.objects = l.objects.filter(o => !ids.has(o.id))
  if (removeRect) for (const l of d.layers) if (!l.locked) l.objects = l.objects.filter(o => o.id !== removeRect.id)
  const objs = built.shapes.map(o => ({ ...o, id: newId() }))
  layer.objects.push(...objs)
  const name = built.spec.title || CHART_TYPES[built.spec.type]
  // 凹線方眼：裏の面のレイヤ（なければ作る。同じページ）に入れる
  if (built.back && built.back.length) {
    const pg = layer.page || 1
    let bl = d.layers.find(l => l.side === 'back' && (l.page || 1) === pg && l.name === `${name}（凹線方眼・裏）`)
    if (!bl) { bl = { ...newLayer(`${name}（凹線方眼・裏）`, d.layers.length), side: 'back' }; if (pg > 1) bl.page = pg; d.layers.push(bl) }
    const bo = built.back.map(o => ({ ...o, id: newId() }))
    bl.objects.push(...bo); objs.push(...bo)
  }
  const { fnImpl, ...saved } = built.spec
  const chart = { ...JSON.parse(JSON.stringify(saved)), sig: chartSignature([...built.shapes, ...(built.back || [])]) }
  if (group) Object.assign(d.groups.find(g => g.id === group.id), { members: objs.map(o => o.id), chart, name })
  else d.groups.push({ ...makeGroup('set', name, { members: objs.map(o => o.id) }), chart })
  state.selection = new Set(objs.map(o => o.id))
  commit('doc', group ? 'グラフを作り直す' : 'グラフを作る')
  const w = built.warnings.length ? `気になる所が ${built.warnings.length} 件あります（${built.warnings[0]}）` : ''
  announce(`${CHART_TYPES[built.spec.type]}「${name}」を${group ? '作り直しました' : '作りました'}（図形 ${objs.length} 個）。${w}点図の検査（I）で確かめられます。`, true, w ? 8000 : 4000)
}

// ---- ページ（分図など、2 枚以上の用紙）
function setViewPage (n, quiet = false) {
  state.viewPage = n
  const act = activeLayer(state.doc)
  if ((act.page || 1) !== n) { const l = drawingLayers(state.doc).find(x => (x.page || 1) === n); if (l) state.doc.activeLayer = l.id }
  state.selection.clear()
  bumpVersion(); notify('layers'); notify('selection'); status()
  if (!quiet) announce(`${n} 枚目を出しました。${docSummary()}`)
}

// 分図：大きな図を 2 枚に分ける。今のページのレイヤを「打つ範囲（clip）」で切り、もう 1 枚のページに、ずらした写しを作る。
// 図形は切らないので、あとから直せる（2 枚は別々の図になる）。つなぎ目には、同じ点字の印を両方に置く
async function splitDialog () {
  const d = state.doc
  const page = state.viewPage || 1
  const layers = d.layers.filter(l => (l.page || 1) === page && l.visible)
  const dots = documentDots(d, { layerIds: layers.map(l => l.id), merge: false })
  if (!dots.length) { toast('分ける図がありません。'); return }
  const xs = dots.map(p => p.x); const ys = dots.map(p => p.y)
  const box = { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) }
  const area = chartArea() // 点を打てる範囲（題の行より下）
  const p0 = PAPERS[d.page.paper]
  const aw = p0 && p0.area ? p0.area.x * EDL_UNIT_X : d.page.width; const ah = p0 && p0.area ? p0.area.y * EDL_UNIT_Y : d.page.height
  const wide = (box.maxX - box.minX) / aw >= (box.maxY - box.minY) / ah
  const v = { dir: wide ? 'lr' : 'tb', at: 0, overlap: 10, label: 'あ', fold: true }
  v.at = +(v.dir === 'lr' ? (box.minX + box.maxX) / 2 : (box.minY + box.maxY) / 2).toFixed(1)
  const body = h('div', {})
  const draw = () => setKids(body,
    h('p', {}, `いまの図（${page} 枚目）の点の範囲：横 ${box.minX.toFixed(1)}〜${box.maxX.toFixed(1)}mm、縦 ${box.minY.toFixed(1)}〜${box.maxY.toFixed(1)}mm。用紙の点を打てる範囲：横 ${aw.toFixed(1)}mm、縦 ${ah.toFixed(1)}mm。`),
    segRow('分け方', v.dir, { lr: '左右に分ける（右側を次のページに）', tb: '上下に分ける（下側を次のページに）' }, x => { v.dir = x; v.at = +(x === 'lr' ? (box.minX + box.maxX) / 2 : (box.minY + box.maxY) / 2).toFixed(1); draw() }),
    numRow(v.dir === 'lr' ? '分ける位置（左から）' : '分ける位置（上から）', v.at, x => { v.at = x }, { min: -500, max: 1000 }),
    numRow('2 枚の重なり', v.overlap, x => { v.overlap = x }, { min: 0, max: 60 }),
    (() => { const inp = h('input', { type: 'text', value: v.label, 'aria-label': 'つなぎ目の印（点字。空なら置かない）' }); inp.addEventListener('input', () => { v.label = inp.value }); return h('div', { class: 'row' }, h('label', { 'aria-hidden': 'true' }, 'つなぎ目の印'), inp) })(),
    checkRow('つなぎ目の辺に折り線を描く（小点の破線）', v.fold, b => { v.fold = b }),
    h('p', { class: 'note' }, '分ける位置の前後に、重なりの半分ずつを両方のページに入れます。図形は切らずに「打つ範囲」で分けるので、あとから直せます（2 枚は別々の図になり、片方を直しても、もう片方は変わりません）。つなぎ目の印は、両方のページのつなぎ目の近くに同じ点字で置きます。折り線は、両方の紙のつなぎ目の辺（1 枚目は重なりの端、2 枚目は始まり）に、点を打てる範囲いっぱいに引く小点の破線で、重ねてつなぐときの目印になります（あとから消すこともできます）。'))
  draw()
  if (await dialog('2 枚に分ける（分図）', body, [{ label: 'キャンセル', value: 'no' }, { label: '分ける', value: 'ok', primary: true }]) !== 'ok') return
  let res
  try { res = splitDocument(d, { page, dir: v.dir, at: v.at, overlap: v.overlap, label: v.label, area, box, foldLine: v.fold, sheet: printArea(d.page) }) } catch (e) { toast(e.message); return }
  const next = res.page; const far = res.overflow
  commit('layers', '2 枚に分ける')
  announce(`${page} 枚目と ${next} 枚目に分けました。${far > 0.5 ? `${next} 枚目にも、まだ約 ${far.toFixed(0)}mm 入りません。${next} 枚目でもう一度分けるか、縮めてください。` : ''}ページは「レイヤ」タブで切り替えます。`, true, 7000)
  setViewPage(page, true)
}

// ---- 補点（印刷しない目印）
async function auxGridDialog () {
  const sel = selectedObjects()
  const r0 = sel.length === 1 && sel[0].type === 'rect' && !sel[0].rot ? sel[0] : null
  const area = r0 ? { x: r0.x, y: r0.y, w: r0.w, h: r0.h } : chartArea()
  const v = { step: 30, from: r0 ? 'rect' : 'page' }
  const r = await dialog('補点の方眼', h('div', {},
    numRow('間隔', v.step, x => { v.step = Math.round(x) }, { min: 4, max: 200, step: 1, unit: 'ドット' }),
    h('p', { class: 'note' }, `${r0 ? '選んだ四角の範囲' : '点を打てる範囲（点字の 3 行目から下）'}に、補点を方眼に並べます。補点は印刷されない目印で、「すでにある点に吸着して描く」をオンにすると、グラフ線などを補点に合わせて引けます。四角を描いて選んでから開くと、その範囲に置きます。`)),
  [{ label: 'キャンセル', value: 'no' }, { label: '置く', value: 'ok', primary: true }])
  if (r !== 'ok') return
  const s = v.step * DOT_MM
  const grid = auxGridObject(area, s)
  const pts = grid.points
  if (pts.length > 5000) { toast('補点が多すぎます。間隔を広げてください。'); return }
  addObject(grid)
  state.showAux = true
  commit('doc', '補点の方眼を置く')
  announce(`補点を ${pts.length} 個、${v.step} ドット（${(s).toFixed(1)}mm）おきに置きました。印刷はされません。`, true)
}
async function auxLinesDialog () {
  const v = { cols: 2, rows: 1 }
  const r = await dialog('割り付け線', h('div', {},
    numRow('横に分ける数（縦の線）', v.cols, x => { v.cols = Math.round(x) }, { min: 1, max: 8, step: 1, unit: '等分' }),
    numRow('縦に分ける数（横の線）', v.rows, x => { v.rows = Math.round(x) }, { min: 1, max: 8, step: 1, unit: '等分' }),
    h('p', { class: 'note' }, '点を打てる範囲（点字の 3 行目から下）を等分する線を、補点で引きます。図の割り付け（どこに何を置くか）の目安で、印刷されません。')),
  [{ label: 'キャンセル', value: 'no' }, { label: '置く', value: 'ok', primary: true }])
  if (r !== 'ok') return
  const lines = auxLineObjects(chartArea(), v.cols, v.rows)
  for (const o of lines) addObject(o)
  const n = lines.length
  if (!n) { toast('分ける数を 2 以上にしてください。'); return }
  state.showAux = true
  commit('doc', '割り付け線を置く')
  announce(`割り付け線を ${n} 本、補点で引きました（印刷されません）。`, true)
}
function clearAux () {
  const n = removeAux(state.doc)
  if (!n) { announce('補点はありません。'); return }
  state.selection.clear()
  commit('doc', '補点をすべて消す')
  announce(`補点（補点の線を含む）を ${n} 個消しました。`, true)
}

async function renameGroupDialog (g) {
  const inp = nameInput(g.name, 'グループの名前')
  const r = await dialog('グループの名前', h('div', {}, inp), [{ label: 'キャンセル', value: 'no' }, { label: '変える', value: 'ok', primary: true }])
  if (r === 'ok' && inp.value.trim()) { updateGroup(g.id, { name: inp.value.trim() }, 'グループの名前を変える'); announce(`名前を「${inp.value.trim()}」にしました。`) }
}

// エーデルの点図記号（.tzk）のパレット
function tzkPalette () {
  const grid = h('div', { class: 'pattern-grid', role: 'group', 'aria-label': `点図記号 ${state.tzk.name}` })
  for (const sym of state.tzk.symbols) {
    if (!sym.pts.length) continue
    const c = h('canvas', { width: 60, height: 60 })
    const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 60, 60)
    for (const [dx, dy, s] of sym.pts) { ctx.fillStyle = s === 'A' ? '#aaa' : '#111'; ctx.beginPath(); ctx.arc(30 + dx * 1.15, 30 + dy * 1.15, s === 'L' ? 2.4 : s === 'M' ? 1.9 : 1.4, 0, Math.PI * 2); ctx.fill() }
    const key = 'tzk:' + sym.index
    grid.append(h('button', { type: 'button', 'aria-label': `点図記号 ${sym.index}（点 ${sym.pts.length} 個）`, 'aria-pressed': String(state.markerShape === key), 'data-k': 'tz:' + sym.index, onclick: () => { state.markerShape = key; renderStylePanel(); announce(`点図記号 ${sym.index} を選びました。`) } }, c))
  }
  return h('div', {}, h('p', { class: 'note' }, `点図記号：${state.tzk.name}（20 個）`), grid)
}
async function openTZK (file) {
  try {
    const symbols = parseTZK(await file.text())
    state.tzk = { name: stem(file.name), symbols }
    state.markerShape = 'tzk:' + (symbols.find(s => s.pts.length) || { index: 1 }).index
    setTool('marker')
    showTab('style')
    announce(`点図記号「${state.tzk.name}」を開きました（記号 ${symbols.filter(s => s.pts.length).length} 個）。記号の道具で置けます。`, true)
  } catch (e) { toast(e.message) }
}

// エーデルの図入り点訳本（.ebk：エーデル６０の LHA 書庫、.hebk：旧エーデルのテキストの入れ物）を開く
async function openEBK (u8, title, kind = 'ebk') {
  const book = kind === 'hebk' ? parseHEBK(u8) : parseEBK(u8)
  const notes = book.notes || []
  const pages = Math.max(book.text ? book.text.pages.length : 0, ...Object.keys(book.figures).map(Number), 0)
  if (!pages) throw new Error(`.${kind} の中にページがありません。`)
  const figPages = Object.keys(book.figures).map(Number).sort((a, b) => a - b)
  const opts = { page: String(figPages[0] || 1), text: true }
  const choices = { all: 'すべてのページ（ページごとのレイヤに分けて）' }
  for (let n = 1; n <= pages; n++) choices[n] = `${n} ページ${book.figures[n] ? '（図あり）' : '（本文のみ）'}`
  const r = await dialog(`エーデルの図入り点訳本（.${kind}）を開く`, h('div', {},
    h('p', {}, `「${title}」：${pages} ページ、図のあるページ ${figPages.length} 枚。tenzoo は1枚の図を扱うので、開くページを選んでください。`),
    selRow('開くページ', opts.page, choices, v => { opts.page = v }),
    checkRow('本文の点字も入れる（任意の位置の点字として）', opts.text, v => { opts.text = v }),
    notes.length ? h('details', {}, h('summary', {}, `校正情報 ${notes.length} 件（開いたページの該当箇所に印を付けます）`),
      h('ul', {}, ...notes.map(n => h('li', {}, `${n.from.page} ページ ${n.from.row} 行 ${n.from.cell} マス目：${n.comment}${n.done ? `（${n.done === '○' ? '修正済み' : n.done}）` : ''}`)))) : null
  ), [{ label: 'キャンセル', value: 'no' }, { label: '開く', value: 'ok', primary: true }])
  if (r !== 'ok' || !await canReplaceDocument(`「${title}」`)) return
  const list = opts.page === 'all' ? Array.from({ length: pages }, (_, i) => i + 1) : [+opts.page]
  const doc = newDocument('EB5')
  doc.meta.title = title + (list.length === 1 ? ` ${list[0]}ページ` : '')
  doc.profile = 'esa721'
  doc.layers = []
  doc.settings.minDist = 0
  let li = 0
  const lp = book.text && book.text.lines > 20 ? 31 : 38 // 片面 22 行は 31 ドット、両面 18 行は 38 ドット
  for (const n of list) {
    const visible = n === list[0]
    const pre = list.length > 1 ? `${n}頁：` : ''
    if (book.figures[n]) {
      const c = combineEdlEzi(book.figures[n].edl, book.figures[n].ezi)
      for (const l of c.layers) doc.layers.push({ ...newLayer(pre + l.name, li++), visible: visible && l.visible !== false, side: l.side || 'front', objects: l.objects })
    }
    const rows = book.text && book.text.pages[n - 1]
    if (opts.text && rows && rows.some(r => r.some(c => c))) {
      const objs = []
      rows.forEach((cells, ri) => {
        if (!cells.some(c => c)) return
        objs.push({ id: newId(), type: 'braille', x: 0, y: (8 + lp * ri) * EDL_UNIT_Y, text: '', cells, dot: 'M', style: defaultStyle(), source: 'ebk' })
      })
      doc.layers.push({ ...newLayer(pre + '本文', li++), visible, objects: objs })
    }
  }
  if (!doc.layers.length) doc.layers.push(newLayer('レイヤ 1'))
  doc.activeLayer = doc.layers[0].id
  loadDocument(doc)
  fitPage()
  // 校正情報：最初に開いたページの該当するマスに印（行はページ行を 1 行目と数える。マスは両端を含む）
  const here = notes.filter(n => n.from.page === list[0])
  const marks = []
  for (const n of here) {
    const last = n.to.page === n.from.page && n.to.row === n.from.row ? n.to.cell : n.from.cell
    for (let c = n.from.cell; c <= last; c++) marks.push({ x: ((c - 1) * 15 + 4) * EDL_UNIT_X, y: (8 + lp * (n.from.row - 1) + 6) * EDL_UNIT_Y, kind: 'check' })
  }
  setMarks(marks)
  const noteMsg = here.length ? ` 校正情報 ${here.length} 件の箇所に印を付けました（${here.map(n => `${n.from.row} 行 ${n.from.cell} マス目「${n.comment}」`).join('、')}）。Escape で消せます。` : ''
  announce(`エーデルの図入り点訳本を開きました（${list.length === 1 ? list[0] + ' ページ' : list.length + ' ページ分。1ページ目以外は隠したレイヤです'}）。${docSummary()}${noteMsg}`, true)
}

// ================= パネル：レイヤ =================
const mergeChecks = new Set()
const renderLayersPanel = () => withFocus(renderLayersPanel_)
function renderLayersPanel_ () {
  const box = $('#tab-layers')
  const list = h('ul', { class: 'layer-list', 'aria-label': 'レイヤの一覧（上にあるほど上・手前に重なる）' })
  const multiPage = pagesOf(state.doc).length > 1
  const layersTop = [...state.doc.layers].reverse().filter(l => !multiPage || (l.page || 1) === (state.viewPage || 1))
  layersTop.forEach((l, idx) => {
    const pos = `上から ${idx + 1} 番目`
    if (isUnderlayLayer(l)) {
      // 下絵レイヤ：図形は描かない（作業中にできない・まとめない）。画像の調整は「下絵」タブで
      const n = (l.images || []).length
      const uname = h('input', { class: 'name', value: l.name, 'aria-label': `${pos}の下絵レイヤの名前`, 'data-k': 'ln:' + l.id })
      uname.addEventListener('change', () => { l.name = uname.value || l.name; commit('layers') })
      list.append(h('li', { class: 'layer-item underlay-layer' },
        h('span', { class: 'tag', title: '下絵レイヤ（印刷・書き出しされない）' }, '下絵'), uname,
        h('span', { class: 'count', 'aria-label': `画像 ${n} 枚` }, `画像 ${n}`),
        h('button', { class: 'icon-btn', title: l.visible ? '隠す' : '表示する', 'aria-label': `下絵レイヤ ${l.name} を表示`, 'aria-pressed': String(l.visible), 'data-k': 'lv:' + l.id, onclick: () => { l.visible = !l.visible; commit('layers'); announce(`下絵レイヤ ${l.name} を${l.visible ? '表示しました' : '隠しました'}`) } }, svgUse(l.visible ? 'i-eye' : 'i-eye-off')),
        h('button', { class: 'icon-btn', title: l.locked ? 'ロック解除' : 'ロック', 'aria-label': `下絵レイヤ ${l.name} をロック`, 'aria-pressed': String(!!l.locked), 'data-k': 'lk:' + l.id, onclick: () => { l.locked = !l.locked; commit('layers'); announce(`下絵レイヤ ${l.name} を${l.locked ? 'ロックしました' : 'ロック解除しました'}`) } }, svgUse(l.locked ? 'i-lock' : 'i-unlock')),
        h('button', { class: 'btn', 'data-k': 'lu:' + l.id, onclick: () => showTab('underlay') }, '調整…')))
      return
    }
    const radio = h('input', { type: 'radio', name: 'active-layer', checked: l.id === state.doc.activeLayer, 'aria-label': `${l.name}（${pos}${l.visible ? '' : '、非表示'}${l.locked ? '、ロック中' : ''}${l.side === 'back' ? '、裏面' : ''}、図形 ${l.objects.length} 個）を作業中にする`, 'data-k': 'la:' + l.id })
    radio.addEventListener('change', () => { state.doc.activeLayer = l.id; renderLayersPanel(); announce(`作業中のレイヤ：${l.name}`) })
    const name = h('input', { class: 'name', value: l.name, 'aria-label': `${pos}のレイヤ名`, 'data-k': 'ln:' + l.id })
    name.addEventListener('change', () => { l.name = name.value || l.name; commit('layers') })
    const color = h('input', { type: 'color', value: l.color, class: 'swatch', title: '表示の色', 'aria-label': `${l.name} の表示の色`, 'data-k': 'lc:' + l.id })
    color.addEventListener('change', () => { l.color = color.value; commit('layers') })
    const chk = h('input', { type: 'checkbox', title: 'まとめる対象に含める', 'aria-label': `${l.name} をまとめる対象に含める`, checked: mergeChecks.has(l.id), 'data-k': 'lm:' + l.id })
    chk.addEventListener('change', () => { chk.checked ? mergeChecks.add(l.id) : mergeChecks.delete(l.id); renderLayersPanel() })
    list.append(h('li', { class: 'layer-item' + (l.id === state.doc.activeLayer ? ' active' : ''), 'aria-current': l.id === state.doc.activeLayer ? 'true' : null },
      radio, chk, color, name,
      h('span', { class: 'count', 'aria-hidden': 'true' }, String(l.objects.length)),
      h('button', { class: 'icon-btn', title: l.visible ? '隠す' : '表示する', 'aria-label': `${l.name} を表示`, 'aria-pressed': String(l.visible), 'data-k': 'lv:' + l.id, onclick: () => { l.visible = !l.visible; commit('layers'); announce(`${l.name} を${l.visible ? '表示しました' : '隠しました'}`) } }, svgUse(l.visible ? 'i-eye' : 'i-eye-off')),
      h('button', { class: 'icon-btn', title: l.locked ? 'ロック解除' : 'ロック', 'aria-label': `${l.name} をロック`, 'aria-pressed': String(!!l.locked), 'data-k': 'lk:' + l.id, onclick: () => { l.locked = !l.locked; commit('layers'); announce(`${l.name} を${l.locked ? 'ロックしました' : 'ロック解除しました'}`) } }, svgUse(l.locked ? 'i-lock' : 'i-unlock'))
    ))
  })
  const act = activeLayer(state.doc)
  const viewPage = state.viewPage || 1
  const onPage = l => !isUnderlayLayer(l) && (!multiPage || (l.page || 1) === viewPage)
  const checked = state.doc.layers.filter(l => mergeChecks.has(l.id) && onPage(l)).map(l => l.id) // まとめるのは出しているページのレイヤだけ
  const pages = pagesOf(state.doc)
  const pageSec = sec(pages.length > 1 ? `ページ（用紙 ${pages.length} 枚）` : 'ページ（用紙を 2 枚以上に分ける図）',
    h('p', { class: 'note' }, 'ページは、印刷する紙 1 枚のことです。大きな図を 2 枚に分ける（分図）ときや、段階を追って見せる図のときだけ使います。ページごとに、別々のレイヤを持ちます。'),
    pages.length > 1 && segRow('画面に出すページ', String(state.viewPage || 1), Object.fromEntries(pages.map(n => [String(n), `${n} 枚目`])), v => setViewPage(+v)),
    h('p', { class: 'note' }, pages.length > 1
      ? `この図は ${pages.length} 枚の用紙に分かれています。レイヤの一覧には、いま出しているページのレイヤだけが出ます。エーデル形式（.edl）では 1 つのファイルに全ページを入れ、ほかの形式ではページごとのファイルにします。`
      : '大きな図を 2 枚に分けるには、メニューの「2 枚に分ける（分図）」を使います。'),
    h('div', { class: 'btns' },
      h('button', { class: 'btn', onclick: () => { const n = Math.max(...pages) + 1; const l = newLayer(nextLayerName(state.doc, n), state.doc.layers.length); l.page = n; state.doc.layers.push(l); state.doc.activeLayer = l.id; commit('layers', 'ページを足す'); setViewPage(n); announce(`${n} 枚目のページを足しました（空のレイヤ「${l.name}」があります）。`) } }, '＋ ページを足す'),
      pages.length > 1 && h('button', { class: 'btn danger', onclick: async () => { const n = viewPage; const ls = state.doc.layers.filter(l => (l.page || 1) === n); if (!await confirmDlg(`${n} 枚目のページを削除しますか？ このページのレイヤ ${ls.length} 枚（図形 ${ls.reduce((a, l) => a + (l.objects || []).length, 0)} 個）がなくなり、後ろのページの番号が 1 つずつ詰まります（元に戻すで戻せます）。`)) return; deletePage(state.doc, n); state.selection.clear(); commit('layers', 'ページを削除'); setViewPage(Math.min(n, pagesOf(state.doc).length), true); announce(`${n} 枚目のページを削除しました。`, true) } }, 'このページを削除'),
      h('button', { class: 'btn', onclick: () => { const from = state.viewPage || 1; const n = copyPageAsStep(state.doc, from); const l = drawingLayers(state.doc).find(x => (x.page || 1) === n); if (l) state.doc.activeLayer = l.id; commit('layers', 'ページを写して次の段階にする'); setViewPage(n); announce(`${from} 枚目を写して ${n} 枚目にしました。ここに情報を描き足します。`) } }, 'このページを写して次の段階へ'),
      pages.length > 1 && h('button', { class: 'btn', onclick: () => splitDialog() }, '分図…')),
    h('p', { class: 'note' }, '情報の多い図は、1 枚に詰め込まず、段階を追って見せると分かりやすくなります（Edman『Tactile Graphics』：step-by-step）。1 枚目に基本の形だけを描き、「このページを写して次の段階へ」で同じ図を次のページに写してから、情報を描き足します。どのページも同じ大きさ・縮尺になります。'),
    // 情報で分ける分図：レイヤを別のページへ移す・写す（共通の外枠や題は写して両方に）
    (() => {
      const act = activeLayer(state.doc)
      const choices = { ...Object.fromEntries(pages.filter(n => n !== (act.page || 1)).map(n => [String(n), `${n} 枚目`])), new: '新しいページ' }
      const target = n => n === 'new' ? Math.max(...pages) + 1 : +n
      return h('div', {},
        selRow(`作業中のレイヤ「${act.name}」を移す`, '', { '': '（ページを選ぶ）', ...choices }, v => { if (!v) return; const l = moveLayerToPage(state.doc, act.id, target(v)); const n = l.page || 1; state.doc.activeLayer = l.id; commit('layers', 'レイヤを別のページへ移す'); setViewPage(n, true); announce(`レイヤ「${act.name}」を ${n} 枚目へ移しました。`, true) }),
        selRow(`作業中のレイヤ「${act.name}」を写す`, '', { '': '（ページを選ぶ）', ...choices }, v => { if (!v) return; const n = target(v); const l = copyLayerToPage(state.doc, act.id, n); commit('layers', 'レイヤを別のページに写す'); announce(`レイヤ「${act.name}」を ${n} 枚目にも写しました（図形 ${l.objects.length} 個）。`, true) }),
        h('p', { class: 'note' }, '本の分図（第11章）のように、1 つの図の情報を 2 枚の図に分けるときは、共通の外枠や題のレイヤを「写す」で両方のページに入れ、分ける情報のレイヤを「移す」で別のページへ移します。'))
    })())
  setKids(box, 
    sec(multiPage ? `レイヤ（${viewPage} 枚目のページ）` : 'レイヤ',
      h('p', { class: 'note' }, 'レイヤは、図を描く透明なシートです。外形・点字・補助線など、種類や構造ごとにレイヤを分けて描くと、あとで直しやすくなります。すべてのレイヤを重ねたものが、1 枚の図になります。一覧の上にあるレイヤほど上（手前）に重なります。'),
      list,
      h('div', { class: 'btns', style: 'margin-top:8px' },
        h('button', { class: 'btn', 'data-k': 'b:add', onclick: () => { const l = addLayer(); announce(`空のレイヤ「${l.name}」をいちばん上に足し、作業中にしました。下のレイヤは見えたままです。`) } }, '＋ 空のレイヤを足す'),
        h('button', { class: 'btn', 'data-k': 'b:dup', onclick: () => { duplicateLayer(act.id); announce(`レイヤ「${act.name}」を図形ごと写しました。`) } }, '図形ごと複製'),
        h('button', { class: 'btn', 'data-k': 'b:up', onclick: () => announce(moveLayer(act.id, 1) ? `${act.name} を 1 つ上（手前）へ移しました。` : `${act.name} はいちばん上です。`) }, '↑ 上へ（手前）'),
        h('button', { class: 'btn', 'data-k': 'b:down', onclick: () => announce(moveLayer(act.id, -1) ? `${act.name} を 1 つ下（奥）へ移しました。` : `${act.name} は、これより下へは移せません。`) }, '↓ 下へ（奥）'),
        h('button', { class: 'btn danger', 'data-k': 'b:clr', onclick: async () => { if (act.objects.length && await confirmDlg(`レイヤ「${act.name}」の図形 ${act.objects.length} 個をすべて消しますか？（元に戻すで戻せます）`)) { act.objects = []; state.selection.clear(); commit('layers'); announce('レイヤの図形をすべて消しました。') } } }, '図形をすべて消す'),
        h('button', { class: 'btn danger', 'data-k': 'b:del', onclick: async () => { const last = multiPage && !state.doc.layers.some(l => l !== act && onPage(l)); if (await confirmDlg(`レイヤ「${act.name}」を削除しますか？${last ? `このページの最後のレイヤなので、${viewPage} 枚目のページ（下絵レイヤも）もなくなります。` : ''}`)) { deleteLayer(act.id); announce('レイヤを削除しました。') } } }, '削除')
      ),
      (isDuplex(state.doc) || act.side === 'back') && segRow('作業中のレイヤの面', act.side === 'back' ? 'back' : 'front', { front: '表', back: '裏（裏から打つ）' }, v => { act.side = v; commit('layers') }),
      h('p', { class: 'note' }, '丸いボタン（ラジオボタン）で作業中のレイヤを選びます。図形は作業中のレイヤに描かれます。「＋ 空のレイヤを足す」は、何も入っていないレイヤをいちばん上に足します（下のレイヤは見えたままなので、描き足す図形だけを入れます）。「図形ごと複製」は、作業中のレイヤを図形ごと写します。「下絵」の印のレイヤは、なぞるための画像を敷く下絵レイヤで、いつもいちばん奥にあり、印刷・書き出しされません（画像の調整は「調整…」か「下絵」タブで）。' + (isDuplex(state.doc)
        ? '「裏」にしたレイヤは、紙を裏返して裏から打ちます（表から見た位置で描きます。書き出すときに左右を反転します）。表から触るとへこみになるので、補助線（凹線）や大点の面に向きます。点字・細かい図は表に置いてください。'
        : act.side === 'back' ? 'このレイヤは裏の面ですが、裏点使用モードでないので書き出しません。「用紙」で裏点使用モードにしてください。' : ''))
    ),
    pageSec,
    sec('レイヤをまとめる（マージ）',
      h('p', { class: 'note' }, `チェックしたレイヤ（${checked.length} 枚）を1枚にまとめます。${multiPage ? 'まとめられるのは、出しているページのレイヤどうしだけです。' : ''}`),
      h('div', { class: 'btns' },
        h('button', { class: 'btn', disabled: checked.length < 2, onclick: () => { mergeLayers(checked); mergeChecks.clear(); toast('レイヤをまとめました（図形はそのまま）。') } }, '図形のまままとめる'),
        h('button', { class: 'btn', disabled: checked.length < 1, onclick: () => { mergeLayers(checked, { flatten: true }); mergeChecks.clear(); toast('点にしてまとめました。') } }, '点にしてまとめる')
      ),
      h('div', { class: 'btns', style: 'margin-top:6px' },
        h('button', { class: 'btn', onclick: () => { state.doc.layers.filter(onPage).forEach(l => mergeChecks.add(l.id)); renderLayersPanel() } }, 'すべてチェック'),
        h('button', { class: 'btn', onclick: () => { state.doc.layers.filter(l => onPage(l) && l.visible).forEach(l => mergeChecks.add(l.id)); renderLayersPanel() } }, '見えているものをチェック'),
        h('button', { class: 'btn', onclick: () => { mergeChecks.clear(); renderLayersPanel() } }, 'チェックを外す')
      )
    )
  )
}
const svgUse = id => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); const u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', '#' + id); s.append(u); return s }
async function confirmDlg (msg) {
  const r = await dialog('確認', h('p', {}, msg), [{ label: 'キャンセル', value: 'no' }, { label: 'はい', value: 'yes', primary: true }])
  return r === 'yes'
}
/** 今の図を閉じて別の図を開いてよいか。保存していない変更があれば確かめる（what：開くものの名前） */
async function canReplaceDocument (what) {
  return !state.dirty || await confirmDlg(`保存していない変更があります。今の図を閉じて、${what}を開きますか？`)
}

// ================= パネル：下絵 =================
const renderUnderlayPanel = () => withFocus(renderUnderlayPanel_)
// 下絵の色（なぞりやすいように。点の黒と見分けやすい色）
const UNDERLAY_TINTS = { none: 'そのまま', gray: '灰色（白黒）', blue: '青', red: '赤', green: '緑', invert: '白黒反転' }
function toggleUnderlays () {
  const ls = state.doc.layers.filter(l => isUnderlayLayer(l) && (l.images || []).length)
  if (!ls.length) { announce('下絵はありません。'); return }
  const show = !ls.some(l => l.visible)
  for (const l of ls) l.visible = show
  commit('underlay', show ? '下絵を表示' : '下絵を隠す')
  announce(show ? '下絵を表示しました（U で隠せます）。' : '下絵を隠しました（U で表示）。')
}
/** いま見ているページの下絵レイヤに画像を足す（無ければ下絵レイヤを作る。いちばん奥に置く） */
function addUnderlayImage (u) {
  const l = pageUnderlay(state.doc, state.viewPage || 1, true)
  l.visible = true
  l.images.push(u)
  return l
}
function renderUnderlayPanel_ () {
  const box = $('#tab-underlay')
  const page = state.viewPage || 1
  const multiPage = pagesOf(state.doc).length > 1
  const ls = state.doc.layers.filter(l => isUnderlayLayer(l) && (l.page || 1) === page)
  const kids = [sec('下絵（原図）',
    h('p', { class: 'note' }, `写真・スキャン画像・図などを下に敷いて、なぞって描けます。下絵は${multiPage ? `ページごとの` : ''}下絵レイヤに入り、レイヤの一覧のいちばん奥に出ます。下絵レイヤは印刷・書き出し・検査に入りません（図形も置けません）。U キーで、すべての下絵レイヤの表示・非表示を切り替えます。色・回転・切り抜きは表示だけに使い、「自動で点図にする」は元の画像から作ります。`),
    h('div', { class: 'btns' }, h('button', { class: 'btn primary', onclick: () => pickFile('image/*,.svg', importImage) }, '画像を取り込む…'), h('button', { class: 'btn', onclick: () => textUnderlayDialog() }, '文字を下絵にする…')),
    !ls.length && h('p', { class: 'note' }, multiPage ? `${page} 枚目には、下絵レイヤがありません。画像を取り込むと作ります。` : '下絵レイヤはまだありません。画像を取り込むと作ります。')
  )]
  for (const l of ls) {
    const locked = !!l.locked
    kids.push(sec(`下絵レイヤ「${l.name}」`,
      checkRow('下絵レイヤを表示する', l.visible, v => { l.visible = v; commit('underlay') }),
      checkRow('ロックする（画像を動かさない）', locked, v => { l.locked = v; commit('underlay') }),
      h('div', { class: 'btns' }, h('button', { class: 'btn danger', onclick: async () => { if (await confirmDlg(`下絵レイヤ「${l.name}」（画像 ${l.images.length} 枚）を削除しますか？（元に戻すで戻せます）`)) { deleteLayer(l.id); announce('下絵レイヤを削除しました。') } } }, '下絵レイヤを削除'))))
    for (const u of l.images) {
      const set = (patch, live) => {
        if (locked) { toast(`下絵レイヤ「${l.name}」はロックされています。`); return }
        Object.assign(u, patch); live ? requestRender() : commit('underlay')
      }
      kids.push(sec(u.name || '画像',
        checkRow('表示する', u.visible !== false, v => set({ visible: v })),
        rangeRow('濃さ', Math.round((u.opacity ?? 0.4) * 100), (v, live) => set({ opacity: v / 100 }, live), { min: 5, max: 100, step: 5, unit: '%', live: true }),
        selRow('色', u.tint || 'none', UNDERLAY_TINTS, v => set({ tint: v === 'none' ? undefined : v })),
        rangeRow('回転', u.rotate || 0, (v, live) => set({ rotate: v || undefined }, live), { min: -180, max: 180, step: 1, unit: '°', live: true }),
        h('details', { class: 'crop' }, h('summary', {}, `切り抜き${u.crop ? `（左 ${Math.round(u.crop.l * 100)}%・上 ${Math.round(u.crop.t * 100)}%・右 ${Math.round(u.crop.r * 100)}%・下 ${Math.round(u.crop.b * 100)}%）` : '（なし）'}`),
          ...[['l', '左を切る'], ['t', '上を切る'], ['r', '右を切る'], ['b', '下を切る']].map(([k, label]) => rangeRow(label, Math.round(((u.crop || {})[k] || 0) * 100), (v, live) => { const c = { l: 0, t: 0, r: 0, b: 0, ...(u.crop || {}), [k]: v / 100 }; set({ crop: c.l || c.t || c.r || c.b ? c : undefined }, live) }, { min: 0, max: 45, step: 1, unit: '%', live: true })),
          h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => set({ crop: undefined }) }, '切り抜きをやめる'))),
        rangeRow('大きさ', Math.round(u.w / (u.baseW || u.w) * 100), (v, live) => {
          const cx = u.x + u.w / 2; const cy = u.y + u.h / 2
          const w = (u.baseW || u.w) * v / 100; const hh = (u.baseH || u.h) * v / 100
          set({ w, h: hh, x: cx - w / 2, y: cy - hh / 2 }, live)
        }, { min: 10, max: 300, step: 1, unit: '%', live: true }),
        numRow('左', +u.x.toFixed(1), v => set({ x: v }), { min: -500, max: 500 }),
        numRow('上', +u.y.toFixed(1), v => set({ y: v }), { min: -500, max: 500 }),
        h('div', { class: 'btns' },
          h('button', { class: 'btn', onclick: () => { const p = fitPlacement(u.baseW || u.w, u.baseH || u.h, state.doc.page); set(p) } }, '用紙に合わせる'),
          h('button', { class: 'btn', onclick: () => autoDotsDialog(u) }, '自動で点図にする…'),
          h('button', { class: 'btn danger', onclick: () => { if (locked) { toast(`下絵レイヤ「${l.name}」はロックされています。`); return } l.images = l.images.filter(x => x !== u); commit('underlay') } }, '取り除く')
        )
      ))
    }
  }
  setKids(box, ...kids)
}

async function importImage (file) {
  if (/\.svg$/i.test(file.name) || file.type === 'image/svg+xml') {
    const r = await dialog('SVG の取り込み', h('p', {}, 'SVG を「図形」として取り込むと、線を点図の線として編集できます。「下絵」として取り込むと、なぞるための画像になります。'),
      [{ label: 'キャンセル', value: 'no' }, { label: '下絵として', value: 'under' }, { label: '図形として', value: 'vector', primary: true }])
    if (r === 'vector') return importSVG(file)
    if (r !== 'under') return
  }
  try {
    const { img, dataURL } = await loadImageFile(file)
    const iw = img.naturalWidth || 300; const ih = img.naturalHeight || 300
    const place = fitPlacement(iw, ih, state.doc.page)
    // 大きすぎる画像は縮めて埋め込む（保存ファイルが重くなりすぎないように）
    let src = dataURL
    if (Math.max(iw, ih) > 2400 || dataURL.length > 4e6) {
      const k = 2400 / Math.max(iw, ih)
      const c = h('canvas', { width: Math.round(iw * k), height: Math.round(ih * k) })
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      src = c.toDataURL('image/jpeg', 0.85)
    }
    const u = { id: newId('u'), name: file.name, src, ...place, baseW: place.w, baseH: place.h, opacity: 0.4, visible: true }
    addUnderlayImage(u)
    commit('underlay', '下絵を取り込む')
    showTab('underlay')
    toast('下絵を取り込みました。なぞって描くか、「自動で点図にする」を試してください。')
    return u
  } catch (e) { toast(e.message) }
}

async function importSVG (file) {
  try {
    const text = await file.text()
    const objs = svgToObjects(text, state.doc.page, { style: state.drawStyle, fill: state.fillStyle })
    const l = addLayer(file.name.replace(/\.[^.]+$/, ''))
    for (const o of objs) l.objects.push(o)
    commit('layers')
    toast(`SVG から図形を ${objs.length} 個取り込みました（新しいレイヤ）。`)
  } catch (e) { toast(e.message) }
}

async function autoDotsDialog (u) {
  const opts = { mode: 'fill', threshold: 128, spacing: 2.0, size: 'M', invert: false }
  const preview = h('canvas', { width: 320, height: 320, style: 'width:100%;max-width:320px;border:1px solid var(--border);border-radius:8px;background:#fff;display:block;margin:auto' })
  const img = new Image()
  await new Promise(resolve => { img.onload = resolve; img.onerror = resolve; img.src = u.src })
  const data = imageDataOf(img, 1200)
  const draw = () => {
    const pts = imageToDots(data, { x: u.x, y: u.y, w: u.w, h: u.h }, opts)
    const ctx = preview.getContext('2d')
    const k = Math.min(320 / u.w, 320 / u.h)
    preview.height = Math.round(u.h * k)
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, preview.width, preview.height)
    ctx.fillStyle = '#111'
    for (const p of pts) { ctx.beginPath(); ctx.arc((p[0] - u.x) * k, (p[1] - u.y) * k, Math.max(0.8, DOT_SIZES[p[2]].d / 2 * k), 0, Math.PI * 2); ctx.fill() }
    info.textContent = `点 ${pts.length} 個`
    return pts
  }
  const info = h('p', { class: 'note' })
  const body = [
    h('p', { class: 'note' }, '画像の暗い部分を点にします。結果は新しいレイヤに入ります（下絵はそのまま）。'),
    segRow('方法', opts.mode, { fill: '塗り', edge: '輪郭', levels: '濃淡' }, v => { opts.mode = v; refresh() }),
    rangeRow('しきい値', opts.threshold, v => { opts.threshold = v; draw() }, { min: 10, max: 250, step: 1, unit: '', live: true }),
    rangeRow('点の間隔', opts.spacing, v => { opts.spacing = v; draw() }, { min: 1, max: 6, step: 0.1, live: true }),
    segRow('点の大きさ', opts.size, { L: '大', M: '中', S: '小' }, v => { opts.size = v; refresh() }),
    checkRow('白黒を反転', opts.invert, v => { opts.invert = v; draw() }),
    preview, info
  ]
  const wrap = h('div', {}, ...body)
  function refresh () {
    // 押されたボタンの状態を更新
    $$('.seg', wrap).forEach((seg, i) => {
      const val = i === 0 ? opts.mode : opts.size
      const keys = i === 0 ? ['fill', 'edge', 'levels'] : ['L', 'M', 'S']
      $$('button', seg).forEach((b, j) => b.setAttribute('aria-pressed', String(keys[j] === val)))
    })
    draw()
  }
  draw()
  const r = await dialog('自動で点図にする', wrap, [{ label: 'キャンセル', value: 'no' }, { label: '点図にする', value: 'ok', primary: true }])
  if (r !== 'ok') return
  const pts = draw()
  if (!pts.length) { toast('点がありません。しきい値を変えてください。'); return }
  const l = addLayer(`自動点図（${u.name || '画像'}）`)
  l.objects.push({ id: newId(), type: 'dots', points: pts, style: { ...defaultStyle(), dot: opts.size } })
  commit('layers')
  toast(`点 ${pts.length} 個のレイヤを作りました。`)
}

// ================= パネル：用紙・出力 =================
// 用紙を使える機器の説明（用紙の選択の下に出す）
function paperDeviceNote (page) {
  return h('div', { class: 'note paper-devices' },
    h('p', {}, `この用紙（${Math.round(page.width * 10) / 10} × ${Math.round(page.height * 10) / 10} mm）を使える機器：`),
    h('ul', {}, ...paperDevices(page).map(d => h('li', {}, d.note))),
    FULL && h('p', {}, 'tenzoo が機器用のデータを直接作るのは ESA721（.edl・.esa）だけです。Index などでは、機器のソフトで扱える形式（実寸の SVG・PDF など）を使ってください。機器の条件は各社の公開資料によるもので、機種や版で違うことがあります。'))
}

// 面の用途の選択肢：裏の大点の面は、裏点使用モードだけ
const fillRoleIds = () => FILL_ROLE_IDS.filter(id => !BACK_FILL_ROLE_IDS.includes(id) || isDuplex(state.doc))

// 裏点使用モード（両面印刷）：紙のはさみ直しが要るので、ふだんの表だけのモードとは分ける
function duplexSection (d) {
  const p = PAPERS[d.page.paper]
  if (!(p && p.area)) return null // 点字用紙だけ
  const n = backObjectCount(d)
  return sec('裏点（両面印刷）',
    checkRow('裏点使用モード（紙を裏返して、裏からも打つ）', isDuplex(d), async on => {
      if (!on && n && !(await confirmDlg(`裏の面のレイヤに図形が ${n} 個あります。裏点使用モードをやめると、これらは書き出されなくなります（図形は残ります）。やめますか？`))) { renderPagePanel(); return }
      if (on) d.page.duplex = true; else delete d.page.duplex
      commit('page', on ? '裏点使用モードにする' : '裏点使用モードをやめる'); bumpVersion()
      announce(on ? '裏点使用モードにしました。レイヤの面を「裏」にできます。グラフの凹線方眼、面の用途「裏の大点の面」も使えます。' : '裏点使用モードをやめました。')
    }),
    h('p', { class: 'note' }, isDuplex(d)
      ? '裏のレイヤの点は、紙を左右に裏返して差し直し、裏から打ちます（表から見た位置で描き、書き出すときに左右を反転します）。表から触るとへこみになるので、表の線や点字と触り分けたい補助線（凹線方眼）や、大点をまばらに打つ面（川・池など）に向きます。細かい線・記号・点字は表に置いてください。点図の検査で、表の点に近すぎる裏の点を知らせます。ESA721 用データ（.esa）は、表（-front.esa）と裏（-back.esa）の 2 つになります。表と裏の位置合わせには examples/duplex-align.tzs の図を使えます。'
      : 'ふだんは表だけに打ちます。裏からも打つ（凹線方眼・裏の大点の面など）ときだけ、このモードにします。紙を裏返して差し直し、位置を手で合わせる手間がかかります。'))
}

const renderPagePanel = () => withFocus(renderPagePanel_)
function renderPagePanel_ () {
  const box = $('#tab-page')
  const d = state.doc
  const prof = getProfile(d.profile)
  setKids(box, 
    sec('用紙',
      selRow('用紙', d.page.paper, paperChoices(d.page.paper), v => {
        const p = PAPERS[v]
        const was = inkProfileOf(d.page.paper)
        const now = inkProfileOf(v)
        const modeOf = k => PAPERS[k] && PAPERS[k].direct ? 'print3d' : inkProfileOf(k)
        const wasMode = modeOf(d.page.paper); const nowMode = modeOf(v)
        d.page.paper = v
        const land = isLandscape(d.page) && (p.area || now === 'swell') // 横置きは点字用紙・立体コピー用紙だけ（サーモフォームの原型は向きを変えない）
        if (!land) { delete d.page.orientation; delete d.page.topTo }
        if (now) { delete d.page.topTo; delete d.page.duplex }
        if (v !== 'CUSTOM') { const ds = paperDefaultSize(v); d.page.width = land ? ds.h : ds.w; d.page.height = land ? ds.w : ds.h }
        // 立体コピー用紙・サーモフォームの原型：点ではなく線・面（と高さ）で描く。出力先もそれにする（やめたら ESA721 に戻す）
        if (now) d.profile = now
        else if (was && d.profile === was) d.profile = 'esa721'
        commit('page'); fitPage(); bumpVersion()
        const MODE = { swell: '立体コピーの描画モード', thermo: 'サーモフォームの原型モード', print3d: '3D プリント触図モード' }
        if (nowMode !== wasMode) {
          announce(nowMode === 'swell' ? '立体コピーの描画モードにしました。図形を、点ではなく黒い線・面で描きます（実線・実面が基本）。'
            : nowMode === 'thermo' ? 'サーモフォームの原型モードにしました。図形を、高さのある線・面・点で描き、3D プリンタ用の STL に書き出します。'
              : nowMode === 'print3d' ? '3D プリント触図モードにしました。図形を、高さのある線・面・点で描き、3D プリンタ用の STL に書き出します。出力した物をそのまま触るので、空気穴など真空成形のための加工はしません。'
                : `${MODE[wasMode]}をやめ、点で描くようにしました。`)
        }
      }),
      isSwellDoc(d) && h('p', { class: 'note' }, '立体コピーの描画モード：図形を、点ではなく黒い線・面・点で描き、実寸の PDF・SVG・PNG に書き出します（カプセルペーパーに印刷して現像機に通す）。線は太さ（25% 以上の差で触り分けられる）と種類（実線・破線・二重線）で、面は塗りつぶし（実面）と模様で表します。点線は補助の線（引き出し線・情報の矢印）に使います（Edman『Tactile Graphics』）。'),
      isDirectDoc(d) && h('p', { class: 'note' }, '3D プリント触図モード：図形を、高さのある線・面・点で描き、3D プリンタ用の STL に書き出します。出力した物を、真空成形せずにそのまま触る教材にします。高さの付け方・形の目安はサーモフォームの原型モードと同じですが、空気穴など真空成形のための加工をせず、真空成形のための検査（原型の厚さ 5mm まで、細くて高い線、高い形の間のすき間）もしません。描く大きさは 400×400mm 以下で、下の「3D プリンタ」のプリセットか「幅」「高さ」で、3D プリンタのビルドプレートに収まる大きさにしてください。'),
      isThermoDoc(d) && !isDirectDoc(d) && h('p', { class: 'note' }, 'サーモフォームの原型モード：図形を、高さのある線・面・点で描き、3D プリンタで出力する原型（STL）に書き出します。原型をサーモフォーム（真空成形）の機械にかけて、プラスチックのシートに写します。線・面の形は立体コピーと同じで、高さを変えて見分けることもできます（Edman『Tactile Graphics』が紹介する、材料を貼った原型を真空成形する作り方を、3D プリンタで行います）。真空成形機は Vaquform DT2 を対象にし、描く大きさは既定でその成形範囲 280×200mm です。3D プリンタのビルドプレートに合わせて、下の「幅」「高さ」でそれ以下の大きさにもできます。'),
      PAPERS[d.page.paper] && (PAPERS[d.page.paper].area || PAPERS[d.page.paper].swell) && segRow('向き', isLandscape(d.page) ? 'landscape' : 'portrait', { portrait: '縦置き', landscape: '横置き' }, v => {
        if ((v === 'landscape') === isLandscape(d.page)) return
        const w = d.page.width; d.page.width = d.page.height; d.page.height = w
        if (v === 'landscape') d.page.orientation = 'landscape'; else { delete d.page.orientation; delete d.page.topTo }
        commit('page', v === 'landscape' ? '用紙を横置きにする' : '用紙を縦置きにする'); fitPage(); bumpVersion()
        announce(v === 'landscape' ? '用紙を横置きにしました。描いてある図は動かないので、必要なら位置を直してください。' : '用紙を縦置きにしました。')
      }),
      isLandscape(d.page) && !isInkDoc(d) && selRow('印刷するときの向き', d.page.topTo === 'right' ? 'right' : 'left', { left: '横置きの図の上を、紙の左にする', right: '横置きの図の上を、紙の右にする' }, v => { if (v === 'right') d.page.topTo = 'right'; else delete d.page.topTo; commit('page'); bumpVersion() }),
      isLandscape(d.page) && (() => {
        const pg = state.viewPage || 1
        const has = d.layers.some(l => (l.page || 1) === pg && l.objects.some(o => o.tag === 'readingArrow'))
        return h('div', {},
          h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => {
            let on
            try { on = toggleReadingArrow(d, pg, d.activeLayer) } catch (e) { toast(e.message); return }
            commit('page', on ? '読む向きの矢印を置く' : '読む向きの矢印を外す'); bumpVersion()
            announce(on ? '読む向きの矢印を、右上の角に置きました。読む人のほうを指します。' : '読む向きの矢印を外しました。')
          } }, has ? '読む向きの矢印を外す' : '読む向きの矢印を置く')),
          h('p', { class: 'note' }, '横置きの図は、上下や左右を取り違えると形の意味が変わってしまいます。読む向きに置いたときの右上の角に、読む人のほう（下）を指す矢印を置くと、向きを確かめられます（Edman『Tactile Graphics』）。どの図でも同じ形・大きさで、点を打てる範囲の角から同じ距離に置きます。'))
      })(),
      isLandscape(d.page) && !isInkDoc(d) && h('p', { class: 'note' }, '点字プリンタ（ESA721）は紙を縦に通すので、エーデル形式（.edl）・ESA721 用データ（.esa）に書き出すとき、点を 90° 回して縦置きのデータにします。点字も紙に対して正しい向きで打たれ、紙を横にして読めます。点を打てる範囲（赤い破線）も回ります。PDF・SVG・PNG は横置きのまま書き出します。エーデルで作った横置きの図（.edl）の形は確かめていません。'),
      ...(PAPERS[d.page.paper] && PAPERS[d.page.paper].adjustable ? (() => {
        // サーモフォームの原型：用紙はそのまま、Vaquform DT2 の成形範囲（280×200mm）以下の大きさにする。3D プリント触図は 400×400mm 以下で、3D プリンタのプリセットから選べる
        const p = PAPERS[d.page.paper]
        const what = p.direct ? '触図' : '原型'
        const setSize = (w, hh) => {
          const s = clampAdjustable(d.page.paper, w, hh)
          if (s.width === d.page.width && s.height === d.page.height) return
          Object.assign(d.page, s)
          commit('page', `${what}の大きさを ${s.width}×${s.height}mm にする`); fitPage(); bumpVersion()
          announce(`${what}の大きさを 幅 ${s.width}mm、高さ ${s.height}mm にしました。描いてある図は動かないので、はみ出した所は「点図の検査」で確かめてください。`)
        }
        const preset = p.direct ? matchPrinter3D(d.page.width, d.page.height) : null
        return [
          p.direct && selRow('3D プリンタ（大きさのプリセット）', preset ? preset.key : 'free', { free: '自由に決める（幅・高さを入れる）', ...Object.fromEntries(Object.entries(PRINTERS_3D).map(([k, q]) => [k, `${q.label}（${q.w}×${q.h}mm）`])) }, k => {
            if (k === 'free') { announce('幅と高さを入れて、大きさを決めてください（' + `${MIN_ADJUSTABLE}〜${p.w}mm）。`); return }
            const q = PRINTERS_3D[k]
            setSize(q.w, q.h)
          }),
          p.direct && preset && h('p', { class: 'note' }, `${PRINTERS_3D[preset.key].label} の造形範囲に収まる大きさです${preset.rotated ? '（縦横を入れ替えた向き）' : ''}。`),
          numRow('幅', d.page.width, v => setSize(v, d.page.height), { min: MIN_ADJUSTABLE, max: p.w }),
          numRow('高さ', d.page.height, v => setSize(d.page.width, v), { min: MIN_ADJUSTABLE, max: p.h }),
          h('div', { class: 'btns' },
            (d.page.width !== p.w || d.page.height !== p.h) && h('button', { class: 'btn', onclick: () => setSize(p.w, p.h) }, p.direct ? `いちばん大きく（${p.w}×${p.h}mm）する` : `成形範囲いっぱい（${p.w}×${p.h}mm）に戻す`),
            p.direct && d.page.width !== d.page.height && h('button', { class: 'btn', onclick: () => setSize(d.page.height, d.page.width) }, `縦横を入れ替える（${d.page.height}×${d.page.width}mm に）`)),
          p.direct ? h('p', { class: 'note' }, `大きさは幅 ${p.w}mm × 高さ ${p.h}mm 以下で自由に決めます。3D プリンタのビルドプレートに収まる大きさにしてください（幅 ${MIN_ADJUSTABLE}mm・高さ ${MIN_ADJUSTABLE}mm 以上）。上のプリセットで、よく使う 3D プリンタの大きさを選べます（プリンタの造形範囲より少し小さくしてあります）。台はこの大きさの板になり、左上を原点に、右と下を詰めます。`) : h('p', { class: 'note' }, `大きさは Vaquform DT2 の成形範囲（幅 ${p.w}mm × 高さ ${p.h}mm）以下で決めます。3D プリンタのビルドプレートがこれより小さいときは、プレートに収まる大きさにしてください（幅 ${MIN_ADJUSTABLE}mm・高さ ${MIN_ADJUSTABLE}mm 以上）。原型の台はこの大きさの板になり、左上を原点に、右と下を詰めます。`)
        ]
      })() : paperAvailable('CUSTOM') ? [
        numRow('幅', d.page.width, v => { d.page.width = v; d.page.paper = 'CUSTOM'; commit('page') }, { min: 20, max: 1000 }),
        numRow('高さ', d.page.height, v => { d.page.height = v; d.page.paper = 'CUSTOM'; commit('page') }, { min: 20, max: 1000 })
      ] : []),
      paperDeviceNote(d.page)
    ),
    duplexSection(d),
    isSwellDoc(d) ? sec('出力先（プリンタ）', h('p', { class: 'note' }, '立体コピー用紙なので、出力先は立体コピーです。点字プリンタで打つ図にするときは、用紙を点字用紙にしてください。'))
      : isDirectDoc(d) ? sec('出力先（プリンタ）', h('p', { class: 'note' }, '3D プリント触図なので、出力先は 3D プリンタです（STL に書き出します）。点字プリンタで打つ図にするときは、用紙を点字用紙にしてください。'))
      : isThermoDoc(d) ? sec('出力先（プリンタ）', h('p', { class: 'note' }, 'サーモフォームの原型なので、出力先は 3D プリンタです（STL に書き出します）。点字プリンタで打つ図にするときは、用紙を点字用紙にしてください。'))
        : sec('出力先（プリンタ）',
      selRow('出力先', d.profile, profileChoices(d.profile), v => { d.profile = v; commit('page') }),
      h('p', { class: 'note' }, prof.note),
      checkRow('出力先の格子に合わせて表示する', state.previewSnap, v => { state.previewSnap = v; bumpVersion(); renderPagePanel() }),
      numRow('点どうしの最小距離', d.settings.minDist != null ? d.settings.minDist : prof.minDist, v => { d.settings.minDist = v; commit('page') }, { min: 0, max: 5 }),
      h('p', { class: 'note' }, 'これより近い点は、大きい方を残して1つにまとめます（重なった点で用紙が破れるのを防ぎます）。0 でまとめません。')
    ),
    sec('点字の定位置（マス目）',
      segRow('定位置', d.settings.cellLayout === 'double' ? 'double' : 'single', { single: '片面タイプ（1 行 31 ドット）', double: '両面タイプ（1 行 39 ドット）' }, v => {
        if (v === 'double') d.settings.cellLayout = 'double'; else delete d.settings.cellLayout
        d.settings.braille.linePitch = +(CELL_LINE_UNITS[v] * EDL_UNIT_Y).toFixed(4) // 点字の行の間隔も合わせる
        commit('page', v === 'double' ? '点字を両面タイプの定位置にする' : '点字を片面タイプの定位置にする'); bumpVersion(); renderPagePanel()
      }),
      h('p', { class: 'note' }, 'エーデルの定位置：1 マス 15 ドット。1 行は、片面タイプ 31 ドット（3 の点と次の行の 1 の点の間 17 ドット）、両面タイプ 39 ドット（同じく 25 ドット。裏の点字と重ならないように行の間を広げる）。マス目の表示・マス目に合わせる・点字の行の間隔・グラフを置く範囲がこれに従います。1 行目の位置（上から 8 ドット）は両方で同じとしています。')),
    sec('点字の寸法',
      numRow('点の間隔（横）', d.settings.braille.dotPitchX, v => { d.settings.braille.dotPitchX = v; commit('page') }, { min: 1, max: 5 }),
      numRow('点の間隔（縦）', d.settings.braille.dotPitchY, v => { d.settings.braille.dotPitchY = v; commit('page') }, { min: 1, max: 5 }),
      numRow('マスの間隔', d.settings.braille.cellPitch, v => { d.settings.braille.cellPitch = v; commit('page') }, { min: 3, max: 12 }),
      numRow('行の間隔', d.settings.braille.linePitch, v => { d.settings.braille.linePitch = v; commit('page') }, { min: 5, max: 20 })
    ),
    sec('点字のマス目・読み',
      checkRow('点字のマス目と行・マスの番号を表示', state.showCells, v => { state.showCells = v; requestRender(); savePrefs() }),
      checkRow('点字を置くときマス目に合わせる', state.snapCells, v => { state.snapCells = v; savePrefs() }),
      checkRow('点字の読み（墨字）を重ねて表示', state.showReading, v => { state.showReading = v; requestRender(); savePrefs() }),
      checkRow('補点（印刷しない目印の点）を表示', state.showAux !== false, v => { state.showAux = v; bumpVersion(); savePrefs() }),
    ),
    sec('方眼・吸着',
      checkRow('方眼を表示', state.showGrid, v => { state.showGrid = v; requestRender(); savePrefs() }),
      checkRow('方眼に吸着して描く', state.snapGrid, v => { state.snapGrid = v; savePrefs() }),
      checkRow('長さを 1 ドット（0.3454mm）ごとにそろえて描く', state.snapLength, v => { state.snapLength = v; savePrefs() }),
      segRow('座標・長さの単位（先に出す方）', state.unit || 'mm', { mm: 'mm', dot: 'ドット' }, v => { state.unit = v; savePrefs(); status(); renderPagePanel() }),
      checkRow('すでにある点に吸着して描く（線をきれいにつなぐ）', state.snapDots, v => { state.snapDots = v; savePrefs() }),
      checkRow('中心線を表示', state.showCenter, v => { state.showCenter = v; requestRender(); savePrefs() }),
      checkRow('ガイドを表示（定規から用紙へドラッグして置く。メニューの「表示」→「ガイドを置く・直す…」でも）', state.showGuides !== false, v => { state.showGuides = v; requestRender(); savePrefs() }),
      checkRow('ガイドに吸着して描く', state.snapGuides !== false, v => { state.snapGuides = v; savePrefs() }),
      checkRow('ガイドをロック（選択の道具でつかんで動かさない）', !!state.lockGuides, v => { state.lockGuides = v; requestRender(); savePrefs() }),
      checkRow('点を打てる範囲の枠を表示（ESA721）', state.showPrintArea !== false, v => { state.showPrintArea = v; requestRender(); savePrefs() }),
      numRow('方眼の間隔', state.gridSize, v => { state.gridSize = v; requestRender(); savePrefs() }, { min: 1, max: 50, step: 0.5 })
    ),
    sec('画面',
      selRow('デザイン', document.documentElement.dataset.design || 'fancy', DESIGNS, v => { setDesign(v); savePrefs(); announce(`デザインを「${DESIGNS[v]}」にしました。`) }),
      selRow('配色', document.documentElement.dataset.theme || 'auto', { auto: '端末の設定に合わせる', light: 'ライト', dark: 'ダーク' }, v => {
        if (v === 'auto') delete document.documentElement.dataset.theme
        else document.documentElement.dataset.theme = v
        savePrefs()
      }),
      h('p', { class: 'note' }, 'デザインは画面の見た目だけを変えます（図や書き出しには関係しません）。ハイコントラストは、白と黒（ダークでは黒と白・黄）ではっきり見せます。')
    )
  )
}

// ---- UI のデザイン（<html data-design>）。標準はファンシー
const DESIGNS = { fancy: 'ファンシー（標準）', simple: 'シンプル', contrast: 'ハイコントラスト' }
const DESIGN_COLOR = { fancy: '#7c3aed', simple: '#1d4ed8', contrast: '#000000' }
function setDesign (v) {
  if (!DESIGNS[v]) v = 'fancy'
  document.documentElement.dataset.design = v
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', DESIGN_COLOR[v])
}

// ================= 点字の入力 =================
function editBraille (obj, at) {
  const isNew = !obj
  let text = obj ? obj.text || '' : ''
  const ta = h('textarea', { 'aria-label': '点字にする文（かな・英数字）', placeholder: FULL ? 'かな・英数字で入力（例：とうきょう えき）。漢字の交じった文は「漢字を読みのかなに」で直せます。' : 'かな・英数字で入力（例：とうきょう えき）。漢字は読みのかなで入力してください。' }, text)
  const prev = h('div', { class: 'braille-preview', role: 'region', 'aria-label': '点字の表示' })
  const warn = h('p', { class: 'note', 'aria-live': 'polite' })
  const readback = h('p', { class: 'note' })
  const keysBox = h('div', { class: 'sixkey' })
  const pressed = new Set()
  const update = () => {
    const { cells, unknown } = kanaToBraille(ta.value)
    prev.textContent = cells.map(c => c === -1 ? '\n' : bitsToUnicode(c)).join('') || '　'
    warn.textContent = unknown.length ? `点字にできない文字：${unknown.join(' ')}（${FULL && hasKanji(unknown.join('')) ? '漢字は「漢字を読みのかなに」で直すか、読みのかなで入力してください' : '漢字は読みのかなで入力してください'}）` : ''
    readback.textContent = cells.length ? `点字の読み（確認用）：${brailleToKana(cells)}（${cells.filter(c => c !== -1).length} マス）` : ''
  }
  ta.addEventListener('input', update)
  // 漢字かな交じりの文を、読みのかな（分かち書き）に直す。点訳の辞書は、はじめて押したときに読み込む（js/kanji.js）
  const kanjiBtn = h('button', { type: 'button', class: 'btn' }, '漢字を読みのかなに')
  const kanjiNote = h('p', { class: 'note', 'aria-live': 'polite' })
  const kanjiBar = h('progress', { max: '1', value: '0', 'aria-label': '点訳の辞書の読み込み', hidden: '' })
  if (FULL) kanjiModelsReady().then(ok => { // ESA721 だけの版（js/edition.js）には漢字の点訳がない
    if (ok || kanjiNote.textContent) return
    kanjiNote.textContent = canKeepModels()
      ? `「漢字を読みのかなに」は、はじめて使うときに点訳の辞書（約 ${KANJI_MODEL_MB}MB）を読み込みます（次からはいりません）。`
      : `「漢字を読みのかなに」は、使うときに点訳の辞書（約 ${KANJI_MODEL_MB}MB）を読み込みます。このページは安全な接続（https・localhost）でないので、辞書をブラウザに保存できず、ページを開くたびに読み込みます。`
  })
  kanjiBtn.addEventListener('click', async () => {
    const st = ta.selectionStart; const en = ta.selectionEnd
    const part = st !== en
    const src = part ? ta.value.slice(st, en) : ta.value
    if (!src.trim()) { kanjiNote.textContent = '直す文を入力してください（選んだ所だけを直すこともできます）。'; return }
    kanjiBtn.disabled = true
    let loading = false
    const mb = n => (n / 1048576).toFixed(1)
    kanjiNote.textContent = '漢字を読みに直しています…' // 前の「直しました」を残さない
    try {
      const kana = await kanjiToKana(src, p => {
        if (!loading) { loading = true; kanjiNote.textContent = `点訳の辞書を読み込んでいます（約 ${mb(p.total)}MB。はじめてのときだけ）…`; kanjiBar.hidden = false }
        kanjiBar.value = p.total ? p.loaded / p.total : 0
        kanjiBar.setAttribute('aria-valuetext', `${mb(p.loaded)} / ${mb(p.total)}MB`)
        if (p.phase === 'prepare') kanjiNote.textContent = '点訳の辞書を用意しています…'
      })
      if (!ta.isConnected) return
      ta.setRangeText(kana, part ? st : 0, part ? en : ta.value.length, 'select')
      update()
      kanjiNote.textContent = `${part ? '選んだ所を' : ''}読みのかなに直しました。読みと分かち書きを確かめて、違う所は直してください。`
      ta.focus()
    } catch (e) {
      kanjiNote.textContent = `漢字を読みに直せませんでした：${e.message}`
    } finally {
      kanjiBtn.disabled = false; kanjiBar.hidden = true
    }
  })
  // 6点入力：F D S J K L を同時に押して離すと1マス
  let sixMode = false
  const sixBtn = h('button', { type: 'button', class: 'btn', 'aria-pressed': 'false' }, '6点入力 オフ')
  const chord = new Set()
  sixBtn.addEventListener('click', () => {
    sixMode = !sixMode
    sixBtn.setAttribute('aria-pressed', String(sixMode))
    sixBtn.textContent = sixMode ? '6点入力 オン（F D S J K L）' : '6点入力 オフ'
    ta.focus()
  })
  ta.addEventListener('keydown', (e) => {
    if (!sixMode || e.ctrlKey || e.metaKey || e.altKey) return
    const k = e.key.toLowerCase()
    if (SIX_KEY[k]) { e.preventDefault(); chord.add(SIX_KEY[k]); pressed.add(SIX_KEY[k]); return }
    if (k === ' ' && !chord.size) { e.preventDefault(); insert('⠀') }
  })
  ta.addEventListener('keyup', (e) => {
    if (!sixMode) return
    const k = e.key.toLowerCase()
    if (SIX_KEY[k]) {
      e.preventDefault()
      pressed.delete(SIX_KEY[k])
      if (!pressed.size && chord.size) {
        let b = 0; for (const d of chord) b |= 1 << (d - 1)
        chord.clear()
        insert(bitsToUnicode(b))
      }
    }
  })
  function insert (s) {
    const st = ta.selectionStart; const en = ta.selectionEnd
    ta.value = ta.value.slice(0, st) + s + ta.value.slice(en)
    ta.selectionStart = ta.selectionEnd = st + s.length
    update()
  }
  // タッチ用の6点ボタン
  const touchChord = new Set()
  for (const d of [1, 4, 2, 5, 3, 6]) {
    const b = h('button', { type: 'button', 'aria-pressed': 'false', 'aria-label': `${d}の点` }, String(d))
    b.addEventListener('click', () => { touchChord.has(d) ? touchChord.delete(d) : touchChord.add(d); b.setAttribute('aria-pressed', String(touchChord.has(d))) })
    keysBox.append(b)
  }
  const touchPut = h('button', { type: 'button', class: 'btn' }, 'このマスを入れる')
  touchPut.addEventListener('click', () => {
    let b = 0; for (const d of touchChord) b |= 1 << (d - 1)
    insert(bitsToUnicode(b)); touchChord.clear(); $$('button', keysBox).forEach(x => x.setAttribute('aria-pressed', 'false'))
  })
  update()
  const body = h('div', {},
    ta, h('div', { class: 'row' }, sixBtn, FULL && kanjiBtn), FULL && kanjiNote, FULL && kanjiBar,
    h('p', { class: 'note', 'aria-hidden': 'true' }, '点字の表示：'), prev, readback, warn,
    h('details', {}, h('summary', {}, 'タッチで6点入力'), keysBox, h('div', { class: 'btns', style: 'justify-content:center' }, touchPut)),
    h('p', { class: 'note' }, FULL
      ? '分かち書き・マスあけは入力したとおりになります（句読点の後ろのマスあけは自動）。Unicode 点字（⠁など）もそのまま使えます。「漢字を読みのかなに」は、選んだ所（選んでいなければ全体）を、点字にする読みと分かち書きのかなに直します（google/tenji の学習済みモデル）。'
      : '分かち書き・マスあけは入力したとおりになります。Unicode 点字（⠁など）もそのまま使えます。漢字は、読みのかなで入力してください。')
  )
  setTimeout(() => ta.focus(), 50)
  dialog(isNew ? '点字を置く' : '点字を編集', body, [{ label: 'キャンセル', value: 'no' }, ...(isNew ? [] : [{ label: '削除', value: 'del' }]), { label: 'OK', value: 'ok', primary: true }]).then(r => {
    if (r === 'del' && obj) { state.selection = new Set([obj.id]); deleteSelection(); return }
    if (r !== 'ok') return
    text = ta.value
    if (!text.trim()) return
    if (isNew) {
      const o = addObject({ type: 'braille', x: at[0], y: at[1], text, dot: 'M', style: { ...defaultStyle() } })
      if (o) { state.selection = new Set([o.id]); commit() }
    } else {
      replaceObject(obj.id, { ...obj, text })
      commit()
    }
  })
}

// ================= ファイル =================
function pickFile (accept, handler, multiple = false) {
  const inp = $('#file-input')
  inp.accept = accept
  inp.multiple = multiple
  inp.value = ''
  inp.onchange = () => { if (inp.files.length) handler(multiple ? [...inp.files] : inp.files[0]) }
  inp.click()
}

const extOf = name => ((name.match(/\.([^.]+)$/) || [])[1] || '').toLowerCase()
const stem = name => name.replace(/\.[^.]+$/, '')
const OPEN_EXTS = ['.tzs', '.tenzoo', '.tenzooproj', '.json', '.edl', '.edlx', '.ezi', '.sebk', '.ebk', '.hebk', '.tzk', '.svg']
const OPEN_ACCEPT = OPEN_EXTS.join(',') + ',image/*'

// 複数のファイルを開く（.edl と .ezi の組は1つの図としてまとめる）
// opts: { handles（ファイルの取っ手。files と同じ順）, mode: 'layer'（エーデルのデータを今の図にレイヤとして加える） }
async function openFiles (files, opts = {}) {
  files = [...files]
  const handles = opts.handles || []
  const edls = files.filter(f => extOf(f.name) === 'edl'); const ezis = files.filter(f => extOf(f.name) === 'ezi')
  if (edls.length === 1 && ezis.length === 1) return openEdel(await readLatin1(edls[0]), await readLatin1(ezis[0]), stem(edls[0].name), { mode: opts.mode })
  for (const [i, f] of files.entries()) await openFile(f, { handle: handles[i] || null, mode: opts.mode })
}
async function readLatin1 (file) { return bytesToLatin1(new Uint8Array(await file.arrayBuffer())) }

// opts: { handle（ファイルの取っ手。.tenzoo・.tenzooproj は上書き保存の先になる）, mode（openFiles と同じ） }
async function openFile (file, opts = {}) {
  const name = file.name
  const handle = opts.handle || null
  const ext = extOf(name)
  try {
    if (ext === 'tenzoo' || ext === 'tenzooproj' || ext === 'json') {
      const obj = JSON.parse(await file.text())
      if (!await canReplaceDocument(`「${name}」`)) return
      // 新しい版の tenzoo で作られたファイル：読めない情報があるかもしれないことを、はっきり知らせる
      const newer = isNewerFormat(obj)
      if (newer && !await confirmDlg('このファイルは新しい版の tenzoo で作られています。この版では扱えない図形や設定は、表示・書き出しされないことがあります（データには残します）。開きますか？')) return
      const saved = { name, format: isProject(obj) ? 'tenzooproj' : 'tenzoo', handle, fin: KEEP_ALL } // 上書き保存の先
      if (isProject(obj)) {
        loadProject(obj)
        setCurrentFile(saved)
        const h = historyList()
        announce(`プロジェクト「${state.doc.meta.title}」を開きました（変更履歴 ${h.done.length + h.undone.length} 件）。${docSummary()}`, true)
        return
      }
      loadDocument(obj)
      setCurrentFile(saved)
      fitPage()
      announce(`「${state.doc.meta.title}」を開きました。${docSummary()}`, true)
      return
    }
    if (ext === 'edl' || ext === 'edlx') {
      const text = await readLatin1(file)
      if (!isEDL(text)) throw new Error('エーデルの点図ファイル（.edl・.edlx）ではないようです。')
      return openEdel(text, null, stem(name), { name, mode: opts.mode })
    }
    if (ext === 'ezi') {
      const text = await readLatin1(file)
      if (!isEZI(text)) throw new Error('エーデルの図形データ（.ezi）ではないようです。')
      return openEdel(null, text, stem(name), { mode: opts.mode })
    }
    if (ext === 'tzs' || (ext === 'js' && /\.tenzoo\.js$/i.test(name))) return openScriptFile(file)
    if (ext === 'ebk' || ext === 'hebk') return openEBK(new Uint8Array(await file.arrayBuffer()), stem(name), ext)
    if (ext === 'tzk') return openTZK(file)
    if (ext === 'sebk') {
      const entries = parseSEBK(await readLatin1(file))
      const figs = sebkFigures(entries)
      if (figs.length > 1) return openEdel(figs.map(f => f.edl).join('\r\n'), null, stem(name), { mode: opts.mode }) // 複数の図（Zu_1.edl, Zu_2.edl, …）：1 図 1 ページ
      const edl = entries.find(e => /\.edl$/i.test(e.name)); const ezi = entries.find(e => /\.ezi$/i.test(e.name))
      return openEdel(edl && edl.body, ezi && ezi.body, stem(name), { mode: opts.mode })
    }
    if (ext === 'svg') return importImage(file)
    if (file.type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'].includes(ext)) return importImage(file)
    throw new Error('この種類のファイルは開けません。')
  } catch (e) {
    console.error(e)
    toast('開けませんでした：' + e.message, 6000)
  }
}

// エーデルのデータ（.edl・.ezi・.sebk）と .edlx を開く。opts: { name: ファイル名（.edlx か） }
async function openEdel (edlText, eziText, title, opts = {}) {
  const r = opts.mode || await dialog('エーデルのデータを開く', h('p', {}, '新しい図として開くか、今の図にレイヤとして追加するかを選んでください。'),
    [{ label: 'キャンセル', value: 'no' }, { label: 'レイヤとして追加', value: 'layer' }, { label: '新しい図として開く', value: 'new', primary: true }])
  if (r !== 'new' && r !== 'layer') return
  if (r === 'new' && !await canReplaceDocument(`「${title}」`)) return
  const { paper, layers: groups, message: msg } = edelLayers(edlText, eziText, title, opts)
  if (r === 'new') {
    const doc = newDocument(paper === 'A4' ? 'EA4' : 'EB5')
    doc.meta.title = title
    doc.profile = 'esa721'
    doc.layers = []
    groups.forEach((g, i) => doc.layers.push({ ...newLayer(g.name, i), visible: g.visible !== false, side: g.side || 'front', objects: g.objects, ...(g.page ? { page: g.page } : {}) }))
    if (!doc.layers.length) doc.layers.push(newLayer('レイヤ 1'))
    doc.activeLayer = doc.layers[0].id
    doc.settings.minDist = 0 // 取り込んだ点の位置関係を保つ
    if (doc.layers.some(l => l.side === 'back')) doc.page.duplex = true // 裏の点がある（.edlx）：裏点使用モード
    loadDocument(doc)
    fitPage()
  } else {
    for (const g of groups) {
      const l = addLayer(g.name)
      l.visible = g.visible !== false; l.side = g.side || 'front'
      l.objects.push(...g.objects)
    }
    if (groups.some(g => g.side === 'back') && !isDuplex(state.doc)) { state.doc.page.duplex = true; toast('裏の点があるので、裏点使用モードにしました。') }
    commit('layers')
  }
  announce(msg, true)
}

// 完成データ（.tenzoo）：今の図だけ。履歴や編集中の状態は含まない
// 点だけの完成データ（minatani/dotplotkit の edlprt.py で印刷・変換できる形。印刷するのと同じ点）
function saveDotsTenzoo () {
  try {
    const d = stampDocument(documentToDots(state.doc))
    const n = d.layers.reduce((a, l) => a + l.objects.reduce((m, o) => m + o.points.length, 0), 0)
    download(JSON.stringify(d, null, 1), baseName() + '-dots.tenzoo', 'application/json')
    announce(`点だけの完成データ（${baseName()}-dots.tenzoo、レイヤ ${d.layers.length} 枚、点 ${n} 個${d.page.duplex ? '、表と裏' : ''}）を保存しました。dotplotkit の edlprt.py で印刷できます。`, true, 6000)
  } catch (e) { toast('書き出せませんでした：' + e.message, 5000) }
}

async function saveFinished (given) {
  const opts = given || { hidden: false, underlays: false, merge: false }
  const body = h('div', {},
    h('p', {}, '今の図を完成データ（tenzoo 形式 .tenzoo）として保存します。図形はベクトルのまま保存されるので、あとから開いて直せます。変更履歴は含みません（履歴ごと残すときは「プロジェクトを保存」）。'),
    checkRow('隠したレイヤも含める', opts.hidden, v => { opts.hidden = v }),
    checkRow('下絵レイヤ（なぞるための画像）も含める', opts.underlays, v => { opts.underlays = v }),
    checkRow('レイヤを1枚にまとめる（表と裏は別々）', opts.merge, v => { opts.merge = v })
  )
  if (!given) {
    const r = await dialog('完成データを保存', body, [{ label: 'キャンセル', value: 'no' }, { label: '保存', value: 'ok', primary: true }])
    if (r !== 'ok') return
  }
  try {
    const d = finishedDocument(state.doc, opts)
    download(JSON.stringify(d, null, 1), baseName() + '.tenzoo', 'application/json')
    announce(`完成データ（.tenzoo、レイヤ ${d.layers.length} 枚）を保存しました。`, true)
  } catch (e) { toast(e.message) }
}

// プロジェクト（.tenzooproj）：すべてのレイヤ・下絵・変更履歴・編集中の状態
function currentProject () {
  return buildProject(state.doc, exportHistory(), workspaceOf(state, { tab: currentTab() }), { version: projectVersion })
}
function saveProject () {
  const p = currentProject()
  download(JSON.stringify(p), baseName() + '.tenzooproj', 'application/json') // 書き出し（写し）：今の図のファイルは変えない
  announce(`プロジェクト（.tenzooproj、変更履歴 ${p.history.undo.length + p.history.redo.length} 件を含む）を保存しました。`, true)
}

// プロジェクトを開く（ファイル、またはブラウザ内の自動保存から）
function loadProject (obj, { restoring = false } = {}) {
  const p = readProject(obj)
  loadDocument(p.document, { history: p.history, projectVersion: p.version })
  const w = p.workspace || {}
  applyWorkspace(state, w)
  const sel = new Set(state.selection)
  setTool(state.tool || 'select', { quiet: restoring })
  state.selection = sel
  if (!w.view) fitPage()
  if (w.tab) showTab(w.tab, false)
  $('#sel-display').value = state.display || 'dots'
  if (restoring) state.dirty = !!(obj.dirty)
  notify('selection')
  requestRender()
}

// 変更履歴：一覧から、その時点まで戻る・進む
async function historyDialog () {
  const hl = historyList()
  const fmt = t => { try { return new Date(t).toLocaleString('ja-JP', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }) } catch (e) { return '' } }
  const all = [{ label: '最初の状態（開いた・作り始めたとき）', time: null }, ...hl.done, ...hl.undone]
  const list = h('ol', { class: 'obj-list', start: '0', 'aria-label': '変更履歴（古い順）' })
  let target = null
  all.forEach((e, i) => {
    const state_ = i === hl.current ? '（今の状態）' : i > hl.current ? '（取り消し済み・やり直せる）' : ''
    list.append(h('li', {}, h('button', {
      type: 'button', class: 'obj', 'aria-pressed': String(i === hl.current), value: 'go',
      onclick: () => { target = i; $('#dlg').close('go') }
    }, `${i}. ${e.label}${e.time ? `　${fmt(e.time)}` : ''}${state_}`)))
  })
  setTimeout(() => list.querySelector('[aria-pressed="true"]')?.focus(), 0)
  const r = await dialog('変更履歴', h('div', {},
    h('p', { class: 'note' }, `変更 ${hl.done.length + hl.undone.length} 件。項目を選ぶと、その変更をした直後の状態に戻ります（そのあとの変更は「やり直し」で戻せます）。変更履歴はプロジェクト（.tenzooproj）に保存され、このブラウザでも自動で保存されます。`),
    list), [{ label: '閉じる', value: 'close' }])
  if (r === 'go' && target != null && target !== hl.current) {
    gotoHistory(target)
    announce(`変更履歴の ${target} 番目（${all[target].label}）の状態にしました。`, true)
  }
}

// device：点字プリンタに送る向きの点（横置きの図は 90° 回す）
function exportDots (layerIds, merge = true, profileId, device = false) {
  return (device ? deviceDots : documentDots)(state.doc, { layerIds, merge, profileId })
}
const frontOnly = ds => ds.filter(d => d.side !== 'back')

// エーデル形式で保存する（.edl、.edl+.ezi、.sebk）
// ESA721 に送るデータ（.esa）を保存する
function saveESA (ids, name, merge, opts) {
  if (isDuplex(state.doc)) return saveESADuplex(ids, name, merge, opts)
  const paper = edlPaperOf(state.doc.page)
  const dots = exportDots(ids, merge, 'esa721', true).filter(d => d.side !== 'back')
  const best = new Map()
  let out = 0
  for (const d of dots) {
    const ux = Math.round(d.x / EDL_UNIT_X); const uy = Math.round(d.y / EDL_UNIT_Y)
    if (ux < 0 || uy < 0 || ux > paper.area.x || uy > paper.area.y) { out++; continue }
    const k = { S: 1, M: 2, L: 3 }[d.size] || 2
    const key = ux + ',' + uy
    if (!best.has(key) || best.get(key).k < k) best.set(key, { ux, uy, k })
  }
  if (!best.size) throw new Error('書き出す点がありません。')
  const { bytes, dropped } = encodeESA([[...best.values()]], { bySize: opts.bySize, aspect: opts.aspect, lastRow: paper.name === 'A4' ? 790 : 725 }) // ESA721 で安全に打てる最後の行（edlprt の確認による）
  download(bytes, name + '.esa', 'application/octet-stream')
  announce(`ESA721 用のデータ（点 ${best.size - dropped} 個${opts.bySize ? '、点種別印刷' : ''}${opts.aspect != null ? `、縦横比の補正 ${opts.aspect}%` : ''}）を保存しました。${out + dropped ? `用紙の範囲外の点 ${out + dropped} 個を省きました。` : ''}`, true, 6000)
}

// 裏点使用モード：表（-front.esa）と裏（-back.esa、左右反転）の 2 つ。dotplotkit の edlprt と同じ名前
async function saveESADuplex (ids, name, merge, opts) {
  const r = documentToESADuplex(state.doc, { layerIds: ids, merge, bySize: opts.bySize, aspect: opts.aspect })
  download(r.front.bytes, name + '-front.esa', 'application/octet-stream')
  await new Promise(resolve => setTimeout(resolve, 400))
  download(r.back.bytes, name + '-back.esa', 'application/octet-stream')
  announce(`ESA721 用のデータを、表（${name}-front.esa、点 ${r.front.count} 個）と裏（${name}-back.esa、点 ${r.back.count} 個、左右反転）の 2 つで保存しました（${r.pages} 枚）。表をすべて打ったら、紙を左右に裏返して差し直し、裏を打ちます。${r.dropped ? `用紙の範囲外の点 ${r.dropped} 個を省きました。` : ''}`, true, 9000)
}

// エーデル形式（.edl・.edl＋.ezi・.sebk）で保存する。
// .edl：片面の 1 ページは .edl、複数ページはエーデルと同じく図 Zu_1.edl… の .sebk、裏の点があれば表（-front）と裏（-back、左右反転）
async function saveEdel (ids, name, kind = 'edl', merge = true) {
  const paper = edlPaperOf(state.doc.page)
  const land = isLandscape(state.doc.page)
  const landNote = land ? `横置きの図なので、点を 90° 回して縦置きのデータにしました（横置きの図の上が、紙の${state.doc.page.topTo === 'right' ? '右' : '左'}に来ます）。` : ''
  if (kind === 'edl') {
    const r = documentToEDL(state.doc, { layerIds: ids, merge })
    const warn = [landNote, ...r.warnings].filter(Boolean)
    if (r.files) {
      for (const [i, f] of r.files.entries()) {
        if (i) await new Promise(resolve => setTimeout(resolve, 400))
        download(f.bytes, name + f.suffix + f.ext, 'application/octet-stream')
      }
      announce(`エーデル形式（${r.files.map(f => name + f.suffix + f.ext).join(' と ')}、${paper.name}、${r.pages} ページ、点 ${r.count} 個）で保存しました。${warn.join(' ')}`, true, 9000)
      return
    }
    download(r.bytes, name + r.ext, 'application/octet-stream')
    announce(`エーデル形式（${name}${r.ext}、${paper.name}${r.pages > 1 ? `、${r.pages} ページ` : ''}、点 ${r.count} 個）で保存しました。${warn.join(' ')}`, true, warn.length ? 7000 : 3500)
    return
  }
  // .edl＋.ezi・.sebk（線・円弧を .ezi の図形にする）。表の点だけ
  const layers = state.doc.layers.filter(l => ids.includes(l.id))
  const pages = [...new Set(layers.map(l => l.page || 1))].sort((a, b) => a - b)
  const warn = landNote ? [landNote + (land ? '回した図形は .ezi に入れられないので、.ezi は空です。' : '')] : []
  const backDots = exportDots(ids, merge, 'esa721', true).filter(d => d.side === 'back' && d.size !== 'A').length
  if (backDots) warn.push(`裏の点 ${backDots} 個は ${kind === 'sebk' ? '.sebk' : '.edl と .ezi'} には入れませんでした（裏も書くときは「エーデル（.edl）」か「完成データ（点だけ）」で書き出します）。`)
  const filesOf = n => { // ページ n（null なら全部）の .edl と .ezi
    const ls = layers.filter(l => n == null || (l.page || 1) === n)
    const dots = frontOnly(exportDots(ls.map(l => l.id), merge, 'esa721', true))
    // 横置きの図形は、回すと .ezi の図形（線・円の形）と合わないので、.ezi には入れない（点は .edl に入る）
    const objs = land ? [] : ls.filter(l => l.side !== 'back').flatMap(l => l.objects)
    return buildEdelFiles(dots, objs, paper)
  }
  if (kind === 'sebk' && pages.length > 1) { // 複数ページ：図 Zu_1.edl・Zu_1.ezi、Zu_2.edl・…（エーデルが複数の図を持つ形）
    const figs = pages.map(filesOf)
    download(latin1ToBytes(writeSEBKFigures(figs.flatMap((f, i) => [{ name: `Zu_${i + 1}.edl`, body: f.edl.text }, { name: `Zu_${i + 1}.ezi`, body: f.ezi.text }]))), name + '.sebk', 'application/octet-stream')
    announce(`エーデル形式（.sebk、${paper.name}、図 ${figs.length} つ、点 ${figs.reduce((a, f) => a + f.edl.count, 0)} 個）で保存しました。${warn.join(' ')}`, true, 7000)
    return
  }
  const { edl, ezi } = filesOf(null)
  warn.push(...edl.warnings)
  if (kind === 'sebk') {
    download(latin1ToBytes(writeSEBK(edl.text, ezi.text)), name + '.sebk', 'application/octet-stream')
  } else {
    download(latin1ToBytes(edl.text), name + '.edl', 'application/octet-stream')
    setTimeout(() => download(latin1ToBytes(ezi.text), name + '.ezi', 'application/octet-stream'), 400)
  }
  if (ezi.skipped) warn.push(`点・点字・塗りの図形 ${ezi.skipped} 個は .ezi では表せないため、.edl だけに入れました。`)
  announce(`エーデル形式（${kind === 'sebk' ? '.sebk' : '.edl と .ezi'}、${paper.name}、点 ${edl.count} 個）で保存しました。${warn.join(' ')}`, true, warn.length ? 7000 : 3500)
}

// 立体コピーの描画モードの書き出し：PDF・SVG・PNG（インク）と、tenzoo の保存
async function swellExportDialog () {
  const opts = { format: EXPORT_DEFAULT, layers: 'visible', dpi: 600, perLayer: false, gray: false, fin: { hidden: false, underlays: false, merge: false } }
  const body = h('div', {})
  const draw = () => {
    setKids(body,
      selRow('形式', opts.format, { tenzoo: '完成データ（.tenzoo）', tenzooproj: 'プロジェクト（.tenzooproj）', pdf: 'PDF（立体コピーの原稿）', png: 'PNG', svg: 'SVG' }, v => { opts.format = v; draw() }),
      h('p', { class: 'note' }, {
        pdf: '実寸の PDF。拡大・縮小せずに（「実際のサイズ」で）立体コピー用紙に印刷し、現像機に通します。複数ページの図は 1 つの PDF にまとめます。',
        png: '実寸の画像（解像度指定）。印刷するときは、拡大・縮小しないようにします。',
        svg: '実寸の SVG（ベクトル）。ほかのソフトでの加工に。',
        tenzoo: '完成データ。今の図を、ベクトルの図形のまま保存します（変更履歴は含みません）。',
        tenzooproj: 'プロジェクト。すべてのレイヤ・下絵・変更履歴・編集中の状態を保存します。'
      }[opts.format]),
      !opts.format.startsWith('tenzoo') && segRow('対象', opts.layers, { visible: '見えているレイヤ', all: 'すべてのレイヤ', active: '作業中のレイヤ' }, v => { opts.layers = v; draw() }),
      !opts.format.startsWith('tenzoo') && opts.format !== 'pdf' && checkRow('レイヤごとに別のファイルにする', opts.perLayer, v => { opts.perLayer = v }),
      opts.format === 'tenzoo' && checkRow('隠したレイヤも含める', opts.fin.hidden, v => { opts.fin.hidden = v }),
      opts.format === 'tenzoo' && checkRow('下絵レイヤ（なぞるための画像）も含める', opts.fin.underlays, v => { opts.fin.underlays = v }),
      opts.format === 'png' && selRow('解像度', String(opts.dpi), { 300: '300 dpi', 600: '600 dpi' }, v => { opts.dpi = +v }),
      !opts.format.startsWith('tenzoo') && checkRow(`塗った面を濃い灰色（黒 ${Math.round((1 - AREA_GRAY) * 100)}%）にする`, opts.gray, v => { opts.gray = v }),
      !opts.format.startsWith('tenzoo') && h('p', { class: 'note' }, 'Round Table『Guidelines for Producing Accessible Graphics』（2022）：広い黒い面は泡立って、意図しない手ざわりになりやすく、濃い灰色のほうがよいことがあります。線・点・点字は黒のままです。灰色がどのくらいふくらむかは用紙と現像機で違うので、先に試してください。'),
      h('p', { class: 'note' }, '黒い所がふくらみます。下絵・方眼・補点は印刷しません。'))
  }
  draw()
  const r = await dialog('書き出し（立体コピー）', body, [{ label: 'キャンセル', value: 'no' }, { label: '書き出す', value: 'ok', primary: true }])
  if (r !== 'ok') return
  if (opts.format === 'tenzoo') return saveFinished(opts.fin)
  if (opts.format === 'tenzooproj') return saveProject()
  const pick = opts.layers === 'all' ? drawingLayers(state.doc) : opts.layers === 'active' ? [activeLayer(state.doc)] : drawingLayers(state.doc).filter(l => l.visible)
  const pickPages = [...new Set(pick.map(l => l.page || 1))].sort((a, b) => a - b)
  const sets = opts.perLayer && opts.format !== 'pdf' ? pick.map(l => ({ name: baseName() + '_' + l.name, ids: [l.id] }))
    : pickPages.map(n => ({ name: pickPages.length > 1 ? `${baseName()}_${n}` : baseName(), ids: pick.filter(l => (l.page || 1) === n).map(l => l.id) }))
  const inkOf = ids => documentInk(state.doc, { layerIds: ids })
  const ink = opts.gray ? { areaGray: AREA_GRAY } : {}
  try {
    if (opts.format === 'pdf') {
      download(inkToPDF(sets.map(s => ({ items: inkOf(s.ids), page: state.doc.page })), ink), baseName() + '.pdf', 'application/pdf')
      return announce('PDF を書き出しました。拡大・縮小せずに立体コピー用紙に印刷してください。', true)
    }
    for (const [i, s] of sets.entries()) {
      if (i) await new Promise(resolve => setTimeout(resolve, 400))
      if (opts.format === 'svg') download(inkToSVG(inkOf(s.ids), state.doc.page, { title: s.name, desc: state.doc.meta.description, ...ink }), s.name + '.svg', 'image/svg+xml')
      else download(await inkToPNG(inkOf(s.ids), state.doc.page, opts.dpi, ink), s.name + '.png', 'image/png')
    }
    announce(`${opts.format.toUpperCase()} を書き出しました。`, true)
  } catch (e) { toast('書き出せませんでした：' + e.message, 5000) }
}

// サーモフォームの原型モードの書き出し：STL（3D プリンタ）と、tenzoo の保存
async function thermoExportDialog () {
  const direct = isDirectDoc(state.doc) // 3D プリント触図：そのまま触るので、空気穴など真空成形のための加工はしない
  const opts = { format: EXPORT_DEFAULT, layers: 'visible', base: THERMO.base, res: THERMO.res, holes: !direct, fin: { hidden: false, underlays: false, merge: false } }
  const body = h('div', {})
  const draw = () => {
    setKids(body,
      selRow('形式', opts.format, { tenzoo: '完成データ（.tenzoo）', tenzooproj: 'プロジェクト（.tenzooproj）', stl: direct ? 'STL（3D プリンタで出力して、そのまま触る）' : 'STL（3D プリンタで出力する原型）' }, v => { opts.format = v; draw() }),
      h('p', { class: 'note' }, {
        stl: direct ? '触図の立体（単位 mm、実寸）。台の板の上に、線・面・点が高さの分だけ出ています。スライサーで読み込み、拡大・縮小せずに出力して、そのまま触ります。空気穴は開けません。複数ページの図は、ページごとに 1 つの STL にします。' : '原型の立体（単位 mm、実寸）。台の板の上に、線・面・点が高さの分だけ出ています。スライサーで読み込み、拡大・縮小せずに出力して、サーモフォーム（真空成形）の機械にかけます。複数ページの図は、ページごとに 1 つの STL にします。',
        tenzoo: '完成データ。今の図を、ベクトルの図形のまま保存します（変更履歴は含みません）。',
        tenzooproj: 'プロジェクト。すべてのレイヤ・下絵・変更履歴・編集中の状態を保存します。'
      }[opts.format]),
      opts.format === 'stl' && segRow('対象', opts.layers, { visible: '見えているレイヤ', all: 'すべてのレイヤ', active: '作業中のレイヤ' }, v => { opts.layers = v; draw() }),
      opts.format === 'stl' && segRow('台の厚さ', 't' + opts.base, { t1: '1mm', 't1.5': '1.5mm', t2: '2mm', t3: '3mm' }, v => { opts.base = +v.slice(1) }),
      opts.format === 'stl' && segRow('細かさ', 'r' + opts.res, { 'r0.2': '標準（0.2mm）', 'r0.1': '細かい（0.1mm）' }, v => { opts.res = +v.slice(1) }),
      opts.format === 'stl' && h('p', { class: 'note' }, '細かさは、斜めの線・丸い点の縁の段の大きさです。細かいほどファイルが大きくなります。3D プリンタのノズル（0.4mm など）より細かくしても、形はあまり変わりません。'),
      opts.format === 'stl' && !direct && checkRow(`空気穴を開ける（一辺 ${THERMO.hole.size}mm、形の縁から ${THERMO.hole.gap}mm、間隔 ${THERMO.hole.spacing}mm 以上）`, opts.holes, v => { opts.holes = v }),
      opts.format === 'stl' && direct && h('p', { class: 'note' }, 'Round Table『Guidelines for Producing Accessible Graphics』（2022）：台は 0.8mm 以上。張り出しはサポートが要り、手ざわりが粗くなるので避ける（tenzoo の形には張り出しができません）。上を向いた面は平らにすると、なめらかに出力できます。手でじかに触るので、出力したら、角や縁にとがった所・糸を引いた所がないか確かめてください。'),
      opts.format === 'stl' && !direct && h('p', { class: 'note' }, `Edman『Tactile Graphics』は、厚い・詰まった台紙の原型には、真空が全体に効くよう、形のできるだけそばに細い針で空気穴を開けることを勧めています（細ければ、プラスチックの写しで触っても分かりません）。3D プリンタの台は詰まっているので、既定で開けます。穴の大きさ・間隔は tenzoo の目安です。真空成形機の熱（Edman：およそ 200℃）に耐える材料で出力し、先に試してください。`),
      opts.format === 'tenzoo' && checkRow('隠したレイヤも含める', opts.fin.hidden, v => { opts.fin.hidden = v }),
      opts.format === 'tenzoo' && checkRow('下絵レイヤ（なぞるための画像）も含める', opts.fin.underlays, v => { opts.fin.underlays = v }),
      h('p', { class: 'note' }, `下絵・方眼・補点は${direct ? '触図' : '原型'}に入れません。裏の面のレイヤは書き出しません。`))
  }
  draw()
  const r = await dialog(`書き出し（${thermoName(state.doc)}）`, body, [{ label: 'キャンセル', value: 'no' }, { label: '書き出す', value: 'ok', primary: true }])
  if (r !== 'ok') return
  if (opts.format === 'tenzoo') return saveFinished(opts.fin)
  if (opts.format === 'tenzooproj') return saveProject()
  const pick = opts.layers === 'all' ? drawingLayers(state.doc) : opts.layers === 'active' ? [activeLayer(state.doc)] : drawingLayers(state.doc).filter(l => l.visible)
  const pickPages = [...new Set(pick.map(l => l.page || 1))].sort((a, b) => a - b)
  try {
    const notes = []
    for (const [i, n] of pickPages.entries()) {
      if (i) await new Promise(resolve => setTimeout(resolve, 400))
      const name = pickPages.length > 1 ? `${baseName()}_${n}` : baseName()
      const stl = documentToSTL(state.doc, { layerIds: pick.filter(l => (l.page || 1) === n).map(l => l.id), base: opts.base, res: opts.res, holes: opts.holes && !direct })
      download(stl.bytes, name + '.stl', 'model/stl')
      notes.push(`${name}.stl（${Math.round(stl.size.w)}×${Math.round(stl.size.h)}×${Math.round(stl.size.z * 10) / 10}mm、三角形 ${stl.triangles} 個${opts.holes && !direct ? `、空気穴 ${stl.holes} 個` : ''}）`)
    }
    announce(`STL を書き出しました：${notes.join('、')}。拡大・縮小せずに出力してください。`, true, 6000)
  } catch (e) { toast('書き出せませんでした：' + e.message, 5000) }
}

let lastExport = null // 前回の書き出しの設定（このページを開いている間だけ覚える）
async function exportDialog () {
  if (isThermoDoc(state.doc)) return thermoExportDialog()
  if (isSwellDoc(state.doc)) return swellExportDialog()
  const opts = { format: EXPORT_DEFAULT, layers: 'visible', merge: 'ask', dotScale: 1, dpi: 300, perLayer: false, bySize: true, aspect: '100', fin: { hidden: false, underlays: false, merge: false } }
  const body = h('div', {})
  const draw = () => {
    setKids(body, 
      selRow('形式', opts.format, { tenzoo: '完成データ（.tenzoo）', tenzooproj: 'プロジェクト（.tenzooproj）', 'tenzoo-dots': '完成データ（点だけ。dotplotkit で印刷）', edl: 'エーデル（.edl）', ezi: 'エーデル（.edl＋.ezi）', sebk: 'エーデル（.sebk）', esa: 'ESA721 送信用データ（.esa）', pdf: 'PDF', svg: 'SVG', png: 'PNG' }, v => { opts.format = v; draw() }),
      h('p', { class: 'note' }, {
        edl: 'エーデルの点図（.edl）。ESA721 での印刷や、エーデルでの表示に使えます。点の位置は ESA721 の格子に合わせ、用紙は「出力」の設定から B5 か A4 を選びます。複数ページの図は、エーデルと同じく図 Zu_1.edl… を入れた .sebk 1 つにします。' + (isDuplex(state.doc) ? '裏点使用モードで裏の点があれば、表（-front）と裏（-back、左右反転済み）の 2 つにします。エーデルで表を打ったら、紙を左右に裏返して差し直し、裏を打ちます。' : ''),
        ezi: '.edl と、線・円弧を編集できる図形データ .ezi の組（試験的）。エーデルで線を編集し直したいときに。',
        sebk: '.edl と .ezi を1つにまとめた .sebk（試験的）。',
        esa: 'ESA721 にそのまま送れるプロッタのデータ（edlprt・エーデルの印刷ソフト EBP と同じ書式）。Windows では「copy /b 図.esa COM1」などで送れます。パソコンの Chrome・Edge なら、メニューの「ESA721 に送る…（ウェブシリアル）」で tenzoo から直接送れます。' + (isDuplex(state.doc) ? '裏点使用モードなので、表（-front.esa）と裏（-back.esa、左右反転）の 2 つを保存します。表を打ったあと、紙を左右に裏返して差し直し、裏を打ちます。' : ''),
        pdf: FULL ? '実寸の PDF。立体コピー（カプセルペーパー）の原稿や、確認用の印刷に。' : '実寸の PDF。確認用の印刷などに。',
        svg: FULL ? '実寸の SVG（ベクトル）。他のソフトでの加工や、他の点字プリンタのドライバに。' : '実寸の SVG（ベクトル）。確認や他のソフトでの加工に。',
        png: FULL ? '実寸の画像（解像度指定）。立体コピーの原稿などに。' : '実寸の画像（解像度指定）。確認用の画像などに。',
        tenzoo: '完成データ。今の図を、ベクトルの図形のまま保存します（変更履歴は含みません）。',
        'tenzoo-dots': '点だけの完成データ（名前-dots.tenzoo）。図を印刷するのと同じ点（見えているレイヤ、ESA721 の格子）にして、ページと表・裏ごとのレイヤに入れます。minatani/dotplotkit の edlprt.py でそのまま印刷でき（tenzoo の .esa と同じデータ）、--to-edl でエーデル用の .edl に分けられます。線や点字などの図形は点になるので、直すときは元の図を残しておきます。',
        tenzooproj: 'プロジェクト。すべてのレイヤ・下絵・変更履歴・編集中の状態を保存します。続きの作業や、別の端末への移動に。'
      }[opts.format]),
      !opts.format.startsWith('tenzoo') && segRow('対象', opts.layers, { visible: '見えているレイヤ', all: 'すべてのレイヤ', active: '作業中のレイヤ' }, v => { opts.layers = v; draw() }),
      !opts.format.startsWith('tenzoo') && checkRow('レイヤごとに別のファイルにする', opts.perLayer, v => { opts.perLayer = v }),
      !opts.format.startsWith('tenzoo') && selRow('近すぎる点', opts.merge, { ask: 'あれば書き出す前に聞く', merge: 'まとめる', keep: 'まとめない' }, v => { opts.merge = v }),
      ['pdf', 'png', 'svg'].includes(opts.format) && rangeRow('点の大きさの倍率', opts.dotScale, v => { opts.dotScale = v }, { min: 0.5, max: 2, step: 0.05, unit: '倍' }),
      opts.format === 'tenzoo' && checkRow('隠したレイヤも含める', opts.fin.hidden, v => { opts.fin.hidden = v }),
      opts.format === 'tenzoo' && checkRow('下絵レイヤ（なぞるための画像）も含める', opts.fin.underlays, v => { opts.fin.underlays = v }),
      opts.format === 'tenzoo' && checkRow('レイヤを1枚にまとめる（表と裏は別々）', opts.fin.merge, v => { opts.fin.merge = v }),
      opts.format === 'esa' && checkRow('点種別印刷（中→小→大の順に1種類ずつ打つ。EBP と同じ）', opts.bySize, v => { opts.bySize = v }),
      opts.format === 'esa' && selRow('縦横比の補正（EBP）', opts.aspect, { 100: '100%（エーデルと同じ。既定）', 50: '50%', 0: '0%（3行下げるだけ）', none: 'しない（図が縦に約5%縮む）' }, v => { opts.aspect = v }),
      opts.format === 'png' && selRow('解像度', String(opts.dpi), { 150: '150 dpi', 300: '300 dpi', 600: '600 dpi' }, v => { opts.dpi = +v })
    )
  }
  draw()
  const r = await dialog('書き出し', body, [{ label: 'キャンセル', value: 'no' }, { label: '書き出す', value: 'ok', primary: true }])
  if (r !== 'ok') return
  lastExport = rememberExport(opts)
  return runExport(opts)
}
/** 前回と同じ設定でもう一度書き出す（このページを開いてから書き出していなければ、書き出しダイアログ） */
async function exportAgain () {
  if (isThermoDoc(state.doc) || isSwellDoc(state.doc)) return exportDialog()
  if (!lastExport) { announce('まだ書き出していないので、書き出しの画面を開きます。'); return exportDialog() }
  announce(`前回と同じ設定で書き出します：${describeExport(lastExport)}。`)
  return runExport(rememberExport(lastExport))
}
/**
 * 近すぎる点があれば、まとめるかを聞く。'keep'（そのまま）・'merge'（まとめる）、やめた・検査を開いたときは null
 * @param {string[]} ids 対象のレイヤ
 * @param {boolean} esa ESA721 の格子で数える
 * @param {string} [verb] 「書き出す」「送る」
 */
async function askNearDots (ids, esa, verb = '書き出す') {
  const n = mergeCount(state.doc, { layerIds: ids, profileId: esa ? 'esa721' : undefined })
  if (!(n > 0)) return 'merge' // まとめる点はない（前と同じく、まとめる設定で書き出す）
  const a = await dialog('近すぎる点', h('div', {}, h('p', {}, `${verb}と 1 つにまとめられる、近すぎる点が ${n} 個あります。`),
    h('p', { class: 'note' }, '自動でまとめると、必要な点まで消えることがあります。検査で 1 か所ずつ見て、どちらかの点を消すのがおすすめです（『まねて覚える点図入門』）。')),
  [{ label: 'キャンセル', value: 'no' }, { label: `そのまま${verb}`, value: 'keep' }, { label: `まとめて${verb}`, value: 'merge' }, { label: '検査で確かめる', value: 'check', primary: true }])
  if (a === 'check') { checkDialog(); return null }
  return a === 'keep' || a === 'merge' ? a : null
}
/** 書き出す（opts：書き出しダイアログの設定） */
async function runExport (opts) {
  if (opts.format === 'tenzoo') return saveFinished(opts.fin)
  if (opts.format === 'tenzoo-dots') return saveDotsTenzoo()
  if (opts.format === 'tenzooproj') return saveProject()
  const layerSets = []
  const pick = opts.layers === 'all' ? drawingLayers(state.doc) : opts.layers === 'active' ? [activeLayer(state.doc)] : drawingLayers(state.doc).filter(l => l.visible)
  // 2 枚以上（分図など）：.edl・.sebk（図 Zu_1…）は 1 つのファイルに全ページ、ほかの形式はページごとのファイル
  const pickPages = [...new Set(pick.map(l => l.page || 1))].sort((a, b) => a - b)
  if (opts.perLayer) for (const l of pick) layerSets.push({ name: baseName() + '_' + l.name, ids: [l.id] })
  else if (pickPages.length > 1 && !['edl', 'sebk'].includes(opts.format) && !(opts.format === 'esa' && isDuplex(state.doc))) for (const n of pickPages) layerSets.push({ name: `${baseName()}_${n}`, ids: pick.filter(l => (l.page || 1) === n).map(l => l.id) })
  else layerSets.push({ name: baseName(), ids: pick.map(l => l.id) })
  // 近すぎる点：自動でまとめると必要な点まで消えることがあるので、あれば先に聞く
  if (opts.merge === 'ask') {
    const esa = ['edl', 'ezi', 'sebk', 'esa'].includes(opts.format) || (opts.format === 'pdf' && state.doc.profile === 'esa721')
    const a = await askNearDots(pick.map(l => l.id), esa)
    if (!a) return
    opts.merge = a
  }
  opts.merge = opts.merge !== 'keep'
  try {
    if (opts.format === 'pdf') {
      const pages = layerSets.map(s => ({ dots: frontOnly(exportDots(s.ids, opts.merge, state.doc.profile === 'esa721' ? 'esa721' : undefined)), page: state.doc.page }))
      download(dotsToPDF(pages, { dotScale: opts.dotScale }), baseName() + '.pdf', 'application/pdf')
      return announce('PDF を書き出しました。', true)
    }
    for (const [i, s] of layerSets.entries()) {
      if (i) await new Promise(resolve => setTimeout(resolve, 400)) // 連続ダウンロードの間をあける
      if (['edl', 'ezi', 'sebk'].includes(opts.format)) await saveEdel(s.ids, s.name, opts.format, opts.merge)
      else if (opts.format === 'esa') await saveESA(s.ids, s.name, opts.merge, { bySize: opts.bySize, aspect: opts.aspect === 'none' ? null : +opts.aspect })
      else if (opts.format === 'svg') download(dotsToSVG(frontOnly(exportDots(s.ids, opts.merge)), state.doc.page, { dotScale: opts.dotScale, title: s.name, desc: state.doc.meta.description }), s.name + '.svg', 'image/svg+xml')
      else if (opts.format === 'png') download(await dotsToPNG(frontOnly(exportDots(s.ids, opts.merge)), state.doc.page, opts.dpi, { dotScale: opts.dotScale }), s.name + '.png', 'image/png')
    }
    if (['svg', 'png'].includes(opts.format)) announce(`${opts.format.toUpperCase()} を書き出しました。`, true)
  } catch (e) { toast('書き出せませんでした：' + e.message, 5000) }
}

// ---- ESA721 に送る（ウェブシリアル・ネットワーク）。通信と XON/XOFF は js/serial.js、ネットワーク（ser2net・websockify）は js/netprinter.js
/** @type {any} このページで選んだポート（次からは選び直さずに使える） */
let serialPort = null
let serialSending = false
const SERIAL_KEY = 'tenzoo:serial'
function loadSerialPrefs () { try { return normalizeSerialPrefs(JSON.parse(localStorage.getItem(SERIAL_KEY) || 'null')) } catch (e) { return { ...SERIAL_DEFAULTS } } }
function saveSerialPrefs (p) { try { localStorage.setItem(SERIAL_KEY, JSON.stringify(normalizeSerialPrefs(p))) } catch (e) { /* 保存できなくても送れる */ } }
// ネットワークの送り先（ser2net と websockify）：アドレス・通信速度・フロー制御と、前に選んだ送り先（serial・network）
const NET_KEY = 'tenzoo:netprinter'
function loadNetPrefs () { try { const p = JSON.parse(localStorage.getItem(NET_KEY) || 'null'); return { ...normalizeNetPrefs(p), dest: p && p.dest === 'network' ? 'network' : 'serial' } } catch (e) { return { ...NET_DEFAULTS, dest: 'serial' } } }
function saveNetPrefs (p) { try { localStorage.setItem(NET_KEY, JSON.stringify({ ...normalizeNetPrefs(p), dest: p.dest === 'network' ? 'network' : 'serial' })) } catch (e) { /* 保存できなくても送れる */ } }
const SERIAL_HOWTO = 'ESA721 の電源を入れ、ディップスイッチの通信速度とフロー制御（XON/XOFF）を下の設定に合わせます。用紙は SW3 を B5・A4 に合わせ、FF スイッチで空回りさせてからセットします（そこが原点になります）。'

/** ESA721 に送るデータ：片面（または裏の点がないとき）はページを続けた 1 つ、裏の点があるときは表と裏の 2 つ */
function serialParts (ids, merge, bySize, aspect) {
  if (isDuplex(state.doc)) {
    const r = documentToESADuplex(state.doc, { layerIds: ids, merge, bySize, aspect })
    if (r.back.count > 0) {
      return { pages: r.pages, dropped: r.dropped, paper: r.paper, parts: [{ name: '表', bytes: r.front.bytes, count: r.front.count }, { name: '裏（左右反転）', bytes: r.back.bytes, count: r.back.count }] }
    }
    return { pages: r.pages, dropped: r.dropped, paper: r.paper, parts: [{ name: '', bytes: r.front.bytes, count: r.front.count }] }
  }
  const r = documentToESAPages(state.doc, { layerIds: ids, merge, bySize, aspect })
  return { pages: r.pages, dropped: r.dropped, paper: r.paper, parts: [{ name: '', bytes: r.bytes, count: r.count }] }
}

/** 「ESA721 に送る」：ウェブシリアル（このパソコンのシリアルポート）か、ネットワーク（ser2net と websockify。js/netprinter.js）で、ESA721 送信用データ（.esa と同じ）をそのまま送る */
async function sendDialog () {
  if (serialSending) return toast('いま ESA721 に送っているところです。終わるか中止してからやり直してください。', 5000)
  if (isInkDoc(state.doc) || isSwellDoc(state.doc) || isThermoDoc(state.doc)) return dialog('ESA721 に送る', h('p', {}, 'ESA721 に送れるのは、点字用紙の図（点で描く図）だけです。'))
  const net = loadNetPrefs()
  const canSerial = serialSupported(navigator)
  if (!canSerial && !net.url) {
    const a = await dialog('ESA721 に送る', h('div', {},
      h('p', {}, 'このブラウザでは、ウェブシリアル（Web Serial）が使えません。'),
      h('p', { class: 'note' }, 'パソコンの Chrome か Edge で、https のページか、このパソコンの中のページ（http://localhost）として開くと使えます。スマートフォン・タブレット、Safari・Firefox では使えません。'),
      h('p', {}, 'LAN の点字プリントサーバ（ser2net と websockify）につないだ ESA721 になら、このブラウザからも送れます（「ネットワークの ESA721 に送る」。準備は、ヘルプの「LAN の点字プリントサーバで ESA721 に送る」）。'),
      h('p', {}, '代わりに、エーデル形式（.edl）で保存して、エーデル（印刷ソフト EBP）から印刷するのがおすすめです。複数ページの図は .sebk、裏点使用モードの図は表（-front）と裏（-back）の 2 つの .edl になります。'),
      h('p', { class: 'note' }, 'ESA721 送信用データ（.esa）を保存して、ほかのソフトで送ることもできます（Windows では「copy /b 図.esa COM1」など）。')),
    [{ label: '閉じる', value: 'no' }, { label: '.esa を保存する', value: 'esa' }, { label: 'ネットワークの ESA721 に送る', value: 'net' }, { label: 'エーデル形式（.edl）で保存する', value: 'edl', primary: true }])
    if (a === 'edl' || a === 'esa') return runExport({ format: a, layers: 'visible', merge: 'ask', perLayer: false, bySize: true, aspect: '100' })
    if (a !== 'net') return
  }
  const serialPrefs = loadSerialPrefs()
  let dest = canSerial && net.dest !== 'network' ? 'serial' : 'network'
  const opts = { layers: 'visible', merge: 'ask', bySize: true, aspect: '100', ...serialPrefs, netUrl: net.url, netFlow: net.flow }
  if (dest === 'network') opts.baudRate = net.baudRate
  const paper = edlPaperOf(state.doc.page)
  const pickIds = () => (opts.layers === 'all' ? drawingLayers(state.doc) : opts.layers === 'active' ? [activeLayer(state.doc)] : drawingLayers(state.doc).filter(l => l.visible)).map(l => l.id)
  const body = h('div', {})
  const netStatus = h('p', { class: 'note', 'aria-live': 'polite', id: 'net-status' }, '')
  let hasBack = false
  let finding = false
  /** @type {{ url: string, label: string, status: string }[]} 「自動で探す」で見つかった ESA721（何台もあれば選ぶ） */
  let found = []
  const STATUS_JA = { ready: '使えます', busy: 'ほかの人が使っています' }
  const findBridge = async (only) => {
    if (finding) return
    finding = true
    netStatus.textContent = only ? 'つながるか確かめています…' : 'LAN の中の点字プリントサーバと ESA721 を探しています…'
    try {
      let list
      if (only) {
        const url = bridgeUrl(opts.netUrl, location.protocol)
        if (!url) { netStatus.textContent = '点字プリントサーバのアドレスを入れてください（例：ws://esa721.local:8080/websockify）。'; return }
        list = await findBridges([{ url, label: '入れたアドレス' }], { pageProtocol: location.protocol })
      } else {
        list = await findBridges(bridgeCandidates(location, opts.netUrl, await loadPrinterList(location)), { pageProtocol: location.protocol })
        found = list.filter(r => r.status === 'ready' || r.status === 'busy')
      }
      const hit = list.find(r => r.status === 'ready') || list.find(r => r.status === 'busy')
      if (hit && !only && !found.some(r => r.url === opts.netUrl)) opts.netUrl = hit.url
      if (!only) draw()
      const lines = list.map(r => `${r.label}（${r.url}）：${r.message}`)
      const head = !hit ? '見つかりませんでした。アドレスを入れてください。'
        : !only && found.length > 1 ? `ESA721 が ${found.length} 台見つかりました。「送る ESA721」で選んでください。`
          : hit.status === 'ready' ? `見つかりました：${hit.label === '入れたアドレス' ? hit.url : hit.label}。` : `見つかりましたが、いまほかの人が使っています：${hit.label}。`
      netStatus.textContent = head + ' ' + lines.join(' ')
    } finally { finding = false }
  }
  const setActions = () => {
    const act = $('#dlg-actions')
    if (!act || !$('#dlg').open) return
    setKids(act)
    for (const a of sendActions()) act.append(h('button', { class: 'btn' + (a.primary ? ' primary' : ''), value: a.value, type: 'submit' }, a.label))
  }
  const sendActions = () => {
    const actions = [{ label: 'キャンセル', value: 'no' }]
    if (dest === 'network') actions.push({ label: '送る', value: 'net', primary: true })
    else if (serialPort) actions.push({ label: 'ポートを選び直して送る', value: 'pick' }, { label: '送る', value: 'same', primary: true })
    else actions.push({ label: 'ポートを選んで送る', value: 'pick', primary: true })
    return actions
  }
  const draw = () => {
    let summary
    hasBack = false
    try {
      const r = serialParts(pickIds(), opts.merge !== 'keep', opts.bySize, opts.aspect === 'none' ? null : +opts.aspect)
      hasBack = r.parts.length > 1
      const bytes = r.parts.reduce((n, p) => n + p.bytes.length, 0)
      summary = `${r.paper}、${r.pages} 枚${hasBack ? '（表と裏）' : ''}、点 ${r.parts.reduce((n, p) => n + p.count, 0)} 個、${bytes} バイト。送る時間の目安は ${formatSeconds(sendSeconds(bytes, opts.baudRate))}（${opts.baudRate}bps）。${r.dropped ? `用紙の範囲外の点 ${r.dropped} 個は送りません。` : ''}`
    } catch (e) { summary = e.message }
    const network = dest === 'network'
    setKids(body,
      h('p', {}, SERIAL_HOWTO),
      h('p', { class: 'note', id: 'send-summary' }, summary),
      state.doc.profile !== 'esa721' && h('p', { class: 'note' }, 'この図の出力先は ESA721 ではありません。点を ESA721 の格子に合わせて送ります。'),
      hasBack && h('p', { class: 'note' }, '裏点使用モードなので、表を送ったあと、紙送りをして用紙を切り離し、裏返してセットしてから裏を送ります（裏面印刷時に用紙を保持するため、余分に 1 枚用紙が必要になります）。'),
      canSerial && segRow('送り先', dest, { serial: 'このパソコンのシリアルポート', network: '点字プリントサーバ（ネットワーク）' }, v => {
        if (v === dest) return
        dest = v; opts.baudRate = v === 'network' ? net.baudRate : serialPrefs.baudRate; draw(); setActions()
      }),
      segRow('対象', opts.layers, { visible: '見えているレイヤ', all: 'すべてのレイヤ', active: '作業中のレイヤ' }, v => { opts.layers = v; draw() }),
      selRow('近すぎる点', opts.merge, { ask: 'あれば送る前に聞く', merge: 'まとめる', keep: 'まとめない' }, v => { opts.merge = v; draw() }),
      checkRow('点種別印刷（中→小→大の順に1種類ずつ打つ。EBP と同じ）', opts.bySize, v => { opts.bySize = v; draw() }),
      selRow('縦横比の補正（EBP）', opts.aspect, { 100: '100%（エーデルと同じ。既定）', 50: '50%', 0: '0%（3行下げるだけ）', none: 'しない（図が縦に約5%縮む）' }, v => { opts.aspect = v; draw() }),
      network && found.length > 1 && selRow('送る ESA721', opts.netUrl, Object.fromEntries(found.map(r => [r.url, `${r.label}（${STATUS_JA[r.status] || r.status}）`])), v => { opts.netUrl = v; draw() }),
      network && textRow('点字プリントサーバのアドレス', opts.netUrl, v => { opts.netUrl = v }),
      network && h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn', onclick: () => findBridge(false) }, '自動で探す'),
        h('button', { type: 'button', class: 'btn', onclick: () => findBridge(true) }, 'つながるか確かめる')),
      network && netStatus,
      selRow('通信速度', String(opts.baudRate), Object.fromEntries(SERIAL_BAUDS.map(b => [String(b), `${b} bps${b === 9600 ? '（よく使う設定）' : b === 1200 ? '（出荷時の設定）' : ''}`])), v => { opts.baudRate = +v; draw() }),
      network
        ? selRow('フロー制御', opts.netFlow, NET_FLOWS, v => { opts.netFlow = v })
        : selRow('フロー制御', opts.flow, SERIAL_FLOWS, v => { opts.flow = v }),
      network
        ? h('p', { class: 'note' }, `LAN の点字プリントサーバ（ser2net と websockify）につないだ ESA721 に、WebSocket で送ります。点字プリントサーバで配信している tenzoo（例：http://${NET_HOST}:${NET_PORT}/）を開いて使います。「自動で探す」は、点字プリントサーバの一覧（${NET_LIST}）にある ESA721・このページを配信している点字プリントサーバ・${NET_HOST} を試します。アドレスは「ws://${NET_HOST}:${NET_PORT}/websockify」のような形です（ESA721 が何台もあるときは ?token=esa721-2 などが付きます）。通信速度は ser2net の設定（ESA721 のディップスイッチ）に合わせます。1 台の ESA721 に同時に送れるのは 1 人だけです。準備は、ヘルプの「LAN の点字プリントサーバで ESA721 に送る」。送っている間は、このタブを前に出したままにしてください。`)
        : h('p', { class: 'note' }, `データ 8 ビット・ストップ 1・パリティなし。${serialPort ? `前回選んだポート（${describePort(serialPort)}）に送れます。` : '「ポートを選んで送る」で、ESA721 をつないだシリアルポート（USB シリアル変換ケーブルなど）を選びます。'}送っている間は、このタブを前に出したままにしてください（後ろに回すと、送るのが遅くなります）。`))
  }
  draw()
  const r = await dialog('ESA721 に送る', body, sendActions())
  if (r !== 'same' && r !== 'pick' && r !== 'net') return
  const network = r === 'net'
  let url = ''
  if (network) {
    url = bridgeUrl(opts.netUrl, location.protocol) || ''
    if (!url) return toast('点字プリントサーバのアドレスを入れるか、「自動で探す」で探してください（例：ws://esa721.local:8080/websockify）。', 7000)
    const blocked = blockedReason(url, location.protocol)
    if (blocked) return toast(blocked, 9000)
    saveNetPrefs({ url, baudRate: opts.baudRate, flow: opts.netFlow, dest: 'network' })
  } else {
    saveSerialPrefs(opts)
    if (net.dest === 'network' || net.url) saveNetPrefs({ ...net, dest: 'serial' })
  }
  const ids = pickIds()
  let merge = opts.merge
  if (merge === 'ask') { merge = await askNearDots(ids, true, '送る'); if (!merge) return }
  let plan
  try { plan = serialParts(ids, merge !== 'keep', opts.bySize, opts.aspect === 'none' ? null : +opts.aspect) } catch (e) { return toast(e.message, 5000) }
  const prefs = network ? normalizeNetPrefs({ url, baudRate: opts.baudRate, flow: opts.netFlow }) : normalizeSerialPrefs(opts)
  if (prefs.flow === 'xonxoff' && plan.parts.some(p => flowBytesIn(p.bytes))) return toast('データに XON・XOFF と同じバイトがあるので、XON/XOFF では送れません。フロー制御を変えてください。', 7000)
  /** @type {(bytes: Uint8Array, o: any) => Promise<any>} */
  let transport
  if (network) {
    transport = (bytes, o) => sendToBridge(url, bytes, prefs, { ...o, pageProtocol: location.protocol })
  } else {
    let port = r === 'same' ? serialPort : null
    if (!port) {
      try { port = await navigator.serial.requestPort() } catch (e) {
        if (e && e.name === 'NotFoundError') return announce('ポートを選ばなかったので、送りませんでした。', true)
        return toast('ポートを選べませんでした：' + (e && e.message), 6000)
      }
      serialPort = port
    }
    transport = (bytes, o) => sendToPort(port, bytes, prefs, o)
  }
  serialSending = true
  try {
    let totalSeconds = 0
    for (const [i, part] of plan.parts.entries()) {
      if (i) {
        const go = await dialog('表を送りました', h('div', {}, h('p', {}, BACK_SIDE_MESSAGE)),
          [{ label: '中止', value: 'no' }, { label: BACK_SIDE_BUTTON, value: 'go', primary: true }])
        if (go !== 'go') return announce('表だけを送りました。裏は送っていません。', true)
      }
      const partStart = Date.now()
      const ok = await sendPart(transport, part, prefs, plan.parts.length > 1 ? `${part.name}（${i + 1}/${plan.parts.length}）` : '', !network)
      totalSeconds += (Date.now() - partStart) / 1000
      if (!ok) return
    }
    const bytes = plan.parts.reduce((n, p) => n + p.bytes.length, 0)
    announce(`ESA721 に送りました（${network ? '点字プリントサーバ、' : ''}${plan.paper}、${plan.pages} 枚${plan.parts.length > 1 ? '、表と裏' : ''}、点 ${plan.parts.reduce((n, p) => n + p.count, 0)} 個、${bytes} バイト、${formatSeconds(totalSeconds)}）。プリンタは受け取ったデータを打ち続けます。${plan.dropped ? `用紙の範囲外の点 ${plan.dropped} 個は送りませんでした。` : ''}`, true, 8000)
  } finally {
    serialSending = false
  }
}

/** 1 つのデータを送る（transport：シリアルポートかネットワーク）。送っている間は進み具合と「中止」を出す。送れたら true */
async function sendPart (transport, part, prefs, label, isSerial = true) {
  const ac = new AbortController()
  const bar = h('progress', { max: part.bytes.length, value: 0, 'aria-label': '送った量' })
  const text = h('p', { 'aria-live': 'polite' }, isSerial ? '送りはじめます…' : '点字プリントサーバにつないでいます…')
  const waitNote = h('p', { class: 'note' }, '')
  let done = false; let lastText = 0
  const closed = dialog(`ESA721 に送っています${label ? '：' + label : ''}`, h('div', {}, bar, text, waitNote), [{ label: '中止', value: 'stop' }])
  const myFinish = dlgFinish
  closed.then(() => { if (!done) ac.abort() }) // 中止・Escape・ほかのダイアログで閉じたら止める
  const closeMine = () => { if (dlgFinish === myFinish && $('#dlg').open) $('#dlg').close('done') }
  try {
    await transport(part.bytes, {
      signal: ac.signal,
      onProgress: p => {
        bar.value = p.sent
        const t = Date.now()
        if (p.paused) waitNote.textContent = 'プリンタが「待って」と伝えています（XOFF）。打ち終わるのを待っています。長く続くときは、紙・電源・オンラインの状態を確かめてください。'
        else if (waitNote.textContent) waitNote.textContent = ''
        if (t - lastText > 1000 || p.sent === p.total) { // 読み上げが多くなりすぎないよう、1 秒ごとに
          lastText = t
          const pct = p.total ? Math.floor(p.sent * 100 / p.total) : 100
          text.textContent = `${p.sent} / ${p.total} バイト（${pct}%）。残りの目安 ${formatSeconds(sendSeconds(p.total - p.sent, prefs.baudRate))}`
        }
      }
    })
    done = true
    closeMine()
    return true
  } catch (e) {
    done = true
    closeMine()
    if (e instanceof SendAborted) {
      dialog('送るのを中止しました', h('div', {}, h('p', {}, `${part.bytes.length} バイトのうち ${e.sent} バイトを送ったところで止めました。`),
        h('p', { class: 'note' }, 'プリンタは受け取ったところまで打ちます。すぐ止めるときは、プリンタの電源を切ります。送り直すときは、電源を入れ直し、紙をセットし直してから送ります。')))
    } else {
      if (isSerial) serialPort = null // 抜いた・ほかのソフトが使っているなど。次は選び直す
      toast('送れませんでした：' + (e && e.message), 8000)
    }
    return false
  }
}

let lastPrint = { which: 'all', side: 'overlay', dotScale: 1 }
/** 印刷（Ctrl+P）：ページ・面・点の大きさを選んで、ブラウザの印刷へ */
async function printDialog () {
  const pages = pagesOf(state.doc)
  const cur = state.viewPage || 1
  const ink = isInkDoc(state.doc)
  const duplex = isDuplex(state.doc) && !ink
  const opts = { ...lastPrint }
  const p = state.doc.page
  const body = h('div', {},
    pages.length > 1 ? segRow('ページ', opts.which, { all: `${PRINT_WHICH.all}（${pages.length} 枚）`, current: `${PRINT_WHICH.current}（${cur} 枚目）` }, v => { opts.which = v }) : null,
    duplex ? selRow('面（裏点使用モード）', opts.side, PRINT_SIDES, v => { opts.side = v }) : null,
    !ink ? rangeRow('点の大きさの倍率', opts.dotScale, v => { opts.dotScale = v }, { min: 0.5, max: 2, step: 0.05, unit: '倍' }) : null,
    h('p', { class: 'note' }, `見えているレイヤを、1 ページずつ 1 枚の紙に実寸（${p.width}×${p.height} mm）で印刷します。ブラウザの印刷の画面で、倍率を「100%」（実際のサイズ）に、余白を「なし」にしてください。点字プリンタ（ESA721 など）で打つときは、「書き出し」で .esa・.edl にするか、メニューの「ESA721 に送る…」で直接送ります。`))
  if (await dialog('印刷（実寸）', body, OK_CANCEL('印刷')) !== 'ok') return
  lastPrint = { ...opts }
  printDoc(opts)
}
function printDoc (opts = lastPrint) {
  const p = state.doc.page
  const ink = isInkDoc(state.doc)
  const duplex = isDuplex(state.doc) && !ink
  const nums = printPages(pagesOf(state.doc), state.viewPage || 1, opts.which)
  const svgs = nums.map(n => {
    if (ink) return inkToSVG(documentInk(state.doc, { page: n }), p)
    const ids = drawingLayers(state.doc).filter(l => l.visible && (l.page || 1) === n).map(l => l.id)
    const s = printSide(exportDots(ids, true), opts.side, duplex, p.width)
    return dotsToSVG(s.dots, p, { dotScale: opts.dotScale || 1, back: s.back })
  })
  const frame = h('iframe', { style: 'position:fixed;right:0;bottom:0;width:0;height:0;border:0', title: '印刷用' })
  document.body.append(frame)
  const d = frame.contentDocument
  d.open()
  d.write(printHTML(svgs, p, baseName()))
  d.close()
  announce(`印刷の画面を開きます（${printSummary(nums, p)}）。`)
  setTimeout(() => { frame.contentWindow.focus(); frame.contentWindow.print(); setTimeout(() => frame.remove(), 2000) }, 300)
}

async function newDoc () {
  if (state.dirty && !(await confirmDlg('保存していない変更があります。今の図を閉じて、新しい図を作りますか？'))) return
  const body = h('div', {})
  let paper = 'EB5'; let profile = 'esa721'; let title = ''
  body.append(
    textRow('題（あとで「図の情報」でも変えられます）', title, v => { title = v }),
    selRow('用紙', paper, paperChoices(), v => { paper = v }),
    selRow('出力先', profile, profileChoices(), v => { profile = v }),
    h('p', { class: 'note' }, '新しい図は、保存するまでどこにも残りません（題はファイルの名前ではありません）。保存は、ファイルメニューの「名前を付けて保存」（Ctrl+Shift+S）で、保存先（ファイル・このブラウザの図の一覧）を選んで行います。')
  )
  const r = await dialog('新規作成', body, [{ label: 'キャンセル', value: 'no' }, { label: '作成', value: 'ok', primary: true }])
  if (r !== 'ok') return
  const doc = newDocument(paper)
  doc.profile = inkProfileOf(paper) || profile // 立体コピー用紙は立体コピーの描画モード、サーモフォームの原型は原型モード
  if (title.trim()) doc.meta.title = title.trim()
  loadDocument(doc)
  updateChrome()
  fitPage()
  announce(`新しい図「${doc.meta.title || '無題'}」を作りました（${(PAPERS[paper] && PAPERS[paper].label) || paper}）。`)
}

// ---- 点図の約束（ガイド）：『まねて覚える点図入門』の決まりの要約と、tenzoo でのやり方
function guideDialog () {
  const t = roleTable(state.doc)
  const rule = (title, items, how) => h('section', { class: 'guide-sec' }, h('h3', {}, title), h('ul', {}, ...items.map(i => h('li', {}, i))), how && h('p', { class: 'note' }, 'tenzoo では：' + how))
  const body = h('div', { class: 'guide' },
    h('p', {}, '触って読む図（点図）を分かりやすくするための決まりを、『まねて覚える点図入門』（エーデルの入門書）から要約しました。本の図は使っていません。'),
    rule('4 つの約束', [
      '斜めから見た図（見取り図）にしない。上から見た図、正面から見た図などに分ける。',
      '容器などは断面図にする（中に入っているものが分かる）。',
      '動きや変化は、矢印と文字（点字）で表す。',
      '描ききれないことは凡例で。凡例は左上に。記号には点字の頭文字を使う（拗音は 2 マス：「病院」は「び」でなく「びょ」）。'
    ], '練習「容器は断面で・動きは矢印で」で試せます。記号は記号の道具、凡例はグラフの凡例や点字で。'),
    rule('線の使い分け（用途）', ROLE_IDS.map(id => `${t[id].label}：${roleSummary(t[id])}。${ROLES[id].note}。`),
      '図形のパネルの「用途」を選ぶと、点の大きさと間隔がこの値になります。値は「用途の表」で文書ごとに変えられます。'),
    rule('面（領域記号）', ['第1領域記号＝小点のベタ塗り（密）、第2＝小点のベタ塗り（フリーハンド）、第3＝小点の V 字千鳥（大点の縦縞・横縞・斜めも）、水＝小点の横点千鳥。ベタ塗りの粗と、縞模様の小は使わない。'], '面のパネルの「面の用途」（点の間隔は推定）。'),
    rule('斜めと曲線', ['斜めの線と円・曲線は、縦・横の線より 1 ドット詰めて打つ（同じ間隔だと、まばらに感じる）。'], '用途を選んだ線は自動で詰めます（詰めないこともできます）。'),
    rule('文字と線の間', ['点字と線の間は 16〜24 ドット（標準 22 ドット、約 7.6mm）。近すぎると読みにくく、離れすぎるとどの線の説明か分からない。', '図が 1 つなら、用紙の中央より少し左に置く。'],
      '点図の検査（I）が、16 ドットより近い所と、24 ドットより離れた所を知らせます。長さはドットでも表示・入力できます（22d）。'),
    rule('印', ['直角マーク：角から 20 ドットの所に、長さ 15 ドットの L 字（線の 5 ドット手前で止める）。', '地点記号：小点の小円。円の中心・強調する交点には 1 点の記号。'],
      '記号の道具の「直角マーク」「角度マーク」「地点（小点の小円）」。'),
    rule('グラフ', ['方眼は線でなく、目盛りの交点の小点（格子点方眼）。目盛り点は軸から 6 ドット、数字を書く側。', '縦軸の数字は 1 の位でそろえる。目盛りの幅は、点の間隔で割り切れる長さに。', '円グラフは 12 時から時計回り。区切り線は円周の 5 ドット手前まで。', '関数のグラフは、x 軸の右に「x」、y 軸の上に「y」、原点に「O」を 22 ドット離して。', '点字教科書では凹線方眼（裏から打つ線）も使う。読みやすさは格子点方眼と変わらない。'],
      'メニュー「グラフを作る」（棒・折れ線・散布図・円・関数）。方眼・補助線はグラフの種類ごとにおすすめを選び、散布図の格子点方眼のように分かりにくくなる組み合わせには注意を出します。凹線方眼も選べます。'),
    rule('形を整える', ['ガラス管などの直角の角は、角の点を消して弓線でつなぎ、丸くする。', '移動・複写では、対象の点種を「〜だけ」「〜を除いて」で絞る。'], '図形のパネルの「角を丸める」、選択の道具の「選ぶ対象」と「絞り方」。'),
    rule('近すぎる点', ['自動でまとめると必要な点まで消えることがあるので、なるべく手で消す。'], '点図の検査で 1 か所ずつ見て、片方の点を消せます。書き出しでは、まとめる前に聞きます。'),
    rule('補点・割り付け', ['移動・複写の目印、用紙の割り付け、グラフ線を引くための方眼、円の中心に補点（印刷しない点）を使う。'], 'メニューの「補点の方眼」「割り付け線」、円・正多角形の「中心に補点を置く」。'),
    rule('大きな図・2 枚の図', ['用紙の横置きや、2 枚に分ける（分図）。分けた紙には、つなぎ目の印と、つなぎ目の辺の折り線を付ける。', '1 つの図の情報を、2 枚の図に分けることもある（天球図の「南中高度」と「日の出・日の入り」など）。', '両面に点字を打つときは、両面タイプの定位置（1 行 39 ドット）。'], '用紙のパネルの「向き」と「点字の定位置」、メニューの「2 枚に分ける（分図）」、レイヤのパネルの「移す」「写す」。'),
    rule('Edman『Tactile Graphics』から（1992、主に立体コピー向け）', [
      '破線・点線は 13mm 以上ないと種類が分からない。凡例の線の見本は 13mm 以上、面の見本は 13×13mm 以上。',
      '面は 13mm より細いと分かりにくい（20mm ほどでたいてい分かる）。',
      '矢印は控えめに。矢じりは底が広く（先が直角）、塗った形が分かりやすい。矢じりと指す先の間は少しあける。',
      '大事な線と交わる線は、その手前で止める（1 段の高さの点図では特に）。',
      '横置きの図には、右上の角に、読む人のほうを指す読む向きの矢印を、いつも同じ形・同じ位置に。',
      '情報の多い図は、基本の形だけの図から始めて、段階を追って情報を足した図を続ける（どれも同じ大きさ・縮尺）。'
    ], '点図の検査（I）が、短い破線・点線、細い面、矢印の先を知らせます（グラフのウィザードのグラフは除く）。矢じりは図形のパネルの「矢じり」、大事な線と交わる線を止めるには大事な線の「周りの点を消す余白」、読む向きの矢印は「出力」タブ、段階を追う図は「レイヤ」タブの「このページを写して次の段階へ」。'),
    FULL && rule('立体コピー（カプセルペーパー）で作るとき（Edman『Tactile Graphics』）', [
      '実線と実面（塗りつぶし）が基本。線は太さを 25% 以上変えると触り分けられる。',
      '破線は 6〜9mm の線と、その半分ほどの間。二重線より 1 本の線がよく、二重線なら 5〜6.3mm の溝に。',
      '点線は点の間隔で見分ける。細い点線は引き出し線・情報の矢印など、補助の線に。',
      '模様の面は輪郭で囲み、内側に 3mm あける。面の中の記号・矢印の周りも 3mm。線・記号・模様の間は 3mm、6mm より近い平行な線は 1 本に感じる。',
      '記号は 1 辺 5.1mm 以上。似た記号は、形・大きさ・輪郭か塗りかのうち 2 つを変える。'
    ], '「出力」タブで立体コピー用紙（B5・B4・A4・A3）を選ぶと、点ではなく黒い線・面で描く立体コピーの描画モードになります。検査も立体コピーの目安で調べます。'),
    FULL && rule('サーモフォーム（真空成形）の原型を作るとき', [
      'Edman『Tactile Graphics』は、いろいろな材料を台紙に貼った原型（コラージュ）を、プラスチックのシートに真空成形する作り方を紹介している。立体コピーと違い、いくつもの高さと手触りを使える。',
      '線・面・記号の形の目安は立体コピーと同じ（線の太さの差 25%、模様の面の内側の余白 3mm、記号の 1 辺 5.1mm など）。',
      '高さでも見分けられる。面はいちばん低く、線はやや高く、点の記号はいちばん高く（本が引く James の基準：面 0.5〜1mm、線 1mm、記号 1.5mm、点字 0.5mm）。点字は、小さい記号と高さを変える。',
      '原型の厚さは 5mm まで。張り出し（アンダーカット）を作らない。厚い・詰まった台には、形のそばに細い空気穴を開ける。',
      '真空成形の原型では、点図・立体コピーのように交わる線の一方を切る必要はない（交わる所は高いほうの線が続く）。',
      'tenzoo の目安：高さの差は 0.5mm 以上、線の高さは幅の 2 倍まで、高い形の間のすき間は高さ以上。'
    ], '「出力」タブでサーモフォーム原型 Vaquform DT2（280×200 以下）を選ぶと、線・面・点に高さを付けるサーモフォームの原型モードになります。「書き出し」で 3D プリンタ用の STL にし、出力した原型を真空成形の機械にかけます。'),
    FULL && rule('3D プリントした物をそのまま触るとき', [
      '高さの付け方・線・面・記号の形の目安は、サーモフォームの原型と同じ（面はいちばん低く、線はやや高く、点の記号はいちばん高く。点字は小さい記号と高さを変える）。',
      '真空成形しないので、空気穴を開けず、原型の厚さ 5mm・細くて高い線・高い形の間のすき間は調べない。',
      'Round Table『Guidelines for Producing Accessible Graphics』（2022）：台は 0.8mm 以上。張り出しはサポートが要り、手ざわりが粗くなるので避ける。上を向いた面は平らにするとなめらか。',
      '手でじかに触るので、出力したら、角や縁にとがった所・糸を引いた所がないか確かめる。'
    ], '「出力」タブで「3D プリント触図（そのまま触る・400×400 以下）」を選ぶと、3D プリント触図モードになります。大きさは 3D プリンタのビルドプレートに合わせて小さくしてください。'))
  dialog('点図の約束（ガイド）', body, [{ label: '練習する…', value: 'practice' }, { label: '閉じる', value: 'close', primary: true }]).then(r => { if (r === 'practice') practiceDialog() })
}

// ---- まねて描く練習：見本を薄く出し、上から描いて、答え合わせで見本との差（点の位置・大きさ・足りない点・余分な点）を示す
async function practiceDialog () {
  const v = { id: (state.practice && state.practice.id) || EXERCISES[0].id, fresh: true }
  const body = h('div', {})
  const draw = () => {
    const ex = EXERCISES.find(e => e.id === v.id)
    setKids(body,
      selRow('練習', v.id, Object.fromEntries(EXERCISES.map(e => [e.id, e.title])), x => { v.id = x; draw() }),
      h('p', {}, ex.goal),
      h('ol', {}, ...ex.steps.map(s => h('li', {}, s))),
      checkRow('新しい図で始める（今の図は閉じる）', v.fresh, b => { v.fresh = b }),
      h('p', { class: 'note' }, '見本は薄い橙の点で出ます（印刷・書き出しはしません）。描き終えたら、図形のパネルの「答え合わせ」で比べます。見本は tenzoo のもので、本の図ではありません。'))
  }
  draw()
  if (await dialog('まねて描く練習', body, [{ label: 'キャンセル', value: 'no' }, { label: '始める', value: 'ok', primary: true }]) !== 'ok') return
  if (v.fresh) {
    if (state.dirty && !(await confirmDlg('保存していない変更があります。今の図を閉じて、練習を始めますか？'))) return
    const doc = newDocument('EB5'); doc.meta.title = '練習：' + EXERCISES.find(e => e.id === v.id).title
    loadDocument(doc); fitPage()
  }
  state.practice = { id: v.id, show: true, dots: exerciseDots(v.id) }
  setMarks([]); requestRender(); showTab('style'); renderStylePanel()
  announce(`練習「${EXERCISES.find(e => e.id === v.id).title}」を始めました。見本は薄い橙の点です。手順は図形のパネルにあります。`, true)
}
function practiceSection () {
  const p = state.practice
  const ex = EXERCISES.find(e => e.id === p.id)
  return sec(`練習：${ex.title}`,
    h('p', { class: 'note' }, ex.goal),
    h('details', {}, h('summary', {}, '手順'), h('ol', {}, ...ex.steps.map(s => h('li', {}, s)))),
    h('div', { class: 'btns' },
      h('button', { class: 'btn primary', onclick: () => practiceCheck() }, '答え合わせ'),
      h('button', { class: 'btn', onclick: () => { p.show = !p.show; requestRender(); renderStylePanel(); announce(p.show ? '見本を出しました。' : '見本を隠しました。') } }, p.show ? '見本を隠す' : '見本を出す'),
      h('button', { class: 'btn', onclick: () => practiceDialog() }, 'ほかの練習…'),
      h('button', { class: 'btn', onclick: () => { state.practice = null; setMarks([]); requestRender(); renderStylePanel(); announce('練習を終えました。') } }, '練習をやめる')))
}
async function practiceCheck () {
  const p = state.practice
  const drawn = documentDots(state.doc, { profileId: 'esa721', page: state.viewPage || 1 })
  const r = compareWithModel(p.dots, drawn)
  const advice = practiceAdvice(r)
  const name = { L: '大点', M: '中点', S: '小点' }
  const res = await dialog('答え合わせ', h('div', {},
    h('p', { role: 'status' }, `見本と合っている点：${r.matched} 個（見本 ${p.dots.length} 個、描いた図 ${drawn.length} 個）。一致 ${r.score} 点。`),
    h('ul', {},
      h('li', {}, `見本にあって、描いた図にない点：${r.missing.length} 個`),
      h('li', {}, `見本になく、描いた図にある点：${r.extra.length} 個`),
      h('li', {}, `位置は合っていて、大きさが違う点：${r.sizeDiff.length} 個`),
      r.matched > 0 && h('li', {}, `合っている点の位置のずれ：平均 ${r.meanError.toFixed(2)}mm`),
      h('li', {}, '点の大きさごと：' + ['L', 'M', 'S'].map(s => `${name[s]} 見本 ${r.bySize[s].model}・描いた図 ${r.bySize[s].drawn}`).join('、'))),
    advice.length ? h('div', {}, h('p', {}, 'ヒント：'), h('ul', {}, ...advice.map(a => h('li', {}, a)))) : null,
    h('p', { class: 'note' }, '「印を付ける」で、足りない点を赤、余分な点を青の輪で示します（Escape で消す）。点図は、少しずれても触って分かれば大丈夫です。')),
  [{ label: '閉じる', value: 'close' }, { label: '印を付ける', value: 'mark', primary: true }])
  if (res === 'mark') {
    setMarks([...r.missing.map(d => ({ x: d.x, y: d.y, kind: 'a' })), ...r.extra.map(d => ({ x: d.x, y: d.y, kind: 'b' })), ...r.sizeDiff.map(q => ({ x: q.d.x, y: q.d.y, kind: 'check' }))])
    announce(`足りない点 ${r.missing.length} 個を赤、余分な点 ${r.extra.length} 個を青、大きさの違う点 ${r.sizeDiff.length} 個を橙の輪で示しました。`, true)
  }
}

function helpDialog () {
  const rows = SHORTCUTS
  dialog('使い方', h('div', { class: 'help' },
    h('p', {}, '点図は「図形（ベクトル）」として描き、書き出すときに点にします。点の間隔や面の表現は、あとからいつでも変えられます。'),
    h('p', {}, 'スマートフォン・タブレットでは、2本指で拡大縮小・移動できます。右上のパネルボタンで設定パネルを開きます。'),
    h('h3', {}, 'スクリーンリーダでの使い方'),
    h('p', {}, '用紙（描画領域）にフォーカスを移し、矢印キーでカーソルを動かして Enter で点・頂点を置くと、マウスなしで点・直線・折れ線・円弧・四角・円・範囲の塗り・点字・消去ができます。カーソルの座標とそこにある図形は自動で読み上げます。'),
    h('p', {}, '「N」で座標を数値で指定して図形を追加できます。設定パネルの「一覧」タブで、すべての図形を確認・選択し（画面には点にした絵、スクリーンリーダにはことばの説明）、「図形」タブで位置・大きさ・点の間隔・面の表現を数値で変更できます。' + (FULL ? 'フリーハンド（手描き）もキーボードで描けます：h j k l y u b n（テンキー・矢印も）で動かし、i で描き始め、Esc で描き終えます。p で位置、s で 1 回に動く長さ（既定 1 mm）を変えます。' : 'フリーハンドなど一部の道具はマウス・タッチ専用です。')),
    h('table', {}, ...rows.map(([k, v]) => h('tr', {}, h('td', {}, h('kbd', {}, k)), h('td', {}, v))))
  ))
}
function aboutDialog () {
  dialog('tenzoo について', h('div', {},
    h('p', {}, 'tenzoo は、ブラウザだけで動く点図（触図）エディタです。インストール不要で、データはこの端末の中だけで処理されます（サーバーには送られません）。'),
    h('p', {}, 'エーデル形式（.edl）の読み書き、レイヤ、ベクトル図形、19 種類の面の表現、画像の下絵・自動点図化、SVG 取り込み、PDF・SVG・PNG への書き出しに対応しています。'),
    h('p', { class: 'note' }, 'エーデルの形式（.edl・.ezi・.sebk）は公開仕様がないため、利用者による実物ファイルと ESA721 の説明書の解析、および tenji-editor［MIT License］の解析に基づいています。エーデルは藤野稔寛氏によるソフトウェアです。tenzoo はエーデルの作者とは関係のない独立したソフトウェアです。'),
    h('p', { class: 'note' }, `tenzoo ${APP_VERSION} / MIT License`)
  ))
}

// ================= 全体の更新・初期化 =================
function showTab (name, open = true) {
  $$('.tabs [role="tab"]').forEach(b => { b.setAttribute('aria-selected', String(b.dataset.tab === name)); b.tabIndex = b.dataset.tab === name ? 0 : -1 })
  $$('.tab-body').forEach(b => { b.hidden = b.id !== 'tab-' + name })
  if (open && $('.workspace').classList.contains('panel-hidden')) { $('.workspace').classList.remove('panel-hidden'); setTimeout(resize, 0) }
  renderPanels()
}
function currentTab () { return $('.tabs [aria-selected="true"]').dataset.tab }
function renderPanels () {
  const t = currentTab()
  if (t === 'style') renderStylePanel()
  else if (t === 'list') renderListPanel()
  else if (t === 'parts') renderPartsPanel()
  else if (t === 'layers') renderLayersPanel()
  else if (t === 'underlay') renderUnderlayPanel()
  else renderPagePanel()
}

function setTool (t, { quiet = false } = {}) {
  if (isDrawingPoly()) finishPoly(false)
  if (isKeyboardPenDown()) freePenUp() // キーボードで描いている手描きの線は、描き終えてから道具を変える
  cancelTool()
  state.tool = t
  $$('#toolbar [data-tool]').forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.tool === t)); b.tabIndex = b.dataset.tool === t ? 0 : -1 })
  canvas.style.cursor = t === 'pan' ? 'grab' : t === 'select' ? 'default' : 'crosshair'
  hint(TOOL_HINTS[t])
  if (!quiet) announce(`道具：${TOOL_NAMES[t] || t}。${TOOL_HINTS[t] || ''}`)
  scheduleAutosave(1500)
  if (t !== 'select') { state.selection.clear() }
  if (currentTab() === 'style') renderStylePanel()
  requestRender()
}

function updateChrome () {
  $('#btn-undo').disabled = !canUndo()
  $('#btn-redo').disabled = !canRedo()
  $('#btn-zoom-fit').textContent = Math.round(state.view.zoom / (96 / 25.4) * 100) + '%'
  $('#doc-title').textContent = state.doc.meta.title || '無題'
  $('#doc-file').textContent = fileLabel(currentFile, state.dirty)
  document.title = windowTitle(state.doc.meta.title, currentFile, state.dirty)
  updateMarksChip()
}

on((what) => {
  if (what && what.toast) { toast(what.toast); return }
  if (what === 'view') { updateChrome(); scheduleAutosave(1500); return }
  if (what !== 'transient') { // 出しているページと作業中のレイヤを合わせる（元に戻す・レイヤを消したあとなども）
    const f = pageFocus(state.doc, state.viewPage || 1)
    state.viewPage = f.viewPage; state.doc.activeLayer = f.activeLayer
  }
  bumpVersion()
  updateChrome()
  status()
  if (what === 'transient') return
  renderPanels()
  scheduleAutosave()
})

// ---- 自動保存（この端末のブラウザ内）
let autosaveTimer
// 編集の状態（図・変更履歴・表示・道具）をこのブラウザに自動で保存する。開き直したときに戻す
let autosavePending = false; let autosaveOk = true; let autosaveChain = Promise.resolve()
function scheduleAutosave (delay = 800) {
  clearTimeout(autosaveTimer)
  autosavePending = true
  autosaveTimer = setTimeout(autosaveNow, delay)
}
function autosaveNow () {
  clearTimeout(autosaveTimer)
  autosavePending = false
  const p = currentProject()
  p.dirty = state.dirty
  const file = currentFile
  autosaveChain = autosaveChain.then(async () => {
    autosaveOk = await storage.put('autosave', p)
    await storage.put('autosave-file', file) // 上書き保存の先（開き直しても続けて上書き保存できる）
  }).catch(() => { autosaveOk = false })
  return autosaveChain
}
function savePrefs () {
  try {
    localStorage.setItem('tenzoo:prefs', JSON.stringify({ showGrid: state.showGrid, snapGrid: state.snapGrid, showCells: state.showCells, snapCells: state.snapCells, showReading: state.showReading, showAux: state.showAux, snapDots: state.snapDots, snapLength: state.snapLength, unit: state.unit, auxCenter: state.auxCenter, showCenter: state.showCenter, showRuler: state.showRuler, showGuides: state.showGuides, snapGuides: state.snapGuides, lockGuides: state.lockGuides, showPrintArea: state.showPrintArea, gridSize: state.gridSize, theme: document.documentElement.dataset.theme || 'auto', design: document.documentElement.dataset.design || 'fancy', panel: window.matchMedia('(max-width: 720px)').matches ? undefined : !$('.workspace').classList.contains('panel-hidden') }))
  } catch (e) { }
}
function loadPrefs () {
  try {
    const p = JSON.parse(localStorage.getItem('tenzoo:prefs') || '{}')
    if (p.showGrid != null) state.showGrid = p.showGrid
    if (p.snapGrid != null) state.snapGrid = p.snapGrid
    if (p.gridSize) state.gridSize = p.gridSize
    for (const k of ['showCells', 'snapCells', 'showReading', 'showAux', 'snapDots', 'snapLength', 'unit', 'auxCenter', 'showCenter', 'showRuler', 'showGuides', 'snapGuides', 'lockGuides', 'showPrintArea']) if (p[k] != null) state[k] = p[k]
    if (p.theme && p.theme !== 'auto') document.documentElement.dataset.theme = p.theme
    if (p.design) setDesign(p.design)
    // スマートフォンでは、はじめはパネルを閉じておく（図が見えるように）
    if (p.panel === false || (p.panel == null && window.matchMedia('(max-width: 720px)').matches)) $('.workspace').classList.add('panel-hidden')
  } catch (e) { }
}

// ---- キー操作
// 用紙（キャンバス）にフォーカスがあるとき：矢印でカーソル、Enter・Space で道具を使う
function cursorMoved (c, lead = '') {
  clearTimeout(cursorSayTimer)
  if (lead) cursorLead.push(lead)
  cursorSayTimer = setTimeout(() => {
    const info = cursorInfo()
    const head = cursorLead.length ? cursorLead.join('。') + '。' : ''
    cursorLead = []
    say(`${head}x ${+c[0].toFixed(1)}、y ${+c[1].toFixed(1)}${info ? '、' + info : ''}`)
  }, 220)
}
function whereAmI () {
  const c = state.cursor
  const sel = selectedObjects()
  const parts = [`道具：${TOOL_NAMES[state.tool]}`, `作業中のレイヤ：${activeLayer(state.doc).name}`]
  if (c) parts.push(`カーソル x ${+c[0].toFixed(1)}、y ${+c[1].toFixed(1)}${cursorInfo() ? '、' + cursorInfo() : ''}`)
  else parts.push('カーソルは出ていません（用紙で矢印キーを押すと出ます）')
  if (sel.length === 1) parts.push(`選択中：${describeObject(sel[0], state.doc)}`)
  else if (sel.length) parts.push(`選択中の図形 ${sel.length} 個`)
  announce(parts.join('。') + '。')
}

// Ctrl+V：ブラウザの paste のできごとでクリップボードを読む（許可を尋ねずに、ほかのタブの tenzoo の図形・画像を受け取れる）。
// paste が来ないとき（フォーカスの位置などで）は、少し待ってこのタブでコピーしたものを貼る
let pasteWait = null
function keyPaste (inPlace) {
  clearTimeout(pasteWait)
  pasteWait = setTimeout(() => { pasteWait = null; editPaste(inPlace) }, 100)
  keyPasteInPlace = inPlace
}
let keyPasteInPlace = false
// Ctrl+[・Ctrl+] の角かっこ。文字（e.key）で見る（日本語配列では [ のキーの e.code が BracketRight なので、e.code は文字が取れないときだけ）
const bracketOf = e => ({ '[': '[', '{': '[', '「': '[', ']': ']', '}': ']', '」': ']' })[e.key] || (e.key.length === 1 ? null : ({ BracketLeft: '[', BracketRight: ']' })[e.code] || null)
const isEditable = el => !!el && (['input', 'textarea', 'select'].includes((el.tagName || '').toLowerCase()) || el.isContentEditable)
function onPaste (e) {
  if (isEditable(e.target) || $('#dlg').open) return
  const inPlace = pasteWait ? keyPasteInPlace : false
  clearTimeout(pasteWait); pasteWait = null
  const dt = e.clipboardData
  const text = dt ? dt.getData('text/plain') : ''
  const image = dt && [...(dt.files || [])].find(f => f.type.startsWith('image/'))
  e.preventDefault()
  if (text && parseClipboard(text)) { useClipText(text); editPaste(inPlace); return }
  if (image) { importImage(image); return } // 画像：下絵として取り込む（SVG は図形か下絵かを選ぶ）
  editPaste(inPlace)
}

function onKey (e) {
  const tag = (e.target.tagName || '').toLowerCase()
  if (['input', 'textarea', 'select'].includes(tag) || $('#dlg').open) return
  const k = e.key; const ctrl = e.ctrlKey || e.metaKey
  if (k === 'F1' && !ctrl && !e.altKey) { e.preventDefault(); commandSearchDialog(); return } // ブラウザのヘルプより先に
  if (k === '?' && !ctrl && !e.altKey) { e.preventDefault(); shortcutsDialog(); return }
  const onCanvas = document.activeElement === canvas
  // 手描きの道具のキーボードの手描き（NetHack の 8 方向、i で描き始め、Esc で描き終える。kbdraw.js・tools.js）。
  // 道具のショートカット（h・j・k・l・y・u・b・n・i・p）より先に見る。FULL のときだけ（持ち主が明示的に決めるまで）
  if (FULL && onCanvas && state.tool === 'freehand' && !ctrl && !e.altKey) {
    const d = dirOfKey(e)
    if (d) { e.preventDefault(); freeMove(d, e.shiftKey ? 5 : 1); return }
    const lk = k.toLowerCase()
    if (lk === 'i' && !e.shiftKey) { e.preventDefault(); freePenDown(); return }
    if (k === 'Escape' && isKeyboardPenDown()) { e.preventDefault(); freePenUp(); return }
    if (lk === 'p' && !e.shiftKey) { e.preventDefault(); freeSay(); return }
    if (lk === 's') { e.preventDefault(); freeStep(e.shiftKey ? -1 : 1); return }
    if (k === 'Backspace' && isKeyboardPenDown()) { e.preventDefault(); freeBack(); return }
  }
  // 用紙の上でのキーボード描画
  if (onCanvas && (!e.altKey || (k === 'Enter' && !ctrl))) {
    const kb = state.cursor || hasKeyboardDraft()
    if (!e.altKey && k.startsWith('Arrow') && !(state.tool === 'select' && state.selection.size && !state.cursor)) {
      e.preventDefault(); keyboardCursor(k, { shift: e.shiftKey, ctrl }); return
    }
    if (k === 'Enter') {
      e.preventDefault()
      if (!kb && isDrawingPoly()) { finishPoly(state.tool === 'fillpoly'); return } // マウスで描いた折れ線を終える
      keyboardAction(ctrl ? 'close' : e.shiftKey ? 'finish' : 'put', { single: e.altKey }); return
    }
    if (!e.altKey && k === ' ' && (kb || state.tool === 'dot')) { e.preventDefault(); keyboardAction('put'); return }
    if (!e.altKey && k === 'Backspace' && (state.tool === 'dot' || hasKeyboardDraft())) { e.preventDefault(); keyboardAction('back'); return }
  }
  if (ctrl) {
    const lk = k.toLowerCase()
    if (lk === 'z' && !e.shiftKey) { e.preventDefault(); doUndo() } else if (lk === 'y' || (lk === 'z' && e.shiftKey)) { e.preventDefault(); doRedo() } else if (lk === 'c') { editCopy() } else if (lk === 'x') { editCut() } else if (lk === 'v') { keyPaste(e.shiftKey) } else if (lk === 'd') { e.preventDefault(); editDuplicate() } else if (lk === 'a') { e.preventDefault(); editSelectAll() } else if (lk === 'i') { e.preventDefault(); editSelectInverse() } else if (bracketOf(e) === ']') { e.preventDefault(); editOrder(e.shiftKey ? 'front' : 'forward') } else if (bracketOf(e) === '[') { e.preventDefault(); editOrder(e.shiftKey ? 'back' : 'backward') } else if (lk === 'g') { e.preventDefault(); if (e.shiftKey) ungroupSelection(); else if (hasSel()) createGroupDialog(); else announce('グループにする図形を選んでください。') } else if (k === "'") { e.preventDefault(); toggleView('showGrid') } else if (k === ';') { e.preventDefault(); toggleView('showGuides') } else if (lk === 's') { e.preventDefault(); e.shiftKey ? saveAs() : saveOverwrite() } else if (lk === 'o') { e.preventDefault(); openDialog() } else if (lk === 'e') { e.preventDefault(); exportDialog() } else if (lk === 'p') { e.preventDefault(); printDialog() }
    return
  }
  const isControl = e.target && e.target.closest && e.target.closest('button, summary, a[href], [role="button"], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="tab"]')
  if (k === ' ' && state.tool !== 'dot' && !isControl) { if (!e.repeat) setSpace(true); e.preventDefault(); return }
  if (k === 'Escape') {
    if (isDrawingPoly() || hasKeyboardDraft()) { cancelTool(); announce('描きかけを取り消しました。') } else if (state.selection.size) { state.selection.clear(); notify('selection'); announce('選択を解除しました。') } else if (state.marks && state.marks.length) { setMarks([]); announce('印を消しました。') }
    return
  }
  if (k === 'Enter' && isDrawingPoly()) { finishPoly(state.tool === 'fillpoly'); return }
  if ((k === 'Delete' || k === 'Backspace') && state.selection.size) { e.preventDefault(); editDelete(); return }
  if (e.altKey && k.startsWith('Arrow')) { e.preventDefault(); panView(k, e.shiftKey); return }
  if (k.startsWith('Arrow') && state.selection.size) {
    e.preventDefault()
    if (selectionLocked()) return
    const s = e.shiftKey ? 5 : 0.5
    const d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[k]
    transformSelection([1, 0, 0, 1, d[0], d[1]])
    commit()
    const b = selectionBox()
    if (b) say(`左 ${+b.minX.toFixed(1)}、上 ${+b.minY.toFixed(1)}`)
    return
  }
  if (k === '+' || k === '=') { viewZoomBy(1.25); return }
  if (k === '-') { viewZoomBy(1 / 1.25); return }
  if (k === '0') { viewFitPage(); return }
  if (k === '1') { viewActual(); return }
  if (k === '2') { viewFitSelection(); return }
  if (k === '3') { viewFitDrawing(); return }
  if (k === 'PageUp' || k === 'PageDown') { e.preventDefault(); viewPageStep(k === 'PageUp' ? -1 : 1); return }
  if (e.altKey) return
  const lk = k.toLowerCase()
  if (!e.shiftKey && lk === 'w') { whereAmI(); return }
  if (!e.shiftKey && lk === 'q') { announce(docSummary()); return }
  if (!e.shiftKey && lk === 'n') { addByNumbersDialog(); return }
  if (!e.shiftKey && lk === 'j') { e.preventDefault(); scriptDialog(); return } // preventDefault：押した「j」が入力欄に入らないように
  if (!e.shiftKey && lk === 'm') { moveCursorDialog(); return }
  if (!e.shiftKey && lk === 'i') { checkDialog(); return }
  if (!e.shiftKey && lk === 'u') { toggleUnderlays(); return }
  if (!e.shiftKey && lk === 'd') { setDisplay(nextDisplay(state.display || 'dots')); return }
  const map = e.shiftKey
    ? { R: 'fillrect', E: 'fillellipse', F: 'filllasso', Y: 'fillpoly' }
    : { v: 'select', p: 'dot', l: 'line', y: 'polyline', c: 'curve', a: 'arc', f: 'freehand', r: 'rect', e: 'ellipse', g: 'bucket', b: 'braille', k: 'marker', o: 'polygon', t: 'table', x: 'eraser', h: 'pan' }
  const t = map[e.shiftKey ? k.toUpperCase() : lk]
  if (t) setTool(t)
}
// ---- 表示（メニューの「表示」とショートカット）。計算は viewcalc.js
function viewDone (msg) { updateChrome(); notify('view'); if (msg) announce(msg) }
function viewZoomBy (f) { zoomTo(state.view.zoom * f); viewDone() }
function viewFitPage () { fitPage(); viewDone(`用紙全体を表示しました（${zoomPercent(state.view.zoom)}%）。`) }
function viewActual () { zoomTo(REAL_ZOOM); viewDone('実寸（100%）で表示しました。画面の 96 ピクセルを 1 インチとした大きさで、実際の大きさは画面によって違います。') }
function applyFit (box) {
  const [W, H] = viewSize()
  Object.assign(state.view, fitBox(box, W, H, { margin: state.showRuler ? 40 : 24 }))
  requestRender()
}
function viewFitSelection () {
  const b = selectionBox()
  if (!b) { announce('図形を選んでいません。選んだ図形に合わせて表示するには、先に図形を選んでください。'); return }
  applyFit(b); viewDone(`選んだ図形に合わせて表示しました（${zoomPercent(state.view.zoom)}%）。`)
}
function viewFitDrawing () {
  const b = dotsBox(currentDots())
  if (!b) { viewFitPage(); return }
  applyFit(b); viewDone(`描いた図全体に合わせて表示しました（${zoomPercent(state.view.zoom)}%）。`)
}
async function zoomDialog () {
  let v = zoomPercent(state.view.zoom)
  const body = h('div', {}, numRow('倍率', v, n => { v = n }, { min: zoomPercent(0.5), max: zoomPercent(60), step: 10, unit: '%' }),
    h('p', { class: 'note' }, '100% は実寸です（画面の 96 ピクセルを 1 インチとした大きさ。実際の大きさは画面によって違います）。'))
  if (await dialog('倍率を指定', body, [{ label: 'キャンセル', value: 'no' }, { label: 'OK', value: 'ok', primary: true }]) !== 'ok') return
  zoomTo(zoomOfPercent(v)); viewDone(`${zoomPercent(state.view.zoom)}% で表示しました。`)
}
function setDisplay (mode) {
  if (!DISPLAY_MODES[mode]) return
  state.display = mode
  $('#sel-display').value = mode
  requestRender()
  announce(`表示のしかた：${DISPLAY_MODES[mode]}。`)
}
// 表示の切り替え（画面だけ。図には関係しない）。出力タブの同じ設定と同じもの
const VIEW_TOGGLES = {
  showGrid: '方眼', showCenter: '中心線', showCells: '点字のマス目と番号', showReading: '点字の読み（墨字）', showAux: '補点', showRuler: '定規',
  showGuides: 'ガイド', showPrintArea: '点を打てる範囲'
}
// 既定で表示しているもの（false でないとき表示）
const DEFAULT_ON = new Set(['showAux', 'showGuides', 'showPrintArea'])
const isOn = k => DEFAULT_ON.has(k) ? state[k] !== false : !!state[k]
function toggleView (k) {
  const on = !isOn(k)
  state[k] = on
  if (k === 'showAux') bumpVersion(); else requestRender()
  savePrefs()
  if (currentTab() === 'page') renderPagePanel()
  announce(`${VIEW_TOGGLES[k]}を${on ? '表示しました' : '隠しました'}。`)
}
// 吸着などの切り替え（描くときの動き。出力タブの同じ設定と同じもの）
const SNAP_TOGGLES = {
  snapGrid: '方眼に吸着', snapGuides: 'ガイドに吸着', snapDots: 'すでにある点に吸着', snapCells: '点字をマス目に合わせる', snapLength: '長さを 1 ドットごとにそろえる', lockGuides: 'ガイドのロック'
}
function toggleSnap (k) {
  const on = k === 'snapGuides' ? state.snapGuides === false : !state[k]
  state[k] = on
  savePrefs(); requestRender()
  if (currentTab() === 'page') renderPagePanel()
  announce(`${SNAP_TOGGLES[k]}を${on ? '入れました' : '切りました'}。`)
}
// ---- ガイド（定規から引き出すほか、ここで数値で置く。画面だけで、図・印刷には入らない）
function setGuides (gs, msg) {
  state.guides = sortGuides(gs)
  if (state.guides.length && state.showGuides === false) state.showGuides = true
  notify('view'); requestRender()
  if (msg) announce(msg)
}
async function guidesDialog () {
  const v = { axis: 'x', at: +(state.doc.page.width / 2).toFixed(1) }
  const body = h('div', {})
  const draw = () => {
    const gs = state.guides || []
    setKids(body,
      h('p', { class: 'note' }, 'ガイドは、描くときに吸着する目安の線です（画面だけ。印刷・書き出しには入りません）。定規を表示して、上か左の定規から用紙へドラッグしても置けます。選択の道具で図形のない所のガイドをつかむと動かせ、定規へ戻すと消えます。プロジェクト（.tenzooproj）には保存されます。'),
      gs.length
        ? h('ul', { class: 'obj-list', 'aria-label': `ガイド（${gs.length} 本）` }, ...gs.map((g, i) => {
          const row = numRow(g.axis === 'x' ? `縦のガイド ${i + 1}（左から x）` : `横のガイド ${i + 1}（上から y）`, g.at, n => { const next = gs.filter((_, j) => j !== i); setGuides(addGuide(next, g.axis, n)); draw() }, { min: -1000, max: 2000 })
          return h('li', { class: 'guide-row' }, row, h('button', { class: 'btn danger', type: 'button', 'aria-label': `${describeGuide(g)}を消す`, onclick: () => { setGuides(gs.filter((_, j) => j !== i), `${describeGuide(g)}を消しました。`); draw() } }, '消す'))
        }))
        : h('p', {}, 'ガイドはまだありません。'),
      h('div', { class: 'sec' }, h('h2', {}, 'ガイドを加える'),
        segRow('向き', v.axis, { x: '縦の線（左からの位置 x）', y: '横の線（上からの位置 y）' }, a => { v.axis = a; v.at = +((a === 'x' ? state.doc.page.width : state.doc.page.height) / 2).toFixed(1); draw() }),
        numRow('位置', v.at, n => { v.at = n }, { min: -1000, max: 2000 }),
        h('div', { class: 'btns' },
          h('button', { class: 'btn primary', type: 'button', onclick: () => { setGuides(addGuide(state.guides || [], v.axis, v.at), `${describeGuide(v)}を置きました。`); draw() } }, '加える'),
          h('button', { class: 'btn', type: 'button', onclick: () => { const W0 = state.doc.page.width; const H0 = state.doc.page.height; setGuides(addGuide(addGuide(state.guides || [], 'x', +(W0 / 2).toFixed(2)), 'y', +(H0 / 2).toFixed(2)), '用紙の中央に、縦と横のガイドを置きました。'); draw() } }, '用紙の中央に縦と横'),
          h('button', { class: 'btn', type: 'button', disabled: !hasSel(), onclick: () => { const b = selectionBox(); let gs = state.guides || []; for (const x of [b.minX, b.maxX]) gs = addGuide(gs, 'x', +x.toFixed(2)); for (const y of [b.minY, b.maxY]) gs = addGuide(gs, 'y', +y.toFixed(2)); setGuides(gs, '選んだ図形の外枠に、ガイドを 4 本置きました。'); draw() } }, '選んだ図形の外枠に'),
          gs.length && h('button', { class: 'btn danger', type: 'button', onclick: () => { setGuides([], 'ガイドをすべて消しました。'); draw() } }, 'すべて消す'))))
  }
  draw()
  await dialog('ガイド', body, [{ label: '閉じる', value: 'close' }])
}
/** Alt+矢印：表示を動かす（画面の 1/8。Shift で 1/2） */
function panView (key, big) {
  const [W, H] = viewSize()
  const [dx, dy] = panStep(key, W, H, big)
  state.view.panX += dx; state.view.panY += dy
  requestRender(); notify('view')
  say({ ArrowLeft: '左へ', ArrowRight: '右へ', ArrowUp: '上へ', ArrowDown: '下へ' }[key] + '表示を動かしました。')
}
const panelShown = () => !$('.workspace').classList.contains('panel-hidden')
function togglePanel () {
  $('.workspace').classList.toggle('panel-hidden'); savePrefs(); setTimeout(resize, 0)
  announce(panelShown() ? '設定パネルを表示しました。' : '設定パネルを隠しました。')
}
const fullscreenOk = () => typeof document !== 'undefined' && !!document.fullscreenEnabled
async function toggleFullscreen () {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch (e) { toast('全画面にできませんでした：' + e.message); return }
  setTimeout(resize, 50)
}
function viewPageStep (dir) {
  const pages = pagesOf(state.doc).filter(n => drawingLayers(state.doc).some(l => (l.page || 1) === n))
  if (pages.length < 2) { announce('ページは 1 枚だけです。'); return }
  const n = adjacentPage(pages, state.viewPage || 1, dir)
  if (n == null) { announce(dir < 0 ? 'いちばん前のページです。' : 'いちばん後ろのページです。'); return }
  setViewPage(n)
}
const THEMES = { auto: '端末の設定に合わせる', light: 'ライト', dark: 'ダーク' }
function setThemeMode (v) {
  if (v === 'auto') document.documentElement.removeAttribute('data-theme')
  else document.documentElement.dataset.theme = v
  savePrefs(); requestRender()
  if (currentTab() === 'page') renderPagePanel()
  announce(`配色を「${THEMES[v]}」にしました。`)
}
/** 表示のメニューの、チェック（aria-checked）と、使えるかどうか */
function updateViewMenu () {
  const pages = pagesOf(state.doc)
  const vp = state.viewPage || 1
  const hasUnderlay = state.doc.layers.some(l => l.role === 'underlay' && (l.images || []).length)
  const checked = {
    'view-ruler': !!state.showRuler, 'view-grid': !!state.showGrid, 'view-center': !!state.showCenter, 'view-cells': !!state.showCells,
    'view-reading': !!state.showReading, 'view-aux': state.showAux !== false,
    'view-underlay': state.doc.layers.some(l => l.role === 'underlay' && l.visible && (l.images || []).length),
    'view-panel': panelShown(), 'view-fullscreen': !!document.fullscreenElement,
    'view-guides': state.showGuides !== false, 'view-print-area': state.showPrintArea !== false,
    'snap-grid': !!state.snapGrid, 'snap-guides': state.snapGuides !== false, 'snap-dots': !!state.snapDots, 'snap-cells': !!state.snapCells, 'snap-length': !!state.snapLength, 'lock-guides': !!state.lockGuides
  }
  for (const m of Object.keys(DISPLAY_MODES)) checked['display-' + m] = (state.display || 'dots') === m
  for (const t of Object.keys(THEMES)) checked['theme-' + t] = (document.documentElement.dataset.theme || 'auto') === t
  const vpg = state.viewPage || 1
  checked['insert-reading-arrow'] = state.doc.layers.some(l => (l.page || 1) === vpg && l.objects.some(o => o.tag === 'readingArrow'))
  const can = { 'insert-reading-arrow': isLandscape(state.doc.page), 'view-fit-selection': hasSel(), 'page-prev': pages.length > 1 && vp > pages[0], 'page-next': pages.length > 1 && vp < pages[pages.length - 1], 'view-underlay': hasUnderlay }
  for (const b of $$('#menu [data-cmd]')) {
    const c = b.dataset.cmd
    if (c in checked) b.setAttribute('aria-checked', String(checked[c]))
    if (c in can) { if (can[c]) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true') }
  }
}

// ---- 編集（メニューの「編集」とショートカット）
// コピーした図形は、ブラウザのクリップボードにも文字（JSON）で書き、ほかのタブ・ウィンドウの tenzoo に貼り付けられるようにする
let lastClipText = null // 自分で書いた文字（同じなら、続けて貼るたびにずらす中のクリップボードを使う）
function toSystemClipboard () {
  try {
    const t = clipboardText(clipboardObjects(), state.doc.page)
    lastClipText = t
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).catch(() => {})
  } catch (e) { /* 書けなくても、このタブの中では貼り付けられる */ }
}
/** クリップボードの文字が、ほかのタブ・ウィンドウの tenzoo の図形なら、貼り付けるものにする */
function useClipText (text) {
  if (!text || text === lastClipText) return false
  const objs = parseClipboard(text)
  if (!objs) return false
  setClipboard(objs); lastClipText = text
  return true
}
const hasSel = () => state.selection.size > 0
function editCopy () {
  const n = copySelection()
  if (!n) { announce('コピーする図形を選んでください。'); return }
  toSystemClipboard()
  announce(`${n} 個コピーしました。`)
}
function editCut () {
  const n = cutSelection()
  if (!n) { announce(hasSel() ? 'ロックしたレイヤの図形は切り取れません。' : '切り取る図形を選んでください。'); return }
  toSystemClipboard()
  announce(`${n} 個切り取りました。`)
}
function editPaste (inPlace = false) {
  if (!hasClipboard()) { announce('貼り付ける図形がありません（図形を選んでコピーしてください）。'); return }
  const n = inPlace ? pasteInPlace() : paste()
  if (n) announce(`${n} 個${inPlace ? '同じ位置に' : ''}貼り付けました。`)
}
/** メニューからの貼り付け：ブラウザのクリップボードを読めれば読む（ブラウザが許可を尋ねることがある） */
async function editPasteFromMenu (inPlace) {
  try { if (navigator.clipboard && navigator.clipboard.readText) useClipText(await navigator.clipboard.readText()) } catch (e) { /* 読めなければ、このタブでコピーしたもの */ }
  editPaste(inPlace)
}
function editDuplicate () {
  const n = duplicateSelection()
  announce(n ? `${n} 個複製しました。` : '複製する図形を選んでください。')
}
function editDelete () {
  const n = state.selection.size
  if (!n) { announce('削除する図形を選んでください。'); return }
  deleteSelection()
  announce(`${n} 個削除しました。`)
}
function editSelectAll () { setTool('select'); selectAll(); announce(`作業中のレイヤの図形 ${state.selection.size} 個を選択しました。`) }
function editSelectNone () { const n = selectNone(); announce(n ? '選択を解除しました。' : '選んでいる図形はありません。') }
function editSelectInverse () { setTool('select'); const n = selectInverse(); announce(`選択を反転しました（${n} 個を選択）。`) }
// 選んだ図形がすべてロックしたレイヤにあるときは、知らせて true を返す（動かす・並べ替えるなどの前に。変わらないのに「動かしました」と言わないように）
function selectionLocked () {
  const sel = selectedObjects()
  if (!sel.length || !sel.every(o => { const l = state.doc.layers.find(x => x.objects.includes(o)); return l && l.locked })) return false
  announce('選んだ図形は、ロックしたレイヤにあるので変えられません。ロックを外してください。', true)
  return true
}
function editOrder (dir) {
  if (!hasSel()) { announce('重なり順を変える図形を選んでください。'); return }
  if (selectionLocked()) return
  if (dir === 'front' || dir === 'back') { arrange(dir); announce(dir === 'front' ? 'いちばん手前へ移しました。' : 'いちばん奥へ移しました。'); return }
  announce(arrangeStep(dir) ? (dir === 'forward' ? '1 つ手前へ移しました。' : '1 つ奥へ移しました。') : (dir === 'forward' ? 'すでにいちばん手前です。' : 'すでにいちばん奥です。'))
}
const EDIT_TRANSFORMS = {
  'flip-h': ['左右反転', b => mScale(-1, 1, (b.minX + b.maxX) / 2, 0)],
  'flip-v': ['上下反転', b => mScale(1, -1, 0, (b.minY + b.maxY) / 2)],
  'rotate-r': ['右に 90° 回転', b => mRotate(Math.PI / 2, (b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2)],
  'rotate-l': ['左に 90° 回転', b => mRotate(-Math.PI / 2, (b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2)]
}
function editTransform (k) {
  const b = selectionBox()
  if (!b) { announce('変える図形を選んでください。'); return }
  if (selectionLocked()) return
  const [label, m] = EDIT_TRANSFORMS[k]
  transformSelection(m(b)); commit('doc', label)
  announce(`${label}しました。`)
}
/** 1 つだけ選んでいるときにそろえる先：用紙の点を打てる範囲 */
function alignFrame () {
  const p = PAPERS[state.doc.page.paper]
  const a = p && p.area ? printArea(state.doc.page) : { x: 10, y: 10, w: state.doc.page.width - 20, h: state.doc.page.height - 20 }
  return { minX: a.x, minY: a.y, maxX: a.x + a.w, maxY: a.y + a.h }
}
const DISTRIBUTE = { x: '左右に等間隔に並べる', y: '上下に等間隔に並べる' }
function editAlign (mode) {
  if (!hasSel()) { announce('そろえる図形を選んでください。'); return }
  if (selectionLocked()) return
  const n = alignSelection(mode, alignFrame())
  const one = selectionUnits(state.doc, state.selection).length === 1
  announce(n ? `${ALIGN_MODES[mode].replace('そろえる', 'そろえました')}${one ? '（用紙の点を打てる範囲に合わせて）' : ''}。` : 'すでにそろっています。')
}
function editDistribute (axis) {
  const units = selectionUnits(state.doc, state.selection)
  if (units.length < 3) { announce('等間隔に並べるには、図形（グループ）を 3 つ以上選んでください。'); return }
  if (selectionLocked()) return
  const n = distributeSelection(axis)
  announce(n ? `${DISTRIBUTE[axis].replace('並べる', '並べました')}。` : 'すでに等間隔です。')
}
/** そろえる・等間隔のボタン（図形タブとダイアログで使う） */
function alignButtons (after = () => {}) {
  const b = (label, fn) => h('button', { class: 'btn', type: 'button', onclick: () => { fn(); after() } }, label)
  return h('div', {},
    h('div', { class: 'btns', role: 'group', 'aria-label': 'そろえる' }, ...Object.entries(ALIGN_MODES).map(([k, v]) => b(v.replace('をそろえる', ''), () => editAlign(k)))),
    h('div', { class: 'btns', role: 'group', 'aria-label': '等間隔に並べる' }, b('左右に等間隔', () => editDistribute('x')), b('上下に等間隔', () => editDistribute('y'))))
}
async function alignDialog () {
  if (!hasSel()) { announce('そろえる図形を選んでください。'); return }
  await dialog('そろえる・等間隔に並べる', h('div', {},
    h('p', { class: 'note' }, '2 つ以上選んだときは、選んだ図形全体の外枠に、1 つだけのときは用紙の点を打てる範囲にそろえます。グループはまとめて動かします。等間隔は 3 つ以上のとき、両端はそのままで、間のすき間を等しくします。'),
    alignButtons(() => $('#dlg').close('done'))))
}
/** グループを解除：メンバーがすべて選ばれているグループ（散在・領域）を解く。図形はそのまま */
function ungroupSelection () {
  const gs = (state.doc.groups || []).filter(g => { if (g.kind === 'style') return false; const ids = memberIds(state.doc, g); return ids.length && ids.every(id => state.selection.has(id)) })
  if (!gs.length) { announce('選んだ図形には、解除できるグループがありません。'); return }
  const drop = new Set(gs.map(g => g.id))
  state.doc.groups = state.doc.groups.filter(g => !drop.has(g.id))
  commit('groups', `グループ「${gs.map(g => g.name).join('」「')}」を解除`)
  announce(`グループ「${gs.map(g => g.name).join('」「')}」を解除しました（図形はそのまま）。`)
}
/** メニューの項目を、今できるかどうかで選べなくする（aria-disabled。フォーカスは移れる） */
function updateEditMenu () {
  const sel = hasSel()
  const can = { undo: canUndo(), redo: canRedo(), cut: sel, copy: sel, paste: hasClipboard() || !!(navigator.clipboard && navigator.clipboard.readText), 'paste-in-place': hasClipboard() || !!(navigator.clipboard && navigator.clipboard.readText), duplicate: sel, delete: sel, 'select-none': sel, 'order-forward': sel, 'order-backward': sel, 'order-front': sel, 'order-back': sel, 'flip-h': sel, 'flip-v': sel, 'rotate-r': sel, 'rotate-l': sel, align: sel, group: sel, ungroup: sel, 'sel-scale': sel, 'sel-rotate-copy': sel, 'sel-mirror-x': sel, 'sel-mirror-y': sel, 'sel-point': sel, 'sel-round': selectedObjects().some(o => o.type === 'path' && o.points.length >= 3), revert: canRevert(currentFile) }
  for (const b of $$('#menu [data-cmd]')) {
    const c = can[b.dataset.cmd]
    if (c === undefined) continue
    if (c) b.removeAttribute('aria-disabled'); else b.setAttribute('aria-disabled', 'true')
  }
}

// ---- 挿入（メニューの「挿入」）：題・ページ番号・凡例・数直線・方位記号・読む向きの矢印。形の計算は insert.js
const OK_CANCEL = label => [{ label: 'キャンセル', value: 'no' }, { label, value: 'ok', primary: true }]
/** 計算した図形を今のレイヤ（または layer）に置き、1 つのグループにまとめて選ぶ。置いた図形を返す */
function placeInserted (shapes, name, label, { layer = null, kind = null } = {}) {
  const d = state.doc
  const l = layer || activeLayer(d)
  if (!l || isUnderlayLayer(l)) { toast('図形を置けるレイヤがありません。'); return null }
  if (l.locked) { toast(`レイヤ「${l.name}」はロックされています。`); return null }
  if (!l.visible) l.visible = true
  const objs = shapes.map(o => ({ ...o, id: newId() }))
  l.objects.push(...objs)
  if (objs.length > 1) d.groups.push({ ...makeGroup('set', name, { members: objs.map(o => o.id) }), ...(kind ? { insert: kind } : {}) })
  state.selection = new Set(objs.map(o => o.id))
  commit('doc', label)
  return objs
}
/** 点字の文の、読めない字（かな・英数字でないもの） */
const unreadable = text => kanaToBraille(text).unknown
/** 1 行目・2 行目にもう点字があるか（ページ行・題の行が重ならないように） */
function brailleOnRow (y) {
  const pg = state.viewPage || 1
  return state.doc.layers.filter(l => (l.page || 1) === pg && l.side !== 'back').flatMap(l => l.objects).filter(o => o.type === 'braille' && Math.abs(o.y - y) < 1)
}
async function insertTitleDialog () {
  const v = { text: '', align: 'center' }
  const r = await dialog('題（点字）', h('div', {},
    textRow('題（かな・英数字）', v.text, x => { v.text = x }),
    selRow('置き方', v.align, TITLE_ALIGNS, x => { v.align = x }),
    h('p', { class: 'note' }, '題を、点字の 2 行目（1 行目はページ行）に置きます。点字のマス目に合わせるので、ほかの点字とそろいます。漢字は読みをかなで入れてください。グラフ・補点の方眼は 3 行目から下に作られます。')),
  OK_CANCEL('置く'))
  if (r !== 'ok') return
  const text = v.text.trim()
  if (!text) { toast('題を入れてください。'); return }
  const bad = unreadable(text)
  if (bad.length) { toast(`点字にできない字があります：${[...new Set(bad)].join('')}。かな・英数字で入れてください。`, 6000); return }
  const p = titlePlacement(text, state.doc.page, state.doc.settings, v.align)
  const near = brailleOnRow(p.y)
  const objs = placeInserted([{ type: 'braille', x: p.x, y: p.y, text, dot: 'M', style: defaultStyle(), tag: 'title' }], '題', '題（点字）を置く')
  if (!objs) return
  announce(`題「${text}」を、2 行目の ${p.col} マス目から置きました（${p.cells} マス、1 行 ${p.cols} マス）。${p.warning}${near.length ? '2 行目には、もう点字があります。重なっていないか確かめてください。' : ''}`, true, p.warning ? 7000 : 4000)
}
async function insertPageNumberDialog () {
  const pages = pagesOf(state.doc)
  const v = { n: state.viewPage || 1, all: pages.length > 1 }
  const r = await dialog('ページ番号（点字）', h('div', {},
    numRow('ページ番号', v.n, x => { v.n = Math.round(x) }, { min: 1, max: 999, step: 1, unit: '' }),
    pages.length > 1 && checkRow(`すべてのページ（${pages.length} 枚）に、ページの順に番号を置く`, v.all, x => { v.all = x }),
    h('p', { class: 'note' }, 'ページ番号を、点字の 1 行目（ページ行）の右端に、数符を付けた数字で置きます。読む向きの矢印があるページでは、矢印をよけます。すでに置いたページ番号は置き換えます。')),
  OK_CANCEL('置く'))
  if (r !== 'ok') return
  const d = state.doc
  const targets = v.all && pages.length > 1 ? pages.map((pg, i) => [pg, v.n + i]) : [[state.viewPage || 1, v.n]]
  let placed = 0; const ids = []
  for (const [pg, n] of targets) {
    const front = d.layers.filter(l => (l.page || 1) === pg && l.side !== 'back' && !isUnderlayLayer(l))
    const act = activeLayer(d)
    const layer = (front.includes(act) ? act : null) || front.find(l => l.visible && !l.locked) || front.find(l => !l.locked)
    if (!layer) continue
    for (const l of front) if (!l.locked) l.objects = l.objects.filter(o => o.tag !== 'pageNumber') // 前の番号は置き換える
    const arrow = front.some(l => l.objects.some(o => o.tag === 'readingArrow'))
    const p = pageNumberPlacement(n, d.page, d.settings, arrow ? READING_ARROW.margin + 10 : 0)
    const o = { id: newId(), type: 'braille', x: p.x, y: p.y, text: p.text, dot: 'M', style: defaultStyle(), tag: 'pageNumber' }
    if (!layer.visible) layer.visible = true
    layer.objects.push(o); ids.push(o.id); placed++
  }
  if (!placed) { toast('ページ番号を置けるレイヤがありません（ロックを外してください）。'); return }
  state.selection = new Set(ids)
  commit('doc', 'ページ番号を置く')
  announce(placed > 1 ? `${placed} 枚のページに、${v.n} から順にページ番号を置きました（1 行目の右端）。` : `ページ番号 ${v.n} を、1 行目の右端に置きました。`, true)
}
async function insertLegendDialog () {
  const d = state.doc
  const pg = state.viewPage || 1
  const inLegend = new Set((d.groups || []).filter(g => g.insert === 'legend').flatMap(g => memberIds(d, g)))
  const hidden = hiddenIds(d)
  const objs = d.layers.filter(l => (l.page || 1) === pg && l.visible && !isUnderlayLayer(l)).flatMap(l => l.objects).filter(o => !inLegend.has(o.id) && !hidden.has(o.id))
  const items = legendItems(objs)
  if (!items.length) { toast('凡例にする記号・面（塗り）・線がありません。記号を置いたり、面を塗ったりしてから開いてください。', 6000); return }
  const area = chartArea()
  const v = { labels: items.map(() => ''), x: area.x, y: area.y, layer: true }
  const kindJa = { marker: '記号', area: '面', line: '線' }
  const r = await dialog('凡例', h('div', {},
    h('p', { class: 'note' }, `このページで使っている記号・面・線が ${items.length} 種類あります。意味を、点字にする名前（かな・英数字）で入れてください。名前を空けた項目は、凡例に入れません。`),
    ...items.map((it, i) => textRow(`${kindJa[it.kind]} ${i + 1}：${it.what.replace(/^(記号|面|線)/, '')}（${it.count} か所）`, '', x => { v.labels[i] = x })),
    numRow('左上 x', v.x, x => { v.x = x }, { min: 0, max: d.page.width, step: 1 }),
    numRow('左上 y', v.y, x => { v.y = x }, { min: 0, max: d.page.height, step: 1 }),
    checkRow('新しいレイヤ「凡例」に置く', v.layer, x => { v.layer = x }),
    h('p', { class: 'note' }, '見本は、線は 15mm、面は 13mm 四方の大きさで作り、名前は見本から 22 ドット（約 7.6mm）離します。はじめに「はんれい」と点字で書きます。左上は、点字の 3 行目（題の下）が既定です。')),
  OK_CANCEL('作る'))
  if (r !== 'ok') return
  const rows = items.map((item, i) => ({ item, label: v.labels[i] }))
  const bad = [...new Set(rows.flatMap(rw => rw.label.trim() ? unreadable(rw.label) : []))]
  if (bad.length) { toast(`点字にできない字があります：${bad.join('')}。かな・英数字で入れてください。`, 6000); return }
  const leg = buildLegend(rows, v.x, v.y)
  if (!leg.count) { toast('名前を入れた項目がありません。'); return }
  let layer = null
  if (v.layer) {
    layer = d.layers.find(l => (l.page || 1) === pg && l.name === '凡例' && !l.locked && l.side !== 'back')
    if (!layer) { layer = newLayer('凡例', d.layers.length); if (pg > 1) layer.page = pg; d.layers.push(layer) }
    d.activeLayer = layer.id
  }
  const placed = placeInserted(leg.shapes, '凡例', '凡例を作る', { layer, kind: 'legend' })
  if (!placed) return
  const over = v.x + leg.w > area.x + area.w + 0.5 || v.y + leg.h > area.y + area.h + 0.5
  announce(`凡例を作りました（${leg.count} 項目、幅 ${Math.round(leg.w)}mm・高さ ${Math.round(leg.h)}mm）。${over ? '点を打てる範囲からはみ出しています。位置を直すか、名前を短くしてください。' : ''}図と重ならない所に動かしてください。`, true, over ? 7000 : 4000)
}
async function insertNumberLineDialog () {
  const area = chartArea()
  const v = { from: 0, to: 10, step: 1, every: 1, length: Math.min(150, Math.floor(area.w - 20)), x: Math.round(area.x + 10), y: Math.round(area.y + 30), arrows: 'end' }
  const r = await dialog('数直線', h('div', {},
    numRow('始めの数', v.from, x => { v.from = x }, { min: -1e6, max: 1e6, step: 1, unit: '' }),
    numRow('終わりの数', v.to, x => { v.to = x }, { min: -1e6, max: 1e6, step: 1, unit: '' }),
    numRow('目盛りの幅', v.step, x => { v.step = x }, { min: 0.001, max: 1e6, step: 1, unit: '' }),
    numRow('数字を付ける間隔', v.every, x => { v.every = Math.round(x) }, { min: 1, max: 100, step: 1, unit: '目盛りごと' }),
    numRow('長さ', v.length, x => { v.length = x }, { min: 10, max: 400, step: 1 }),
    numRow('左端 x', v.x, x => { v.x = x }, { min: 0, max: state.doc.page.width, step: 1 }),
    numRow('線の高さ y', v.y, x => { v.y = x }, { min: 0, max: state.doc.page.height, step: 1 }),
    selRow('矢印', v.arrows, { end: '右の端', both: '両端', none: 'なし' }, x => { v.arrows = x }),
    h('p', { class: 'note' }, '数直線を、第2輪郭線（軸の線）で引き、目盛りを短い縦線で、数字を点字で線の下に置きます。数字どうしは 1 マス以上あけます。近すぎるときは、数字を付ける間隔を広げてください。')),
  OK_CANCEL('作る'))
  if (r !== 'ok') return
  let built
  try { built = buildNumberLine({ from: v.from, to: v.to, step: v.step, length: v.length, x: v.x, y: v.y, labelEvery: v.every, arrows: v.arrows, roles: roleTable(state.doc) }) } catch (e) { toast(e.message, 6000); return }
  if (!placeInserted(built.shapes, `数直線 ${v.from}〜${v.to}`, '数直線を作る')) return
  const w = built.warnings
  announce(`数直線（${v.from} から ${v.to} まで、目盛り ${built.ticks.length} 本）を作りました。${w.length ? '気になる所：' + w.join(' ') : ''}`, true, w.length ? 8000 : 4000)
}
async function insertNorthDialog () {
  const area = chartArea()
  const v = { x: Math.round(area.x + area.w - 15), y: Math.round(area.y + 40), length: 20, label: 'きた' }
  const r = await dialog('方位記号（北の矢印）', h('div', {},
    numRow('矢印の根元 x', v.x, x => { v.x = x }, { min: 0, max: state.doc.page.width, step: 1 }),
    numRow('矢印の根元 y', v.y, x => { v.y = x }, { min: 0, max: state.doc.page.height, step: 1 }),
    numRow('矢印の長さ', v.length, x => { v.length = x }, { min: 10, max: 60, step: 1 }),
    selRow('名前', v.label, NORTH_LABELS, x => { v.label = x }),
    h('p', { class: 'note' }, '上（北）を指す矢印を強調矢印（大点・塗った矢じり）で引き、矢じりの上に点字で「きた」（または N）を置きます。地図の北が上でないときは、置いたあとで回してください（Ctrl+R など）。')),
  OK_CANCEL('置く'))
  if (r !== 'ok') return
  const built = buildNorthArrow({ x: v.x, y: v.y, length: v.length, label: v.label, roles: roleTable(state.doc) })
  if (!placeInserted(built.shapes, '方位記号', '方位記号を置く')) return
  announce(`方位記号（北の矢印、長さ ${v.length}mm）を置きました。`, true)
}
function insertReadingArrow () {
  const d = state.doc
  if (!isLandscape(d.page)) { announce('読む向きの矢印は、用紙が横置きのときだけ使えます。'); return }
  let on
  try { on = toggleReadingArrow(d, state.viewPage || 1, d.activeLayer) } catch (e) { toast(e.message); return }
  commit('page', on ? '読む向きの矢印を置く' : '読む向きの矢印を外す'); bumpVersion()
  announce(on ? '読む向きの矢印を、右上の角に置きました。読む人のほう（下）を指します。' : '読む向きの矢印を外しました。')
}

// ---- 図（メニューの「図」）：図の情報、図全体を中央に寄せる・大きさを変える、はみ出した図形、整理。計算は figure.js
const AREA_CHOICES = { body: '点字の 3 行目から下（ページ行・題の行をあける）', print: '点を打てる範囲全体' }
async function figureInfoDialog () {
  const d = state.doc; const pg = state.viewPage || 1
  const v = { title: d.meta.title || '', author: d.meta.author || '', description: d.meta.description || '' }
  const stats = figureStats(d, pg, documentDots(d, { page: pg }))
  const ta = h('textarea', { 'aria-label': '説明（墨字。図の内容・使い方・ねらい）', rows: 4, style: 'width:100%;box-sizing:border-box' }, v.description)
  ta.addEventListener('input', () => { v.description = ta.value })
  const when = s => s ? new Date(s).toLocaleString('ja-JP') : '－'
  const pages = pagesOf(d)
  const r = await dialog('図の情報', h('div', {},
    textRow('題名', v.title, x => { v.title = x }),
    textRow('作者', v.author, x => { v.author = x }),
    h('div', { class: 'row', style: 'flex-direction:column;align-items:stretch' }, h('label', { 'aria-hidden': 'true' }, '説明（墨字）'), ta),
    h('p', { class: 'note' }, '題名はファイル名と画面の上に出ます。説明は、図の内容や使い方を墨字で書いておく欄で、プロジェクトに保存され、SVG に書き出すと説明（desc）として入ります（スクリーンリーダーで読めます）。点字にはなりません。'),
    sec(`数（${pages.length > 1 ? `${pg} 枚目のページ` : 'この図'}）`, h('p', { role: 'status' }, describeStats(stats))),
    h('p', { class: 'note' }, `作った日時 ${when(d.meta.created)}・変えた日時 ${when(d.meta.modified)}${pages.length > 1 ? `・ページ ${pages.length} 枚` : ''}`)),
  OK_CANCEL('決める'))
  if (r !== 'ok') return
  const title = v.title.trim() || '無題'
  const same = title === (d.meta.title || '') && v.author.trim() === (d.meta.author || '') && v.description.trim() === (d.meta.description || '')
  if (same) return
  d.meta.title = title
  if (v.author.trim()) d.meta.author = v.author.trim(); else delete d.meta.author
  if (v.description.trim()) d.meta.description = v.description.trim(); else delete d.meta.description
  commit('meta', '図の情報を変える'); updateChrome()
  announce(`図の情報を変えました（題名「${title}」${d.meta.author ? `、作者 ${d.meta.author}` : ''}${d.meta.description ? '、説明あり' : ''}）。`)
}
/** 図全体を動かせるか。動かせないときは理由を知らせて null */
function movableFigure () {
  const pg = state.viewPage || 1
  const f = figureOf(state.doc, pg)
  if (!f.box) { toast('このページには、まだ図がありません。'); return null }
  if (f.locked.length) { toast(`ロックされたレイヤ（${f.locked.map(l => l.name).join('・')}）があります。図全体の位置がずれないよう、ロックを外してから使ってください。`, 6000); return null }
  return { pg, ...f }
}
const mm1 = v => Math.round(v * 10) / 10
async function figureCenterDialog () {
  const f = movableFigure(); if (!f) return
  const v = { mode: 'both', area: 'body' }
  const r = await dialog('図全体を中央に寄せる', h('div', {},
    selRow('寄せる向き', v.mode, CENTER_MODES, x => { v.mode = x }),
    selRow('範囲', v.area, AREA_CHOICES, x => { v.area = x }),
    h('p', { class: 'note' }, `今のページの図全体（図形 ${f.objects.length} 個。裏のレイヤも一緒に）の真ん中を、範囲の真ん中に合わせます。題・ページ番号・読む向きの矢印は、点字のマス目の決まった所にあるので動かしません。`)),
  OK_CANCEL('寄せる'))
  if (r !== 'ok') return
  const [dx, dy] = centerOffset(f.box, figureArea(state.doc, v.area), v.mode)
  if (Math.hypot(dx, dy) < 0.05) { announce('図全体は、もう真ん中にあります。'); return }
  moveFigure(state.doc, f.pg, dx, dy)
  commit('doc', '図全体を中央に寄せる'); bumpVersion()
  const dir = (a, pos, neg) => Math.abs(a) < 0.05 ? '' : `${a > 0 ? pos : neg}へ ${mm1(Math.abs(a))}mm`
  announce(`図全体を${[dir(dx, '右', '左'), dir(dy, '下', '上')].filter(Boolean).join('、')}動かして、真ん中に寄せました。`, true)
}
async function figureScaleDialog () {
  const f = movableFigure(); if (!f) return
  const w0 = f.box.maxX - f.box.minX; const h0 = f.box.maxY - f.box.minY
  const v = { how: 'fit', pct: 100, area: 'body', margin: 5, center: true }
  const body = h('div', {})
  const draw = () => setKids(body,
    selRow('決め方', v.how, { fit: '範囲にちょうど入るように', pct: '倍率（%）で' }, x => { v.how = x; draw() }),
    v.how === 'pct' && numRow('倍率', v.pct, x => { v.pct = x }, { min: 10, max: 1000, step: 1, unit: '%' }),
    v.how === 'fit' && selRow('範囲', v.area, AREA_CHOICES, x => { v.area = x }),
    v.how === 'fit' && numRow('範囲の内側にあける幅', v.margin, x => { v.margin = x }, { min: 0, max: 50, step: 1 }),
    checkRow('大きさを変えたあと、範囲の真ん中に寄せる', v.center, x => { v.center = x }),
    h('p', { class: 'note' }, `今の図全体の大きさは 横 ${mm1(w0)}mm・縦 ${mm1(h0)}mm です。線・面・図形の形と位置が変わり、点字・記号は大きさを変えずに位置だけ動きます。点の間隔や面の模様の間隔も変わりません。縮めると点字と線が近づくので、あとで点図の検査（I）で確かめてください。`))
  draw()
  const r = await dialog('図全体の大きさを変える', body, OK_CANCEL('変える'))
  if (r !== 'ok') return
  const area = figureArea(state.doc, v.how === 'fit' ? v.area : 'body')
  const k = v.how === 'fit' ? fitFactor(f.box, area, v.margin) : v.pct / 100
  if (!(k > 0) || !Number.isFinite(k)) { toast('大きさを決められません。'); return }
  if (Math.abs(k - 1) < 1e-3) { announce('大きさは変わりません（もう範囲にちょうど入っています）。'); return }
  const cx = (f.box.minX + f.box.maxX) / 2; const cy = (f.box.minY + f.box.maxY) / 2
  scaleFigure(state.doc, f.pg, k, cx, cy)
  if (v.center) { const g = figureOf(state.doc, f.pg); const [dx, dy] = centerOffset(g.box, area, 'both'); moveFigure(state.doc, f.pg, dx, dy) }
  commit('doc', '図全体の大きさを変える'); bumpVersion()
  const pct = Math.round(k * 1000) / 10
  announce(`図全体を ${pct}% にしました（横 ${mm1(w0 * k)}mm・縦 ${mm1(h0 * k)}mm）。${k < 1 ? '点字と線が近づいていないか、点図の検査（I）で確かめてください。' : ''}`, true, 6000)
}
function selectOutside () {
  const pg = state.viewPage || 1
  const out = outsideObjects(state.doc, pg, figureArea(state.doc, 'print'))
  if (!out.length) { announce('点を打てる範囲からはみ出した図形はありません。'); return }
  state.selection = new Set(out.map(o => o.object.id))
  notify('selection'); requestRender()
  const names = [...new Set(out.map(o => typeName(o.object)))].slice(0, 4).join('・')
  announce(`点を打てる範囲からはみ出した図形が ${out.length} 個あり、選びました（${names}）。図全体の大きさを変えるか、動かしてください。`, true, 6000)
}
function tidyFigure () {
  const r = tidyDocument(state.doc)
  if (!r.layers.length && !r.groups.length) { announce('消すものはありません（空のレイヤ・中身のないグループはありません）。'); return }
  if (!state.doc.layers.some(l => l.id === state.doc.activeLayer)) state.doc.activeLayer = drawingLayers(state.doc)[0].id
  commit('doc', '図を整理する'); bumpVersion()
  const part = (list, what) => list.length ? `${what} ${list.length} 個（${list.slice(0, 3).join('・')}${list.length > 3 ? ' など' : ''}）` : ''
  announce(`${[part(r.layers, '空のレイヤ'), part(r.groups, '中身のないグループ')].filter(Boolean).join('と')}を消しました。元に戻せます。`, true)
}

// ---- ヘルプ（メニューの「ヘルプ」）：コマンドを探す・ショートカット一覧・説明書・見本の図・変更点・更新・保存データ・報告の情報。中身は help.js
/** メニューの項目の一覧（名前・欄・ショートカット・使えるかどうか） */
function menuCommands () {
  updateEditMenu(); updateViewMenu()
  const out = []
  for (const b of $$('#menu [data-cmd]')) {
    if (b.hidden) continue
    const grp = b.closest('[role="group"]')
    let head = grp && grp.querySelector('.menu-head')
    for (let g = grp; !head && g; g = g.previousElementSibling) head = g.querySelector && g.querySelector('.menu-head') // 見出しのない小さな欄は、前の見出しの欄
    const kbd = b.querySelector('kbd')
    out.push({ cmd: b.dataset.cmd, label: b.firstChild.textContent.trim(), section: head ? head.textContent.trim() : '', keys: kbd ? kbd.textContent.trim() : '', disabled: b.getAttribute('aria-disabled') === 'true', checked: b.getAttribute('aria-checked') })
  }
  return out
}
async function commandSearchDialog () {
  if ($('#dlg').open) return
  const all = menuCommands()
  const list = h('div', { class: 'cmd-list', role: 'group', 'aria-label': '見つかった項目' })
  const count = h('p', { class: 'note', 'aria-live': 'polite' })
  const inp = h('input', { type: 'search', 'aria-label': 'コマンドの名前（例：中央、貼り付け、点字）', placeholder: '名前で探す（例：中央、貼り付け、点字）', autocomplete: 'off', spellcheck: 'false', style: 'width:100%;height:36px;box-sizing:border-box' })
  const draw = () => {
    const found = searchCommands(all, inp.value).slice(0, 40)
    // 見つかった項目は submit のボタン：押すと閉じて、その項目を実行する。入力欄で Enter なら、いちばん上の項目
    setKids(list, ...found.map(c => h('button', { type: 'submit', value: 'cmd:' + c.cmd, class: 'cmd-item' + (c.disabled ? ' off' : ''), 'aria-label': `${c.label}${c.keys ? `（${c.keys}）` : ''}、${c.section}${c.checked != null ? (c.checked === 'true' ? '、オン' : '、オフ') : ''}${c.disabled ? '、いまは使えません' : ''}` },
      h('span', {}, c.label), h('span', { class: 'cmd-meta' }, [c.section, c.keys, c.checked === 'true' ? 'オン' : '', c.disabled ? 'いまは使えません' : ''].filter(Boolean).join('・')))))
    count.textContent = inp.value.trim() ? (found.length ? `${found.length} 件。Enter でいちばん上の「${found[0].label}」を実行、下矢印で一覧へ。` : '見つかりません。別のことばで探してください。') : `メニューの項目 ${all.length} 個。名前の一部を入れて絞り込みます。`
  }
  inp.addEventListener('input', draw)
  inp.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { const b = list.querySelector('button'); if (b) { e.preventDefault(); b.focus() } } })
  list.addEventListener('keydown', e => {
    const bs = [...list.querySelectorAll('button')]; const i = bs.indexOf(document.activeElement)
    if (e.key === 'ArrowDown' && i < bs.length - 1) { e.preventDefault(); bs[i + 1].focus() }
    if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? bs[i - 1] : inp).focus() }
  })
  draw()
  const p = dialog('コマンドを探す', h('div', {}, inp, count, list), [{ label: '閉じる', value: 'close' }])
  requestAnimationFrame(() => inp.focus())
  const r = await p
  if (!r || !r.startsWith('cmd:')) return
  const b = $(`#menu [data-cmd="${r.slice(4)}"]`)
  if (b) b.click() // メニューの項目と同じ処理（使えないときは理由を読み上げる）
}
async function shortcutsDialog () {
  if ($('#dlg').open) return
  const inp = h('input', { type: 'search', 'aria-label': 'キーか内容で絞り込む', placeholder: 'キーか内容で絞り込む（例：Ctrl、ガイド）', autocomplete: 'off', spellcheck: 'false', style: 'width:100%;height:36px;box-sizing:border-box' })
  const count = h('p', { class: 'note', 'aria-live': 'polite' })
  const table = h('table', {})
  const draw = () => {
    const rows = filterShortcuts(SHORTCUTS, inp.value)
    setKids(table, ...rows.map(([k, v]) => h('tr', {}, h('td', {}, h('kbd', {}, k)), h('td', {}, v))))
    count.textContent = inp.value.trim() ? `${rows.length} 件` : `${rows.length} 件。メニューの項目は、F1 の「コマンドを探す」で名前から探せます。`
  }
  inp.addEventListener('input', draw)
  draw()
  const p = dialog('キーボードショートカット', h('div', { class: 'help' }, inp, count, table))
  requestAnimationFrame(() => inp.focus())
  await p
}
function manualsDialog () {
  const link = (key, label, en = false) => h('a', { class: 'btn', href: `help.html?doc=${key}${en ? '.en' : ''}`, target: '_blank', rel: 'noopener' }, label)
  dialog('説明書（文書の一覧）', h('div', {},
    h('p', { class: 'note' }, '別のタブで開きます。オフラインでも読めます（一度開いたことがあれば）。関数リファレンスなど見出しの多い文書は、ページの上の欄で絞り込めます。'),
    h('ul', { class: 'doc-list' }, ...DOC_LIST.map(d => h('li', {}, link(d.key, d.label), ' ', link(d.key, 'English', true)))),
    h('p', { class: 'note' }, 'キーボードでの使い方とショートカットは「使い方」と「キーボードショートカット一覧」（?）に、点図の描き方の約束は「点図の約束（ガイド）」にあります。')))
}
async function examplesDialog () {
  const v = { key: 'hello' }
  const r = await dialog('見本の図を開く', h('div', {},
    selRow('見本', v.key, EXAMPLE_FIGURES, x => { v.key = x }),
    h('p', { class: 'note' }, 'スクリプトの見本を動かして作った図です。今の図と入れ替えて開きます（保存していない変更があるときは確かめます）。開いた図は名前のない新しい図として扱うので、保存するときに名前を付けてください。作り方は、スクリプトの画面（J）の見本で見られます。')),
  OK_CANCEL('開く'))
  if (r !== 'ok') return
  let obj
  try {
    const res = await fetch(`examples/${v.key}.tenzoo`)
    if (!res.ok) throw new Error(res.status)
    obj = await res.json()
  } catch (e) { toast('見本の図を読み込めませんでした（オフラインで、まだ一度も開いていない見本かもしれません）。'); return }
  if (!await canReplaceDocument(`見本「${EXAMPLE_FIGURES[v.key]}」`)) return
  if (isProject(obj)) loadProject(obj); else { loadDocument(obj); fitPage() }
  setCurrentFile(null)
  announce(`見本「${EXAMPLE_FIGURES[v.key]}」を開きました。${docSummary()}`, true)
}
function changesDialog () {
  const doc = key => { const d = DOC_LIST.find(x => x.key === key); return d ? h('a', { href: `help.html?doc=${key}`, target: '_blank', rel: 'noopener' }, `${d.label}の説明`) : null }
  dialog('この版の変更点', h('div', { class: 'help' },
    h('p', {}, `いまの版は ${APP_VERSION} です。`),
    ...CHANGES.map(c => h('div', {}, h('h3', {}, c.version + (c.version === APP_VERSION ? '（この版）' : '')), h('ul', {}, ...c.items.map(t => h('li', {}, t))), c.doc ? h('p', {}, doc(c.doc)) : null)),
    FULL && h('p', { class: 'note' }, 'それより前の変更は、README とコミットの履歴にあります。')))
}
async function checkUpdate () {
  announce('新しい版を確かめています…')
  let latest = null
  try { const res = await fetch('sw.js', { cache: 'no-store' }); if (res.ok) latest = swVersion(await res.text()) } catch (e) { /* オフライン */ }
  if (!latest) { announce(`新しい版を確かめられませんでした（ネットにつながっていないかもしれません）。いまの版は ${APP_VERSION} です。`, true); return }
  if (compareVersions(latest, APP_VERSION) <= 0) { announce(`いまの版 ${APP_VERSION} が最新です。`, true); return }
  try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) await reg.update() } catch (e) { /* なくてもよい */ }
  const r = await dialog('新しい版があります', h('p', {}, `新しい版 ${latest} があります（いまは ${APP_VERSION}）。ページを読み込み直すと使えます。図は自動保存してあるので、読み込み直しても戻ります。`),
    [{ label: 'あとで', value: 'no' }, { label: '読み込み直す', value: 'ok', primary: true }])
  if (r === 'ok') { await autosaveNow(); location.reload() }
}
async function storageDialog () {
  const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate().catch(() => null) : null
  let persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted().catch(() => null) : null
  const lib = await listLibrary(storage).catch(() => [])
  const recent = await storage.get('recent').catch(() => null)
  const auto = await storage.get('autosave').catch(() => null)
  const body = h('div', {})
  const draw = () => setKids(body,
    h('ul', {},
      h('li', {}, `自動保存：${auto ? `あり（${(auto.document && auto.document.meta && auto.document.meta.title) || '無題'}、変更履歴つき）` : 'なし'}`),
      h('li', {}, `図の一覧に保管した図：${lib.length} 個`),
      h('li', {}, `部品：${parts.length} 個`),
      h('li', {}, `最近使ったファイル：${Array.isArray(recent) ? recent.length : 0} 個`),
      h('li', {}, '表示・吸着などの設定、画面のデザイン')),
    h('p', {}, est ? `使っている量 ${formatBytes(est.usage)}（このブラウザが tenzoo に使わせる量の目安 ${formatBytes(est.quota)}）。` : '使っている量は、このブラウザでは分かりません。'),
    h('p', {}, persisted == null ? 'データを消されにくくする設定は、このブラウザでは使えません。' : persisted ? 'このデータは「消されにくい」設定になっています（ブラウザが容量を空けるときにも残ります）。' : 'このデータは、ブラウザが容量を空けるときに消されることがあります。'),
    persisted === false && h('div', { class: 'btns' }, h('button', { class: 'btn', type: 'button', onclick: async () => {
      const ok = await navigator.storage.persist().catch(() => false)
      persisted = ok; draw()
      announce(ok ? '消されにくい設定にしました。' : 'ブラウザが認めませんでした（ブックマークする、アプリとして入れるなどすると認められることがあります）。')
    } }, '消されにくくする')),
    h('p', { class: 'note' }, 'データはこの端末のこのブラウザの中だけにあり、サーバーには送りません。ブラウザの「サイトのデータを消す」で消えるので、大事な図はファイルに保存してください（ファイル → 名前を付けて保存）。'))
  draw()
  await dialog('このブラウザに保存しているデータ', body)
}
async function reportDialog () {
  const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate().catch(() => null) : null
  const reg = navigator.serviceWorker ? await navigator.serviceWorker.getRegistration().catch(() => null) : null
  const d = state.doc
  const text = reportText({
    version: APP_VERSION, userAgent: navigator.userAgent, language: navigator.language,
    screen: `${screen.width}×${screen.height}（拡大 ${window.devicePixelRatio || 1}）`, online: navigator.onLine,
    standalone: matchMedia('(display-mode: standalone)').matches,
    serviceWorker: !('serviceWorker' in navigator) ? '使えない' : reg ? '使っている' : '使っていない',
    paper: (PAPERS[d.page.paper] && PAPERS[d.page.paper].label) || `${d.page.width}×${d.page.height}mm`, profile: d.profile,
    pages: pagesOf(d).length, layers: drawingLayers(d).length, objects: d.layers.reduce((a, l) => a + l.objects.length, 0), dots: currentDots().length,
    storage: est ? `${formatBytes(est.usage)} / ${formatBytes(est.quota)}` : null
  })
  const ta = h('textarea', { readonly: true, rows: 12, 'aria-label': '不具合・要望に添える情報', style: 'width:100%;box-sizing:border-box;font-family:ui-monospace,monospace;font-size:13px' }, text)
  const r = await dialog('不具合・要望を伝えるための情報', h('div', {},
    h('p', {}, '不具合や要望を伝えるときに、下の情報を添えると原因を調べやすくなります。図の中身・題名・ファイル名は入っていません。どこにも送らないので、コピーして、伝える文に貼り付けてください。'),
    ta,
    h('p', { class: 'note' }, 'あわせて、何をしたら、何が起きたか（期待したことと違う所）を書いてください。図が関係するときは、図のファイルを添えるかどうかを自分で決めてください。')),
  [{ label: '閉じる', value: 'close' }, { label: 'コピー', value: 'copy', primary: true }])
  if (r !== 'copy') return
  try { await navigator.clipboard.writeText(text); announce('情報をコピーしました。') } catch (e) { toast('コピーできませんでした。欄の文を選んでコピーしてください。') }
}

// ---- 取り込む（メニューの「取り込む」）：図の一覧・見本の図をレイヤとして、点字の文、CSV、GeoJSON、部品のファイル。計算は importing.js
const stemOf = name => String(name || '').replace(/\.[^.]+$/, '')
/** 用紙の大きさが違うときに確かめる */
async function samePaperOrAsk (src, what) {
  const a = src.page; const b = state.doc.page
  if (!a || (Math.abs(a.width - b.width) <= 0.5 && Math.abs(a.height - b.height) <= 0.5)) return true
  return confirmDlg(`用紙の大きさが違います（${what} ${a.width}×${a.height} mm、今の図 ${b.width}×${b.height} mm）。図形の位置はそのままで取り込みます。続けますか？`)
}
async function importLibraryDialog () {
  const list = sortEntries(await listLibrary(storage).catch(() => []), 'updated')
  if (!list.length) { toast('図の一覧に、まだ図がありません（ファイル → 図の一覧 で、今の図を保管できます）。', 6000); return }
  const v = { id: list[0].id }
  const r = await dialog('図の一覧の図をレイヤとして', h('div', {},
    selRow('図', v.id, Object.fromEntries(list.map(e => [e.id, describeEntry(e)])), x => { v.id = x }),
    h('p', { class: 'note' }, '選んだ図のレイヤを、今の図に加えます（今の図はそのまま）。グループも一緒に加えます。')),
  OK_CANCEL('取り込む'))
  if (r !== 'ok') return
  const e = list.find(x => x.id === v.id)
  try {
    const obj = await loadEntry(storage, v.id)
    if (!obj) throw new Error('図のデータが見つかりません。')
    const src = isProject(obj) ? readProject(obj).document : normalizeDocument(obj)
    if (!await samePaperOrAsk(src, '取り込む図')) return
    const n = appendLayers(src, `図の一覧の「${e.name}」を取り込む`)
    announce(`図の一覧の「${e.name}」のレイヤ ${n.layers} 枚（図形 ${n.objects} 個）を今の図に加えました。`, true)
  } catch (err) { toast('取り込めませんでした：' + err.message, 6000) }
}
async function importExampleDialog () {
  const v = { key: 'hello' }
  const r = await dialog('見本の図をレイヤとして', h('div', {},
    selRow('見本', v.key, EXAMPLE_FIGURES, x => { v.key = x }),
    h('p', { class: 'note' }, 'スクリプトの見本で作った図のレイヤを、今の図に加えます（今の図はそのまま）。見本を開いて入れ替えるときは、ヘルプ → 見本の図を開く です。')),
  OK_CANCEL('取り込む'))
  if (r !== 'ok') return
  try {
    const res = await fetch(`examples/${v.key}.tenzoo`)
    if (!res.ok) throw new Error(res.status)
    const obj = await res.json()
    const src = isProject(obj) ? readProject(obj).document : normalizeDocument(obj)
    if (!await samePaperOrAsk(src, '見本')) return
    const n = appendLayers(src, `見本「${EXAMPLE_FIGURES[v.key]}」を取り込む`)
    announce(`見本「${EXAMPLE_FIGURES[v.key]}」のレイヤ ${n.layers} 枚（図形 ${n.objects} 個）を今の図に加えました。`, true)
  } catch (e) { toast('見本の図を読み込めませんでした（オフラインで、まだ一度も開いていない見本かもしれません）。', 6000) }
}
/** 点字の文の行を、点字のマス目に並べて置く（あふれたら次のページへ）。opts: { name, startRow } */
function placeBrailleLines (lines, { name, startRow }) {
  const d = state.doc
  const g = cellGrid(d.page, d.settings)
  const { placed, pages } = layoutLines(lines, { cols: g.cols, rows: g.rows, startRow })
  if (!placed.length) { toast('点字にする文がありません。'); return }
  const objs = brailleObjects(placed, g)
  const first = state.viewPage || 1
  const used = new Set(d.layers.map(l => l.page || 1))
  const ids = []
  objs.forEach((list, i) => {
    if (!list.length) return
    const pg = first + i
    const layer = { ...newLayer(pages > 1 ? `${name}（${i + 1}）` : name, d.layers.length) }
    if (pg > 1) layer.page = pg
    d.layers.push(layer)
    for (const o of list) { const n = { ...o, id: newId() }; layer.objects.push(n); ids.push(n.id) }
    if (i === 0) d.activeLayer = layer.id
  })
  const added = [...new Set(objs.map((_, i) => first + i))].filter(p => !used.has(p)).length
  state.selection = new Set(ids)
  commit('layers', `点字の文「${name}」を取り込む`); bumpVersion(); notify('layers')
  announce(`点字の文を ${placed.length} 行、${g.cols} マスで折り返して置きました（${startRow + 1} 行目から${pages > 1 ? `、${pages} ページ。${added ? `ページを ${added} 枚増やしました` : ''}` : ''}）。`, true, 6000)
}
const START_ROWS = { 0: '1 行目から', 1: '2 行目から（1 行目はページ行）', 2: '3 行目から（2 行目は題）' }
async function brailleOptions (title, info, lines, extra = null) {
  const v = { startRow: '1', skipPageLine: true }
  const r = await dialog(title, h('div', {},
    h('p', {}, info),
    extra && checkRow('BES のページ行（各ページの 1 行目）は入れない', v.skipPageLine, x => { v.skipPageLine = x }),
    selRow('置く行', v.startRow, START_ROWS, x => { v.startRow = x }),
    h('p', { class: 'note' }, '点字のマス目に 1 行ずつ置き、1 行のマス数で折り返します（マスの空白で切ります）。ページに入りきらないときは、次のページに続けます（ページがなければ増やします）。新しいレイヤに置きます。')),
  OK_CANCEL('置く'))
  if (r !== 'ok') return null
  return { startRow: +v.startRow, skipPageLine: v.skipPageLine }
}
async function importBrailleFile (file) {
  try {
    const bytes = new Uint8Array(await file.arrayBuffer())
    const ext = extOf(file.name)
    let res; let what
    if (ext === 'bes' || isBES(bytes)) {
      const bes = parseBES(bytes)
      const o = await brailleOptions('点字の文（BES）', `「${file.name}」：点字文書（BES）${bes.pages.length} ページ、1 行 ${bes.cols} マス。`, null, true)
      if (!o) return
      res = besToLines(bes, { skipPageLine: o.skipPageLine })
      return placeBrailleLines(res.lines, { name: stemOf(file.name), startRow: o.startRow })
    }
    if (ext === 'brf' || ext === 'brl') { res = brfToLines(bytesToLatin1(bytes)); what = '点字（ASCII 点字・BRF）' } else { const t = decodeText(bytes); res = textToLines(t.text); what = `文（${t.encoding === 'shift_jis' ? 'Shift_JIS' : 'UTF-8'}。かな・英数字を点字に訳す）` }
    const n = res.lines.filter(Array.isArray).length
    const bad = res.unknown.length ? `点字にできない字 ${res.unknown.length} 種類（${res.unknown.slice(0, 8).join('')}）は省きます。漢字は読みをかなで書いてください。` : ''
    const o = await brailleOptions('点字の文', `「${file.name}」：${what}、${n} 行。${bad}`, res.lines)
    if (!o) return
    placeBrailleLines(res.lines, { name: stemOf(file.name), startRow: o.startRow })
  } catch (e) { toast('取り込めませんでした：' + e.message, 6000) }
}
async function importBrailleTextDialog () {
  const v = { text: '', startRow: '1', name: '点字の文' }
  const ta = h('textarea', { 'aria-label': '点字にする文（かな・英数字。改行で行を分ける）', rows: 8, style: 'width:100%;box-sizing:border-box', placeholder: 'かな・英数字で入れます。改行で行を分けます。漢字は読みをかなで。' })
  ta.addEventListener('input', () => { v.text = ta.value })
  const r = await dialog('文を入れて点字として', h('div', {}, ta,
    textRow('レイヤの名前', v.name, x => { v.name = x }),
    selRow('置く行', v.startRow, START_ROWS, x => { v.startRow = x }),
    h('p', { class: 'note' }, '1 行ずつ点字に訳して、点字のマス目に置きます。長い行は 1 行のマス数で折り返し、ページに入りきらないときは次のページに続けます。図の中の短い点字は、点字の道具（B）か 挿入 → 点字… が向いています。')),
  OK_CANCEL('置く'))
  if (r !== 'ok') return
  const res = textToLines(v.text)
  if (res.unknown.length) toast(`点字にできない字（${res.unknown.slice(0, 8).join('')}）は省きました。`, 5000)
  placeBrailleLines(res.lines, { name: v.name.trim() || '点字の文', startRow: +v.startRow })
}
async function importCSV (file) {
  try {
    const { text } = decodeText(new Uint8Array(await file.arrayBuffer()))
    const table = csvToChartTable(text)
    if (!table.trim()) throw new Error('表が空です。')
    announce(`「${file.name}」の表（${table.split('\n').length} 行）で、グラフを作る画面を開きます。種類を選んで確かめてください。`)
    chartDialog(null, { table, title: '' })
  } catch (e) { toast('取り込めませんでした：' + e.message, 6000) }
}
async function importGeoJSON (file) {
  let gj
  try { gj = JSON.parse(decodeText(new Uint8Array(await file.arrayBuffer())).text) } catch (e) { toast('GeoJSON（JSON）として読めませんでした。', 6000); return }
  const v = { area: 'body', role: 'outline1', marker: 'circle', tol: 0.5 }
  const r = await dialog('地図のデータ（GeoJSON）', h('div', {},
    selRow('範囲', v.area, AREA_CHOICES, x => { v.area = x }),
    selRow('線の用途', v.role, Object.fromEntries(ROLE_IDS.map(id => [id, ROLES[id].label])), x => { v.role = x }),
    selRow('地点の記号', v.marker, Object.fromEntries(Object.entries(MARKERS).map(([k, m]) => [k, m.label])), x => { v.marker = x }),
    numRow('間引く細かさ', v.tol, x => { v.tol = x }, { min: 0, max: 5, step: 0.1 }),
    h('p', { class: 'note' }, '経度・緯度の線（道・川・境界）・面（土地・池）・地点を、北を上にして、縦横の比を変えずに範囲に収めます（真ん中の緯度で横を縮める、正距円筒図法）。面は閉じた線になります（塗りはあとで付けてください）。細かすぎる曲がりは、指で分からないので間引きます。新しいレイヤに置きます。地名などは点字にしないので、あとで置いてください。')),
  OK_CANCEL('取り込む'))
  if (r !== 'ok') return
  let res
  try { res = geojsonToObjects(gj, figureArea(state.doc, v.area), { tol: v.tol, marker: v.marker, style: applyRole(defaultStyle(), v.role, roleTable(state.doc)) }) } catch (e) { toast(e.message, 6000); return }
  if (!res.objects.length) { toast('取り込める形がありませんでした。'); return }
  const l = addLayer(stemOf(file.name))
  for (const o of res.objects) l.objects.push({ ...o, id: newId() })
  state.selection = new Set(l.objects.map(o => o.id))
  commit('layers', `地図「${file.name}」を取り込む`); bumpVersion()
  const c = res.counts
  announce(`地図を取り込みました（線 ${c.line} 本・面 ${c.area} 個・地点 ${c.point} 個）。${res.kmPerMm ? `1mm がおよそ ${res.kmPerMm < 1 ? Math.round(res.kmPerMm * 1000) + 'm' : Math.round(res.kmPerMm * 10) / 10 + 'km'} です。` : ''}${res.names.length ? `名前のある形 ${res.names.length} 個（${res.names.slice(0, 3).join('・')}など）。名前は点字で置いてください。` : ''}点図の検査（I）で、線が近すぎないか確かめてください。`, true, 8000)
}
async function importPartsFile (f) {
  try {
    const d = JSON.parse(await f.text())
    if (!d || typeof d !== 'object' || d.format !== 'tenzoo-parts' || !Array.isArray(d.parts)) throw new Error('tenzoo の部品のファイルではありません。')
    const valid = d.parts.filter(p => p && typeof p === 'object' && Array.isArray(p.objects))
    if (!valid.length) throw new Error('読み込める部品がありませんでした。')
    parts.push(...valid.map(p => ({ ...p, id: newId('p') })))
    await saveParts(); renderPartsPanel()
    announce(`部品を ${valid.length} 個読み込みました（部品のタブから置けます）。`, true)
  } catch (e) { toast(e.message) }
}

function doUndo () { if (!canUndo()) { announce('元に戻す操作はありません。'); return } const l = undo(); announce(`元に戻しました：${l}`) }
function doRedo () { if (!canRedo()) { announce('やり直す操作はありません。'); return } const l = redo(); announce(`やり直しました：${l}`) }

// 点図の検査。近すぎる点は 1 か所ずつ見て、どちらかの点を消せる（自動でまとめるより確か）
async function checkDialog () {
  const body = h('div', {})
  let r = null
  let picked = null // 「見る」で選んだ所（ダイアログを閉じてから見せる）
  const n1 = v => (Math.round(v * 10) / 10).toString()
  const find = id => { for (const l of state.doc.layers) { const o = l.objects.find(x => x.id === id); if (o) return { o, layer: l } } return null }
  const show = (it) => { picked = it; $('#dlg').close('show') }
  const deleteDot = (d) => {
    const f = find(d.obj)
    if (!f) return
    if (f.layer.locked) { toast(`レイヤ「${f.layer.name}」がロックされています。`); return }
    const res = withoutDot(f.o, state.doc, d.x, d.y)
    if (!res) { toast('その点が見つかりませんでした。'); return }
    if (res.object) replaceObject(f.o.id, res.object)
    else f.layer.objects = f.layer.objects.filter(o => o.id !== f.o.id)
    commit('doc', '近すぎる点を消す')
    announce(`${typeName(f.o)}の点を 1 個消しました。`)
    draw()
  }
  const pairItem = (pr) => {
    const A = find(pr.a.obj); const B = find(pr.b.obj)
    if (!A || !B) return null
    let na = typeName(A.o); let nb = typeName(B.o)
    if (na === nb) { na += '（1 つ目）'; nb += '（2 つ目）' }
    const size = { L: '大', M: '中', S: '小' }
    return h('li', {},
      h('span', {}, `x ${n1(pr.b.x)} y ${n1(pr.b.y)}：${na}の${size[pr.a.size] || ''}点と${nb}の${size[pr.b.size] || ''}点（${n1(pr.dist)}mm）`),
      h('div', { class: 'btns' },
        h('button', { type: 'button', class: 'btn', onclick: () => show({ at: pr.b, marks: [{ ...pr.a, kind: 'check' }, { ...pr.b, kind: 'check' }], text: `${na}の点と${nb}の点が近い所` }) }, '見る'),
        h('button', { type: 'button', class: 'btn', onclick: () => deleteDot(pr.a) }, `${na}の点を消す`),
        h('button', { type: 'button', class: 'btn', onclick: () => deleteDot(pr.b) }, `${nb}の点を消す`)))
  }
  const draw = () => {
    // 2 枚以上のときは、いま出しているページだけを調べる
    const multi = pagesOf(state.doc).length > 1
    r = checkDocument(multi ? { ...state.doc, layers: state.doc.layers.filter(l => (l.page || 1) === (state.viewPage || 1)) } : state.doc)
    if (multi) r.summary = `${state.viewPage || 1} 枚目の${r.summary}`
    const lis = r.items.map(it => {
      const btns = []
      if (it.at) btns.push(h('button', { type: 'button', class: 'btn', onclick: () => show({ at: it.at, marks: [it.mark || { ...it.at, kind: 'check' }], text: it.text }) }, '見る'))
      if (it.kind === 'textgapFar' && it.obj) {
        btns.push(h('button', { type: 'button', class: 'btn', onclick: () => { const f = find(it.obj); if (f) { replaceObject(f.o.id, { ...f.o, checkSpacing: false }); commit('doc', '点字を間隔の検査から外す'); announce('この点字を、文字と線の間隔の検査から外しました。'); draw() } } }, 'この点字は検査しない（題・凡例）'))
      }
      if (r.swell && (it.kind === 'texture' || it.kind === 'braille') && it.obj) { // 立体コピー：周りの余白で、下の模様・線を白く抜く
        btns.push(h('button', { type: 'button', class: 'btn', onclick: () => { const f = find(it.obj); if (f) { replaceObject(f.o.id, { ...f.o, style: { ...f.o.style, clear: SWELL.clearance } }); commit('doc', '周りをあける余白を 3mm にする'); announce(`${typeName(f.o)}の周りをあける余白を ${SWELL.clearance}mm にしました。`); draw() } } }, `周りをあける余白を ${SWELL.clearance}mm に`))
      }
      const pairs = it.pairs ? it.pairs.map(pairItem).filter(Boolean) : []
      return h('li', {}, h('span', {}, it.text),
        btns.length ? h('div', { class: 'btns' }, ...btns) : null,
        pairs.length ? h('ul', { class: 'check-pairs', 'aria-label': '近すぎる点の一覧' }, ...pairs.slice(0, 30)) : null,
        pairs.length > 30 ? h('p', { class: 'note' }, `ほか ${pairs.length - 30} か所。消していくと順に出てきます。`) : null)
    })
    setKids(body, h('p', { role: 'status' }, r.summary), lis.length ? h('ul', { class: 'check-list' }, ...lis) : h('p', {}, '問題は見つかりませんでした。'),
      r.thermo ? h('p', { class: 'note' }, `${r.direct ? '3D プリント触図' : 'サーモフォームの原型'}の検査：立体コピーと同じ形の目安（Polly Edman『Tactile Graphics』、1992：線の太さの差 25% 以上、破線・点線の長さ ${CHECK.lineMin}mm 以上、面の幅 ${CHECK.areaMin}mm 以上、記号の 1 辺 ${SWELL.minSymbol}mm 以上、点字・面の中の記号の周り ${SWELL.clearance}mm、平行な線の間 ${SWELL.parallelGap}mm 以上）に、高さの目安を加えて調べます。Edman の本から：面は線より低く・記号は線より高く、点字と記号の高さを変える、面に埋もれる線・記号${r.direct ? '' : `、原型の厚さ ${THERMO.maxHeight}mm まで`}。tenzoo の目安：高さの差 ${THERMO.minStep}mm 以上${r.direct ? '。そのまま触る触図なので、真空成形のための検査（原型の厚さ、細くて高い線、高い形の間のすき間）はしません。' : '、線の高さは幅の 2 倍まで、高い形の間のすき間は高さ以上。'}BANA『Guidelines and Standards for Tactile Graphics』（2022）から：1 つの図の面の模様・線・記号の種類はそれぞれ ${BANA.maxKinds} つまで、同じ形の記号の大きさの差 25% 以上、形の違う記号があるときは 1 辺 ${BANA.symbolMin}mm 以上。Round Table『Guidelines for Producing Accessible Graphics』（2022）から：点字の周り 3mm は空いた点の位置も含めたマスから、点字はページの 20% まで、点字と取り違えやすい点線（点の直径 0.5〜2mm）。`)
        : r.swell ? h('p', { class: 'note' }, `立体コピーの目安（Polly Edman『Tactile Graphics』、1992）：線の太さの差 25% 以上、破線・点線の長さ ${CHECK.lineMin}mm 以上、面の幅 ${CHECK.areaMin}mm 以上、記号の 1 辺 ${SWELL.minSymbol}mm 以上、点字・面の中の記号の周り ${SWELL.clearance}mm、平行な線の間 ${SWELL.parallelGap}mm 以上（グラフのウィザードで作ったグラフの中は調べません）。BANA『Guidelines and Standards for Tactile Graphics』（2022）から：1 つの図の面の模様・線・記号の種類はそれぞれ ${BANA.maxKinds} つまで、同じ形の記号の大きさの差 25% 以上、形の違う記号があるときは 1 辺 ${BANA.symbolMin}mm 以上。Round Table『Guidelines for Producing Accessible Graphics』（2022）から：点字の周り 3mm は空いた点の位置も含めたマスから、点字はページの 20% まで、点字と取り違えやすい点線（点の直径 0.5〜2mm）。`) : h('p', { class: 'note' }, `目安：点どうし約 1.7mm 以上、60×60 目盛りに 60 点まで（navimap-assistant の検査と同じ）。点字と線の間は ${CHECK.textGapMin}〜${CHECK.textGapMax} ドット（『まねて覚える点図入門』）。破線・点線の長さ ${CHECK.lineMin}mm、面の幅 ${CHECK.areaMin}mm は Polly Edman『Tactile Graphics』（1992）による（グラフのウィザードで作ったグラフの中は調べません）。1 つの図の面の模様・線・記号の種類はそれぞれ ${BANA.maxKinds} つまで、同じ形の記号の大きさの差 25% 以上は BANA『Guidelines and Standards for Tactile Graphics』（2022）による。点字がページの 20% を超えるときは Round Table『Guidelines for Producing Accessible Graphics』（2022）により知らせます。線などの図形の点を消すと、その図形は点の集まりに変わります（元に戻すで戻せます）。`))
  }
  draw()
  announce(r.summary)
  const res = await dialog(r.thermo ? `${r.direct ? '3D プリント触図' : 'サーモフォームの原型'}の検査` : r.swell ? '立体コピーの検査' : '点図の検査', body, [{ label: '閉じる', value: 'close' }, { label: '気になる所すべてに印を付ける', value: 'mark', primary: true }])
  if (res === 'mark') { if (r.marks.length) { setMarks(r.marks); announce(`${r.marks.length} か所に印を付けました。Escape で消せます。`, true) } else announce('印を付ける所はありません。') }
  if (res === 'show' && picked) {
    centerOn(picked.at.x, picked.at.y)
    setMarks(picked.marks)
    state.cursor = [picked.at.x, picked.at.y]
    announce(`${picked.text}。x ${n1(picked.at.x)} y ${n1(picked.at.y)} を画面の中央に出し、印を付けました。I キーで検査に戻れます。`, true)
  }
}
function setMarks (m) { state.marks = m; updateMarksChip(); requestRender() }
/** 印があるときだけ、用紙の左下に「画面の印を消す」を出す（印は画面だけのもので、印刷・書き出しには出ない） */
function updateMarksChip () {
  const n = (state.marks && state.marks.length) || 0
  const b = $('#marks-chip')
  if (!b) return
  b.hidden = !n
  if (n) b.textContent = `画面の印（${n} か所）を消す（Esc）`
}

// 選んだ図形を対称・回転して複製
function copyTransformed (kind, angleDeg) {
  const b = selectionBox()
  if (!b) return
  const cx = (b.minX + b.maxX) / 2; const cy = (b.minY + b.maxY) / 2
  // 隣（右か下）に置く。用紙からはみ出すときは、その場で反転する
  const W = b.maxX - b.minX + 4; const H = b.maxY - b.minY + 4
  const pg = state.doc.page
  const fitsX = b.maxX + W <= pg.width; const fitsY = b.maxY + H <= pg.height
  let placed = kind === 'mirrorY' ? fitsY : fitsX
  const m = kind === 'mirrorX' ? [-1, 0, 0, 1, 2 * cx + (placed ? W : 0), 0]
    : kind === 'mirrorY' ? [1, 0, 0, -1, 0, 2 * cy + (placed ? H : 0)]
      : kind === 'point' ? [-1, 0, 0, -1, 2 * cx + (placed ? W : 0), 2 * cy]
        : mRotate((angleDeg || 0) * Math.PI / 180, cx, cy)
  if (kind === 'rot') placed = true
  const src = selectedObjects()
  const layer = activeLayer(state.doc)
  if (layer.locked) { toast('レイヤがロックされています。'); return }
  state.selection.clear()
  for (const o of src) { const n = { ...transformObject(o, m), id: newId() }; layer.objects.push(n); state.selection.add(n.id) }
  commit()
  const where = placed ? (kind === 'mirrorY' ? '下に置きました' : '右隣に置きました') : '右や下には入らないので、もとの図に重ねて置きました'
  announce({ mirrorX: `左右対称に複製しました（${where}）。`, mirrorY: `上下対称に複製しました（${where}）。`, point: `点対称に複製しました（${where}）。`, rot: `${angleDeg}度回転して複製しました。` }[kind] || '複製しました。')
}
// 回転して複製：同じ角度ずつ、または角度の一覧（度か、円グラフのような累積の割合 %）で
async function rotateCopyDialog () {
  const src = selectedObjects()
  if (!src.length) return
  const b = selectionBox()
  const box = [(b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2]
  // 中心の候補：選んでいない円のうち、選んだ図形にいちばん近いものの中心（円グラフの区切り線を回すときなど）
  const sel = new Set(src.map(o => o.id))
  let circle = null
  for (const l of state.doc.layers) for (const o of l.objects) {
    if (sel.has(o.id) || o.type !== 'ellipse') continue
    const d = Math.min(...[[b.minX, b.minY], [b.maxX, b.maxY], [b.minX, b.maxY], [b.maxX, b.minY], box].map(q => Math.hypot(q[0] - o.cx, q[1] - o.cy)))
    if (d <= Math.max(o.rx, o.ry) + 1 && (!circle || d < circle.d)) circle = { d, c: [o.cx, o.cy] }
  }
  const v = { mode: 'equal', angle: 60, count: 1, list: '25%, 50%', dir: 'cw', center: circle ? 'circle' : 'box', x: +box[0].toFixed(2), y: +box[1].toFixed(2) }
  const body = h('div', {})
  const draw = () => {
    setKids(body,
      segRow('回し方', v.mode, { equal: '同じ角度ずつ', list: '角度を並べる' }, x => { v.mode = x; draw() }),
      v.mode === 'equal' && numRow('角度', v.angle, n => { v.angle = n }, { min: -360, max: 360, step: 1, unit: '度' }),
      v.mode === 'equal' && numRow('複製の数', v.count, n => { v.count = Math.round(n) }, { min: 1, max: 36, step: 1, unit: '個' }),
      v.mode === 'list' && (() => {
        const inp = h('input', { type: 'text', value: v.list, 'aria-label': '角度の一覧（度か %。コンマか空白で区切る）', spellcheck: 'false', 'data-k': 'rot-list' })
        inp.addEventListener('input', () => { v.list = inp.value })
        return h('div', { class: 'row' }, h('label', { 'aria-hidden': 'true' }, '角度の一覧'), inp)
      })(),
      v.mode === 'list' && h('p', { class: 'note' }, '元の図形からの角度を並べます。「90, 162, 270」は度、「25%, 45%, 75%」は一周に対する割合（円グラフなら、項目の割合を足していった値）。並べた数だけ複製します。'),
      segRow('向き', v.dir, { cw: '時計回り（右回り）', ccw: '反時計回り' }, x => { v.dir = x; draw() }),
      selRow('中心', v.center, { box: '選んだ図形の中心', ...(circle ? { circle: `近くの円の中心（x ${circle.c[0].toFixed(1)} y ${circle.c[1].toFixed(1)}）` } : {}), xy: '座標で指定' }, x => { v.center = x; draw() }),
      v.center === 'xy' && numRow('中心 x', v.x, n => { v.x = n }, { min: -1000, max: 1000 }),
      v.center === 'xy' && numRow('中心 y', v.y, n => { v.y = n }, { min: -1000, max: 1000 }),
      h('p', { class: 'note' }, '例：円グラフは、中心から 12 時の向きに区切り線を 1 本引いて選び、「角度を並べる」に累積の割合、向きは時計回り、中心は円の中心にします。'))
  }
  draw()
  const r = await dialog('回転して複製', body, [{ label: 'キャンセル', value: 'no' }, { label: '複製', value: 'ok', primary: true }])
  if (r !== 'ok') return
  let angles
  if (v.mode === 'equal') angles = Array.from({ length: v.count }, (_, i) => v.angle * (i + 1))
  else {
    angles = parseAngleList(v.list)
    if (!angles) { toast('角度は「90, 162, 270」（度）か「25%, 45%, 75%」（割合）のように入れてください。'); return }
  }
  const c = v.center === 'circle' ? circle.c : v.center === 'xy' ? [v.x, v.y] : box
  const layer = activeLayer(state.doc)
  if (layer.locked) { toast('レイヤがロックされています。'); return }
  state.selection.clear()
  for (const a of angles) {
    // 画面は y が下向きなので、正の回転が時計回り
    const m = mRotate((v.dir === 'cw' ? 1 : -1) * a * Math.PI / 180, c[0], c[1])
    for (const o of src) { const n = { ...transformObject(o, m), id: newId() }; layer.objects.push(n); state.selection.add(n.id) }
  }
  commit('doc', '回転して複製')
  const fmt = a => `${Math.round(a * 10) / 10}°`
  announce(`${v.dir === 'cw' ? '時計回り' : '反時計回り'}に ${angles.map(fmt).join('・')} 回して、${angles.length} 個複製しました（中心 x ${c[0].toFixed(1)} y ${c[1].toFixed(1)}）。`, true)
}
// 角を丸める（本の第8章：ガラス管の直角の角を丸める）。選んだ折れ線・多角形の角を、半径（ドット）の円弧にする
async function roundCornersDialog () {
  const paths = selectedObjects().filter(o => o.type === 'path' && o.points.length >= 3)
  if (!paths.length) return
  const v = { r: 10, minTurn: 10 }
  const r = await dialog('角を丸める', h('div', {},
    numRow('丸みの半径', v.r, n => { v.r = n }, { min: 1, max: 100, step: 1, unit: 'ドット' }),
    numRow('丸める角（この角度以上曲がる所）', v.minTurn, n => { v.minTurn = n }, { min: 1, max: 179, step: 1, unit: '度' }),
    h('p', { class: 'note' }, `選んだ折れ線・多角形 ${paths.length} 個の角を、円弧でつなぎ直します（本の「角の点を消して、弓線でつなぐ」と同じ考え）。辺が短いときは、辺の半分までに収まる丸みに小さくします。元に戻すで戻せます。`)),
  [{ label: 'キャンセル', value: 'no' }, { label: '丸める', value: 'ok', primary: true }])
  if (r !== 'ok') return
  for (const o of paths) replaceObject(o.id, { ...o, points: roundCorners(o.points, !!o.closed, v.r * DOT_MM, { minTurn: v.minTurn }) })
  commit('doc', '角を丸める')
  announce(`${paths.length} 個の図形の角を、半径 ${v.r} ドットで丸めました。`, true)
}
async function scaleDialog () {
  const v = { sx: 100, sy: 100 }
  if (selectionLocked()) return
  const r = await dialog('拡大・縮小', h('div', {}, numRow('横', v.sx, n => { v.sx = n }, { min: 5, max: 1000, step: 1, unit: '%' }), numRow('縦', v.sy, n => { v.sy = n }, { min: 5, max: 1000, step: 1, unit: '%' }), h('p', { class: 'note' }, '選んだ図形の中心を基準にします。点の間隔は変わらないので、線は同じ密度のまま大きさだけ変わります。')), [{ label: 'キャンセル', value: 'no' }, { label: '実行', value: 'ok', primary: true }])
  if (r !== 'ok') return
  const b = selectionBox()
  transformSelection(mScale(v.sx / 100, v.sy / 100, (b.minX + b.maxX) / 2, (b.minY + b.maxY) / 2))
  commit()
  announce(`横 ${v.sx}%、縦 ${v.sy}% にしました。`)
}

// ---- 部品（登録点図・点図記号の代わり）：選んだ図形に名前を付けてこのブラウザに保存し、何度でも使う
let parts = []
async function loadParts () { const p = await storage.get('parts'); parts = Array.isArray(p) ? p : [] }
async function saveParts () { await storage.put('parts', parts) }
async function savePartDialog () {
  const sel = selectedObjects()
  if (!sel.length) return
  const inp = h('input', { type: 'text', value: '', 'aria-label': '部品の名前', placeholder: '例：方位記号', style: 'width:100%;height:36px;border:1px solid var(--border);border-radius:6px;padding:0 8px;background:var(--surface)' })
  setTimeout(() => inp.focus(), 30)
  const r = await dialog('部品として登録', h('div', {}, inp, h('p', { class: 'note' }, `選んでいる図形 ${sel.length} 個を部品として、このブラウザに保存します。「部品」タブからいつでも置けます。部品はファイルに書き出して、ほかの端末に持っていけます。`)), [{ label: 'キャンセル', value: 'no' }, { label: '登録', value: 'ok', primary: true }])
  if (r !== 'ok') return
  const b = selectionBox()
  const m = [1, 0, 0, 1, -(b.minX + b.maxX) / 2, -(b.minY + b.maxY) / 2] // 中心を原点に
  parts.push({ id: newId('p'), name: inp.value.trim() || `部品 ${parts.length + 1}`, created: new Date().toISOString(), objects: sel.map(o => transformObject(o, m)) })
  await saveParts()
  if (currentTab() === 'parts') renderPartsPanel()
  announce(`部品「${parts[parts.length - 1].name}」を登録しました。`, true)
}
function placePart (part) {
  const layer = activeLayer(state.doc)
  if (layer.locked) { toast('レイヤがロックされています。'); return }
  const c = state.cursor || [state.doc.page.width / 2, state.doc.page.height / 2]
  state.selection.clear()
  for (const o of part.objects) { const n = { ...transformObject(o, [1, 0, 0, 1, c[0], c[1]]), id: newId() }; layer.objects.push(n); state.selection.add(n.id) }
  if (state.tool !== 'select') setTool('select', { quiet: true })
  commit()
  announce(`部品「${part.name}」を置きました（${state.cursor ? 'カーソルの位置' : '用紙の中央'}）。選んだまま、ドラッグや矢印キーで動かせます。`, true)
}
const renderPartsPanel = () => withFocus(renderPartsPanel_)
function renderPartsPanel_ () {
  const box = $('#tab-parts')
  const list = h('ul', { class: 'obj-list', 'aria-label': '部品の一覧' })
  parts.forEach((p, i) => {
    list.append(h('li', {},
      h('button', { class: 'obj', type: 'button', 'data-k': 'pt:' + p.id, onclick: () => placePart(p) }, `${p.name}（図形 ${p.objects.length} 個）を置く`),
      h('button', { class: 'btn danger', type: 'button', 'aria-label': `部品「${p.name}」を削除`, onclick: async () => { if (await confirmDlg(`部品「${p.name}」を削除しますか？`)) { parts.splice(i, 1); await saveParts(); renderPartsPanel() } } }, '削除')))
  })
  setKids(box, 
    sec('部品',
      h('p', { class: 'note' }, 'よく使う図（方位記号、矢印、凡例など）を部品として登録しておき、何度でも置けます。図形を選んで「図形」タブの「部品として登録…」で登録します。置く位置は、キーボードのカーソルがあればその位置、なければ用紙の中央です。'),
      parts.length ? list : h('p', {}, 'まだ部品はありません。'),
      h('div', { class: 'btns' },
        h('button', { class: 'btn', disabled: !parts.length, onclick: () => download(JSON.stringify({ format: 'tenzoo-parts', version: 1, parts }, null, 1), 'tenzoo-parts.json', 'application/json') }, '部品をファイルに書き出す'),
        h('button', { class: 'btn', onclick: () => pickFile('.json', importPartsFile) }, '部品のファイルを読み込む')
      )
    ),
    state.tzk && sec(`点図記号（${state.tzk.name}）`, h('p', { class: 'note' }, 'エーデルの点図記号は「記号」の道具で置けます。'), h('div', { class: 'btns' }, h('button', { class: 'btn', onclick: () => { setTool('marker'); showTab('style') } }, '記号の道具に切り替える')))
  )
}

// ---- 文字を下絵にする（エーデルの「下絵（文字）」）
async function textUnderlayDialog () {
  const v = { text: '', size: 40, font: 'sans-serif', bold: true }
  const ta = h('textarea', { 'aria-label': '下絵にする文字', placeholder: '例：川' })
  ta.addEventListener('input', () => { v.text = ta.value })
  const r = await dialog('文字を下絵にする', h('div', {}, ta,
    numRow('文字の大きさ（高さ）', v.size, n => { v.size = n }, { min: 5, max: 250, step: 1 }),
    selRow('書体', v.font, { 'sans-serif': 'ゴシック体', serif: '明朝体', 'monospace': '等幅' }, f => { v.font = f }),
    checkRow('太字', v.bold, b => { v.bold = b }),
    h('p', { class: 'note' }, '墨字の文字の形を点図にするとき、なぞるための下絵として文字を置きます（印刷はされません）。「自動で点図にする」で輪郭を点にすることもできます。')),
  [{ label: 'キャンセル', value: 'no' }, { label: '下絵にする', value: 'ok', primary: true }])
  if (r !== 'ok' || !v.text.trim()) return
  const lines = v.text.split(/\n/)
  const pxPerMm = 8
  const fontPx = v.size * pxPerMm
  const c = document.createElement('canvas')
  const ctx = c.getContext('2d')
  ctx.font = `${v.bold ? 'bold ' : ''}${fontPx}px ${v.font}`
  const w = Math.ceil(Math.max(...lines.map(l => ctx.measureText(l).width))) + fontPx * 0.2
  c.width = Math.max(10, w); c.height = Math.ceil(lines.length * fontPx * 1.15 + fontPx * 0.2)
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height)
  ctx.fillStyle = '#000'; ctx.font = `${v.bold ? 'bold ' : ''}${fontPx}px ${v.font}`; ctx.textBaseline = 'top'
  lines.forEach((l, i) => ctx.fillText(l, fontPx * 0.1, fontPx * 0.1 + i * fontPx * 1.15))
  const wmm = c.width / pxPerMm; const hmm = c.height / pxPerMm
  const place = { x: (state.doc.page.width - wmm) / 2, y: (state.doc.page.height - hmm) / 2, w: wmm, h: hmm }
  addUnderlayImage({ id: newId('u'), name: `文字「${v.text.slice(0, 10)}」`, src: c.toDataURL('image/png'), ...place, baseW: wmm, baseH: hmm, opacity: 0.4, visible: true })
  commit('underlay', '文字を下絵にする')
  showTab('underlay')
  announce('文字を下絵にしました。', true)
}

// ---- 別の図と比べる（エーデルの「差異表示」）。エーデルの目盛りで点の位置と大きさを比べる
async function compareDialog () {
  pickFile('.tenzoo,.tenzooproj,.json,.edl,.edlx,.sebk', async (file) => {
    try {
      const ext = extOf(file.name)
      let other
      if (ext === 'edl' || ext === 'edlx' || ext === 'sebk') {
        let text = await readLatin1(file)
        if (ext === 'sebk') text = (parseSEBK(text).find(e => /\.edl$/i.test(e.name)) || {}).body
        other = parseEDL(text, { name: file.name }).dots.filter(d => d.side === 'front' && d.size !== 'A').map(d => [d.ux, d.uy, d.size])
      } else {
        const obj = JSON.parse(await file.text())
        const d = isProject(obj) ? readProject(obj).document : obj
        other = documentDots(normalizeDocument(d), { profileId: 'esa721' }).filter(x => x.side === 'front').map(x => [Math.round(x.x / EDL_UNIT_X), Math.round(x.y / EDL_UNIT_Y), x.size])
      }
      const mine = documentDots(state.doc, { profileId: 'esa721' }).filter(x => x.side === 'front' && x.size !== 'A').map(x => [Math.round(x.x / EDL_UNIT_X), Math.round(x.y / EDL_UNIT_Y), x.size])
      const key = d => d.join(',')
      const A = new Set(mine.map(key)); const B = new Set(other.map(key))
      const onlyA = mine.filter(d => !B.has(key(d))); const onlyB = other.filter(d => !A.has(key(d)))
      setMarks([...onlyA.map(d => ({ x: d[0] * EDL_UNIT_X, y: d[1] * EDL_UNIT_Y, kind: 'a' })), ...onlyB.map(d => ({ x: d[0] * EDL_UNIT_X, y: d[1] * EDL_UNIT_Y, kind: 'b' }))])
      const msg = onlyA.length + onlyB.length === 0 ? `「${file.name}」と比べました。点の位置と大きさはすべて同じです。` : `「${file.name}」と比べました。この図にだけある点 ${onlyA.length} 個（赤の印）、比べた図にだけある点 ${onlyB.length} 個（青の印）。Escape で印を消せます。`
      announce(msg, true, 7000)
    } catch (e) { toast('比べられませんでした：' + e.message) }
  })
}

// カーソルの位置を数値で指定
async function moveCursorDialog () {
  const c = state.cursor || [Math.round(state.doc.page.width / 2), Math.round(state.doc.page.height / 2)]
  const v = { x: c[0], y: c[1] }
  const body = h('div', {}, numRow('x', v.x, n => { v.x = n }, { min: 0, max: state.doc.page.width }), numRow('y', v.y, n => { v.y = n }, { min: 0, max: state.doc.page.height }))
  const r = await dialog('カーソルを移動', body, [{ label: 'キャンセル', value: 'no' }, { label: '移動', value: 'ok', primary: true }])
  if (r !== 'ok') return
  setCursor([v.x, v.y])
  canvas.focus()
  cursorMoved(state.cursor)
}

// 数値を指定して図形を追加（スクリーンリーダでも図を作れるように）
async function addByNumbersDialog (preset) {
  const c = state.cursor || [20, 20]
  const v = { type: 'line', x1: c[0], y1: c[1], x2: c[0] + 40, y2: c[1], x: c[0], y: c[1], w: 40, h: 30, cx: c[0] + 20, cy: c[1] + 20, rx: 20, ry: 20, pts: '', text: '', fill: false, n: 6, r: 20, rows: 3, cols: 4, fn: 'parabola', gx: Math.round(state.doc.page.width / 2), gy: Math.round(state.doc.page.height / 2), sx: 15, sy: 15, axes: true }
  if (typeof preset === 'string') v.type = preset
  const body = h('div', {})
  const types = { line: '直線', polyline: '折れ線', polygon: '多角形', regular: '正多角形', rect: '四角形', ellipse: '円・楕円', arc: '円弧', table: '枠線（表・方眼）', graph: '関数のグラフ', dots: '点', braille: '点字', marker: '記号' }
  const draw = () => {
    const kids = [selRow('図形', v.type, types, t => { v.type = t; draw(); setTimeout(() => $('#dlg [data-k="s:図形"]')?.focus(), 0) })]
    const N = (label, key, opts) => numRow(label, v[key], n => { v[key] = n }, { min: -1000, max: 1000, ...opts })
    const T = (label, key, ph) => { const ta = h('textarea', { 'aria-label': label, placeholder: ph }, v[key]); ta.addEventListener('input', () => { v[key] = ta.value }); return h('div', { class: 'geom' }, h('p', { class: 'note', 'aria-hidden': 'true' }, label), ta) }
    if (v.type === 'line') kids.push(N('始点 x', 'x1'), N('始点 y', 'y1'), N('終点 x', 'x2'), N('終点 y', 'y2'))
    else if (v.type === 'polyline' || v.type === 'polygon') kids.push(T('頂点の座標（mm）。x,y を空白で区切る', 'pts', '例：20,20 80,20 50,70'))
    else if (v.type === 'arc') kids.push(T('始点・終点・ふくらみの位置の3点（mm）', 'pts', '例：20,60 80,60 50,40'))
    else if (v.type === 'dots') kids.push(T('点の座標（mm）。x,y を空白で区切る', 'pts', '例：30,30 35,30 40,30'))
    else if (v.type === 'regular') kids.push(N('中心 x', 'cx'), N('中心 y', 'cy'), N('外接円の半径', 'r', { min: 1 }), N('角の数', 'n', { min: 3, max: 60, step: 1, unit: '個' }))
    else if (v.type === 'rect') kids.push(N('左', 'x'), N('上', 'y'), N('幅', 'w', { min: 0.1 }), N('高さ', 'h', { min: 0.1 }))
    else if (v.type === 'ellipse') kids.push(N('中心 x', 'cx'), N('中心 y', 'cy'), N('横半径', 'rx', { min: 0.1 }), N('縦半径', 'ry', { min: 0.1 }))
    else if (v.type === 'braille') { kids.push(N('左上 x', 'x'), N('左上 y', 'y'), T('点字にする文（かな・英数字）', 'text', '例：てんず')) }
    else if (v.type === 'table') kids.push(N('左', 'x'), N('上', 'y'), N('幅', 'w', { min: 1 }), N('高さ', 'h', { min: 1 }), N('行の数', 'rows', { min: 1, max: 40, step: 1, unit: '行' }), N('列の数', 'cols', { min: 1, max: 40, step: 1, unit: '列' }))
    else if (v.type === 'graph') kids.push(selRow('関数', v.fn, Object.fromEntries(Object.entries(GRAPH_FUNCS).map(([k, g]) => [k, g.label])), f => { v.fn = f }), N('原点 x', 'gx'), N('原点 y', 'gy'), N('横の1目盛り', 'sx', { min: 0.5 }), N('縦の1目盛り', 'sy', { min: 0.5 }), checkRow('x 軸と y 軸も描く（矢印付き）', v.axes, b => { v.axes = b }))
    else if (v.type === 'marker') { kids.push(N('中心 x', 'x'), N('中心 y', 'y'), selRow('記号の形', v.shape || 'star', Object.fromEntries(Object.entries(MARKERS).map(([k, m]) => [k, m.label])), sh => { v.shape = sh })) }
    if (['polygon', 'regular', 'rect', 'ellipse'].includes(v.type)) kids.push(checkRow('内側を面で塗る（「図形」タブの面の設定を使います）', v.fill, b => { v.fill = b }))
    kids.push(h('p', { class: 'note' }, '座標は用紙の左上を原点とする mm です。線の点の大きさや間隔は「図形」タブの設定を使います。'))
    setKids(body, ...kids)
  }
  draw()
  const r = await dialog('数値を指定して図形を追加', body, [{ label: 'キャンセル', value: 'no' }, { label: '追加', value: 'ok', primary: true }])
  if (r !== 'ok') return
  const style = structuredClone(state.drawStyle)
  if (v.fill) style.fill = structuredClone(state.drawStyle.fill || state.fillStyle)
  let o = null
  const pts = parsePts(v.pts) || (v.type === 'dots' ? (() => { const n = String(v.pts).split(/[\s,;]+/).filter(Boolean).map(Number); return n.length === 2 && !n.some(isNaN) ? [[n[0], n[1]]] : null })() : null)
  switch (v.type) {
    case 'line': o = { type: 'path', closed: false, points: [[v.x1, v.y1], [v.x2, v.y2]], style }; break
    case 'polyline': case 'polygon': if (pts) o = { type: 'path', closed: v.type === 'polygon', points: pts, style }; break
    case 'arc': if (pts && pts.length === 3) o = { type: 'arc', points: pts, style }; break
    case 'dots': if (pts) o = { type: 'dots', points: pts.map(p => [p[0], p[1], state.dotSize]), style }; break
    case 'regular': {
      const P = []
      for (let i = 0; i < v.n; i++) { const t = -Math.PI / 2 + i * 2 * Math.PI / v.n; P.push([v.cx + v.r * Math.cos(t), v.cy + v.r * Math.sin(t)]) }
      o = { type: 'path', closed: true, points: P, style }
      break
    }
    case 'rect': o = { type: 'rect', x: v.x, y: v.y, w: v.w, h: v.h, rot: 0, style }; break
    case 'ellipse': o = { type: 'ellipse', cx: v.cx, cy: v.cy, rx: v.rx, ry: v.ry, rot: 0, style }; break
    case 'braille': if (v.text.trim()) o = { type: 'braille', x: v.x, y: v.y, text: v.text, dot: 'M', style }; break
    case 'table': o = { type: 'table', x: v.x, y: v.y, w: v.w, h: v.h, rows: Math.round(v.rows), cols: Math.round(v.cols), style }; break
    case 'graph': {
      o = { type: 'graph', fn: v.fn, x: v.gx, y: v.gy, sx: v.sx, sy: v.sy, style }
      if (v.axes) {
        const g = GRAPH_FUNCS[v.fn]; const L = Math.max(Math.abs(g.x0), Math.abs(g.x1)) * v.sx + 8; const H = 4 * v.sy + 8
        for (const pts of [[[v.gx - L, v.gy], [v.gx + L, v.gy]], [[v.gx, v.gy + H], [v.gx, v.gy - H]]]) addObject({ type: 'path', closed: false, points: pts, style: { ...style, dot: 'S', arrow: 'end' } })
      }
      break
    }
    case 'marker': o = { type: 'marker', x: v.x, y: v.y, shape: v.shape || 'star', style: { ...style, dot: 'L', clear: 3.5 } }; break
  }
  if (!o) { announce('座標や文の入力が正しくないため、追加できませんでした。例：20,20 80,20 50,70', true); return }
  const obj = addObject(o)
  if (!obj) return
  state.selection = new Set([obj.id])
  commit()
  announce(`追加しました：${describeObject(obj, state.doc, { detail: false })}`, true)
}

async function init () {
  loadPrefs()
  initTools({
    editBraille, toast, status, announce, cursorMoved, measure,
    bboxOf: o => bboxOf(o, state.doc),
    afterCreate: (o) => { if (state.tool === 'braille') state.selection = new Set([o.id]) }
  })
  // 道具バー
  const toolBtns = $$('#toolbar [data-tool]')
  toolBtns.forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)))
  // 道具バー・タブ：矢印キーで移動（ロービングタブインデックス）
  const roving = (items, e, horizontal) => {
    const i = items.indexOf(document.activeElement)
    if (i < 0) return null
    const next = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    let j = null
    if (next != null && (horizontal ? ['ArrowLeft', 'ArrowRight'] : ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']).includes(e.key)) j = (i + next + items.length) % items.length
    if (e.key === 'Home') j = 0
    if (e.key === 'End') j = items.length - 1
    if (j == null) return null
    e.preventDefault(); e.stopPropagation()
    items[j].focus()
    return items[j]
  }
  $('#toolbar').addEventListener('keydown', e => { const t = roving(toolBtns, e, false); if (t) { toolBtns.forEach(b => { b.tabIndex = b === t ? 0 : -1 }) } })
  const tabs = $$('.tabs [role="tab"]')
  tabs.forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)))
  $('.tabs').addEventListener('keydown', e => { const t = roving(tabs, e, true); if (t) showTab(t.dataset.tab) })
  // 上部バー
  $('#btn-undo').addEventListener('click', doUndo)
  $('#btn-redo').addEventListener('click', doRedo)
  $('#btn-zoom-in').addEventListener('click', () => { zoomTo(state.view.zoom * 1.25); updateChrome() })
  $('#btn-zoom-out').addEventListener('click', () => { zoomTo(state.view.zoom / 1.25); updateChrome() })
  $('#btn-zoom-fit').addEventListener('click', () => { fitPage(); updateChrome() })
  $('#sel-display').addEventListener('change', (e) => { state.display = e.target.value; requestRender() })
  $('#btn-export').addEventListener('click', exportDialog)
  $('#marks-chip').addEventListener('click', () => { setMarks([]); announce('印を消しました。'); canvas.focus() })
  $('#btn-panel').addEventListener('click', () => togglePanel())
  const editDocTitle = async () => {
    const inp = h('input', { type: 'text', value: state.doc.meta.title || '', 'aria-label': '名前（ファイル名）', style: 'width:100%;height:36px;border:1px solid var(--border);border-radius:6px;padding:0 8px;background:var(--surface)' })
    setTimeout(() => inp.select(), 30)
    const r = await dialog('名前（ファイル名）', h('div', {}, inp, h('p', { class: 'note' }, currentFile ? `保存や書き出しのファイル名の元になります。いま開いているファイル（${currentFile.name}）の名前は変わりません。ファイル名も変えるときは「名前を付けて保存」（Ctrl+Shift+S）を使います。` : '保存（名前を付けて保存）や書き出しのファイル名の元になります。')), [{ label: 'キャンセル', value: 'no' }, { label: 'OK', value: 'ok', primary: true }])
    if (r === 'ok' && inp.value.trim()) { state.doc.meta.title = inp.value.trim(); commit('meta') }
  }
  $('#doc-title').addEventListener('click', editDocTitle)
  $('#doc-title').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); editDocTitle() } })
  // メニュー
  const menu = $('#menu'); const mbtn = $('#btn-menu')
  $('#mi-fullscreen').hidden = !fullscreenOk() // 全画面は、使えるブラウザだけ（iPhone の Safari などは使えない）
  const items = $$('[role^="menuitem"]', menu).filter(b => !b.hidden)
  const closeMenu = (focusBtn) => { menu.hidden = true; mbtn.setAttribute('aria-expanded', 'false'); if (focusBtn) mbtn.focus() }
  const openMenu = (last = false) => { updateEditMenu(); updateViewMenu(); menu.hidden = false; mbtn.setAttribute('aria-expanded', 'true'); (last ? items[items.length - 1] : items[0]).focus() }
  mbtn.addEventListener('click', (e) => { e.stopPropagation(); menu.hidden ? openMenu() : closeMenu() })
  mbtn.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openMenu(e.key === 'ArrowUp') } })
  document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target)) closeMenu() })
  menu.addEventListener('keydown', e => {
    const i = items.indexOf(document.activeElement)
    if (e.key === 'Escape' || e.key === 'Tab') { if (e.key === 'Escape') e.preventDefault(); closeMenu(e.key === 'Escape'); return }
    const j = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: items.length - 1 }[e.key]
    if (j != null) { e.preventDefault(); items[(j + items.length) % items.length].focus() }
  })
  menu.addEventListener('click', (e) => {
    const item = e.target.closest('[data-cmd]')
    if (!item) return
    const cmd = item.dataset.cmd
    if (item.getAttribute('aria-disabled') === 'true') { announce(`「${item.firstChild.textContent.trim()}」は、いまは使えません（${/^(undo|redo)$/.test(cmd) ? '変更履歴がありません' : /^paste/.test(cmd) ? 'コピーした図形がありません' : /^page-/.test(cmd) ? 'その向きにはページがありません' : cmd === 'view-underlay' ? '下絵がありません' : cmd === 'sel-round' ? '折れ線・多角形を選んでください' : cmd === 'insert-reading-arrow' ? '用紙が横置きのときだけ使えます（用紙の設定で横置きに）' : cmd === 'revert' ? revertReason(currentFile) : '図形を選んでください'}）。`); return }
    closeMenu(true)
    ;({
      new: newDoc,
      open: openDialog,
      recent: recentDialog,
      library: libraryDialog,
      save: saveOverwrite,
      'save-as': saveAs,
      export: exportDialog,
      history: historyDialog,
      'figure-info': () => figureInfoDialog(),
      'figure-center': () => figureCenterDialog(),
      'figure-scale': () => figureScaleDialog(),
      'figure-outside': () => selectOutside(),
      'figure-tidy': () => tidyFigure(),
      'sel-scale': () => scaleDialog(),
      'sel-rotate-copy': () => rotateCopyDialog(),
      'sel-mirror-x': () => copyTransformed('mirrorX'),
      'sel-mirror-y': () => copyTransformed('mirrorY'),
      'sel-point': () => copyTransformed('point'),
      'sel-round': () => roundCornersDialog(),
      'role-table': () => roleTableDialog(),
      'zoom-in': () => viewZoomBy(1.25),
      'zoom-out': () => viewZoomBy(1 / 1.25),
      'view-fit-page': viewFitPage,
      'view-actual': viewActual,
      'view-fit-selection': viewFitSelection,
      'view-fit-drawing': viewFitDrawing,
      'view-zoom': zoomDialog,
      'display-dots': () => setDisplay('dots'),
      'display-both': () => setDisplay('both'),
      'display-vector': () => setDisplay('vector'),
      'display-tactile': () => setDisplay('tactile'),
      'view-ruler': () => toggleView('showRuler'),
      'view-grid': () => toggleView('showGrid'),
      'view-center': () => toggleView('showCenter'),
      'view-cells': () => toggleView('showCells'),
      'view-reading': () => toggleView('showReading'),
      'view-aux': () => toggleView('showAux'),
      'view-underlay': toggleUnderlays,
      'page-prev': () => viewPageStep(-1),
      'page-next': () => viewPageStep(1),
      'view-panel': togglePanel,
      'view-fullscreen': toggleFullscreen,
      'theme-auto': () => setThemeMode('auto'),
      'theme-light': () => setThemeMode('light'),
      'theme-dark': () => setThemeMode('dark'),
      'view-design': () => { showTab('page'); announce('画面のデザインは、出力タブの「画面」で選べます。') },
      'view-guides': () => toggleView('showGuides'),
      'view-print-area': () => toggleView('showPrintArea'),
      'guides-dialog': guidesDialog,
      'guides-clear': () => { if (!(state.guides || []).length) { announce('ガイドはありません。'); return } setGuides([], 'ガイドをすべて消しました。') },
      'lock-guides': () => toggleSnap('lockGuides'),
      'snap-grid': () => toggleSnap('snapGrid'),
      'snap-guides': () => toggleSnap('snapGuides'),
      'snap-dots': () => toggleSnap('snapDots'),
      'snap-cells': () => toggleSnap('snapCells'),
      'snap-length': () => toggleSnap('snapLength'),
      undo: doUndo,
      redo: doRedo,
      cut: editCut,
      copy: editCopy,
      paste: () => editPasteFromMenu(false),
      'paste-in-place': () => editPasteFromMenu(true),
      duplicate: editDuplicate,
      delete: editDelete,
      'select-all': editSelectAll,
      'select-none': editSelectNone,
      'select-inverse': editSelectInverse,
      'order-forward': () => editOrder('forward'),
      'order-backward': () => editOrder('backward'),
      'order-front': () => editOrder('front'),
      'order-back': () => editOrder('back'),
      'flip-h': () => editTransform('flip-h'),
      'flip-v': () => editTransform('flip-v'),
      'rotate-r': () => editTransform('rotate-r'),
      'rotate-l': () => editTransform('rotate-l'),
      align: alignDialog,
      group: () => hasSel() ? createGroupDialog() : announce('グループにする図形を選んでください。'),
      ungroup: ungroupSelection,
      'import-tenzoo': () => pickFile('.tenzoo,.tenzooproj,.json', importTenzoo),
      'import-edel': () => pickFile('.edl,.edlx,.ezi,.sebk', files => openFiles(files, { mode: 'layer' }), true),
      'import-script': () => pickFile('.tzs', importScriptFile),
      'import-tzk': () => pickFile('.tzk', openTZK),
      'import-library': () => importLibraryDialog(),
      'import-example': () => importExampleDialog(),
      'import-braille-file': () => pickFile('.txt,.bes,.brf,.brl,text/plain', importBrailleFile),
      'import-braille-text': () => importBrailleTextDialog(),
      'import-csv': () => pickFile('.csv,.tsv,.txt,text/csv', importCSV),
      'import-geojson': () => pickFile('.geojson,.json,application/geo+json', importGeoJSON),
      'import-image-dots': () => pickFile('image/*', async f => { const u = await importImage(f); if (u) autoDotsDialog(u) }),
      'import-text-underlay': () => textUnderlayDialog(),
      'import-parts': () => pickFile('.json', importPartsFile),
      'save-edl': () => { saveEdel(drawingLayers(state.doc).filter(l => l.visible).map(l => l.id), baseName(), 'edl').catch(err => toast(err.message)) },
      'import-image': () => pickFile('image/*,.svg', importImage),
      'import-svg': () => pickFile('.svg,image/svg+xml', importSVG),
      'add-numeric': addByNumbersDialog,
      'insert-braille': () => addByNumbersDialog('braille'),
      'insert-marker': () => addByNumbersDialog('marker'),
      'insert-table': () => addByNumbersDialog('table'),
      'insert-parts': () => { showTab('parts'); announce('部品のタブを開きました。部品を選んで、図に置けます。') },
      'insert-title': () => insertTitleDialog(),
      'insert-page-number': () => insertPageNumberDialog(),
      'insert-legend': () => insertLegendDialog(),
      'insert-numberline': () => insertNumberLineDialog(),
      'insert-north': () => insertNorthDialog(),
      'insert-reading-arrow': () => insertReadingArrow(),
      summary: () => announce(docSummary(), true),
      check: checkDialog,
      compare: compareDialog,
      script: () => scriptDialog(),
      'clear-marks': () => { setMarks([]); announce('印を消しました。') },
      graph: () => addByNumbersDialog('graph'),
      chart: () => chartDialog(),
      split: () => splitDialog(),
      'aux-grid': () => auxGridDialog(),
      'aux-lines': () => auxLinesDialog(),
      'aux-clear': () => clearAux(),
      print: () => printDialog(),
      'save-copy': () => saveCopy(),
      revert: () => revertFile(),
      'export-again': () => exportAgain(),
      'send-esa721': () => sendDialog(),
      'page-setup': () => { showTab('page'); $('#tabbtn-page').focus(); announce('出力タブを開きました。用紙の大きさ・向き・出力先・裏点使用モードなどを設定できます。') },
      'file-info': () => fileInfoDialog(),
      help: helpDialog,
      'command-search': () => commandSearchDialog(),
      shortcuts: () => shortcutsDialog(),
      manuals: () => manualsDialog(),
      examples: () => examplesDialog(),
      changes: () => changesDialog(),
      'check-update': () => checkUpdate(),
      'storage-info': () => storageDialog(),
      'report-info': () => reportDialog(),
      guide: guideDialog,
      practice: practiceDialog,
      about: aboutDialog
    })[cmd]?.()
  })
  // ドラッグ＆ドロップで開く
  const cw = $('#canvas-wrap')
  cw.addEventListener('dragover', e => { e.preventDefault() })
  cw.addEventListener('drop', async e => {
    e.preventDefault()
    const files = [...e.dataTransfer.files]
    if (!files.length) return
    // 取っ手（上書き保存の先）は、drop の中ですぐに求める（あとでは取れない）
    const hp = [...e.dataTransfer.items].filter(it => it.kind === 'file').map(it => it.getAsFileSystemHandle ? it.getAsFileSystemHandle().catch(() => null) : Promise.resolve(null))
    const handles = (await Promise.all(hp)).map(x => x && x.kind === 'file' ? x : null)
    openFiles(files, { handles: handles.length === files.length ? handles : [] })
  })

  document.addEventListener('keydown', onKey)
  document.addEventListener('paste', onPaste)
  document.addEventListener('keyup', e => { if (e.key === ' ') setSpace(false) })
  window.addEventListener('resize', resize)
  // 閉じる・隠れるときはすぐ保存。自動保存に失敗しているときだけ警告する
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') autosaveNow() })
  window.addEventListener('pagehide', () => { autosaveNow() })
  window.addEventListener('beforeunload', e => { if (autosavePending) autosaveNow(); if (state.dirty && !autosaveOk) { e.preventDefault(); e.returnValue = '' } })
  new ResizeObserver(resize).observe(cw)

  resize()
  fitPage()
  setTool('select', { quiet: true })
  showTab('style', false)
  await loadParts()
  // 前回の編集状態を戻す（このブラウザの自動保存から。古い版の自動保存にも対応）
  let restored = false
  const sample = new URLSearchParams(location.search).get('sample')
  if (!sample) {
    try {
      const p = await storage.get('autosave')
      if (p && isProject(p)) {
        const d = p.document
        const has = d && ((d.layers || []).some(l => (l.objects || []).length || (l.images || []).length) || (d.underlays || []).length || (p.history && p.history.undo && p.history.undo.length))
        if (has) {
          loadProject(p, { restoring: true }); restored = true
          const f = await storage.get('autosave-file')
          currentFile = restoredFile(f)
        }
      }
      if (!restored) {
        const old = localStorage.getItem('tenzoo:autosave')
        if (old) { const d = JSON.parse(old); if (d.layers && d.layers.some(l => l.objects.length)) { loadDocument(d); fitPage(); restored = true } }
      }
    } catch (e) { console.warn(e) }
  }
  updateChrome()
  status()
  if (restored) {
    const hl = historyList()
    toast(`前回の編集状態を戻しました（変更履歴 ${hl.done.length + hl.undone.length} 件。元に戻す・やり直すも続けて使えます）。`)
  } else hint('道具を選んで描きはじめましょう。メニュー（☰）から .edl や画像も開けます。')

  // オフラインで使えるように（対応ブラウザのみ）
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(() => {})
  }
  if (sample === 'demo') loadDemo()
}

// デモ用の図
function loadDemo () {
  const doc = newDocument('EB5')
  doc.meta.title = 'デモ：家と木'
  const L1 = doc.layers[0]; L1.name = '外形'
  const st = (patch = {}) => ({ ...defaultStyle(), ...patch })
  L1.objects.push(
    { id: newId(), type: 'rect', x: 40, y: 110, w: 70, h: 60, rot: 0, style: st() },
    { id: newId(), type: 'path', closed: true, points: [[35, 110], [75, 75], [115, 110]], style: st({ dot: 'L', spacing: 2.2 }) },
    { id: newId(), type: 'rect', x: 66, y: 140, w: 18, h: 30, rot: 0, style: st({ fill: { ...defaultFill(), pattern: 'hlines', spacing: 2.5 } }) },
    { id: newId(), type: 'path', closed: false, points: [[10, 170], [172, 170]], style: st({ dot: 'L' }) }
  )
  const L2 = { id: newId('L'), name: '木', visible: true, locked: false, color: '#15803d', objects: [] }
  L2.objects.push(
    { id: newId(), type: 'ellipse', cx: 145, cy: 115, rx: 20, ry: 24, rot: 0, style: st({ fill: { ...defaultFill(), pattern: 'hex', spacing: 3 } }) },
    { id: newId(), type: 'rect', x: 141, y: 139, w: 8, h: 31, rot: 0, style: st({ fill: { ...defaultFill(), pattern: 'vlines', spacing: 2.4, inset: 1.2 } }) }
  )
  const L3 = { id: newId('L'), name: '点字', visible: true, locked: false, color: '#7e22ce', objects: [] }
  L3.objects.push({ id: newId(), type: 'braille', x: 40, y: 190, text: 'いえと き', dot: 'M', style: st() })
  doc.layers.push(L2, L3)
  loadDocument(doc)
  fitPage()
}

init()
