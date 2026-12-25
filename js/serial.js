// @ts-check
// ESA721 へウェブシリアル（Web Serial API）で送る。画面に依存しない部分（app.js から使う）
// 通信条件は minatani/dotplotkit の記録による：ESA721 はディップスイッチで 9600bps にして使う（出荷時は 1200bps）、
// 8 ビット・ストップ 1・パリティなし・XON/XOFF。
// Web Serial は XON/XOFF（ソフトウェアのフロー制御）を持たないので、ここでプリンタからの XOFF（0x13）・XON（0x11）を読み、
// 送るのを止めたり続けたりする。OS やケーブルにたまったデータは XOFF の後も出ていくので、通信速度に合わせて少しずつ書き、
// たまる量を lead ミリ秒分（9600bps・100ms で約 96 バイト）までにする。

export const XON = 0x11
export const XOFF = 0x13

/** 選べる通信速度（bps）。ESA721 のディップスイッチに合わせる */
export const SERIAL_BAUDS = [1200, 2400, 4800, 9600]
/** フロー制御 */
export const SERIAL_FLOWS = {
  xonxoff: 'XON/XOFF（ESA721 の設定。既定）',
  hardware: 'RTS/CTS（ハードウェア）',
  none: 'なし'
}
/** @typedef {{ baudRate: number, flow: 'xonxoff' | 'hardware' | 'none' }} SerialPrefs */
/** @type {SerialPrefs} */
export const SERIAL_DEFAULTS = { baudRate: 9600, flow: 'xonxoff' }

/**
 * Web Serial のポート（使う所だけ）
 * @typedef {{
 *   open: (o: Record<string, any>) => Promise<void>,
 *   close: () => Promise<void>,
 *   readable: ReadableStream<Uint8Array> | null,
 *   writable: WritableStream<Uint8Array> | null,
 *   getInfo?: () => { usbVendorId?: number, usbProductId?: number }
 * }} SerialPortLike
 */

/**
 * このブラウザでウェブシリアルが使えるか（Chrome・Edge のパソコン版。https か localhost で開いたページ）
 * @param {any} nav navigator
 */
export function serialSupported (nav) {
  return !!(nav && nav.serial && typeof nav.serial.requestPort === 'function')
}

/**
 * 覚えておいた設定を確かめる（知らない値は既定にする）
 * @param {any} p
 * @returns {SerialPrefs}
 */
export function normalizeSerialPrefs (p) {
  const baudRate = p && SERIAL_BAUDS.includes(+p.baudRate) ? +p.baudRate : SERIAL_DEFAULTS.baudRate
  const flow = p && Object.prototype.hasOwnProperty.call(SERIAL_FLOWS, p.flow) ? p.flow : SERIAL_DEFAULTS.flow
  return { baudRate, flow }
}

/**
 * port.open に渡す設定（8 ビット・ストップ 1・パリティなし）。XON/XOFF は Web Serial にないので 'none' で開き、ここで扱う
 * @param {SerialPrefs} prefs
 */
export function serialOpenOptions (prefs) {
  const p = normalizeSerialPrefs(prefs)
  return { baudRate: p.baudRate, dataBits: 8, stopBits: 1, parity: 'none', flowControl: p.flow === 'hardware' ? 'hardware' : 'none' }
}

/**
 * 送るのにかかる秒数（1 バイト 10 ビット：スタート 1・データ 8・ストップ 1）
 * @param {number} bytes
 * @param {number} baudRate
 */
export function sendSeconds (bytes, baudRate) {
  return bytes * 10 / baudRate
}

/**
 * 秒数を「37 秒」「4 分 55 秒」に
 * @param {number} s
 */
export function formatSeconds (s) {
  const n = Math.max(0, Math.round(s))
  return n >= 60 ? `${Math.floor(n / 60)} 分 ${n % 60} 秒` : `${n} 秒`
}

/**
 * データの中の XON・XOFF の数（ESA721 のデータには出てこないはず。出てきたら XON/XOFF では送れない）
 * @param {Uint8Array} bytes
 */
export function flowBytesIn (bytes) {
  let n = 0
  for (const b of bytes) if (b === XON || b === XOFF) n++
  return n
}

/**
 * ポートを USB の番号で表す（分からなければ 'シリアルポート'）
 * @param {SerialPortLike | null | undefined} port
 */
export function describePort (port) {
  const info = port && port.getInfo ? port.getInfo() : {}
  const hex = (/** @type {number} */ v) => v.toString(16).padStart(4, '0')
  return info.usbVendorId != null && info.usbProductId != null ? `USB シリアル（${hex(info.usbVendorId)}:${hex(info.usbProductId)}）` : 'シリアルポート'
}

/** 裏点使用モード：表を送ったあとのボタンと知らせ（裏を打つ前に、紙送りして切り離した用紙を裏返してセットする） */
export const BACK_SIDE_BUTTON = '裏のデータを送信する'
export const BACK_SIDE_MESSAGE = `裏面印刷時に用紙を保持するために余分に1枚用紙が必要になります。ESA721で紙送りをして用紙を切り離し紙を裏返してセットした後に『${BACK_SIDE_BUTTON}』を押してください。`

/** 中止したときのエラー */
export class SendAborted extends Error {
  /** @param {number} sent */
  constructor (sent) { super('送るのを中止しました。'); this.name = 'SendAborted'; this.sent = sent }
}

