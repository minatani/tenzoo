// @ts-check
// .hebk files (an EdelBook format of older Edel versions; Edel S still opens them).
// Layout found by analysing a sample next to the .ebk of the same book (docs/format.md, "hEBK"):
// a text container of entries "<name>,<size> <body>" (like .sebk), in this order:
//   kaiw.kaiw,<pages*lines> <one digit per text line>       meaning unknown (all '1' in the sample)
//   KouseiJoho.txt,<bytes> <proofreading notes, Shift_JIS>
//   Zu_<page>.edl,<bytes> <.edl>   Zu_<page>.ezi,<bytes> <.ezi>   (figures, page numbers are 1-based)
//   kaiw.kaiw (again)
//   fumi.data,<pages> <cols> <lines> ,<text>     no size: the rest of the file
// The text of fumi.data is North American braille ASCII, one byte per cell, in three blocks:
//   pages*lines*cols   the text lines of each page (lines excludes the page line)
//   pages*cols         the page line of each page (page number at the right)
//   pages*(lines+1)    one digit per line, meaning unknown (all '0' in the sample)
import { bytesToLatin1 } from './edl.js'

/** @typedef {{ page: number, row: number, cell: number }} HebkPos */
/** @typedef {{ from: HebkPos, to: HebkPos, done: string, comment: string, extra: string }} HebkNote */

export const BRAILLE_ASCII = ' A1B\'K2L@CIF/MSP"E3H9O6R^DJG>NTQ,*5<-U8V.%[$+X!&;:4\\0Z7(_?W]#Y)='

/**
 * One braille ASCII character to 6 dot bits (unknown characters, NUL included, become a blank cell)
 * @param {string} ch
 */
export function asciiToCell (ch) {
  const k = BRAILLE_ASCII.indexOf(ch.toUpperCase())
  return k < 0 ? 0 : k
}
/** @param {number} c */
export function cellToAscii (c) { return BRAILLE_ASCII[c & 63] }

/** @param {string} text */
export function isHEBK (text) { return /^(kaiw\.kaiw|KouseiJoho\.txt|Zu_\d+\.(edl|ezi)),\d+ /.test(text) && text.includes("fumi.data,") }

/**
 * Split into entries. Returns [{ name, body }] and the fumi.data header and text
 * @param {string} text
 */
function entriesOf (text) {
  /** @type {{ name: string, body: string }[]} */
  const entries = []
  /** @type {{ pages: number, cols: number, lines: number, data: string } | null} */
  let fumi = null
  let i = 0
  while (i < text.length) {
    const m = /^([\w.-]{1,64}),(\d+) /.exec(text.slice(i, i + 80))
    if (!m) break
    if (m[1] === 'fumi.data') {
      const h = /^fumi\.data,(\d+) (\d+) (\d+) ,/.exec(text.slice(i, i + 80))
      if (!h) throw new Error('.hebk の文章（fumi.data）を読み取れませんでした。')
      fumi = { pages: +h[1], cols: +h[2], lines: +h[3], data: text.slice(i + h[0].length) }
      break
    }
    const size = +m[2]
    const start = i + m[0].length
    if (start + size > text.length) throw new Error(`.hebk の項目「${m[1]}」が途中で切れています。`)
    entries.push({ name: m[1], body: text.slice(start, start + size) })
    i = start + size
  }
  return { entries, fumi }
}

/**
 * Text of fumi.data in the same shape as parseBES: { duplex, cols, lines, pages: [rows of cells] }, row 0 = page line
 * @param {{ pages: number, cols: number, lines: number, data: string }} fumi
 */
export function parseFumi (fumi) {
  const { pages: P, cols: C, lines: L, data } = fumi
  if (!(P > 0 && P <= 1000 && C > 0 && C <= 64 && L > 0 && L <= 64)) throw new Error('.hebk の文章の大きさが正しくありません。')
  if (data.length < P * (L + 1) * C) throw new Error('.hebk の文章（fumi.data）が途中で切れています。')
  const row = (/** @type {number} */ off) => {
    const s = data.substr(off, C)
    const cells = [...s].map(asciiToCell)
    while (cells.length && !cells[cells.length - 1]) cells.pop()
    return cells
  }
  /** @type {number[][][]} */
  const pages = []
  for (let p = 0; p < P; p++) {
    const rows = [row(P * L * C + p * C)]
    for (let l = 0; l < L; l++) rows.push(row((p * L + l) * C))
    pages.push(rows)
  }
  const flagsAt = P * L * C + P * C
  return { duplex: false, cols: C, lines: L + 1, pages, lineFlags: data.substr(flagsAt, P * (L + 1)) }
}

/**
 * Proofreading notes (KouseiJoho.txt). The first line is the count followed by the first range; each note is
 * "<page> <row> <cell> <page> <row> <cell>" (1-based; the row counts the page line as row 1; cells inclusive)
 * and then " <done>;<comment>;" where done is "○" when corrected.
 * @param {string} text
 * @returns {HebkNote[]}
 */
export function parseKousei (text) {
  const lines = text.split(/\r?\n/)
  /** @type {HebkNote[]} */
  const notes = []
  let first = (lines[0] || '').trim().split(/\s+/).map(Number)
  if (first.length === 7) first = first.slice(1)
  const ranges = first.length === 6 && first.every(Number.isFinite) ? [first] : []
  for (let i = 1; i < lines.length; i++) {
    const t = lines[i]
    if (/^\s*\d+(\s+\d+){5}\s*$/.test(t)) ranges.push(t.trim().split(/\s+/).map(Number))
    else if (t.includes(';')) {
      const r = /** @type {number[] | undefined} */ (ranges[notes.length])
      if (!r || r.length !== 6 || r.some(n => !Number.isFinite(n))) continue
      const f = t.split(';')
      notes.push({ from: { page: r[0], row: r[1], cell: r[2] }, to: { page: r[3], row: r[4], cell: r[5] }, done: f[0].trim(), comment: (f[1] || '').trim(), extra: f.slice(2).join(';').trim() })
    }
  }
  return notes
}

/**
 * Returns { text, figures: { page: { edl, ezi } }, notes, names, kaiw } (the same shape as parseEBK plus notes)
 * @param {Uint8Array} u8
 */
export function parseHEBK (u8) {
  const text = bytesToLatin1(u8)
  const { entries, fumi } = entriesOf(text)
  if (!entries.length && !fumi) throw new Error('.hebk の構造を読み取れませんでした。')
  /** @type {Record<number, Record<string, string>>} */
  const figures = {}
  /** @type {HebkNote[]} */
  let notes = []
  /** @type {string | null} */
  let kaiw = null
  for (const e of entries) {
    const m = /^Zu_(\d+)\.(edl|ezi)$/i.exec(e.name)
    if (m) {
      const n = +m[1]
      figures[n] = figures[n] || {}
      figures[n][m[2].toLowerCase()] = e.body
    } else if (/^KouseiJoho\.txt$/i.test(e.name)) {
      const bytes = Uint8Array.from(e.body, c => c.charCodeAt(0))
      let s
      try { s = new TextDecoder('shift_jis').decode(bytes) } catch (err) { s = e.body }
      notes = parseKousei(s)
    } else if (/^kaiw\.kaiw$/i.test(e.name)) kaiw = e.body
  }
  return { text: fumi ? parseFumi(fumi) : null, figures, notes, names: [...entries.map(e => e.name), ...(fumi ? ['fumi.data'] : [])], kaiw }
}
