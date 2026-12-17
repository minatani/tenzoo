# tenzoo — 誰もが、いつでもどこでも使えることを目指した点図アプリ

日本語 | [English](README.en.md)

## コンセプト

tenzoo は、点字プリンタで打つ点図（触図）を作る、**インストール不要のウェブアプリ**です。
もともとは私の研究室の中で使うために開発したものですが、試験的に公開します。

- **いつでもどこでも**：Windows のパソコンに加えて、Mac、タブレットやスマートフォンでも使えることを想定して開発しています。
  ブラウザで開くだけで使え、一度開けばオフラインでも動きます。図のデータはブラウザの中だけで扱い、サーバーには送りません。
- **誰でも**：視覚障害者が使えるよう、スクリーンリーダ（画面読み上げソフト）での操作を考えて作っています。
  あわせて、JavaScript に基づくスクリプト言語で点図を描くこともできます。

作図を助ける機能は、点図を使う当事者である私自身にとっての分かりやすさを第一に設計していますが、
ESA721 での点図の作り方を詳しく示した
『[まねて覚える点図入門―エーデルがひらく図形点訳の世界](https://d-kobo.jp/products/detail/5)』
（長尾博・畑中滋美著、読書工房、2015 年）の内容を大いに参考にしています。
このほか、次のガイドラインも考慮しています（取り入れた点は [触図のガイドラインとの対応](docs/tenzoo-guidelines.md) にまとめています）。

- BANA（Braille Authority of North America）『[Guidelines and Standards for Tactile Graphics](https://www.brailleauthority.org/guidelines-and-standards-tactile-graphics)』（2022 年版）
- Round Table on Information Access for People with Print Disabilities『[Guidelines for Producing Accessible Graphics](https://printdisability.org/guidelines/)』（2022 年版）
- Polly Edman『Tactile Graphics』（American Foundation for the Blind、1992 年）

点図を作るソフトとしては、藤野稔寛先生が作られた「[エーデル](http://www7a.biglobe.ne.jp/~EDEL-plus/)」が広く使われています。
tenzoo もエーデルの機能から多くを学んでいますが、互換性は目指していません。
ただし、エーデルのファイル（`.edl` など）を読み書きできるよう努めています。

## 使い方

試しに使ってみたい方は、https://minatani.github.io/tenzoo/ を開いてください。
デモの図は https://minatani.github.io/tenzoo/?sample=demo で開けます。

各メニューの説明は、アプリの「ヘルプ」から読めます（`docs/` にある文書と同じものです）。アプリの画面は日本語です。

### 自分のパソコンやサーバーに置いて使う（セルフホスト）

1. リポジトリを clone します。

   ```bash
   git clone https://github.com/minatani/tenzoo.git
   ```

   ```bash
   cd tenzoo
   ```

2. このフォルダを HTTP で配信します。手元では次のようにします（Python 3 が要ります）。

   ```bash
   python3 -m http.server 8080
   ```

3. ブラウザで http://localhost:8080/ を開きます。

- ビルドは要りません。JavaScript（ES Modules）のファイルを、そのまま配信します。
- GitHub Pages に置くこともできます（[docs/github-pages.md](docs/github-pages.md)）。
- 一度開くと、オフラインでも使えます（Service Worker）。
- ESA721 に直接送る機能（ウェブシリアル）は、https のページか、そのパソコンの中のページ（http://localhost）として開いたときだけ使えます。
  別のパソコンから http://（IP アドレス）:8080/ で開いたときは使えません。

## できること

- **基本の描画機能**：点・直線・折れ線・曲線・円弧・手描き・四角・円・正多角形・記号・枠線（表・方眼）・消しゴム。
  線の用途（第1輪郭線・補助線など）を選ぶと、『まねて覚える点図入門』の標準の点の大きさと間隔になります。
- **面を塗る機能**：格子点・千鳥・横線・斜線・れんがなど 19 種類の模様。
- **作図の効率化**：レイヤ・グループ・部品など、一般的なペイントソフト・ドローソフトで使われている仕組みを取り入れています。
- **チェック機能**：近すぎる点・密集した点・ESA721 で打てない所の点などを調べる点図の検査、文字と線の間の検査、触図のガイドラインの目安。
- **表現の幅を広げる機能**：点字用紙の横置き、分図（2 枚に分ける）、裏点使用モード（両面）を積極的にサポートしています。
- **グラフ作成支援**：棒・折れ線・散布図・円グラフを、表から作るウィザード。
- **ファイル**：tenzoo で点図を扱う基本のファイル形式は、独自の形式（`.tenzoo`・`.tenzooproj`）と、独自の点図記述言語のファイル（`.tzs`）です。
  エーデルのファイル（`.edl`・`.ezi`・`.sebk` など）の読み書き、ESA721 にそのまま送れるデータ（`.esa`）や、
  確認用の SVG・PNG・PDF の書き出しにも対応しています。
- **ESA721 での印刷**：パソコンの Chrome・Edge では、ウェブシリアルで ESA721 に直接送れます
  （メニューの「ファイル」→「ESA721 に送る…」。[説明](docs/tenzoo-web-serial.md)）。
- **点字入力支援機能**：かな・英数字を日本語点字にします（数符・外字符・つなぎ符・拗音・特殊音）。6 点入力（F D S J K L）にも対応しています。
  漢字は、読みのかなで入力してください。

### 視覚障害者のための作図機能

tenzoo は、図形の説明や位置の読み上げ、キーボードでの描画など、
スクリーンリーダでできるだけ操作できるように開発しています。

あわせて、本格的な作図のために、JavaScript に基づく独自の点図記述言語を搭載しています。
スクリプトの書き方は、[クイックスタート](docs/tenzoo-script-quickstart.md)・
[関数リファレンス](docs/tenzoo-script-reference.md)・[仕様](docs/tenzoo-script.md) をご覧ください。
見本のスクリプトが `examples/` にあり、アプリのスクリプトの画面（J キー）からも開けます。

#### .tzs ファイルを読み込み、点図のデータとして保存する

##### アプリの中で読み込み、変換・保存する場合

1. **.tzs を開く**：メニュー →「ファイル」→「開く…」（Ctrl+O）で .tzs を選びます。
   - 開くとスクリプトがすぐに実行され、図が表示されます。あわせて「スクリプト『hello.tzs』を開きました。…レイヤ 1 枚、図形 6 個。図全体の点 313 個」のような情報が出ます。
   - スクリプトに誤りがあると、スクリプトの画面が開き、誤りの場所が表示されます。
   - パラメータのあるスクリプトは、メニューの「スクリプト」（J キー）で値を変えて実行し直せます。
2. **.tenzoo に書き出す（完成データ）**
   1. 右上の **「書き出し」**（Ctrl+E）を押します。
   2. 「形式」で **「完成データ（.tenzoo）」** を選びます（初めからこれが選ばれています）。
   3. 必要なら、隠したレイヤ・下絵を含めるか、レイヤを 1 枚にまとめるかを選びます。
   4. **「書き出す」** を押すと、ダウンロードのフォルダに保存されます。

   メニュー →「ファイル」→「名前を付けて保存…」（Ctrl+Shift+S）でも保存できます。形式で「完成データ（.tenzoo）」を選びます。
   この場合、Chrome や Edge では保存する場所とファイル名を選べ、以後の上書き保存（Ctrl+S）もそのファイルに書きます。
3. **.edl に書き出す（エーデル・ESA721 用）**
   1. 右上の **「書き出し」**（Ctrl+E）を押します。
   2. 「形式」で **「エーデル（.edl）」** を選びます。
   3. **「書き出す」** を押すと、ダウンロードのフォルダに保存されます。
      - 近すぎる点があると「近すぎる点」の確認が出ます。「そのまま書き出す」「まとめて書き出す」「検査で確かめる」から選んでください。
      - 2 ページ以上の図は、エーデルと同じく 1 つの .sebk になります。
      - 裏点使用モードで裏の点がある図は、`名前-front.edl` と `名前-back.edl` の 2 つになります。
      - 用紙は、スクリプトの `paper('B5')` などで決まります（.edl は B5・A4）。

書き出すファイルの名前は、スクリプトの `title('…')` で付けた題になります。`title` がなければ、.tzs のファイル名になります。

##### コマンドラインで変換する場合

ブラウザを使わずに、まとめて変換することもできます（Node.js 20 以上。tenzoo のリポジトリのフォルダで実行します）。
`.tzs`・`.tenzoo`・`.edl` の相互変換と、`.esa`・`.svg` への書き出しに対応しています。
ただし、`.tenzoo` や `.edl` から `.tzs` に変換したものは、スクリプトとしての読みやすさや使い回しやすさが低くなりがちです。

```bash
node bin/tenzoo.mjs examples/hello.tzs -o hello.tenzoo
```

```bash
node bin/tenzoo.mjs examples/hello.tzs -o hello.edl
```

複数のファイルをまとめて変換するときは、次のようにします（同じ名前で、拡張子だけ変わります）。

```bash
node bin/tenzoo.mjs examples/*.tzs -t edl -d out
```

オプションの一覧は `node bin/tenzoo.mjs --help` で表示できます。

## 注意点

- 対応する点字プリンタはESA721です。
- Windows・Mac のパソコン、タブレット、スマートフォンでの利用を想定して開発していますが、私が使える、ごく限られた環境でしかテストできていません。
  主なテスト環境は Windows 11 上の Chrome です。
- Chrome や Edge で使える ESA721 への出力機能（ウェブシリアル）を実装していますが、まだ実機でテストできていません。
  印刷できない場合は、一度 `.edl` で保存して、エーデルで印刷してください。
- 両面印刷をするには、表と裏の位置が合うように、ESA721 のシートフィーダの位置を合わせておく必要があります。
  テスト用のデータを印刷し、
  左右の端でかぎ状になっている縦線が、表と裏で 1 本の直線になるように調整してください。
  テスト用のデータは、そのまま印刷できるものを置いてあります。
  - tenzoo で印刷する：[examples/duplex-align.tenzoo](examples/duplex-align.tenzoo)（点字用紙 B5）・[examples/duplex-align-a4.tenzoo](examples/duplex-align-a4.tenzoo)（A4）。
    アプリでは、メニューの「ヘルプ」→「見本の図を開く…」→「裏点：表と裏の位置合わせ」でも B5 のものを開けます。
  - エーデルで印刷する：表 [examples/duplex-align-front.edl](examples/duplex-align-front.edl) と裏 [examples/duplex-align-back.edl](examples/duplex-align-back.edl)（B5）、
    表 [examples/duplex-align-a4-front.edl](examples/duplex-align-a4-front.edl) と裏 [examples/duplex-align-a4-back.edl](examples/duplex-align-a4-back.edl)（A4）。
    表を打ったら、紙を左右に裏返して差し直し、裏を打ちます。
  両面印刷を使うと点図の表現力は大きく向上するので、私は積極的に活用していますが、事前の調整や、そのたびの紙のはさみ直しなど、作業の負担も大きいです。
- 6 点入力は、お使いのパソコンの環境（キーボードの種類など）によっては動作しない可能性があります。
- スクリプト（`.tzs`）は JavaScript として実行されます。出どころの分からない `.tzs` ファイルは、とくにコマンドライン（`bin/tenzoo.mjs`）では実行しないでください。
- エーデル形式（.edl）の構造は、[tenji-editor](https://github.com/setsukashiraishi-hub/tenji-editor)（MIT License, Copyright (c) 2026 tenji-editor contributors）
  による実物ファイルの解析結果（tenji-editor の `js/formats.js` の説明）を参考にし、`js/io/edl.js` を独自に実装しました。
- tenzoo の開発には、Anthropic Claude と Google Gemini を用いています。

## ライセンス

MIT License（[LICENSE](LICENSE)）。参考にした資料は [NOTICE.md](NOTICE.md) にあります。
