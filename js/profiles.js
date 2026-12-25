// @ts-check
// 出力先（点字プリンタ・立体コピー）のプロファイル
// 図面はベクトルで持ち、出力の直前にここで決めた格子・点の大きさに合わせる。
// 新しいプリンタは、この一覧に足せば使えるようにしてある。

import { FULL } from './edition.js'
/** @import { Profile, PaperSpec, Page, TzDocument, DocSettings } from '../types/tenzoo.js' */
/** @typedef {Pick<Page, 'paper' | 'width' | 'height'> & Partial<Page>} PageLike 用紙（page。paper・width・height があればよい） */

// tenzoo の点の大きさの区分（論理名）。表示用の直径は mm
/** @type {Record<string, { label: string, d: number, aux?: boolean }>} */
export const DOT_SIZES = {
  L: { label: '大点', d: 1.6 },
  M: { label: '中点', d: 1.2 },
  S: { label: '小点', d: 0.8 },
  A: { label: '補点', d: 0.9, aux: true } // 作図の目印。印刷・書き出しはしない（エーデルの「補」点）
}
/** @type {Record<string, number>} */
export const SIZE_ORDER = { A: -1, S: 0, M: 1, L: 2 }

/** @type {Record<string, Profile>} */
export const PROFILES = {
  esa721: {
    id: 'esa721',
    label: 'ESA721（エーデル互換）',
    kind: 'emboss',
    // エーデル（.edl）座標の1目盛り（エーデルの「ドット」）。
    // 横は ESA721 の1ステップ 0.3454mm。縦は ESA721 の1ステップ 0.3175mm を、エーデル・EBP が印刷時の
    // 縦横比の補正（100%）で 1.0571 倍に伸ばすので約 0.3356mm（エーデルの1行 31 ドット ≒ ESA721 の 33 ステップ）
    grid: { dx: 0.3454, dy: 0.3175 * 1.0571, ox: 0, oy: 0 },
    sizes: { L: true, M: true, S: true },
    minDist: 1.0,
    note: '3種類の点（小・中・大）。座標はエーデル（.edl）の格子（ESA721 の1ステップ）に合わせます。'
  },
  generic25: {
    id: 'generic25',
    label: '汎用点字プリンタ（2.5mm格子・1種類の点）',
    kind: 'emboss',
    grid: { dx: 2.5, dy: 2.5, ox: 0, oy: 0 },
    sizes: { M: true },
    minDist: 2.4,
    note: '点の位置が粗い格子に限られる機種向けの目安です。機種に合わせて格子を変えてください。'
  },
  dpi20: {
    id: 'dpi20',
    label: '20dpi 格子のプリンタ（約1.27mm）',
    kind: 'emboss',
    grid: { dx: 25.4 / 20, dy: 25.4 / 20, ox: 0, oy: 0 },
    sizes: { L: true, M: true, S: true },
    minDist: 1.2,
    note: '20dpi 前後の格子で点の高さを変えられる機種向けの目安です。'
  },
  swell: {
    id: 'swell',
    label: '立体コピー（カプセルペーパー）',
    kind: 'swell',
    grid: null,
    sizes: { L: true, M: true, S: true },
    minDist: 0.6,
    note: '格子に合わせず、黒く塗った点・面をそのまま印刷します（PDF・PNG・SVG）。'
  },
  thermo: {
    id: 'thermo',
    label: 'サーモフォームの原型（3D プリンタ）',
    kind: 'thermo',
    grid: null,
    sizes: { L: true, M: true, S: true },
    minDist: 0.6,
    note: '格子に合わせず、線・面・点に高さを付けた原型を STL に書き出します。3D プリンタで出力し、サーモフォーム（真空成形）の型にします。'
  },
  free: {
    id: 'free',
    label: '格子なし（ベクトルそのまま）',
    kind: 'vector',
    grid: null,
    sizes: { L: true, M: true, S: true },
    minDist: 0,
    note: '格子に合わせません。'
  }
}

// ---- 版（js/edition.js）：この版で使える出力先・用紙。EDITION が 'public' なら ESA721 への出力だけ
const PUBLIC_PROFILES = ['esa721']
const PUBLIC_PAPERS = ['EB5', 'EA4']
/** この版で使える出力先か @param {string} id */
export const profileAvailable = id => FULL || PUBLIC_PROFILES.includes(id)
/** この版で使える用紙か @param {string} key */
export const paperAvailable = key => FULL || PUBLIC_PAPERS.includes(key)
/**
 * 出力先の選択肢（id → 表示名）。current（今の図の出力先）は、選べない出力先でも残す（開いた図の設定を変えない）
 * @param {string} [current]
 * @returns {Record<string, string>}
 */
