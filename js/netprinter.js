// @ts-check
// LAN の点字プリントサーバ（ser2net と websockify。説明は docs/tenzoo-ser2net.md）の ESA721 へ送る。画面に依存しない部分（app.js から使う）
// つながり方：ブラウザ（WebSocket）→ 点字プリントサーバ［websockify（WebSocket を TCP に）→ ser2net（TCP をシリアルに。ポート 7211〜）］→ ESA721。
// ブラウザは TCP を直接使えないので、websockify が WebSocket を TCP につなぐ。ser2net の max-connections: 1 で、1 台の ESA721 に同時に送れるのは 1 人だけになる。
// ESA721 が何台もあるときは、websockify のトークン（?token=esa721-2 など）で送り先を分け、点字プリントサーバが一覧（esa721-printers.json）を配る。
// 送り方は js/serial.js の sendBytes と同じ（通信速度に合わせて書く、XON/XOFF）。WebSocket を Web Serial のポートと同じ形に包んで渡す。

import { sendBytes, SendAborted, SERIAL_BAUDS, SERIAL_DEFAULTS } from './serial.js'

/** 点字プリントサーバの既定のパス（websockify はどのパスでも受ける） */
export const NET_PATH = '/websockify'
/** 自動で探すときの名前（Raspberry Pi などのホスト名を esa721 にすると、mDNS で esa721.local になる） */
export const NET_HOST = 'esa721.local'
/** websockify の既定のポート（tenzoo の配信と WebSocket を同じポートで） */
export const NET_PORT = 8080
/** ser2net の既定のポート（1 台目。2 台目から 7212・7213…） */
export const SER2NET_PORT = 7211
/** 点字プリントサーバが配る ESA721 の一覧（tenzoo と同じ場所に置く） */
export const NET_LIST = 'esa721-printers.json'
/** ser2net が名乗る文の頭（ser2net.yaml の banner。「tenzoo ESA721-2」のように番号を足してよい。自動で探すときに ESA721 と分かる） */
export const NET_BANNER = 'tenzoo ESA721'
/** ser2net が、ほかの人がつないでいるときに返す文 */
export const NET_BUSY_TEXT = 'Port already in use'

/** フロー制御（点字プリントサーバ）。ハードウェア（RTS/CTS）は ser2net の側で設定する */
export const NET_FLOWS = {
  xonxoff: 'XON/XOFF を tenzoo が読む（ser2net に xonxoff を書かない。既定）',
  none: 'ser2net に任せる（ser2net に xonxoff か rtscts を書いたとき）'
}

/** @typedef {{ url: string, baudRate: number, flow: 'xonxoff' | 'none' }} NetPrefs */
/** @type {NetPrefs} */
export const NET_DEFAULTS = { url: '', baudRate: SERIAL_DEFAULTS.baudRate, flow: 'xonxoff' }

/**
 * 覚えておいた設定を確かめる（知らない値は既定にする）
 * @param {any} p
 * @returns {NetPrefs}
 */
export function normalizeNetPrefs (p) {
  const url = p && typeof p.url === 'string' ? p.url.trim() : ''
  const baudRate = p && SERIAL_BAUDS.includes(+p.baudRate) ? +p.baudRate : NET_DEFAULTS.baudRate
  const flow = p && Object.prototype.hasOwnProperty.call(NET_FLOWS, p.flow) ? p.flow : NET_DEFAULTS.flow
  return { url, baudRate, flow }
}

/**
 * 入れたアドレスを ws://…・wss://… にそろえる（「esa721.local:8080」だけでもよい。パスがなければ /websockify を足す）。
 * 使えない形なら null
 * @param {string} text
 * @param {string} [pageProtocol] このページの location.protocol（'https:' なら、スキームのないアドレスを wss にする）
 */
