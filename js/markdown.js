// @ts-check
// A small Markdown renderer for tenzoo's own documents (docs/*.md), used by help.html to show the script reference
// in the app. It covers what those documents use: headings, paragraphs, bullet and numbered lists (with continuation
// lines), tables, fenced code blocks, inline code, bold, links and images (relative paths only). HTML in the source is
// escaped, never passed through.
// Heading ids follow GitHub's rule (lowercase, punctuation removed, spaces to hyphens, -1, -2 … for repeats), so
// links written for GitHub (#drawarea, #表現のオプション) work in both places.

const esc = (/** @type {unknown} */ s) => String(s).replace(/[&<>"']/g, c => (/** @type {Record<string, string>} */ ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }))[c])

/**
 * GitHub-style heading slug (without the -n suffix for repeats).
 * @param {unknown} text
 */
export function slug (text) {
  return String(text).replace(/`/g, '').trim().toLowerCase().replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '').replace(/\s/g, '-')
}

const SAFE_LINK = /^(?:https?:|mailto:|#|\/(?![/])|(?![a-z][a-z0-9+.-]*:|\/\/))/i

/**
 * Inline Markdown → HTML. link(href) may rewrite link targets (for documents shown in help.html).
 * @param {unknown} text
 * @param {(href: string) => string} [link]
 * @returns {string}
 */
export function inline (text, link = h => h) {
  // Single-pass scan for code spans, images, and links so links inside `code` are untouched,
  // while bold (**...**) still wraps links/code cleanly without sentinel collisions.
  const s = String(text)
  let tok = '\uE000'
  while (s.includes(tok)) tok += '\uE000'
  /** @type {string[]} */
  const slots = []
  const put = (/** @type {string} */ html) => { slots.push(html); return `${tok}${slots.length - 1}${tok}` }
  const re = /(`[^`]*`)|!\[([^\]]*)\]\(([^)\s]+)\)|\[((?:`[^`]*`|[^\]`])+)\]\(([^)\s]+)\)/g
  const marked = s.replace(re, (m, code, alt, imgHref, linkText, linkHref) => {
    if (code !== undefined) {
      return code.length > 1 ? put(`<code>${esc(code.slice(1, -1))}</code>`) : m
    }
    if (imgHref !== undefined) {
      if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(imgHref)) return m
      return put(`<img src="${esc(link(imgHref))}" alt="${esc(alt)}" loading="lazy">`)
    }
    const target = link(linkHref)
    if (!SAFE_LINK.test(linkHref) || !SAFE_LINK.test(target)) return m
    return put(`<a href="${esc(target)}">${inline(linkText, link)}</a>`)
  })
  const html = esc(marked).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  const tokRe = new RegExp(`${tok}(\\d+)${tok}`, 'g')
  return html.replace(tokRe, (_, /** @type {string} */ k) => slots[Number(k)])
}

// joins source lines of a paragraph: no space between two Japanese (CJK) characters, as in the printed text
const CJK = /[\u3000-\u30ff\u3400-\u9fff\uff00-\uffef]/
export const joinLines = (/** @type {string[]} */ list) => list.reduce((acc, t) => !acc ? t : acc + (CJK.test(acc.slice(-1)) && CJK.test(t[0]) ? '' : ' ') + t, '')

const splitRow = (/** @type {string} */ line) => {
  let s = line.trim()
  if (s.startsWith('|')) s = s.slice(1)
  if (s.endsWith('|')) s = s.slice(0, -1)
  // | inside `code` does not split cells
  const cells = []; let cur = ''; let code = false
  for (const ch of s) {
    if (ch === '`') code = !code
    if (ch === '|' && !code) { cells.push(cur.trim()); cur = '' } else cur += ch
  }
  cells.push(cur.trim())
  return cells
}

/**
 * Markdown → { html, headings: [{ level, text, id }] }. opts.link rewrites link targets.
 * @param {unknown} md
 * @param {{ link?: (href: string) => string }} [opts]
 */
export function renderMarkdown (md, opts = {}) {
  const link = opts.link || (h => h)
  const lines = String(md).replace(/\r\n?/g, '\n').split('\n')
  const out = []; const headings = []; const seen = new Map()
  let i = 0
  const isBlockStart = (/** @type {string} */ l) => /^(#{1,6} |```|\s*[-*] |\s*\d+\. |\|)/.test(l) || !l.trim()
  while (i < lines.length) {
    const l = lines[i]
    if (!l.trim()) { i++; continue }
    const fence = l.match(/^```\s*([\w-]*)/)
    if (fence) {
      const body = []; i++
      while (i < lines.length && !/^```/.test(lines[i])) body.push(lines[i++])
      i++
      out.push(`<pre${fence[1] ? ` data-lang="${esc(fence[1])}"` : ''}><code>${esc(body.join('\n'))}</code></pre>`)
      continue
    }
    const h = l.match(/^(#{1,6}) (.*)$/)
    if (h) {
      const level = h[1].length; const text = h[2].trim()
      const base = slug(text); const n = seen.get(base) || 0; seen.set(base, n + 1)
      const id = n ? `${base}-${n}` : base
      headings.push({ level, text, id })
      out.push(`<h${level} id="${esc(id)}">${inline(text, link)}</h${level}>`)
      i++; continue
    }
    if (/^\|/.test(l)) {
      const rows = []
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++])
      const head = splitRow(rows[0]); const body = rows.slice(/^\|[\s:|-]+\|?\s*$/.test(rows[1] || '') ? 2 : 1)
      out.push('<table><thead><tr>' + head.map(c => `<th scope="col">${inline(c, link)}</th>`).join('') + '</tr></thead><tbody>' +
        body.map(r => '<tr>' + splitRow(r).map(c => `<td>${inline(c, link)}</td>`).join('') + '</tr>').join('') + '</tbody></table>')
      continue
    }
    const li = l.match(/^(\s*)([-*]|\d+\.) (.*)$/)
    if (li) {
      const ordered = /\d/.test(li[2])
      const items = []
      while (i < lines.length) {
        const m = lines[i].match(/^(\s*)([-*]|\d+\.) (.*)$/)
        if (m && m[1].length <= li[1].length) { items.push([m[3]]); i++; continue }
        // continuation (indented, not a new block) or a nested item: joined into the current item
        if (items.length && lines[i].trim() && /^\s+/.test(lines[i]) && !/^```/.test(lines[i].trim())) { items[items.length - 1].push(lines[i].trim().replace(/^[-*] /, '・')); i++; continue }
        break
      }
      const tag = ordered ? 'ol' : 'ul'
      out.push(`<${tag}>` + items.map(t => `<li>${inline(joinLines(t), link)}</li>`).join('') + `</${tag}>`)
      continue
    }
    const para = []
    while (i < lines.length && !isBlockStart(lines[i])) para.push(lines[i++].trim())
    if (!para.length) { para.push(l.trim()); i++ }
    out.push(`<p>${inline(joinLines(para), link)}</p>`)
  }
  return { html: out.join('\n'), headings }
}