export function profileChoices (current) {
  return Object.fromEntries(Object.values(PROFILES).filter(p => profileAvailable(p.id) || p.id === current).map(p => [p.id, p.label]))
}
/**
 * この版で開けない図なら、その理由（ESA721 だけの版で、立体コピー・サーモフォームの原型・3D プリント触図の図）。開けるなら ''
 * @param {{ page?: PageLike, profile?: string } | null | undefined} doc
 */
export function editionIssue (doc) {
  if (FULL || !doc) return ''
  if ((doc.page && (isSwellPaper(doc.page) || isThermoPaper(doc.page))) || doc.profile === 'swell' || doc.profile === 'thermo') {
    return 'この図は立体コピー・サーモフォームの原型・3D プリント触図の図です。この版は ESA721（点字プリンタ）への出力だけなので、開けません。'
  }
  return ''
}

/**
 * @param {string | null | undefined} id
 * @returns {Profile}
 */
export function getProfile (id) {
  return (id && PROFILES[id]) || PROFILES.esa721
}

/**
 * 点の大きさをプロファイルで使えるものに置き換える
 * @param {Profile} profile
 * @param {string} size
 * @returns {string}
 */
export function mapSize (profile, size) {
  if (profile.sizes[size]) return size
  const order = ['M', 'L', 'S']
  return order.find(s => profile.sizes[s]) || 'M'
}

/**
 * @param {Profile} profile
 * @param {number} x
 * @param {number} y
 * @returns {number[]}
 */
export function snapToGrid (profile, x, y) {
  const g = profile.grid
  if (!g) return [x, y]
  return [g.ox + Math.round((x - g.ox) / g.dx) * g.dx, g.oy + Math.round((y - g.oy) / g.dy) * g.dy]
}

// 用紙。EB5 / EA4 はエーデル・ESA721 の「B5」「A4」（点字用紙。ISO の B5・A4 とは別）
// area: ESA721 で点を打てる範囲（edl 座標の目盛り）。B5 は 32マス×22行、A4 は 40マス×24行
/** @type {Record<string, PaperSpec>} */
export const PAPERS = {
  // area: エーデルの作図領域の最後の点の位置（B5 は 480×684 点＝x 0～479・y 0～683、A4 は 600×745 点）。
  // 縦横比の補正（100%）を掛けて印刷すると、B5 の y 683 は ESA721 の 725 行、A4 の y 744 は 790 行付近になる
  EB5: { label: '点字用紙 B5（8×10インチ・32マス×22行）', w: 203.2, h: 254, edl: 'B5', cols: 32, rows: 22, area: { x: 479, y: 683 } },
  EA4: { label: '点字用紙 A4（10×11インチ・40マス×24行）', w: 254, h: 279.4, edl: 'A4', cols: 40, rows: 24, area: { x: 599, y: 744 } },
  B5: { label: 'B5 縦 (182×257)', w: 182, h: 257 },
  B5L: { label: 'B5 横 (257×182)', w: 257, h: 182 },
  A4: { label: 'A4 縦 (210×297)', w: 210, h: 297 },
  A4L: { label: 'A4 横 (297×210)', w: 297, h: 210 },
  A3: { label: 'A3 縦 (297×420)', w: 297, h: 420 },
  // 立体コピー用紙（カプセルペーパー）：点ではなく、黒い線・面で描く「立体コピーの描画モード」になる（swell.js）
  SB5: { label: '立体コピー用紙 B5（182×257）', w: 182, h: 257, swell: true },
  SB4: { label: '立体コピー用紙 B4（257×364）', w: 257, h: 364, swell: true },
  SA4: { label: '立体コピー用紙 A4（210×297）', w: 210, h: 297, swell: true },
  SA3: { label: '立体コピー用紙 A3（297×420）', w: 297, h: 420, swell: true },
  // サーモフォームの原型（3D プリンタで出力する型）：線・面・点に高さを付ける「サーモフォームの原型モード」になる（thermo.js）
  // 真空成形機は Vaquform DT2 だけを対象にする。描く大きさは既定でその成形範囲 280×200mm。3D プリンタのビルドプレートに
  // 合わせて、それ以下の任意の大きさにもできる（幅 ≦ 280、高さ ≦ 200。向きは変えない）
  TDT2: { label: 'サーモフォーム原型 Vaquform DT2（280×200 以下）', w: 280, h: 200, thermo: true, adjustable: true },
  // 3D プリント触図：3D プリンタで出力した物を、真空成形せずにそのまま触る。高さの付け方は原型モードと同じで、
  // 空気穴など真空成形のための加工と、真空成形のための検査をしない（direct）。大きさは 400×400mm 以下で自由に決める
  // （w・h は最大。作ったときの大きさは dw・dh の 300×300mm）。3D プリンタのプリセットは PRINTERS_3D
  T3D: { label: '3D プリント触図（そのまま触る・400×400 以下）', w: 400, h: 400, dw: 300, dh: 300, thermo: true, direct: true, adjustable: true },
  CUSTOM: { label: 'ユーザー定義', w: 200, h: 200 }
}

