// Builds the top pages of the GitHub Pages site (index.html and en.html) from README.md and README.en.md.
// The app itself is served under app/ (see .github/workflows/pages.yml).
//   node .github/pages-home.mjs <repository folder> <site folder>
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const REPO = 'https://github.com/minatani/tenzoo'
export const SITE = 'https://minatani.github.io/tenzoo/'

const esc = (/** @type {string} */ s) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] || c)

const TEXT = {
  ja: { lang: 'ja', file: 'index.html', other: 'en.html', otherLabel: 'English', nav: 'サイトの案内', open: 'アプリを開く', demo: 'デモの図を開く', repo: 'GitHub のリポジトリ（minatani/tenzoo）' },
  en: { lang: 'en', file: 'en.html', other: './', otherLabel: '日本語', nav: 'Site', open: 'Open the app', demo: 'Open the demo figure', repo: 'GitHub repository (minatani/tenzoo)' }
}

/**
 * Markdown link target in the README → link on the top page.
 * @param {string} href
 * @param {Record<string, string>} byFile document file name → help.html key
 */
export function siteLink (href, byFile) {
  if (href.startsWith('#') || /^mailto:/i.test(href)) return href
  if (href.startsWith(SITE)) return 'app/' + href.slice(SITE.length).replace(/^app\//, '')
  if (/^https?:/i.test(href)) return href
  const [f, hash] = href.split('#')
  const tail = hash ? '#' + hash : ''
  if (f === 'README.md') return './' + tail
  if (f === 'README.en.md') return 'en.html' + tail
  const name = f.split('/').pop() || ''
  if (f.startsWith('docs/') && Object.hasOwn(byFile, name)) return `app/help.html?doc=${byFile[name]}${tail}`
  if (f.startsWith('examples/')) return 'app/' + f + tail
  return `${REPO}/blob/main/${f}${tail}`
}

/**
 * The README text prepared for the top page: the site's own address points at the app, and bare addresses become links.
 * @param {string} md
 */
export function prepareReadme (md) {
  // code (fenced or inline) is left as it is; addresses already in a [text](link) are left to siteLink
  return md.split(/(```[\s\S]*?```|`[^`\n]*`)/).map((part, i) => i % 2 ? part : part
    .replace(/(^|[\s（、。：「])(https?:\/\/[A-Za-z0-9][^\s（）()、。<>]*[^\s（）()、。<>.,])/g, (m, pre, url) => {
      const shown = url.startsWith(SITE) && !url.startsWith(SITE + 'app/') ? SITE + 'app/' + url.slice(SITE.length) : url
      return `${pre}[${shown}](${url})`
    })
  ).join('')
}

/**
 * One top page.
 * @param {string} md README text
 * @param {'ja' | 'en'} lang
 * @param {{ renderMarkdown: Function, byFile: Record<string, string> }} deps
 */
export function homePage (md, lang, { renderMarkdown, byFile }) {
  const t = TEXT[lang]
  const { html, headings } = renderMarkdown(prepareReadme(md), { link: (/** @type {string} */ h) => siteLink(h, byFile) })
  const title = headings[0] ? headings[0].text : 'tenzoo'
  return `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<link rel="icon" href="app/icon.svg" type="image/svg+xml">
<script>
// Old links to the app (such as ?sample=demo) go on to the app, which now lives under app/
if (location.search) location.replace('app/' + location.search + location.hash)
// The app used to be served at this address: remove its old service worker, so this page is not replaced by the app
if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then(rs => { for (const r of rs) if (r.scope === new URL('./', location.href).href) r.unregister() }).catch(() => {})
</script>
<style>
  :root { --bg: #fff; --fg: #1a1a1a; --muted: #555; --line: #d0d0d0; --code: #f3f3f3; --link: #0b57d0; --btn: #0b57d0; --btn-fg: #fff; }
  @media (prefers-color-scheme: dark) { :root { --bg: #161616; --fg: #e8e8e8; --muted: #aaa; --line: #3a3a3a; --code: #242424; --link: #8ab4f8; --btn: #8ab4f8; --btn-fg: #111; } }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--fg); font: 16px/1.7 system-ui, -apple-system, "Hiragino Sans", "Noto Sans JP", sans-serif; }
  header { border-bottom: 1px solid var(--line); padding: 12px 16px; }
  header nav ul { list-style: none; margin: 0 auto; padding: 0; max-width: 60rem; display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; }
  header a { color: var(--link); }
  header a.primary { display: inline-block; background: var(--btn); color: var(--btn-fg); padding: 6px 16px; border-radius: 6px; font-weight: bold; text-decoration: none; }
  main { max-width: 60rem; margin: 0 auto; padding: 8px 16px 64px; }
  h1 { font-size: 1.6rem; } h2 { font-size: 1.35rem; margin-top: 2.2em; border-bottom: 1px solid var(--line); } h3 { font-size: 1.15rem; margin-top: 1.8em; }
  h1, h2, h3, h4 { line-height: 1.35; }
  a { color: var(--link); overflow-wrap: anywhere; }
  code { font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 0.92em; background: var(--code); padding: 0.05em 0.3em; border-radius: 4px; }
  pre { background: var(--code); padding: 10px 12px; border-radius: 6px; overflow-x: auto; }
  pre code { padding: 0; background: none; }
  table { border-collapse: collapse; margin: 0.6em 0; display: block; overflow-x: auto; }
  th, td { border: 1px solid var(--line); padding: 4px 8px; vertical-align: top; text-align: left; }
</style>
</head>
<body>
<header>
<nav aria-label="${esc(t.nav)}"><ul>
<li><a class="primary" href="app/">${esc(t.open)}</a></li>
<li><a href="app/?sample=demo">${esc(t.demo)}</a></li>
<li><a href="${REPO}">${esc(t.repo)}</a></li>
<li><a href="${t.other}" lang="${lang === 'ja' ? 'en' : 'ja'}">${esc(t.otherLabel)}</a></li>
</ul></nav>
</header>
<main>
${html}
</main>
</body>
</html>
`
}

/**
 * Writes index.html and en.html into the site folder.
 * @param {string} root repository folder
 * @param {string} site site folder
 */
export async function buildHome (root, site) {
  const { renderMarkdown } = await import(pathToFileURL(path.join(root, 'js/markdown.js')).href)
  const { helpDocs } = await import(pathToFileURL(path.join(root, 'js/help.js')).href)
  /** @type {Record<string, string>} */
  const byFile = {}
  for (const [k, d] of Object.entries(helpDocs())) byFile[d.file.split('/').pop()] = k
  fs.mkdirSync(site, { recursive: true })
  for (const lang of /** @type {const} */ (['ja', 'en'])) {
    const md = fs.readFileSync(path.join(root, lang === 'ja' ? 'README.md' : 'README.en.md'), 'utf8')
    fs.writeFileSync(path.join(site, TEXT[lang].file), homePage(md, lang, { renderMarkdown, byFile }))
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [root = '.', site = '_site'] = process.argv.slice(2)
  await buildHome(path.resolve(root), path.resolve(site))
  console.log(`Wrote ${path.join(site, 'index.html')} and ${path.join(site, 'en.html')}`)
}
