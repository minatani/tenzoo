// @ts-check
// ブラウザ内の保存（開き直したときに直前の編集状態を戻すため）
// IndexedDB を使う（localStorage より大きなデータ、下絵の画像も入る）。使えないときは localStorage。
const DB = 'tenzoo'; const STORE = 'kv'
/** @type {Promise<IDBDatabase> | null} */
let dbp = null

/** @returns {Promise<IDBDatabase>} */
function db () {
  if (dbp) return dbp
  dbp = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('no indexedDB')); return }
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => {
      const d = req.result
      d.onclose = () => { dbp = null }
      d.onversionchange = () => { d.close(); dbp = null }
      resolve(d)
    }
    req.onerror = () => reject(req.error)
    req.onblocked = () => reject(new Error('blocked'))
  })
  dbp.catch(() => { dbp = null })
  return dbp
}

/**
 * 書く。書けなければ false
 * @param {string} key
 * @param {any} value
 * @returns {Promise<boolean>}
 */
export async function put (key, value) {
  try {
    const d = await db()
    await new Promise((resolve, reject) => {
      const tx = d.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).put(value, key)
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
    try { localStorage.removeItem('tenzoo:' + key) } catch (e) { }
    return true
  } catch (e) {
    if (e && e.name === 'InvalidStateError') dbp = null
    try { localStorage.setItem('tenzoo:' + key, JSON.stringify(value)); return true } catch (e2) { return false }
  }
}

/**
 * 読む。無ければ undefined
 * @param {string} key
 * @returns {Promise<any>}
 */
export async function get (key) {
  try {
    const d = await db()
    const v = await new Promise((resolve, reject) => {
      const req = d.transaction(STORE, 'readonly').objectStore(STORE).get(key)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    if (v !== undefined) return v
  } catch (e) {
    if (e && e.name === 'InvalidStateError') dbp = null
    /* localStorage を見る */
  }
  try { const s = localStorage.getItem('tenzoo:' + key); return s ? JSON.parse(s) : undefined } catch (e) { return undefined }
}

/**
 * 消す
 * @param {string} key
 * @returns {Promise<void>}
 */
export async function del (key) {
  try {
    const d = await db()
    await new Promise((resolve) => {
      const tx = d.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).delete(key)
      tx.oncomplete = resolve
      tx.onerror = resolve
      tx.onabort = resolve
    })
  } catch (e) {
    if (e && e.name === 'InvalidStateError') dbp = null
  }
  try { localStorage.removeItem('tenzoo:' + key) } catch (e) { }
}