// ---- 用紙の大きさと、使える機器
// 機器の用紙の条件（各社の公開資料による。機種・ファームウェアの版で違うことがあるので、最終的には機器の仕様書で確かめる）
//   ESA721（JTR）       … 連続紙。本体のディップスイッチ SW3 で 10 インチ（8×10 インチ・32 マス×22 行）か
//                         11 インチ（10×11 インチ・40 マス×24 行）の用紙を選ぶ（edlprt による説明書の解析）
//   Index Everest-D V5  … 単票（1 枚ずつの用紙）。幅 297 mm まで、大きさは利用者が決められる（名刺から A3 くらいまで）
//   Index Basic-D V5・FanFold-D V5 … 連続紙（トラクター送り）。幅はおよそ 89～325 mm（FanFold-D は 127 mm から）。
//                         1 ページの長さは機器で設定する（設定できる範囲は公開資料で確かめられなかった）
//   立体コピー           … 実寸の PDF・PNG をカプセルペーパーに印刷して熱を通す。多く使われる紙は A4
const INDEX_SHEET_MAX = { w: 297, h: 420 }
const INDEX_FANFOLD = { min: 89, max: 325 }
const SWELL = { w: 210, h: 297 }

/**
 * 用紙（page: { paper, width, height }）を使える機器。
 * 戻り値: [{ id, name, short, ok, note }]（id: 'esa721' | 'index-sheet' | 'index-fanfold' | 'swell' | 'thermo' | 'print3d'）
 * ESA721 だけの版（js/edition.js）は ESA721 だけを返す。
 * @param {PageLike} page
 * @returns {{ id: string, name: string, short: string, ok: boolean, note: string }[]}
 */
