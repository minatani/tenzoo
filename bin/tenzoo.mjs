#!/usr/bin/env node
// tenzoo のコマンドライン版：tenzoo の 3 つの形式（スクリプト .tzs・完成データ .tenzoo・エーデル .edl）を相互に変換する。
// ほかに .esa（ESA721 に送るデータ）・.svg への書き出しと、.tenzooproj・.sebk・.ezi の読み込みにも対応する。
//   node bin/tenzoo.mjs figure.tzs -o figure.edl
//   node bin/tenzoo.mjs figure.edl -o figure.tzs
//   node bin/tenzoo.mjs examples/*.tzs -t tenzoo          （まとめて変換。同じ名前で拡張子だけ変える）
//   node bin/tenzoo.mjs figure.tzs -o - -f esa > /dev/ttyUSB0   （ESA721 へ。送信そのものは OS に任せる）
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import * as nodeModule from 'node:module'
import { fileURLToPath } from 'node:url'
import { runScript, ScriptError } from '../js/script/api.js'
import { documentToScript } from '../js/script/generate.js'
import { normalizeDocument, isDuplex } from '../js/model.js'
import { normalizeGroups } from '../js/groups.js'
import { readProject, isProject, isNewerFormat, writtenBy } from '../js/project.js'
import { documentDots } from '../js/raster.js'
import { documentToEDL, documentToDots, documentToESAPages, documentToESADuplex, documentToSVG } from '../js/io/print.js'
import { serializeDocument } from '../js/io/export.js'
import { edelDocument, sebkDocument } from '../js/io/edel-doc.js'
import { documentToSTL } from '../js/thermo.js'
import { isThermoDoc, isDirectDoc, editionIssue } from '../js/profiles.js'
import { FULL } from '../js/edition.js'

const USAGE_ALL = `tenzoo - 点図の形式を変換する（スクリプト .tzs・完成データ .tenzoo・エーデル .edl の相互変換）

使い方:
  tenzoo 入力 -o 出力 [オプション]          1 つのファイルを変換する
  tenzoo 入力... -t 形式 [-d フォルダ]      まとめて変換する（同じ名前で、拡張子だけ変える）
  tenzoo 入力                               図の概要だけを表示する

入力（拡張子で判断）:
  .tzs        スクリプト（実行して図にする）
  .tenzoo     完成データ（.json も）。.tenzooproj（プロジェクト）も読める
  .edl        エーデルの点図。--ezi で .ezi を合わせると、線や円を図形として読む
  .edlx       以前の tenzoo・dotplotkit の形式（.edl に補点 4・裏の点 5～7・複数ページ）。読み込みだけ
  .sebk .ezi  エーデルの .edl＋.ezi の入れ物（図 Zu_1.edl… が複数あればページの順に）、図形データ

出力（-o の拡張子、または -f・-t で指定）:
  tzs         スクリプト。図形を、図形の関数（line・circle など）か shape({...}) で書く
  tenzoo      完成データ（ベクトルの図形）
  edl         エーデルの点図（ESA721 の格子に合わせた点）。複数ページの図は .sebk（図 Zu_1.edl…）に、
              裏の点がある図は 名前-front.edl（表）と 名前-back.edl（裏、左右反転）に書く
  esa         ESA721 にそのまま送れるデータ（裏点使用モードの図は、表 名前-front.esa と裏 名前-back.esa の 2 つ）
  svg         実寸の SVG（点を円で描く。立体コピー用紙・サーモフォームの原型の図は線・面）
  stl         3D プリンタで出力するサーモフォームの原型（mm。サーモフォームの原型の図だけ。
              複数ページの図は 1 ページ目。--base で台の厚さ、--res で格子の細かさ）

オプション:
  -o, --output FILE   出力ファイル。"-" は標準出力
  -f, --format FMT    出力の形式（-o の拡張子より優先）
  -t, --to FMT        まとめて変換するときの出力の形式
  -d, --outdir DIR    まとめて変換するときの出力先（省くと入力と同じフォルダ）
      --ezi FILE      .edl に合わせる .ezi（線・円などを、直せる図形として読む）
      --no-ezi        .sebk の .ezi を使わず、.edl の点だけを読む（点はエーデルとまったく同じになる）
      --source        .tzs を書き出すとき、図に入っている元のスクリプトがあれば、それをそのまま書く
      --dots          .tenzoo を、点だけの .tenzoo で書く（印刷するのと同じ点。minatani/dotplotkit の edlprt.py で印刷・変換できる）
  -p, --param K=V     スクリプトのパラメータ（getParameterDefinitions の name）。何度でも。K=@ファイル でファイルの中身
      --params        スクリプトのパラメータの一覧を表示して終わる
      --aspect N      .esa の縦横比の補正（100・50・0・none。既定 100）
      --no-by-size    .esa で点種別印刷をしない
      --area edel|printer
                      .edl に入れる範囲。edel（既定）はエーデルの作図領域（B5 は縦 683、A4 は 744 目盛りまで）、
                      printer は ESA721 の最後の行（B5 725、A4 790）まで（edlprt・navimap-assistant で作った図）
      --no-merge      .edl・.esa・.svg で、近すぎる点をまとめない
      --base MM       .stl の台の厚さ（既定 2）
      --res MM        .stl の格子の細かさ（既定 0.2）
      --no-holes      .stl の台に空気穴を開けない（既定では、形のそばに細い空気穴を開ける。3D プリント触図には開けない）
  -q, --quiet         概要と print の出力を表示しない
  -h, --help          この説明

スクリプトの仕様と関数の一覧は docs/tenzoo-script.md を見てください。`

