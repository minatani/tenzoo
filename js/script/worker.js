// @ts-check
// スクリプトを実行するワーカー（ブラウザ）。ページとは別のスレッドで動かし、止まらないスクリプトは外から打ち切れる。
// スクリプトは他人が書いたものかもしれないので、ネットワークと保存領域に触る機能を先に消しておく
// （ワーカーには DOM も、ページの変数もない。受け取るのはスクリプトの文とパラメータだけ、返すのは図のデータだけ）。
import { runScript, ScriptError } from './api.js'

const post = self.postMessage.bind(self)
const jsonParse = JSON.parse
const jsonStringify = JSON.stringify

const BLOCKED = ['fetch', 'XMLHttpRequest', 'WebSocket', 'WebSocketStream', 'WebTransport', 'EventSource', 'importScripts', 'indexedDB', 'caches', 'BroadcastChannel', 'Worker', 'SharedWorker', 'ServiceWorker', 'Notification', 'RTCPeerConnection', 'RTCDataChannel', 'FileReaderSync', 'createImageBitmap', 'OffscreenCanvas', 'Request', 'Response', 'Cache', 'CacheStorage', 'IDBFactory', 'cookieStore', 'postMessage', 'close']
for (const name of BLOCKED) {
  for (let o = /** @type {any} */ (self); o; o = Object.getPrototypeOf(o)) {
    if (Object.prototype.hasOwnProperty.call(o, name)) { try { delete o[name] } catch (e) {} try { Object.defineProperty(o, name, { value: undefined, configurable: false, writable: false }) } catch (e) {} }
  }
  try { Object.defineProperty(self, name, { value: undefined, configurable: false, writable: false }) } catch (e) {}
}
const navProto = self.navigator && Object.getPrototypeOf(self.navigator)
if (navProto) {
  for (const k of ['storage', 'serviceWorker', 'locks', 'usb', 'serial', 'hid', 'bluetooth', 'sendBeacon']) {
    try { Object.defineProperty(navProto, k, { value: undefined, configurable: false }) } catch (e) {}
  }
}

self.onmessage = (ev) => {
  const { source, params, name } = ev.data || {}
  try {
    const r = runScript(source, { params, name })
    // 念のため JSON にして、データだけを返す
    post({ ok: true, result: jsonParse(jsonStringify(r)) })
  } catch (e) {
    const se = e instanceof ScriptError ? e : new ScriptError((e && e.message) || String(e))
    post({ ok: false, error: { message: se.message, line: se.line || null } })
  }
}