export function paperDevices (page) {
  const all = allPaperDevices(page)
  return FULL ? all : all.filter(d => d.id === 'esa721')
}
/** @param {PageLike} page */
function allPaperDevices (page) {
  const w = +page.width; const h = +page.height
  const p = PAPERS[page.paper]
  if (p && p.thermo && p.direct) { // 3D プリント触図：紙には印刷せず、出力した物をそのまま触る
    return [
      { id: 'esa721', name: 'ESA721', short: 'ESA721', ok: false, note: 'ESA721：× 3D プリント触図は点字プリンタで打たない' },
      { id: 'index-sheet', name: 'Index Everest-D V5（単票）', short: 'Index', ok: false, note: 'Index（点字プリンタ）：× 3D プリント触図は点字プリンタで打たない' },
      {
        id: 'print3d', name: '3D プリンタ（そのまま触る触図）', short: '3D プリンタ', ok: true,
        note: `3D プリンタ：○ STL に書き出して出力し、そのまま触る（真空成形しない）。造形できる範囲が ${fmt(w)}×${fmt(h)} mm 以上のプリンタが要る`
      }
    ]
  }
  if (p && p.thermo) { // サーモフォームの原型：紙には印刷しない
    return [
      { id: 'esa721', name: 'ESA721', short: 'ESA721', ok: false, note: 'ESA721：× サーモフォームの原型は点字プリンタで打たない' },
      { id: 'index-sheet', name: 'Index Everest-D V5（単票）', short: 'Index', ok: false, note: 'Index（点字プリンタ）：× サーモフォームの原型は点字プリンタで打たない' },
      {
        id: 'thermo', name: '3D プリンタ（Vaquform DT2 で真空成形する原型）', short: '3D プリンタ', ok: true,
        note: `3D プリンタ：○ 原型を STL に書き出して出力し、Vaquform DT2（成形範囲 280×200 mm、シート 330×250 mm）で真空成形する。造形できる範囲が ${fmt(w)}×${fmt(h)} mm 以上のプリンタが要る`
      }
    ]
  }
  if (p && p.swell) { // 立体コピー用紙：点字プリンタには通さない
    const name = p.label.replace(/（.*$/, '')
    return [
      { id: 'esa721', name: 'ESA721', short: 'ESA721', ok: false, note: 'ESA721：× 立体コピー用紙は点字プリンタに通さない' },
      { id: 'index-sheet', name: 'Index Everest-D V5（単票）', short: 'Index', ok: false, note: 'Index（点字プリンタ）：× 立体コピー用紙は点字プリンタに通さない' },
      {
        id: 'swell', name: '立体コピー', short: '立体コピー', ok: true,
        note: `立体コピー：○ ${name}に実寸の PDF・PNG・SVG を印刷し、現像機（熱を通す機械）に通す` + (w * h > SWELL.w * SWELL.h + 1 ? '。A4 より大きいので、その大きさを通せる現像機が必要' : '')
      }
    ]
  }
  const esa = !!(p && p.edl)
  const fitsA4 = (w <= SWELL.w + 0.5 && h <= SWELL.h + 0.5) || (h <= SWELL.w + 0.5 && w <= SWELL.h + 0.5)
  return [
    {
      id: 'esa721', name: 'ESA721', short: 'ESA721', ok: esa,
      note: esa
        ? `ESA721：○ 本体のディップスイッチ SW3 を ${p.edl === 'A4' ? '11 インチ（10×11 インチ）' : '10 インチ（8×10 インチ）'}の用紙に合わせる。エーデル（.edl）・ESA721 用のデータ（.esa）に書き出せる`
        : 'ESA721：× ESA721 の用紙（8×10 インチ・10×11 インチの連続紙）ではない'
    },
    {
      id: 'index-sheet', name: 'Index Everest-D V5（単票）', short: 'Index', ok: w <= INDEX_SHEET_MAX.w + 0.5 && h <= INDEX_SHEET_MAX.h + 0.5,
      note: w <= INDEX_SHEET_MAX.w + 0.5 && h <= INDEX_SHEET_MAX.h + 0.5
        ? `Index Everest-D V5（単票）：○ 幅 ${fmt(w)} mm・長さ ${fmt(h)} mm の用紙を、機器の設定で用紙の大きさとして決める`
        : `Index Everest-D V5（単票）：× 幅 297 mm・長さ 420 mm（A3）まで`
    },
    {
      id: 'index-fanfold', name: 'Index Basic-D・FanFold-D V5（連続紙）', short: 'Index', ok: w >= INDEX_FANFOLD.min - 0.5 && w <= INDEX_FANFOLD.max + 0.5,
      note: w >= INDEX_FANFOLD.min - 0.5 && w <= INDEX_FANFOLD.max + 0.5
        ? `Index Basic-D・FanFold-D V5（連続紙）：○ 幅 ${fmt(w)} mm（${fmt(w / 25.4)} インチ）の連続紙で、1 ページの長さを ${fmt(h)} mm（${fmt(h / 25.4)} インチ）にする（この長さを機器で設定できるかは、機器の仕様で確かめる）${w < 127 ? '。FanFold-D は幅 127 mm から' : ''}`
        : `Index Basic-D・FanFold-D V5（連続紙）：× 幅およそ 89～325 mm の連続紙だけ`
    },
    {
      id: 'swell', name: '立体コピー', short: '立体コピー', ok: fitsA4,
      note: fitsA4
        ? '立体コピー：○ A4 のカプセルペーパーに収まる。実寸の PDF・PNG を印刷して使う'
        : '立体コピー：△ A4 より大きい（その大きさのカプセルペーパーと、通せる機械が必要）'
    }
  ]
}
const fmt = (/** @type {number} */ v) => String(Math.round(v * 10) / 10)

/**
 * 用紙の選択肢に付ける短い説明（使える機器の名前）。例：'ESA721・Index'
 * @param {PageLike} page
 * @returns {string}
 */
export function paperDeviceSummary (page) {
  /** @type {string[]} */
  const names = []
  for (const d of paperDevices(page)) if (d.ok && !names.includes(d.short)) names.push(d.short)
  return names.length ? names.join('・') : '（この中の機器には合わない）'
}

