// オフライン用のサービスワーカー：アプリのファイルを保存しておき、ネットにつながらなくても起動できるようにする
const VERSION = 'tenzoo-v0.1.10'
// 漢字の点訳：辞書（約 15MB）と本体（js/vendor/tenjite/）は、はじめて使ったときに読み込み、版が変わっても消さない
const MODEL_CACHE = 'tenzoo-tenji-models'
const KANJI_CODE_CACHE = 'tenzoo-tenji-code'
const FILES = [
  './', 'index.html', 'css/app.css', 'manifest.webmanifest', 'icon.svg',
  'js/app.js', 'js/store.js', 'js/view.js', 'js/tools.js', 'js/model.js', 'js/version.js', 'js/geometry.js', 'js/raster.js', 'js/thumb.js',
  'js/patterns.js', 'js/profiles.js', 'js/edition.js', 'js/braille.js', 'js/kana-braille.js', 'js/kanji.js', 'js/a11y.js', 'js/check.js', 'js/history.js', 'js/project.js', 'js/groups.js', 'js/roles.js', 'js/marks.js', 'js/chart.js', 'js/layout.js', 'js/practice.js', 'js/swell.js', 'js/thermo.js', 'js/script/api.js', 'js/script/measure.js', 'js/io/edel-doc.js', 'js/io/print.js', 'js/script/run.js', 'js/script/worker.js', 'examples/hello.tzs', 'examples/pattern.tzs', 'examples/graph.tzs', 'examples/map.tzs', 'examples/measure.tzs', 'examples/turtle.tzs', 'examples/transform.tzs', 'examples/roles.tzs', 'examples/angles.tzs', 'examples/chart.tzs', 'examples/csv-chart.tzs', 'examples/csv-chart.tenzoo', 'examples/csv-chart.csv', 'examples/xmas-tree.tzs', 'examples/xmas-tree.tenzoo', 'examples/landscape.tzs', 'examples/duplex.tzs', 'examples/duplex-align.tzs', 'docs/tenzoo-script.md', 'docs/tenzoo-script.en.md', 'docs/images/script-coordinates.svg', 'docs/images/script-coordinates.en.svg', 'docs/tenzoo-script-quickstart.md', 'docs/tenzoo-script-quickstart.en.md', 'examples/quickstart.tzs', 'docs/tenzoo-script-reference.md', 'docs/tenzoo-script-reference.en.md', 'help.html', 'js/markdown.js', 'examples/quickstart.tenzoo', 'examples/hello.tenzoo', 'examples/pattern.tenzoo', 'examples/graph.tenzoo', 'examples/map.tenzoo', 'examples/measure.tenzoo', 'examples/turtle.tenzoo', 'examples/transform.tenzoo', 'examples/roles.tenzoo', 'examples/angles.tenzoo', 'examples/chart.tenzoo', 'examples/landscape.tenzoo', 'examples/duplex.tenzoo', 'examples/duplex-align.tenzoo', 'docs/tenzoo-edit-menu.md', 'docs/tenzoo-edit-menu.en.md', 'docs/tenzoo-view-menu.md', 'docs/tenzoo-view-menu.en.md', 'docs/tenzoo-insert-menu.md', 'docs/tenzoo-insert-menu.en.md', 'docs/tenzoo-figure-menu.md', 'docs/tenzoo-figure-menu.en.md', 'docs/tenzoo-help-menu.md', 'docs/tenzoo-help-menu.en.md', 'docs/tenzoo-file-menu.md', 'docs/tenzoo-file-menu.en.md', 'docs/tenzoo-import-menu.md', 'docs/tenzoo-import-menu.en.md', 'docs/tenzoo-web-serial.md', 'docs/tenzoo-web-serial.en.md', 'docs/tenzoo-ser2net.md', 'docs/tenzoo-ser2net.en.md', 'docs/tenzoo-csv-chart.md', 'docs/tenzoo-csv-chart.en.md', 'js/storage.js', 'js/files.js', 'js/library.js', 'js/edit.js', 'js/eraser.js', 'js/serial.js', 'js/netprinter.js', 'js/kbdraw.js', 'js/viewcalc.js', 'js/insert.js', 'js/figure.js', 'js/help.js', 'js/importing.js', 'js/filemenu.js', 'js/io/esa.js', 'js/io/edl.js', 'js/io/ezi.js', 'js/io/lha.js', 'js/io/bes.js', 'js/io/ebk.js', 'js/io/hebk.js', 'js/io/tzk.js', 'js/io/export.js', 'js/io/import.js'
]
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== MODEL_CACHE && k !== KANJI_CODE_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})
// ネットを優先し、つながらないときは保存したものを使う（更新がすぐ反映されるように）
// 漢字の点訳の辞書（models/）は、ここでは保存しない（js/kanji-models.js が分けたまま MODEL_CACHE に入れる）。
// 点訳の本体（js/vendor/tenjite/）は KANJI_CODE_CACHE に保存する（ネットを優先するので、版が変われば新しいものに置き換わる）。
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url)
  if (url.pathname.endsWith('/sw.js')) return
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/models/')) return
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok && res.status === 200 && res.type === 'basic') {
        const copy = res.clone()
        caches.open(url.pathname.includes('/js/vendor/tenjite/') ? KANJI_CODE_CACHE : VERSION).then(c => c.put(e.request, copy)).catch(() => {})
      }
      return res
    }).catch(() => caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || caches.match(e.request, { ignoreSearch: true })))
  )
})