/**
 * @typedef {{ sent: number, total: number, paused: boolean, seconds: number }} SendProgress
 * @typedef {{
 *   baudRate?: number, flow?: SerialPrefs['flow'], chunk?: number, lead?: number,
 *   signal?: AbortSignal, onProgress?: (p: SendProgress) => void,
 *   sleep?: (ms: number) => Promise<void>, now?: () => number
 * }} SendOptions
 */

/**
 * 開いたポートにデータを送る。XON/XOFF のときはプリンタからの XOFF で止め、XON で続ける。
 * 通信速度より速く書かない（OS にたまる量を lead ミリ秒分までにする）。signal で中止できる（SendAborted）。
 * 戻り値: { sent, pauses, seconds }
 * @param {SerialPortLike} port
 * @param {Uint8Array} bytes
 * @param {SendOptions} [opts]
 */
export async function sendBytes (port, bytes, opts = {}) {
  const baudRate = opts.baudRate || SERIAL_DEFAULTS.baudRate
  const flow = opts.flow || SERIAL_DEFAULTS.flow
  const chunk = Math.max(1, opts.chunk || 16)
  const lead = opts.lead != null ? opts.lead : 100
  const sleep = opts.sleep || (ms => new Promise(resolve => setTimeout(resolve, ms)))
  const now = opts.now || (() => Date.now())
  const signal = opts.signal
  if (!port.writable) throw new Error('ポートに書き込めません（開いていないか、ほかのソフトが使っています）。')
  const msPerByte = 10 * 1000 / baudRate
  const writer = port.writable.getWriter()
  let paused = false; let pauses = 0; let readerDone = false
  /** @type {ReadableStreamDefaultReader<Uint8Array> | null} */
  let reader = null
  /** @type {Promise<void> | null} */
  let reading = null
  if (flow === 'xonxoff' && port.readable) {
    reader = port.readable.getReader()
    const r = reader
    reading = (async () => {
      try {
        for (;;) {
          const { value, done } = await r.read()
          if (done) break
          if (value) for (const b of value) { if (b === XOFF) { if (!paused) pauses++; paused = true } else if (b === XON) paused = false }
        }
      } catch (e) { /* 読めなくなった（ポートを閉じた・抜いた）：止めたままにはしない */ } finally { readerDone = true; paused = false }
    })()
  }
  let sent = 0
  let abortedWriter = false
  const onAbort = () => {
    abortedWriter = true
    writer.abort().catch(() => { /* すでに閉じている */ })
  }
  if (signal) {
    if (signal.aborted) onAbort()
    else signal.addEventListener('abort', onAbort, { once: true })
  }
  try {
    const started = now()
    let lineFree = started // 書いたデータが線を出きる時刻（の見込み）
    const progress = () => { if (opts.onProgress) opts.onProgress({ sent, total: bytes.length, paused, seconds: (now() - started) / 1000 }) }
    progress()
    while (sent < bytes.length) {
      if (signal && signal.aborted) throw new SendAborted(sent)
      if (paused && !readerDone) { progress(); while (paused && !readerDone && !(signal && signal.aborted)) await sleep(50); progress(); continue }
      const wait = lineFree - lead - now()
      if (wait > 0) { await sleep(Math.min(wait, 50)); continue }
      const n = Math.min(chunk, bytes.length - sent)
      try {
        await writer.write(bytes.subarray(sent, sent + n))
      } catch (e) {
        if (signal && signal.aborted) throw new SendAborted(sent)
        throw e
      }
      sent += n
      lineFree = Math.max(lineFree, now()) + n * msPerByte
      progress()
    }
    // 最後のデータが線を出きるまで待つ（すぐ閉じると、OS が残りを捨てることがある。XOFF の間は進めない）
    let drainLeft = Math.max(0, lineFree - now())
    while (drainLeft > 0) {
      if (signal && signal.aborted) throw new SendAborted(sent)
      if (paused && !readerDone) { progress(); while (paused && !readerDone && !(signal && signal.aborted)) await sleep(50); progress(); continue }
      const step = Math.min(drainLeft, 100)
      const t0 = now()
      await sleep(step)
      drainLeft -= Math.max(0, now() - t0)
    }
    return { sent, pauses, seconds: (now() - started) / 1000 }
  } catch (e) {
    if (e instanceof SendAborted && !abortedWriter) { try { await writer.abort() } catch (e2) { /* すでに閉じている */ } }
    throw e
  } finally {
    if (signal) signal.removeEventListener('abort', onAbort)
    try { writer.releaseLock() } catch (e) { /* abort の後 */ }
    if (reader) { try { await reader.cancel() } catch (e) { /* 閉じている */ } try { reader.releaseLock() } catch (e) { /* */ } }
    if (reading) await reading
  }
}

/**
 * ポートを開いて送り、閉じる。ほかのソフトが使っているなどで開けないときは、分かる言葉のエラーにする
 * @param {SerialPortLike} port
 * @param {Uint8Array} bytes
 * @param {SerialPrefs} prefs
 * @param {SendOptions} [opts]
 */
export async function sendToPort (port, bytes, prefs, opts = {}) {
  if (opts.signal && opts.signal.aborted) throw new SendAborted(0)
  const p = normalizeSerialPrefs(prefs)
  try { await port.open(serialOpenOptions(p)) } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    throw new Error(`ポートを開けませんでした（${msg}）。ほかのソフト（エーデルの印刷ソフトなど）や別のタブが使っていないか、ケーブルがつながっているかを確かめてください。`)
  }
  try {
    return await sendBytes(port, bytes, { ...opts, baudRate: p.baudRate, flow: p.flow })
  } finally {
    try { await port.close() } catch (e) { /* 抜いたときなど */ }
  }
}
