# tenzoo — a tactile graphics app meant for anyone, anytime, anywhere

[日本語](README.md) | English

## Concept

tenzoo is a **web app with nothing to install** for making tactile graphics (点図) to emboss on a braille printer.
I first developed it for use in my own laboratory; it is now published on a trial basis.

- **Anytime, anywhere**: it is meant to be used not only on Windows PCs but also on Macs, tablets and smartphones. You
  only open it in a browser, and once opened it also works offline. Figures stay in the browser; nothing is sent to a
  server.
- **Anyone**: it is designed to be operated with a screen reader, so that blind and visually impaired people can use it.
  Figures can also be drawn with a scripting language based on JavaScript.

The drawing aids are designed first of all to be clear to me, as a person who uses tactile graphics myself. They draw
heavily on 『[まねて覚える点図入門―エーデルがひらく図形点訳の世界](https://d-kobo.jp/products/detail/5)』 (Hiroshi Nagao and
Shigemi Hatanaka, Dokusho Kobo, 2015), which gives detailed guidelines for making tactile graphics on the ESA721.
The following guidelines are also taken into account (what was adopted is summarized in
[docs/tenzoo-guidelines.en.md](docs/tenzoo-guidelines.en.md)):

- BANA (Braille Authority of North America), [Guidelines and Standards for Tactile Graphics](https://www.brailleauthority.org/guidelines-and-standards-tactile-graphics) (2022)
- Round Table on Information Access for People with Print Disabilities, [Guidelines for Producing Accessible Graphics](https://printdisability.org/guidelines/) (2022)
- Polly Edman, Tactile Graphics (American Foundation for the Blind, 1992)

The best-known software for making tactile graphics in Japan is [Edel (エーデル)](http://www7a.biglobe.ne.jp/~EDEL-plus/)
by Toshihiro Fujino. tenzoo has learned much from Edel's features, but does not aim to be compatible with it. It does
try to read and write Edel's files (`.edl` and others).

## How to use it

To try it, open https://minatani.github.io/tenzoo/. A demo figure opens at
https://minatani.github.io/tenzoo/?sample=demo.

Each menu is described in the app's Help (the same documents as in `docs/`). The app's screens are in Japanese.

### Hosting it yourself

1. Clone the repository.

   ```bash
   git clone https://github.com/minatani/tenzoo.git
   ```

   ```bash
   cd tenzoo
   ```

2. Serve the folder over HTTP. On your own computer (Python 3 needed):

   ```bash
   python3 -m http.server 8080
   ```

3. Open http://localhost:8080/ in a browser.

- There is no build step: the JavaScript (ES modules) files are served as they are.
- It can also be put on GitHub Pages ([docs/github-pages.en.md](docs/github-pages.en.md)).
- Once opened, it also works offline (service worker).
- Sending straight to the ESA721 (Web Serial) works only on an https page or a page on the same computer
  (http://localhost). It does not work when another computer opens http://(IP address):8080/.

## What it does

- **Drawing**: dots, lines, polylines, curves, arcs, freehand, rectangles, circles, regular polygons, symbols, tables and
  grids, and an eraser. Choosing a line role (first outline, guide line and so on) sets the standard dot size and spacing
  from 『まねて覚える点図入門』.
- **Filled areas**: 19 patterns such as dot grids, staggered dots, horizontal lines, hatching and bricks.
- **Efficient drawing**: layers, groups and parts, as in ordinary paint and drawing programs.
- **Checks**: dots too close together, crowded dots, dots the ESA721 cannot emboss, the gap between braille and lines,
  and measures from tactile graphics guidelines.
- **Richer tactile graphics**: active support for landscape braille paper, splitting a figure over two sheets and
  back-side dots (duplex).
- **Charts**: a wizard that makes bar, line, scatter and pie charts from a table.
- **Files**: tenzoo's basic formats are its own (`.tenzoo`, `.tenzooproj`) and files in its own tactile graphics
  language (`.tzs`). It also reads and writes Edel's files (`.edl`, `.ezi`, `.sebk` and others) and writes data to send
  straight to the ESA721 (`.esa`) and SVG, PNG and PDF for checking.
- **Printing on the ESA721**: in desktop Chrome or Edge, figures go straight to the ESA721 over Web Serial (menu
  ファイル → 「ESA721 に送る…」; [details](docs/tenzoo-web-serial.en.md)).
- **Braille input**: kana, letters and digits become Japanese braille (number sign, foreign-letter sign, connector,
  contracted and special sounds). Six-key entry (F D S J K L) is also supported. Type kanji as their reading in kana.

### Drawing for blind and visually impaired people

tenzoo is developed so that as much as possible can be done with a screen reader: shapes and their positions are read
out, and drawing can be done from the keyboard.

For serious drawing it also has its own tactile graphics language based on JavaScript. See the
[quick start](docs/tenzoo-script-quickstart.en.md), the [function reference](docs/tenzoo-script-reference.en.md) and the
[specification](docs/tenzoo-script.en.md). Example scripts are in `examples/` and can also be opened from the app's
script screen (J key).

#### Opening a .tzs file and saving it as tactile graphics data

##### In the app

1. **Open the .tzs**: menu → ファイル → 開く… (Ctrl+O) and choose the .tzs.
   - The script runs at once and the figure is shown, with a message such as 「スクリプト『hello.tzs』を開きました。…
     レイヤ 1 枚、図形 6 個。図全体の点 313 個」.
   - If the script has an error, the script screen opens and shows where it is.
   - A script with parameters can be run again with other values from the menu's スクリプト (J key).
2. **Export to .tenzoo (finished data)**
   1. Press **書き出し** (Export, Ctrl+E) at the top right.
   2. In 形式 (Format) choose **完成データ（.tenzoo）** (selected from the start).
   3. If needed, choose whether to include hidden layers and tracing images, or to merge the layers into one.
   4. Press **書き出す** (Export); the file is saved to the downloads folder.

   Menu → ファイル → 名前を付けて保存… (Save As, Ctrl+Shift+S) also saves it; choose 完成データ（.tenzoo）. In Chrome or Edge
   you can then pick the folder and file name, and later saves (Ctrl+S) write to that file.
3. **Export to .edl (Edel / ESA721)**
   1. Press **書き出し** (Export, Ctrl+E) at the top right.
   2. In 形式 (Format) choose **エーデル（.edl）**.
   3. Press **書き出す** (Export); the file is saved to the downloads folder.
      - If some dots are too close together, a question appears: export as is, merge and export, or check them.
      - A figure of two or more pages becomes one `.sebk`, as in Edel.
      - A duplex figure with back-side dots becomes two files, `name-front.edl` and `name-back.edl`.
      - The paper comes from the script, for example `paper('B5')` (`.edl` is B5 or A4).

The exported file is named after the title set with `title('…')` in the script, or after the .tzs file when there is
none.

##### On the command line

Files can also be converted in batches without a browser (Node.js 20 or later; run in the tenzoo repository folder). It
converts between `.tzs`, `.tenzoo` and `.edl`, and writes `.esa` and `.svg`. Note that a `.tzs` converted from
`.tenzoo` or `.edl` tends to be less readable and less reusable as a script.

```bash
node bin/tenzoo.mjs examples/hello.tzs -o hello.tenzoo
```

```bash
node bin/tenzoo.mjs examples/hello.tzs -o hello.edl
```

To convert several files at once (same names, only the extension changes):

```bash
node bin/tenzoo.mjs examples/*.tzs -t edl -d out
```

`node bin/tenzoo.mjs --help` lists the options.

## Notes

- The supported braille printer is the ESA721.
- It is meant for Windows and Mac computers, tablets and smartphones, but has been tested only in the very few
  environments I have. The main test environment is Chrome on Windows 11.
- Output to the ESA721 from Chrome or Edge (Web Serial) is implemented but has not yet been tested on a real machine. If
  printing does not work, save the figure as `.edl` and print it from Edel.
- Duplex printing needs the ESA721's sheet feeder adjusted so that the front and back line up. Print the test data
  and adjust until the hook-shaped vertical lines at the left and right ends form one straight line across the front
  and back. The test data is provided ready to print:
  - To print from tenzoo: [examples/duplex-align.tenzoo](examples/duplex-align.tenzoo) (braille paper B5) and
    [examples/duplex-align-a4.tenzoo](examples/duplex-align-a4.tenzoo) (A4). In the app, menu ヘルプ → 見本の図を開く… →
    「裏点：表と裏の位置合わせ」 also opens the B5 one.
  - To print from Edel: front [examples/duplex-align-front.edl](examples/duplex-align-front.edl) and back
    [examples/duplex-align-back.edl](examples/duplex-align-back.edl) (B5), front
    [examples/duplex-align-a4-front.edl](examples/duplex-align-a4-front.edl) and back
    [examples/duplex-align-a4-back.edl](examples/duplex-align-a4-back.edl) (A4). Emboss the front, turn the sheet over
    left to right, put it in again and emboss the back.
  Duplex printing greatly widens what tactile graphics can show, and I use it a lot, but the adjustment
  beforehand and reloading the paper each time take real effort.
- Six-key entry may not work in some computer environments (such as some keyboards).
- Scripts (`.tzs`) run as JavaScript. Do not run `.tzs` files from untrusted sources, especially on the command line (`bin/tenzoo.mjs`).
- The structure of Edel's format (`.edl`) was implemented independently in `js/io/edl.js`, consulting the analysis of
  real files by [tenji-editor](https://github.com/setsukashiraishi-hub/tenji-editor) (MIT License, Copyright (c) 2026
  tenji-editor contributors; the description in tenji-editor's `js/formats.js`).
- tenzoo is developed with Anthropic Claude and Google Gemini.

## License

MIT License ([LICENSE](LICENSE)). Sources consulted are listed in [NOTICE.md](NOTICE.md).
