// @ts-check
// LHA（.lzh）書庫の読み込み。エーデルの .ebk（エーデル６０の図入り点訳本）が LHA 書庫なので使う。
// 対応: ヘッダのレベル 0・1・2、圧縮方式 -lh0-（無圧縮）・-lh5-・-lh6-・-lh7-。CRC-16 で中身を確かめる。
// 書き出しは行わない。

const CRC16 = (() => {
  const t = new Uint16Array(256)
  for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xA001 : c >>> 1; t[i] = c }
  return t
})()
/** @typedef {{ name: string, method: string, packed: number, size: number, crc: number, dataOffset: number }} LhaEntry */
/** @typedef {{ constant: number } | { tab: Map<number, number>, single: number, constant?: undefined }} HuffTable */

/** @param {Uint8Array} u8 */
export function crc16 (u8) { let c = 0; for (let i = 0; i < u8.length; i++) c = CRC16[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return c }

/** @param {Uint8Array} b @param {number} i */
const u16 = (b, i) => b[i] | (b[i + 1] << 8)
/** @param {Uint8Array} b @param {number} i */
const u32 = (b, i) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0

const MAX_UNPACKED = 64 * 1024 * 1024

/**
 * 書庫の中のファイルの一覧。戻り値: [{ name, method, packed, size, crc, dataOffset }]
 * @param {Uint8Array} u8
 * @returns {LhaEntry[]}
 */
export function listLHA (u8) {
  const out = []
  let p = 0
  while (p + 22 < u8.length) {
    if (u8[p] === 0 && (p + 1 >= u8.length || u8[p + 1] === 0)) break
    const level = u8[p + 20]
    const method = String.fromCharCode(...u8.subarray(p + 2, p + 7))
    if (!/^-l[hz][0-9a-z]-$/.test(method)) throw new Error('LHA 書庫の構造を読み取れませんでした。')
    let packed = u32(u8, p + 7); const size = u32(u8, p + 11)
    let name = ''; let crc = 0; let dataOffset
    const dec = (/** @type {Uint8Array} */ bytes) => { try { return new TextDecoder('shift_jis').decode(bytes) } catch (e) { return String.fromCharCode(...bytes) } }
    if (level === 0 || level === 1) {
      const hs = u8[p]
      if (hs === 0) break
      const nl = u8[p + 21]
      if (p + 22 + nl + 2 > u8.length || p + hs + 2 > u8.length) throw new Error('LHA 書庫のヘッダが途中で切れています。')
      name = dec(u8.subarray(p + 22, p + 22 + nl))
      crc = u16(u8, p + 22 + nl)
      let q = p + hs + 2
      if (level === 1) {
        // 拡張ヘッダ（大きさは packed に含まれる）
        let next = u16(u8, q - 2)
        while (next) {
          if (next < 3 || q + next > u8.length || next > packed) throw new Error('LHA の拡張ヘッダが壊れています。')
          const type = u8[q]
          if (type === 1) name = dec(u8.subarray(q + 1, q + next - 2))
          packed -= next
          q += next
          next = u16(u8, q - 2)
        }
      }
      dataOffset = q
    } else if (level === 2) {
      const hs = u16(u8, p)
      if (hs === 0) break
      if (hs < 26 || p + hs > u8.length) throw new Error('LHA 書庫のヘッダが途中で切れています。')
      crc = u16(u8, p + 21)
      // 基本ヘッダは 24 バイト、その後に最初の拡張ヘッダの大きさ（2 バイト）。拡張ヘッダ = 種類 1 バイト＋中身＋次の大きさ 2 バイト
      let q = p + 26
      let next = u16(u8, p + 24)
      while (next && q < p + hs) {
        if (next < 3 || q + next > p + hs) throw new Error('LHA の拡張ヘッダが壊れています。')
        const type = u8[q]
        if (type === 1) name = dec(u8.subarray(q + 1, q + next - 2))
        q += next
        next = u16(u8, q - 2)
      }
      dataOffset = p + hs
    } else throw new Error(`LHA のヘッダ（レベル ${level}）には対応していません。`)
    if (dataOffset <= p || dataOffset + packed > u8.length) throw new Error('LHA 書庫のデータ範囲が不正です。')
    out.push({ name, method, packed, size, crc, dataOffset })
    p = dataOffset + packed
  }
  return out
}

// ---- -lh5- / -lh6- / -lh7-（静的ハフマン符号＋スライド辞書）
const NC = 510; const NT = 19; const TBIT = 5; const CBIT = 9

/** @param {Uint8Array} src @param {number} size @param {number} dicbit */
function decodeLH (src, size, dicbit) {
  if (size > MAX_UNPACKED) throw new Error(`LHA の展開サイズが大きすぎます（${size} バイト）。`)
  const np = dicbit + 1; const pbit = dicbit <= 13 ? 4 : 5
  const out = new Uint8Array(size)
  let o = 0
  // ビットの読み出し（上位ビットから）
  let pos = 0; let bitbuf = 0; let bitcount = 0; let overread = 0
  const fill = () => {
    while (bitcount <= 24) {
      let b = 0
      if (pos < src.length) b = src[pos]
      else overread++
      pos++
      bitbuf = ((bitbuf << 8) | b) >>> 0
      bitcount += 8
    }
  }
  const peek = (/** @type {number} */ n) => { fill(); return (bitbuf >>> (bitcount - n)) & ((1 << n) - 1) }
  const skip = (/** @type {number} */ n) => {
    fill()
    if (n > bitcount) throw new Error('LHA の圧縮データが壊れています。')
    bitcount -= n
    if (overread * 8 > bitcount + 64) throw new Error('LHA の圧縮データが途中で切れています。')
    bitbuf = bitcount === 0 ? 0 : (bitbuf & ((2 ** bitcount) - 1)) >>> 0
  }
  const get = (/** @type {number} */ n) => { if (!n) return 0; const v = peek(n); skip(n); return v }
  // 符号の長さの列から、復号の表を作る（短い符号から順に、同じ長さは記号の順＝標準的なハフマン符号）
  /** @param {number[]} lens @returns {HuffTable} */
  const makeTable = (lens) => {
    /** @type {Map<number, number>} */
    const tab = new Map()
    let code = 0
    let only = -1; let count = 0
    for (let len = 1; len <= 16; len++) {
      for (let s = 0; s < lens.length; s++) if (lens[s] === len) { tab.set(len * 65536 + code, s); code++; count++; only = s }
      code <<= 1
    }
    return { tab, single: count === 1 ? only : -1 }
  }
  /** @param {HuffTable} t */
  const decodeSym = (t) => {
    if (t.constant != null) return t.constant
    let c = 0
    for (let len = 1; len <= 16; len++) {
      c = (c << 1) | get(1)
      const s = t.tab.get(len * 65536 + c)
      if (s !== undefined) return s
    }
    throw new Error('LHA の圧縮データが壊れています。')
  }
  /** @type {HuffTable} */
  let ptTab; /** @type {HuffTable} */
  let cTab; let blocksize = 0
  /** @param {number} nn @param {number} nbit @param {number} special @returns {{ lens: number[], t: HuffTable }} */
  const readPtLen = (nn, nbit, special) => {
    const n = get(nbit)
    if (n > nn) throw new Error('LHA の圧縮データが壊れています。')
    const lens = new Array(nn).fill(0)
    if (n === 0) {
      const c = get(nbit)
      if (c >= nn) throw new Error('LHA の圧縮データが壊れています。')
      return { lens, t: { constant: c } }
    }
    let i = 0
    while (i < n) {
      let c = peek(3)
      if (c === 7) {
        skip(3)
        while (get(1)) {
          c++
          if (c > 16) throw new Error('LHA の圧縮データが壊れています。')
        }
      } else skip(3)
      lens[i++] = c
      if (i === special) {
        let z = get(2)
        while (z-- > 0) {
          if (i >= nn) throw new Error('LHA の圧縮データが壊れています。')
          lens[i++] = 0
        }
      }
    }
    return { lens, t: makeTable(lens) }
  }
  const readCLen = () => {
    const n = get(CBIT)
    if (n > NC) throw new Error('LHA の圧縮データが壊れています。')
    const lens = new Array(NC).fill(0)
    if (n === 0) {
      const c = get(CBIT)
      if (c >= NC) throw new Error('LHA の圧縮データが壊れています。')
      return { lens, t: { constant: c } }
    }
    let i = 0
    while (i < n) {
      let c = decodeSym(ptTab)
      if (c <= 2) {
        if (c === 0) c = 1
        else if (c === 1) c = get(4) + 3
        else c = get(CBIT) + 20
        while (c-- > 0) {
          if (i >= NC) throw new Error('LHA の圧縮データが壊れています。')
          lens[i++] = 0
        }
      } else {
        if (c - 2 > 16) throw new Error('LHA の圧縮データが壊れています。')
        lens[i++] = c - 2
      }
    }
    return { lens, t: makeTable(lens) }
  }
  /** @type {HuffTable | undefined} */
  let pTab
  while (o < size) {
    if (blocksize <= 0) {
      blocksize = get(16)
      if (blocksize === 0) throw new Error('LHA の圧縮データが壊れています。')
      ;({ t: ptTab } = readPtLen(NT, TBIT, 3))
      ;({ t: cTab } = readCLen())
      ;({ t: pTab } = readPtLen(np, pbit, -1))
    }
    blocksize--
    const c = decodeSym(/** @type {HuffTable} */ (cTab)) // 最初の区切りで作る
    if (c < 256) { out[o++] = c; continue }
    const len = c - 256 + 3
    let p = decodeSym(/** @type {HuffTable} */ (pTab))
    if (p >= np) throw new Error('LHA の圧縮データが壊れています。')
    if (p !== 0) p = (1 << (p - 1)) + get(p - 1)
    let from = o - p - 1
    for (let k = 0; k < len && o < size; k++) out[o++] = from >= 0 ? out[from++] : (from++, 0x20)
  }
  return out
}

/**
 * 書庫からファイルを1つ取り出す（Uint8Array）。CRC が合わなければ例外
 * @param {Uint8Array} u8
 * @param {LhaEntry} entry
 * @returns {Uint8Array}
 */
export function extractLHA (u8, entry) {
  if (entry.dataOffset < 0 || entry.packed < 0 || entry.dataOffset + entry.packed > u8.length) {
    throw new Error(`${entry.name} のデータ範囲が不正です。`)
  }
  const src = u8.subarray(entry.dataOffset, entry.dataOffset + entry.packed)
  let data
  switch (entry.method) {
    case '-lh0-': case '-lz4-':
      if (entry.size > src.length) throw new Error(`${entry.name} の中身が途中で切れています。`)
      data = src.slice(0, entry.size)
      break
    case '-lh5-': data = decodeLH(src, entry.size, 13); break
    case '-lh6-': data = decodeLH(src, entry.size, 15); break
    case '-lh7-': data = decodeLH(src, entry.size, 16); break
    default: throw new Error(`LHA の圧縮方式 ${entry.method} には対応していません。`)
  }
  if (crc16(data) !== entry.crc) throw new Error(`${entry.name} の中身が壊れています（CRC が合いません）。`)
  return data
}

/**
 * すべてのファイルを取り出す: { 名前: Uint8Array }
 * @param {Uint8Array} u8
 */
export function readLHA (u8) {
  /** @type {Record<string, Uint8Array>} */
  const files = {}
  for (const e of listLHA(u8)) files[e.name] = extractLHA(u8, e)
  return files
}
