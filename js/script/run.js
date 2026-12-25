// @ts-check
// アプリから、スクリプトをワーカーで実行する
export class ScriptRunError extends Error {
  /** @param {string} message @param {number | null} [line] */
  constructor (message, line) { super(message); this.name = 'ScriptRunError'; this.line = line || null }
}

/**
 * source を実行して { document, log, parameters, values, objects } を返す。
 * 時間がかかりすぎたら（既定 10 秒）打ち切る（終わらないループなど）。
 * @param {string} source
 * @param {{ params?: Record<string, any>, name?: string, timeout?: number }} [opts]
 */
export function runScriptInWorker (source, { params = {}, name, timeout = 10000 } = {}) {
  return new Promise((resolve, reject) => {
    let worker
    /** @type {string | null} */
    let blobUrl = null
    try {
      // ワーカーは blob: の URL から始める。blob: のワーカーはページの CSP（index.html の script-src 'self'）を受け継ぐので、
      // スクリプトの import() でほかのサイトのファイルを読む（外へ知らせる）ことができない。同じ URL から直接始めると、
      // ワーカーはそのファイルの応答の CSP（GitHub Pages では付かない）に従ってしまう
      blobUrl = URL.createObjectURL(new Blob([`import ${JSON.stringify(new URL('./worker.js', import.meta.url).href)}\n`], { type: 'text/javascript' }))
      worker = new Worker(blobUrl, { type: 'module' })
    } catch (e) {
      if (blobUrl) URL.revokeObjectURL(blobUrl)
      reject(new ScriptRunError('このブラウザではスクリプトを実行できません（モジュールのワーカーに対応していません）。')); return
    }
    const w = worker
    const terminate = w.terminate.bind(w)
    w.terminate = () => { terminate(); if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = null } }
    const timer = setTimeout(() => { worker.terminate(); reject(new ScriptRunError(`${Math.round(timeout / 1000)} 秒たっても終わらないので、実行を止めました。終わらないループ（while や for の条件）がないか確かめてください。`)) }, timeout)
    worker.onmessage = (ev) => {
      clearTimeout(timer); worker.terminate()
      if (ev.data && ev.data.ok) resolve(ev.data.result)
      else reject(new ScriptRunError((ev.data && ev.data.error && ev.data.error.message) || '実行できませんでした。', ev.data && ev.data.error && ev.data.error.line))
    }
    worker.onerror = (ev) => { clearTimeout(timer); worker.terminate(); reject(new ScriptRunError('スクリプトの実行環境を始められませんでした：' + (ev.message || ''))) }
    worker.onmessageerror = () => { clearTimeout(timer); worker.terminate(); reject(new ScriptRunError('スクリプトの結果を受け取れませんでした。')) }
    try {
      worker.postMessage({ source, params, name })
    } catch (e) {
      clearTimeout(timer); worker.terminate()
      reject(new ScriptRunError('スクリプトにデータを渡せませんでした：' + ((e && e.message) || String(e))))
    }
  })
}
