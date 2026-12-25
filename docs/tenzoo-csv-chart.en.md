# Making a tactile chart from a CSV table (example and walkthrough)

[日本語](tenzoo-csv-chart.md) | English

This explains, with an example, how to make a tactile bar chart or line chart from a table made in a spreadsheet
(CSV). There are three ways, and all of them give the same figure.

| Way | For | Uses |
|---|---|---|
| [The app's Import menu](#2-in-the-app-import-menu) | Trying it out first | A CSV file |
| [A script](#3-with-a-script-examplescsv-charttzs) | Making the same kind of chart often, or learning how it is made | `examples/csv-chart.tzs` |
| [The command line](#4-on-the-command-line) | Turning many tables into tactile graphics at once | `bin/tenzoo.mjs` |

Example files:

- [examples/csv-chart.csv](../examples/csv-chart.csv): the table (made-up numbers: books two classes of a school
  borrowed from the library each term)
- [examples/csv-chart.tzs](../examples/csv-chart.tzs): a script that makes the chart from that table (with the steps
  ① to ⑤ explained)
- [examples/csv-chart.tenzoo](../examples/csv-chart.tenzoo): the finished figure. In the app: menu ヘルプ (Help) →
  見本の図を開く… (Open an example figure) → 「CSV の表からグラフ」

## 1. Preparing the CSV

The example table (`examples/csv-chart.csv`):

```csv
がっき,ひとくみ,ふたくみ
1がっき,132,104
2がっき,96,121
3がっき,85,78
```

- **The first row is the header.** The first column is the heading of the items (not used in the chart); from the
  second column on are the **series names** (they become the legend).
- **The data starts on the second row.** The first column is the **item name** (put in braille under the horizontal
  axis); from the second column on are the values.
- **Up to three series** (there are three kinds of lines and area patterns that can be told apart by touch).
- Headers and item names **become braille, so write them in kana** (long sounds with 「ー」, for example ぶどー).
- Put **only numbers** in value cells. Write the unit (books, people, degrees) in the chart's vertical axis label.
  Thousands separators (`"1,234"`) are removed.
- In a bar chart, many items × series make the bars thin and hard to feel (BANA suggests bars at least 10mm wide). On
  B5 braille paper the example's 3 items × 2 series meet the guideline; 6 items × 2 series are too thin, and a warning
  is shown.
- Save as "CSV" in the spreadsheet. UTF-8 and Shift_JIS both work (the app tells them apart; the command line reads
  UTF-8 only).

## 2. In the app (Import menu)

1. Menu 「取り込む」 (Import) → 「表のデータ（.csv）からグラフを作る…」 (Make a chart from table data), and choose the CSV
   file.
2. The app announces 「『csv-chart.csv』の表（4 行）で、グラフを作る画面を開きます。種類を選んで確かめてください。」 (opening
   the chart screen with the 4-row table) and opens the **chart** screen with the table in the 「データ」 (data) box
   (separators changed to 「, 」).
3. Choose and fill in:
   - **Chart type**: bar chart or line chart (scatter and pie charts are also there; the table layout is described on
     the screen)
   - **Title (braille)**: for example `としょしつで かりた ほん`
   - **Vertical axis name and unit (braille)**: for example `さつ`
   - **Horizontal axis name and unit (braille)**: can stay empty when the item names say enough
   - **Grid and guide lines**: the recommendation for the chart type is already chosen (horizontal guide lines for a
     bar chart)
4. Each change updates a **description of the result** at the bottom of the screen. For the example:
   「縦の目盛り：50 ごと、1 目盛り 160 ドット（軸の点の間隔の倍数）。横：1 目盛り 135 ドット。図形 32 個。」 (vertical ticks every 50,
   160 dots per tick; horizontal 135 dots per tick; 32 shapes). Warnings such as bars that are too thin appear here too.
5. Press 「作る」 (Make). The app announces 「棒グラフ『としょしつで かりた ほん』を作りました（図形 34 個）。点図の検査（I）で確かめられます。」
   (made the bar chart, 34 shapes including the title and legend; check it with the tactile check, I). The chart is one
   group.
6. Check and fix:
   - The **tactile check** (I key) finds dots that are too close and so on.
   - To change the table or the type, select the chart group and use 「グラフを編集…」 (Edit chart) on the 「図形」 (shape)
     tab (the table text can be changed too).
7. Like any figure, it can be saved, printed, exported to Edel (.edl) or sent to an ESA721.

Without a CSV file, a table pasted from a spreadsheet into the 「データ」 box of the chart screen works too (tabs as
separators are fine).

## 3. With a script (examples/csv-chart.tzs)

In a script you write yourself, in steps ① to ⑤, what the app does behind its screen. Opening `examples/csv-chart.tzs`
in the app (menu 「ファイル」 → 「開く…」) runs it right away and makes the figure. The script screen (J key) shows it and
lets you change it.

**① The CSV text**: the example table is written in the script as `SAMPLE`. A CSV passed in the `data` parameter is
used instead.

```js
const SAMPLE = `がっき,ひとくみ,ふたくみ
1がっき,132,104
2がっき,96,121
3がっき,85,78`
```

**② Split into rows and cells**: `csvRows` splits at line breaks into rows and at `,` (or tabs) into cells. It also
reads `,` inside cells quoted with `"…"`.

**③ Split the header from the data**:

```js
const [head, ...body] = rows
const series = head.slice(1) // series names (they become the legend)
```

**④ Turn into numbers**: `toNumber` removes thousands separators and spaces and makes a number. If a cell is not a
number, the script stops and says which row and value (for example 「3 行目『2がっき』の『ふたくみ』の値『121冊』が数ではありません。」:
the value 121冊 in row 3 is not a number).

```js
const data = body.map((r, i) => [r[0], ...series.map((name, j) => toNumber(r[j + 1]))])
// → [['1がっき', 132, 104], ['2がっき', 96, 121], ['3がっき', 85, 78]]
```

**⑤ Pass to a chart function**: give `barChart` (bar chart) or `lineChart` (line chart) the `[item, value, value…]`
arrays together with the title, series names and axis labels. The functions decide the tick width, tick dots, number
alignment, legend and area patterns by the rules of 『まねて覚える点図入門』. `legendSpacing: 2` doubles the line
spacing of the legend so that neighbouring lines are not confused (charts made with Import in the app use 1).

```js
const opts = { title: p.title, series, yLabel: p.yLabel, xLabel: p.xLabel, legendSpacing: 2 }
const chart = p.kind === 'line' ? lineChart(data, opts) : barChart(data, opts)
return [chart]
```

Running it prints the intermediate results:

```
② 表：見出しのほかに 3 行、系列 2 つ（ひとくみ・ふたくみ）
④ 数：1がっき 132 104 / 2がっき 96 121 / 3がっき 85 78
⑤ 棒グラフ：点 1565 個
```

Parameters (change them and run again from the 「スクリプト」 menu):

| Name | Meaning | Initial value |
|---|---|---|
| `kind` | chart type (`bar` or `line`) | `bar` |
| `data` | the CSV table; empty means `SAMPLE`. In the app's one-line box, rows can be separated with `/` | empty |
| `title` | chart title (braille) | `としょしつで かりた ほん` |
| `yLabel` | vertical axis name and unit (braille) | `さつ` |
| `xLabel` | horizontal axis name and unit (braille) | empty |

For details of the functions, see `barChart` and `lineChart` in the [function reference](tenzoo-script-reference.en.md).

## 4. On the command line

With Node.js (20 or later) you can make tactile data from a CSV file without opening the app. Writing `@` before a file
name makes its contents the parameter.

```sh
node bin/tenzoo.mjs examples/csv-chart.tzs -p data=@examples/csv-chart.csv -o csv-chart.edl
node bin/tenzoo.mjs examples/csv-chart.tzs -p data=@examples/csv-chart.csv -p kind=line -o csv-chart-line.tenzoo
```

- Output formats: `.tenzoo`, `.edl`, `.esa` (data for the ESA721) and `.svg`.
- With your own CSV, also change the title and axis label with `-p title=…` and `-p yLabel=…`.
- The command line reads the CSV as UTF-8. Save a Shift_JIS CSV again as UTF-8 first.
- Scripts run in a separate process with narrowed permissions (no file writes, no starting other programs). Still,
  read a `.tzs` file from someone else before running it.

## 5. Troubleshooting

| If you see | Fix |
|---|---|
| 「…の値『…』が数ではありません」 (a value is not a number) | A value cell holds a unit or text. Keep only the number and write the unit in the vertical axis label. Empty cells are not numbers either |
| 「棒の幅が … mm です。BANA の目安では…」 (bars too thin) | Use fewer items or series, or A4 braille paper. A line chart is another option |
| 「系列は 3 つまでにしてください」 (up to three series) | Split the table into two charts |
| Headers do not become braille or cannot be read | Write headers and item names in kana |
| Garbled text (command line) | Save the CSV again as UTF-8 |