// ESA721 だけの版（js/edition.js）：.stl（サーモフォームの原型・3D プリント触図）の説明と形式を出さない
const USAGE = FULL ? USAGE_ALL : USAGE_ALL.split('\n').filter(l => !/^ {2}stl |^ {14}複数ページの図は 1 ページ目。--base|--base MM|--res MM|--no-holes/.test(l)).join('\n')
  .replace('（点を円で描く。立体コピー用紙・サーモフォームの原型の図は線・面）', '（点を円で描く）')
const OUT_FORMATS = FULL ? ['tzs', 'tenzoo', 'edl', 'esa', 'svg', 'stl'] : ['tzs', 'tenzoo', 'edl', 'esa', 'svg']
const EXT = { tzs: '.tzs', tenzoo: '.tenzoo', edl: '.edl', esa: '.esa', svg: '.svg', stl: '.stl' }

function parseArgs (argv) {
  const a = { inputs: [], params: {}, bySize: true, merge: true, aspect: 100 }
  for (let i = 0; i < argv.length; i++) {
    const v = argv[i]
    const next = () => { if (i + 1 >= argv.length) throw new Error(`${v} には値が必要です。`); return argv[++i] }
    if (v === '-h' || v === '--help') a.help = true
    else if (v === '-o' || v === '--output') a.output = next()
    else if (v === '-f' || v === '--format') a.format = next().toLowerCase()
    else if (v === '-t' || v === '--to') a.to = next().toLowerCase()
    else if (v === '-d' || v === '--outdir') a.outdir = next()
    else if (v === '--ezi') a.ezi = next()
    else if (v === '--no-ezi') a.noEzi = true
    else if (v === '--source') a.source = true
    else if (v === '--dots') a.dots = true
    else if (v === '-p' || v === '--param') {
      const s = next(); const k = s.indexOf('=')
      if (k < 1) throw new Error(`パラメータは 名前=値 の形で指定してください（${s}）。`)
      let val = s.slice(k + 1)
      // 名前=@ファイル で、ファイルの中身を値にする（データの表など、長い値）。@ で始まる文字そのものは @@ と書く
      if (val.startsWith('@@')) val = val.slice(1)
      else if (val.startsWith('@')) { try { val = fs.readFileSync(val.slice(1), 'utf8') } catch (e) { throw new Error(`パラメータ ${s.slice(0, k)} のファイル「${val.slice(1)}」が読めません（${e.message}）。`) } }
      a.params[s.slice(0, k)] = val
    } else if (v === '--params') a.listParams = true
    else if (FULL && (v === '--base' || v === '--res')) { const n = +next(); const min = v === '--res' ? 0.05 : 0; if (!(n > min) || n > 50) throw new Error(`${v} には ${min ? min + '〜50' : '正'} の数（mm）を指定してください。`); a[v.slice(2)] = n } else if (v === '--aspect') { const s = next(); if (!['100', '50', '0', 'none'].includes(s)) throw new Error('--aspect は 100・50・0・none のどれかです。'); a.aspect = s === 'none' ? null : +s } else if (v === '--no-by-size') a.bySize = false
    else if (FULL && v === '--no-holes') a.holes = false
    else if (v === '--no-merge') a.merge = false
    else if (v === '--area') { a.area = next(); if (!['edel', 'printer'].includes(a.area)) throw new Error('--area は edel か printer です。') }
    else if (v === '-q' || v === '--quiet') a.quiet = true
    else if (v.startsWith('-') && v !== '-') throw new Error(`知らないオプションです：${v}`)
    else a.inputs.push(v)
  }
  for (const f of [a.format, a.to]) if (f && !OUT_FORMATS.includes(f)) throw new Error(`出力の形式「${f}」は使えません（${OUT_FORMATS.join('・')}）。`)
  if (a.inputs.length > 1 && !a.to) throw new Error('入力が 2 つ以上のときは、-t で出力の形式を指定してください（例：-t tenzoo）。')
  if (a.to && a.output) throw new Error('-t（まとめて変換）と -o は、いっしょに使えません。-t のときの出力先は -d で指定します。')
  if (a.inputs.length > 1 && a.inputs.includes('-')) throw new Error('まとめて変換するときは、標準入力（-）は使えません。')
  return a
}

