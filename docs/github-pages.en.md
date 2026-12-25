# Publishing on GitHub Pages

[日本語](github-pages.md) | English

tenzoo is a static site with no build step (HTML, CSS and JavaScript modules), so it can be put on GitHub Pages as it
is. The address is `https://<user>.github.io/<repository>/` (for minatani/tenzoo, https://minatani.github.io/tenzoo/).
With method A, the top page is the README (`index.html` in Japanese, `en.html` in English) and the app is under `app/`
(https://minatani.github.io/tenzoo/app/).

## Method A: publish with GitHub Actions (recommended)

The repository has a workflow for publishing, `.github/workflows/pages.yml`. Each push to `main` collects the files the
app needs (`index.html`, `help.html`, `css/`, `js/`, `docs/`, `examples/`, `icon.svg`, `manifest.webmanifest`,
`sw.js`), puts them under `app/`, makes the top pages (`index.html`, `en.html`) from README.md and README.en.md
(with `.github/pages-home.mjs`), and publishes them. The top of those pages has links to open the app, the demo figure
and the GitHub repository. An old address with a query (such as `?sample=demo`) goes on to `app/`.

1. Open the repository on GitHub, then **Settings** → **Pages** on the left.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Open the **Actions** tab and enable workflows (in a fork, Actions are disabled at first).
4. Push to `main`, or run it from Actions → **Pages** → **Run workflow**.
5. When the run finishes, Settings → Pages shows the site's address at the top.

## Method B: publish straight from a branch

1. Settings → Pages → set **Source** to **Deploy from a branch**.
2. Choose the `main` branch and the `/ (root)` folder, then **Save**.

An empty `.nojekyll` file at the top of the repository stops GitHub Pages from processing the site with Jekyll. If you
switch to method B, delete `.github/workflows/pages.yml` so the site is not published twice. Method B makes no README
top page: the site's address opens the app itself (there is no `app/`).

## Checking the site

- Open the site and check the version in menu → 「tenzoo について」 (About tenzoo).
- After opening it once, it should also work without a network connection (service worker).

All paths in the app are relative, so it works under another repository name or on your own domain. The service
worker and saved figures (autosave, the figure library, parts) belong to one address: after moving to a new address,
what was saved at the old one is not visible. Save to files at the old address first if needed.

## When an update does not show

tenzoo keeps its files with a service worker (`sw.js`) so that it works offline. It prefers the network when online,
so reloading normally gives the new version. If it does not, reload once more, or press "Update" under the browser's
developer tools → Application → Service Workers.

## Running it locally

ES modules and service workers do not work from `file://`, so open it through a simple HTTP server (Python 3 needed):

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080/ in a browser.