export function bridgeUrl (text, pageProtocol = 'https:') {
  let s = String(text || '').trim()
  if (!s) return null
  if (/^https?:\/\//i.test(s)) s = s.replace(/^http/i, 'ws')
  else if (!/^wss?:\/\//i.test(s)) {
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) return null
    s = (pageProtocol === 'https:' && !isLoopback(s.split(/[/:]/)[0]) ? 'wss://' : 'ws://') + s
  }
  let u
  try { u = new URL(s) } catch (e) { return null }
  if (u.protocol !== 'ws:' && u.protocol !== 'wss:') return null
  if (!u.hostname) return null
  if (u.pathname === '/' && !/\/$/.test(s.replace(/[?#].*$/, ''))) u.pathname = NET_PATH
  u.hash = ''
  return u.href
}

/**
 * このパソコンの中のアドレスか（https のページからでも ws:// でつなげる）
 * @param {string} host
 */
export function isLoopback (host) {
  const h = String(host || '').toLowerCase().replace(/^\[|\]$/g, '')
  return h === 'localhost' || h.endsWith('.localhost') || h === '::1' || /^127\.\d+\.\d+\.\d+$/.test(h)
}

/**
 * このページからつなげないわけ（つなげるなら ''）。https のページからは、暗号化しない ws:// でほかの機械につなげない（混在コンテンツ）
 * @param {string} url ws://… か wss://…
 * @param {string} pageProtocol location.protocol
 */
export function blockedReason (url, pageProtocol) {
  let u
  try { u = new URL(url) } catch (e) { return 'アドレスの形が正しくありません。' }
  if (u.protocol === 'ws:' && pageProtocol === 'https:' && !isLoopback(u.hostname)) {
    return 'https のページからは、暗号化しない ws:// のアドレス（このパソコンの外）につなげません。点字プリントサーバで配信している tenzoo（例：http://esa721.local:8080/）を開いて送ってください。'
  }
  return ''
}

/**
 * 点字プリントサーバの一覧（esa721-printers.json）を読む：{ "printers": [{ "name": "ESA721-1（A4）", "url": "/websockify?token=esa721-1" }, …] }。
 * url は ws://…・wss://… か、このページからの相対（/websockify?token=… など。http のページなら ws、https なら wss にする）。使えないものは除く
 * @param {any} json
 * @param {string} pageHref location.href
 * @returns {{ url: string, label: string }[]}
 */
export function parsePrinterList (json, pageHref) {
  const list = json && Array.isArray(json.printers) ? json.printers : []
  /** @type {{ url: string, label: string }[]} */
  const out = []
  for (const [i, p] of list.entries()) {
    if (!p || typeof p.url !== 'string') continue
    let u
    try { u = new URL(p.url, pageHref) } catch (e) { continue }
    if (u.protocol === 'http:') u.protocol = 'ws:'
    else if (u.protocol === 'https:') u.protocol = 'wss:'
    if (u.protocol !== 'ws:' && u.protocol !== 'wss:') continue
    u.hash = ''
    const name = typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 60) : `ESA721（${i + 1} 台目）`
    if (!out.some(c => c.url === u.href)) out.push({ url: u.href, label: name })
  }
  return out
}

/**
 * このページを配信している機械（点字プリントサーバ）から一覧を読む。GitHub Pages・ファイルで開いたとき・読めないときは []
 * @param {{ protocol: string, hostname: string, href: string }} loc location
 * @param {(url: string) => Promise<any>} [fetchImpl]
 */
export async function loadPrinterList (loc, fetchImpl) {
  if ((loc.protocol !== 'http:' && loc.protocol !== 'https:') || /(^|\.)github\.io$/i.test(loc.hostname)) return []
  const f = fetchImpl || (url => fetch(url, { cache: 'no-store' }))
  try {
    const res = await f(new URL('/' + NET_LIST, loc.href).href)
    if (!res || !res.ok) return []
    return parsePrinterList(await res.json(), loc.href)
  } catch (e) { return [] }
}

/**
 * 自動で探すときに試すアドレス（重なりは除く）。
 * 1. 前に使ったアドレス 2. 点字プリントサーバの一覧（esa721-printers.json）の ESA721
 * 3. 一覧がなければ、このページを配信している機械（点字プリントサーバで tenzoo を開いたとき） 4. esa721.local（mDNS の名前）
 * @param {{ protocol: string, host: string, hostname: string }} loc location
 * @param {string} [saved] 前に使ったアドレス
 * @param {{ url: string, label: string }[]} [list] 点字プリントサーバの一覧
 * @returns {{ url: string, label: string }[]}
 */
export function bridgeCandidates (loc, saved = '', list = []) {
  const https = loc.protocol === 'https:'
  /** @type {{ url: string, label: string }[]} */
  const out = []
  const add = (/** @type {string | null} */ url, /** @type {string} */ label) => {
    if (!url) return
    const i = out.findIndex(c => c.url === url)
    if (i < 0) out.push({ url, label })
    else if (out[i].label === '前に使ったアドレス') out[i].label = label // 一覧の名前で呼ぶ
  }
  if (saved) add(bridgeUrl(saved, loc.protocol), '前に使ったアドレス')
  for (const c of list) add(c.url, c.label)
  if (!list.length && (loc.protocol === 'http:' || https) && loc.host && !/(^|\.)github\.io$/i.test(loc.hostname)) {
    add(`${https ? 'wss' : 'ws'}://${loc.host}${NET_PATH}`, 'このページを配信している点字プリントサーバ')
  }
  add(`ws://${NET_HOST}:${NET_PORT}${NET_PATH}`, `${NET_HOST}（点字プリントサーバの名前）`)
  return out
}

/**
 * 受け取ったデータを文字に（名乗りを見るため。ASCII のほかは捨てる）
 * @param {Uint8Array[]} chunks
 */
function asText (chunks) {
  let s = ''
  for (const c of chunks) for (const b of c) if (b >= 0x20 && b < 0x7f) s += String.fromCharCode(b); else if (b === 0x0a) s += '\n'
  return s
}

/** @param {any} data */
function toBytes (data) {
  if (data instanceof Uint8Array) return data
  if (data instanceof ArrayBuffer) return new Uint8Array(data)
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
  if (typeof data === 'string') return new TextEncoder().encode(data)
  return new Uint8Array(0)
}

/**
 * @typedef {{
 *   WebSocketImpl?: any, timeout?: number, settle?: number,
 *   setTimeout?: (f: () => void, ms: number) => any, clearTimeout?: (t: any) => void
 * }} ConnectOptions
 */

/**
 * 点字プリントサーバ（websockify）に、Web Serial のポートと同じ形（open・readable・writable・close）でつなぐ。
 * open は、つながって ser2net の名乗りを受け取る（または settle ミリ秒たつ）まで待つ。
 * ほかの人が使っているときは「使っています」のエラー（ser2net の「Port already in use」）。
 * @param {string} url
 * @param {ConnectOptions} [opts]
 */
export function webSocketPort (url, opts = {}) {
  const WS = opts.WebSocketImpl || globalThis.WebSocket
  const timeout = opts.timeout || 5000
  const settle = opts.settle != null ? opts.settle : 500
  const setT = opts.setTimeout || ((f, ms) => setTimeout(f, ms))
  const clearT = opts.clearTimeout || (t => clearTimeout(t))
  /** @type {any} */
  let ws = null
  /** @type {ReadableStreamDefaultController<Uint8Array> | null} */
  let rc = null
  let closed = false
  /** @type {Uint8Array[]} */
  const first = []
  const port = {
    url,
    banner: '',
    /** @type {ReadableStream<Uint8Array> | null} */
    readable: null,
    /** @type {WritableStream<Uint8Array> | null} */
    writable: null,
    open () {
      return new Promise((resolve, reject) => {
        let done = false; let opened = false
        /** @type {any} */
        let timer = null
        const finish = (/** @type {Error | null} */ err) => {
          if (done) return
          done = true
          clearT(timer)
          if (err) { try { ws.close() } catch (e) { /* 閉じている */ } reject(err) } else resolve(undefined)
        }
        try { ws = new WS(url) } catch (e) {
          return reject(new Error(`点字プリントサーバにつなげませんでした（${e instanceof Error ? e.message : String(e)}）。`))
        }
        ws.binaryType = 'arraybuffer'
        timer = setT(() => finish(new Error(`点字プリントサーバ（${url}）が答えません。アドレス・点字プリントサーバの電源・同じネットワークにいるかを確かめてください。`)), timeout)
        port.readable = new ReadableStream({ start (c) { rc = c } })
        ws.onmessage = (/** @type {{ data: any }} */ e) => {
          const b = toBytes(e.data)
          if (!done) {
            first.push(b)
            const text = asText(first)
            if (text.includes(NET_BUSY_TEXT)) return finish(new Error('ESA721 は、いまほかの人（またはほかのタブ）が使っています。終わってから送ってください。'))
            if (/\n/.test(text)) { port.banner = text.split('\n')[0].trim(); finish(null) }
            return
          }
          if (rc) { try { rc.enqueue(b) } catch (e2) { /* 読み終えた */ } }
        }
        ws.onopen = () => {
          opened = true
          clearT(timer)
          timer = setT(() => { port.banner = asText(first).trim(); finish(null) }, settle) // 名乗りのない ser2net：しばらく閉じなければつながった
        }
        ws.onerror = () => { if (!opened) finish(new Error(`点字プリントサーバ（${url}）につなげませんでした。アドレス（ESA721 が何台もあるときは token）・点字プリントサーバ（websockify）が動いているか・同じネットワークにいるかを確かめてください。`)) }
        ws.onclose = (/** @type {{ code?: number }} */ e) => {
          closed = true
          if (!done) {
            finish(opened
              ? new Error('点字プリントサーバにはつながりましたが、ESA721 の側（ser2net）が切りました。ser2net が動いているか、ESA721 のケーブルがつながっているかを確かめてください。')
              : new Error(`点字プリントサーバ（${url}）につなげませんでした（${e && e.code ? 'コード ' + e.code : '理由は分かりません'}）。`))
          }
          if (rc) { try { rc.close() } catch (e2) { /* 閉じている */ } rc = null }
        }
        port.writable = new WritableStream({
          write (chunk) {
            if (closed || !ws || ws.readyState !== 1) throw new Error('点字プリントサーバとの接続が切れました。')
            ws.send(chunk)
          },
          abort () { /* close で閉じる */ }
        })
      })
    },
    /** 送りきってから閉じる（WebSocket にたまっている分が出てから） */
    async close () {
      if (!ws || closed) return
      const sleep = (/** @type {number} */ ms) => new Promise(resolve => setT(() => resolve(undefined), ms))
      for (let i = 0; i < 100 && ws.bufferedAmount > 0 && !closed; i++) await sleep(50)
      try { ws.close(1000) } catch (e) { /* 閉じている */ }
    }
  }
  return port
}

/**
 * @typedef {{ url: string, label?: string, status: 'ready' | 'busy' | 'down' | 'none' | 'blocked', banner: string, message: string }} ProbeResult
 */

/**
 * 1 つのアドレスを確かめる（つないで名乗りを見て、すぐ切る。送るものはない）
 * @param {string} url
 * @param {ConnectOptions & { pageProtocol?: string }} [opts]
 * @returns {Promise<ProbeResult>}
 */
export async function probeBridge (url, opts = {}) {
  const blocked = blockedReason(url, opts.pageProtocol || 'https:')
  if (blocked) return { url, status: 'blocked', banner: '', message: blocked }
  const port = webSocketPort(url, { timeout: 3000, ...opts })
  try {
    await port.open()
    const known = port.banner.includes(NET_BANNER)
    await port.close()
    return { url, status: 'ready', banner: port.banner, message: known ? `ESA721 が見つかりました（${port.banner}）。` : port.banner ? `点字プリントサーバが見つかりました（名乗り：${port.banner}）。` : '点字プリントサーバが見つかりました（名乗りはありません）。' }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    const status = /ほかの人/.test(msg) ? 'busy' : /ser2net/.test(msg) ? 'down' : 'none'
    return { url, status, banner: '', message: msg }
  }
}

/**
 * いくつものアドレスを同時に確かめる。見つかった順（ESA721 と名乗ったもの→使っているもの→ほか）に並べて返す
 * @param {{ url: string, label: string }[]} candidates
 * @param {ConnectOptions & { pageProtocol?: string }} [opts]
 */
export async function findBridges (candidates, opts = {}) {
  const results = await Promise.all(candidates.map(c => probeBridge(c.url, opts).then(r => ({ ...r, label: c.label }))))
  const rank = (/** @type {ProbeResult} */ r) => r.status === 'ready' ? (r.banner.includes(NET_BANNER) ? 0 : 1) : r.status === 'busy' ? 2 : r.status === 'down' ? 3 : 4
  return results.map((r, i) => ({ r, i })).sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i).map(x => x.r)
}

/**
 * 点字プリントサーバにつないで送り、閉じる（送り方は js/serial.js の sendBytes と同じ）。
 * @param {string} url
 * @param {Uint8Array} bytes
 * @param {NetPrefs} prefs
 * @param {import('./serial.js').SendOptions & ConnectOptions & { pageProtocol?: string }} [opts]
 */
export async function sendToBridge (url, bytes, prefs, opts = {}) {
  if (opts.signal && opts.signal.aborted) throw new SendAborted(0)
  const p = normalizeNetPrefs({ ...prefs, url })
  const blocked = blockedReason(url, opts.pageProtocol || 'https:')
  if (blocked) throw new Error(blocked)
  const port = webSocketPort(url, opts)
  await port.open()
  try {
    return await sendBytes(port, bytes, { ...opts, baudRate: p.baudRate, flow: p.flow })
  } finally {
    await port.close()
  }
}