const stem = p => path.basename(p).replace(/\.[^.]+$/, '')
function inputKind (file, text) {
  const ext = path.extname(file).toLowerCase()
  if (ext === '.tzs' || ext === '.js') return 'tzs'
  if (ext === '.tenzoo' || ext === '.json' || ext === '.tenzooproj') return 'tenzoo'
  if (ext === '.edl' || ext === '.edlx') return 'edl'
  if (ext === '.ezi') return 'ezi'
  if (ext === '.sebk') return 'sebk'
  // 拡張子で分からないとき（標準入力など）は中身で
  if (/^EDEL/.test(text)) return 'edl'
  if (/^\s*\{/.test(text)) return 'tenzoo'
  return 'tzs'
}

// ---- スクリプトは別のプロセスで、権限を絞って動かす
// .tzs は人からもらうこともある。Node.js の権限モデル（--permission）で、tenzoo のファイルを読むことしか許さない
// （ファイルの書き込み・子プロセス・ワーカー・アドオンは使えない）。さらに子プロセスの中で、スクリプトから process・fetch などを見えなくし、
// モジュールの読み込み（import()）を止める（Node.js 22.15 以上。権限モデルがネットワークを止めない版のための備え）。
// 時間の上限を過ぎたら止める。
const ROOT = path.dirname(path.dirname(fs.realpathSync(fileURLToPath(import.meta.url))))
const CHILD_FLAG = '--run-tzs-in-sandbox'
export const SCRIPT_TIMEOUT_MS = 60000
const HIDDEN_GLOBALS = ['process', 'fetch', 'WebSocket', 'EventSource', 'XMLHttpRequest', 'Buffer', 'navigator', 'global']

/** この Node.js で権限モデルを有効にするフラグ（22.13・23.5 から --permission、それより前は --experimental-permission） */
export function permissionFlag (flags = process.allowedNodeEnvironmentFlags) {
  return flags.has('--permission') ? '--permission' : flags.has('--experimental-permission') ? '--experimental-permission' : null
}

/** スクリプトを権限を絞った子プロセスで動かす。戻り値は runScript と同じ形（document・log・parameters・values） */
export function runScriptSandboxed (source, opts = {}, { timeout = SCRIPT_TIMEOUT_MS } = {}) {
  const flag = permissionFlag()
  if (!flag) throw new Error('この Node.js では、スクリプトの権限を絞れないので動かしません（Node.js 20 以上が要ります）。')
  const r = spawnSync(process.execPath, [flag, `--allow-fs-read=${ROOT}`, '--no-warnings', path.join(ROOT, 'bin', 'tenzoo.mjs'), CHILD_FLAG], {
    input: JSON.stringify({ source, params: opts.params || {}, name: opts.name || '' }),
    encoding: 'utf8', timeout, killSignal: 'SIGKILL', maxBuffer: 1 << 29, windowsHide: true
  })
  if (r.error && /ETIMEDOUT/.test(r.error.code || r.error.message)) throw new ScriptError(`スクリプトが ${Math.round(timeout / 1000)} 秒で終わらなかったので止めました（くり返しが終わらなくなっていませんか）。`)
  if (r.error) throw r.error
  let out
  try { out = JSON.parse(r.stdout) } catch (e) {
    const why = String(r.stderr || '').trim().split('\n').filter(Boolean).pop()
    throw new ScriptError(`スクリプトが途中で止まりました${why ? `（${why}）` : r.signal ? `（${r.signal}）` : ''}。`)
  }
  if (!out.ok) throw out.script ? new ScriptError(out.message, out.line) : new Error(out.message)
  return out
}

/** 子プロセスの中：標準入力のスクリプトを動かし、結果を JSON で標準出力に書く */
function sandboxChild () {
  const input = JSON.parse(fs.readFileSync(0, 'utf8'))
  const stdout = process.stdout
  const exit = process.exit.bind(process)
  // ここから先は、モジュールを読み込ませない（tenzoo のモジュールは読み込み済み）
  if (typeof nodeModule.registerHooks === 'function') nodeModule.registerHooks({ resolve () { throw new Error('スクリプトからは、ほかのモジュールを読み込めません') } })
  for (const k of HIDDEN_GLOBALS) {
    try { delete globalThis[k] } catch (e) {}
    if (k in globalThis) try { Object.defineProperty(globalThis, k, { value: undefined, writable: false, configurable: false }) } catch (e) {}
  }
  let out
  try {
    const r = runScript(input.source, { params: input.params, name: input.name })
    out = { ok: true, document: r.document, log: r.log, parameters: r.parameters, values: r.values }
  } catch (e) {
    out = { ok: false, script: e instanceof ScriptError, message: (e && e.message) || String(e), line: (e && e.line) || null }
  }
  const linger = Math.min(Math.max(Number(input.lingerMs) || 0, 0), 3000) // テストだけ：終わる前に少し待つ（後から動く処理も止まっていることを確かめる）
  stdout.write(JSON.stringify(out), () => linger ? setTimeout(() => exit(0), linger) : exit(0))
}

/** 入力を読んで図にする。戻り値: { doc, kind, log, parameters, values } */
export function readInput (file, a = {}) {
  const r = readAnyInput(file, a)
  const issue = editionIssue(r.doc)
  if (issue) throw new Error(issue)
  return r
}
function readAnyInput (file, a) {
  const raw = fs.readFileSync(file === '-' ? 0 : file)
  const kind = inputKind(file, raw.toString('latin1', 0, 200))
  const name = file === '-' ? 'stdin' : stem(file)
  if (kind === 'tzs') {
    const r = runScriptSandboxed(raw.toString('utf8'), { params: a.params || {}, name })
    return { doc: r.document, kind, log: r.log, parameters: r.parameters, values: r.values }
  }
  if (kind === 'tenzoo') {
    let obj
    try { obj = JSON.parse(raw.toString('utf8')) } catch (e) { throw new Error(`JSON として読めません：${e.message}`) }
    const doc = isProject(obj) ? readProject(obj).document : normalizeDocument(obj)
    doc.groups = normalizeGroups(doc.groups)
    const by = writtenBy(obj)
    return { doc, kind, log: isNewerFormat(obj) ? [`注意：新しい版の tenzoo${by ? `（${by}）` : ''}で作られたファイルです。この版では扱えない図形や設定は、書き出されないことがあります。`] : [] }
  }
  if (kind === 'sebk') return { doc: sebkDocument(raw.toString('latin1'), name, { ezi: !a.noEzi }).document, kind, log: [] }
  if (kind === 'ezi') return { doc: edelDocument(null, raw.toString('latin1'), name).document, kind, log: [] }
  const ezi = a.ezi ? fs.readFileSync(a.ezi, 'latin1') : null
  return { doc: edelDocument(raw.toString('latin1'), ezi, name, { name: file }).document, kind, log: [] }
}

/** 図を、形式 fmt のデータにする。戻り値: { data: Buffer, notes: [文], summary } */
export function writeOutput (doc, fmt, a = {}, from) {
  if (!OUT_FORMATS.includes(fmt)) throw new Error(`出力の形式が分かりません（${fmt || '拡張子なし'}）。${OUT_FORMATS.map(f => '.' + f).join('・')} か、-f で指定してください。`)
  if (fmt === 'tzs') {
    if (a.source && doc.script && doc.script.source) return { data: Buffer.from(doc.script.source, 'utf8'), notes: [], summary: '図に入っていた元のスクリプト' }
    const g = documentToScript(doc, { from })
    return { data: Buffer.from(g.source, 'utf8'), notes: g.stats.notes, summary: `図形 ${g.stats.objects} 個（図形の関数で ${g.stats.functions} 個、データのまま ${g.stats.raw} 個）` }
  }
  if (fmt === 'tenzoo' && a.dots) { const d = documentToDots(doc, a); return { data: Buffer.from(serializeDocument(d), 'utf8'), notes: [], summary: `点だけ、レイヤ ${d.layers.length} 枚、点 ${d.layers.reduce((n, l) => n + l.objects.reduce((m, o) => m + o.points.length, 0), 0)} 個` } }
  if (fmt === 'tenzoo') return { data: Buffer.from(serializeDocument(doc), 'utf8'), notes: [] }
  if (fmt === 'edl') {
    const r = documentToEDL(doc, a)
    if (r.files) return { files: r.files.map(f => ({ suffix: f.suffix, ext: f.ext, data: Buffer.from(f.bytes), summary: `${f.suffix === '-front' ? '表' : '裏（左右反転）'} 点 ${f.count} 個` })), notes: r.warnings }
    return { data: Buffer.from(r.bytes), ext: r.ext, notes: r.warnings, summary: `点 ${r.count} 個（${r.paper}${r.pages > 1 ? `、${r.pages} ページ` : ''}）` }
  }
  if (fmt === 'esa' && isDuplex(doc)) { // 裏点使用モード：表（-front）と裏（-back、左右反転）の 2 つ
    const r = documentToESADuplex(doc, a)
    return { files: [{ suffix: '-front', ext: '.esa', data: Buffer.from(r.front.bytes), summary: `表 点 ${r.front.count} 個` }, { suffix: '-back', ext: '.esa', data: Buffer.from(r.back.bytes), summary: `裏 点 ${r.back.count} 個、左右反転` }], notes: [...(r.dropped ? [`用紙の範囲外の点 ${r.dropped} 個を省きました。`] : []), `裏点使用モード：表（-front.esa）をすべて打ったら、紙を左右に裏返して差し直し、裏（-back.esa）を打ちます（${r.pages} 枚）。`] }
  }
  if (fmt === 'esa') { const r = documentToESAPages(doc, a); return { data: Buffer.from(r.bytes), notes: r.dropped ? [`用紙の範囲外の点 ${r.dropped} 個を省きました。`] : [], summary: `点 ${r.count} 個（${r.paper}${r.pages > 1 ? `、${r.pages} ページ` : ''}）` } }
  if (fmt === 'svg') return { data: Buffer.from(documentToSVG(doc, a), 'utf8'), notes: [] }
  if (fmt === 'stl') {
    if (!isThermoDoc(doc)) throw new Error('.stl に書き出せるのは、サーモフォームの原型（用紙 THERMO-DT2）と 3D プリント触図（用紙 PRINT-3D）の図だけです。')
    const r = documentToSTL(doc, { page: 1, base: a.base, res: a.res, holes: a.holes !== false && !isDirectDoc(doc) })
    const pages = new Set(doc.layers.filter(l => l.role !== 'underlay').map(l => l.page || 1)).size
    return { data: Buffer.from(r.bytes), notes: pages > 1 ? [`${pages} ページの図です。.stl には 1 ページ目だけを書きます。`] : [], summary: `${Math.round(r.size.w)}×${Math.round(r.size.h)}×${Math.round(r.size.z * 10) / 10}mm、三角形 ${r.triangles} 個${isDirectDoc(doc) ? '（3D プリント触図：空気穴なし）' : `、空気穴 ${r.holes} 個`}` }
  }
  throw new Error(`出力の形式が分かりません（${fmt || '拡張子なし'}）。${OUT_FORMATS.map(f => '.' + f).join('・')} か、-f で指定してください。`)
}

function describe (doc, a) {
  const dots = documentDots(doc, { merge: a.merge, profileId: doc.profile })
  return `用紙 ${doc.page.paper}（${doc.page.width}×${doc.page.height} mm）、レイヤ ${doc.layers.length} 枚、図形 ${doc.layers.reduce((n, l) => n + l.objects.length, 0)} 個、点 ${dots.length} 個`
}

export function main (argv, io = { out: process.stdout, err: process.stderr }) {
  let a
  try { a = parseArgs(argv) } catch (e) { io.err.write(`tenzoo: ${e.message}\n`); return 2 }
  if (a.help || !a.inputs.length) { io.out.write(USAGE + '\n'); return a.help ? 0 : 2 }
  const say = s => { if (!a.quiet) io.err.write(s + '\n') }
  let failed = 0
  for (const input of a.inputs) {
    try {
      const r = readInput(input, a)
      if (a.listParams) {
        if (r.kind !== 'tzs') { io.out.write(`${input}：スクリプトではないので、パラメータはありません。\n`); continue }
        if (!r.parameters.length) io.out.write('パラメータはありません。\n')
        for (const p of r.parameters) if (p.type !== 'group') io.out.write(`${p.name}（${p.type}）= ${JSON.stringify(r.values[p.name])}　${p.caption}${p.values ? `　［${p.values.join('、')}］` : ''}${p.min != null || p.max != null ? `　${p.min != null ? p.min : ''}～${p.max != null ? p.max : ''}` : ''}\n`)
        continue
      }
      for (const l of r.log) say(l)
      if (!a.quiet) say(`${input}：${describe(r.doc, a)}`)
      let out; let fmt
      if (a.to) {
        fmt = a.to
        out = path.join(a.outdir || path.dirname(input), stem(input) + EXT[fmt])
        if (path.resolve(out) === path.resolve(input)) throw new Error(`出力が入力と同じファイルになります（${out}）。`)
      } else if (a.output) {
        out = a.output
        fmt = a.format || path.extname(out).slice(1).toLowerCase()
        if (out !== '-' && input !== '-' && path.resolve(out) === path.resolve(input)) throw new Error(`出力が入力と同じファイルです（${out}）。`)
      } else continue
      const w = writeOutput(r.doc, fmt, a, input === '-' ? 'stdin' : path.basename(input))
      for (const n of w.notes) say('注意：' + n)
      if (w.files) { // 2 つのファイル（裏の点がある図の .esa・.edl：表と裏）
        if (out === '-') throw new Error(`裏の点がある図は、表と裏の 2 つのデータになるので、標準出力には出せません。-o 名前${EXT[fmt]} で、名前-front と 名前-back に書きます。`)
        const base = out.replace(/\.(esa|edl|sebk)$/i, '')
        for (const f of w.files) {
          const target = base + f.suffix + f.ext
          if (input !== '-' && path.resolve(target) === path.resolve(input)) throw new Error(`出力が入力と同じファイルになります（${target}）。`)
        }
        if (a.outdir) fs.mkdirSync(a.outdir, { recursive: true })
        for (const f of w.files) { fs.writeFileSync(base + f.suffix + f.ext, f.data); say(`→ ${base + f.suffix + f.ext}（${f.summary}、${f.data.length} バイト）`) }
        continue
      }
      if (w.ext && w.ext !== path.extname(out).toLowerCase() && out !== '-') { // 複数ページの図の .edl は、エーデルと同じく .sebk に
        const moved = out.replace(/\.[^./\\]+$/, '') + w.ext
        if (input !== '-' && path.resolve(moved) === path.resolve(input)) throw new Error(`出力が入力と同じファイルになります（${moved}）。`)
        say(`注意：${path.basename(out)} ではなく ${path.basename(moved)} に書きます。`)
        out = moved
      }
      if (out === '-') io.out.write(w.data)
      else {
        if (a.outdir) fs.mkdirSync(a.outdir, { recursive: true })
        fs.writeFileSync(out, w.data)
        say(`→ ${out}（${w.summary ? w.summary + '、' : ''}${w.data.length} バイト）`)
      }
    } catch (e) {
      failed++
      io.err.write(`tenzoo: ${input}${e instanceof ScriptError && e.line ? ` の ${e.line} 行目` : ''}：${e.message}\n`)
    }
  }
  return failed ? 1 : 0
}

// 直接実行されたときだけ main を呼ぶ（ほかから読み込まれたとき・argv[1] がファイルでないとき（VS Code の拡張機能など）は呼ばない）
const isMain = () => { try { return !!process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)) } catch (e) { return false } }
if (isMain() && process.argv[2] === CHILD_FLAG) sandboxChild()
else if (isMain()) process.exitCode = main(process.argv.slice(2))