/**
 * 用紙の選択肢（キー → 表示名）。表示名に、使える機器を付ける
 * ESA721 だけの版（js/edition.js）は点字用紙（B5・A4）だけ。current（今の図の用紙）は、選べない用紙でも残す（開いた図の設定を変えない）
 * @param {string} [current]
 * @returns {Record<string, string>}
 */
export function paperChoices (current) {
  return Object.fromEntries(Object.entries(PAPERS).filter(([k]) => paperAvailable(k) || k === current).map(([k, v]) => [k, k === 'CUSTOM' ? `${v.label}（幅・高さで決まる）` : `${v.label} — ${paperDeviceSummary({ paper: k, width: v.w, height: v.h })}`]))
}

/** 立体コピー用紙か（立体コピーの描画モードになる） */
/** @type {(page: PageLike | null | undefined) => boolean} */
export const isSwellPaper = page => !!(page && PAPERS[page.paper] && PAPERS[page.paper].swell)
/** @type {(doc: TzDocument | null | undefined) => boolean} */
export const isSwellDoc = doc => !!doc && isSwellPaper(doc.page)
/** サーモフォームの原型の用紙か（サーモフォームの原型モードになる） */
/** @type {(page: PageLike | null | undefined) => boolean} */
export const isThermoPaper = page => !!(page && PAPERS[page.paper] && PAPERS[page.paper].thermo)
/** 用紙を選んだとき・作ったときの大きさ（大きさを変えられる用紙は、最大の w・h と別に dw・dh を持つことがある） */
/**
 * @param {string} paperKey
 * @returns {{ w: number, h: number }}
 */
export function paperDefaultSize (paperKey) {
  const p = PAPERS[paperKey] || PAPERS.EB5
  return { w: p.dw || p.w, h: p.dh || p.h }
}

/**
 * 3D プリント触図（T3D）の大きさのプリセット：3D プリンタの造形範囲に収まる大きさ（幅×奥行き mm）。
 * 台の板の大きさになる。縦横を入れ替えて使ってもよい（matchPrinter3D は両方の向きで探す）
 */
export const PRINTERS_3D = {
  mini: { label: 'Original Prusa MINI / Bambu A1 mini', w: 175, h: 175 },
  a2l: { label: 'Bambu A2L', w: 330, h: 320 },
  s5: { label: 'Ultimaker S5', w: 330, h: 240 }
}
/**
 * 今の大きさに合うプリセットの名前（なければ null）。rotated：縦横を入れ替えた向きか
 * @param {number} w
 * @param {number} h
 * @returns {{ key: string, rotated: boolean } | null}
 */
export function matchPrinter3D (w, h) {
  for (const [k, p] of Object.entries(PRINTERS_3D)) {
    if (Math.abs(p.w - w) < 0.05 && Math.abs(p.h - h) < 0.05) return { key: k, rotated: false }
    if (Math.abs(p.h - w) < 0.05 && Math.abs(p.w - h) < 0.05) return { key: k, rotated: true }
  }
  return null
}

/** 大きさを変えられる用紙（サーモフォームの原型）で使える最小の幅・高さ（mm） */
export const MIN_ADJUSTABLE = 20
/**
 * 大きさを変えられる用紙の幅・高さを、その用紙の大きさ以下・最小値以上にする
 * @param {string} paperKey
 * @param {number | string} w
 * @param {number | string} h
 * @returns {{ width: number, height: number }}
 */
export function clampAdjustable (paperKey, w, h) {
  const p = PAPERS[paperKey]
  /** @param {number | string} v @param {number} max */
  const c = (v, max) => Math.min(max, Math.max(MIN_ADJUSTABLE, Math.round((+v || max) * 10) / 10))
  return { width: c(w, p.w), height: c(h, p.h) }
}
/** @type {(doc: TzDocument | null | undefined) => boolean} */
export const isThermoDoc = doc => !!doc && isThermoPaper(doc.page)
/** 3D プリント触図の用紙か（原型モードと同じく高さで描くが、真空成形せずにそのまま触る。空気穴などの加工をしない） */
/** @type {(page: PageLike | null | undefined) => boolean} */
export const isDirectPaper = page => !!(page && PAPERS[page.paper] && PAPERS[page.paper].thermo && PAPERS[page.paper].direct)
/** @type {(doc: TzDocument | null | undefined) => boolean} */
export const isDirectDoc = doc => !!doc && isDirectPaper(doc.page)
/** 高さで描く図の呼び名：'3D プリント触図' | 'サーモフォームの原型' */
/** @type {(doc: TzDocument | null | undefined) => string} */
export const thermoName = doc => isDirectDoc(doc) ? '3D プリント触図' : 'サーモフォームの原型'
/** 点ではなくインク（線・面・点）で描く用紙か：立体コピー・サーモフォームの原型 */
/** @type {(page: PageLike | null | undefined) => boolean} */
export const isInkPaper = page => isSwellPaper(page) || isThermoPaper(page)
/** @type {(doc: TzDocument | null | undefined) => boolean} */
export const isInkDoc = doc => !!doc && isInkPaper(doc.page)
/** 用紙で決まる出力先（プロファイル）：'swell' | 'thermo' | null（どちらでもない） */
/** @type {(paperKey: string) => 'swell' | 'thermo' | null} */
export const inkProfileOf = paperKey => PAPERS[paperKey] && PAPERS[paperKey].swell ? 'swell' : PAPERS[paperKey] && PAPERS[paperKey].thermo ? 'thermo' : null

