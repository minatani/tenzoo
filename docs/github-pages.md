# GitHub Pages での公開方法

日本語 | [English](github-pages.en.md)

tenzoo はビルドの要らない静的なサイト（HTML・CSS・JavaScript のモジュール）なので、GitHub Pages にそのまま置けます。
公開先は `https://<ユーザー名>.github.io/<リポジトリ名>/` です（minatani/tenzoo なら https://minatani.github.io/tenzoo/ ）。
方法 A では、トップのページが README（日本語は `index.html`、英語は `en.html`）で、アプリは `app/` にあります（ https://minatani.github.io/tenzoo/app/ ）。

## 方法 A：GitHub Actions で公開する（推奨）

リポジトリには公開用のワークフロー `.github/workflows/pages.yml` が入っています。
`main` に push するたびに、アプリに要るファイル（`index.html`・`help.html`・`css/`・`js/`・`docs/`・`examples/`・`icon.svg`・`manifest.webmanifest`・`sw.js`）を集めて `app/` に置き、README.md と README.en.md からトップのページ（`index.html`・`en.html`）を作って公開します（作るのは `.github/pages-home.mjs`）。
トップのページの上には、アプリを開くリンク・デモの図・GitHub のリポジトリへのリンクがあります。
前の URL（`?sample=demo` などが付いたもの）で開くと、`app/` に移ります。

1. GitHub でリポジトリを開き、**Settings** → 左の **Pages** を開く。
2. **Build and deployment** の **Source** で「**GitHub Actions**」を選ぶ。
3. **Actions** タブを開き、ワークフローを有効にする（フォークでは、Actions が初めは無効になっています）。
4. `main` に push するか、Actions →「**Pages**」→「**Run workflow**」で実行する。
5. 実行が終わると、Settings → Pages の上部に公開先の URL が出ます。

## 方法 B：ブランチから直接公開する

1. Settings → Pages → **Source** を「**Deploy from a branch**」にする。
2. **Branch** で `main`、フォルダで `/ (root)` を選び、**Save**。

リポジトリの最上位に空のファイル `.nojekyll` を置いてあります（GitHub Pages が Jekyll で処理しないようにするため）。
方法 B に切り替えたら、`.github/workflows/pages.yml` を削除して、二重に公開されないようにします。
方法 B では README のトップのページは作られず、公開先を開くとアプリがそのまま開きます（`app/` はありません）。

## 公開の確かめ方

- 公開先を開き、メニュー →「tenzoo について」で版を確かめる。
- 一度開いたあと、ネットにつながっていなくても動くこと（サービスワーカー）。

アプリの中のパスはすべて相対パスなので、リポジトリ名を変えても、独自ドメインに置いても、そのまま動きます。
サービスワーカーと保存した図（自動保存・図の一覧・部品）は URL ごとなので、URL を変えると、前の URL で保存したものは見えません。
必要なら、前の URL でファイルに保存してから移してください。

## 更新がすぐ反映されないとき

tenzoo はオフラインで使えるように、サービスワーカー（`sw.js`）でファイルを保存しています。
ネットにつながっているときはネットを優先するので、ふつうは再読み込みで新しい版になります。
古いままのときは、もう一度再読み込みするか、ブラウザの開発者ツール → Application → Service Workers で「Update」を押します。

## 手元で動かす

ES モジュールとサービスワーカーは `file://` では動かないので、簡単な HTTP サーバーで開きます（Python 3 が要ります）。

```bash
python3 -m http.server 8080
```

ブラウザで http://localhost:8080/ を開きます。