// ---- 点字の定位置（マス目）。エーデルの片面タイプは 1 行 31 ドット、両面タイプは 39 ドット
// （『まねて覚える点図入門』p46：点字の 3 の点と次の行の 1 の点の間が、片面 17・両面 25 ドット。1 の点と 3 の点の間 14 ドット）
/** @type {Record<string, number>} */
export const CELL_LINE_UNITS = { single: 31, double: 39 }
/** @type {(settings: DocSettings | null | undefined) => number} */
export const cellLineUnits = settings => CELL_LINE_UNITS[(settings && settings.cellLayout) || 'single'] || 31

// ---- 点字用紙の横置き（D1）
// 画面と .tenzoo では横置きのまま描き、点字プリンタ（紙を縦に通す ESA721）へ書き出すときに 90° 回す。
// page.orientation 'landscape'、page.topTo：横置きの図の上を、縦置きの紙の 'left'（左。既定）か 'right'（右）に向ける
/** @type {(page: PageLike | null | undefined) => boolean} */
export const isLandscape = page => !!page && page.orientation === 'landscape'
/**
 * 横置きの図の点 (x, y) → 縦置きの紙（プリンタの向き）の点
 * @param {PageLike} page
 * @returns {(x: number, y: number) => number[]}
 */
export function toPortrait (page) {
  if (!isLandscape(page)) return (x, y) => [x, y]
  const Wp = page.height; const Hp = page.width // 縦置きの紙の幅・高さ
  return page.topTo === 'right' ? (x, y) => [Wp - y, x] : (x, y) => [y, Hp - x]
}
/** プリンタの向き（縦置き）の用紙 */
/** @type {<P extends PageLike>(page: P) => P} */
export const devicePage = page => isLandscape(page) ? { ...page, width: page.height, height: page.width, orientation: 'portrait' } : page
/**
 * 点字プリンタで点を打てる範囲（mm、用紙の座標）。点字用紙でなければ用紙全体。横置きなら、縦置きの範囲を回したもの
 * @param {PageLike} page
 * @returns {import('../types/tenzoo.js').Box}
 */
export function printArea (page) {
  const p = page && page.paper ? PAPERS[page.paper] : undefined
  if (!p || !p.area) return { x: 0, y: 0, w: page.width, h: page.height }
  const g = /** @type {{ dx: number, dy: number }} */ (PROFILES.esa721.grid)
  const aw = p.area.x * g.dx; const ah = p.area.y * g.dy
  if (!isLandscape(page)) return { x: 0, y: 0, w: aw, h: ah }
  return page.topTo === 'right' ? { x: 0, y: page.height - aw, w: ah, h: aw } : { x: page.width - ah, y: 0, w: ah, h: aw }
}

/**
 * エーデル形式で書き出すときの用紙名と点を打てる範囲
 * @param {PageLike | null | undefined} page
 * @returns {{ name: 'B5' | 'A4', area: { x: number, y: number }, cols: number, rows: number }}
 */
export function edlPaperOf (page) {
  const p = page && page.paper ? PAPERS[page.paper] : undefined
  // 幅で判断（A4 の幅 600 目盛り ≒ 207mm を超えるなら A4）
  const q = p && p.edl ? p : (page && page.width > 203.3 ? PAPERS.EA4 : PAPERS.EB5)
  const area = /** @type {{ x: number, y: number }} */ (q.area)
  return { name: /** @type {'B5' | 'A4'} */ (q.edl), area: { x: area.x, y: area.y }, cols: /** @type {number} */ (q.cols), rows: /** @type {number} */ (q.rows) }
}
