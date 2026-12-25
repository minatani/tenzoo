# tenzoo スクリプト（.tzs）関数リファレンス

[English](tenzoo-script-reference.en.md)

tenzoo スクリプトで使える関数と定数を、1 つずつ説明します。言語・プログラムの形（`main`・`draw`）・座標と単位・
パラメータ（`getParameterDefinitions`）・誤りと安全性は、仕様 [tenzoo-script.md](tenzoo-script.md) にあります。

* 単位は mm です。**原点は用紙の左下**で、**x は右、y は上が正**です（ふつうのグラフと同じ向き。紙の上側＝奥側が y の正）。角度は度で、右が 0、**反時計回り**（紙の上で見て）です。
* 長方形・表・グラフの範囲（`box`）などの `x, y` は、**左下の角**です。点字の `x, y` だけは最初のマスの 1 の点（左上の点）で、点字はそこから右と下へ並びます。
* 座標は、数を並べても（`line(10, 20, 80, 20)`）、`[x, y]` で渡しても（`line([10, 20], [80, 20])`）同じです。
* 最後の引数が `{ … }` なら、それはオプションです。表現（点の大きさ・間隔・用途など）は「[表現のオプション](#表現のオプション)」。
* 図形を作る関数は図形を**返すだけ**です。`main` の戻り値にするか `draw()` に渡すと図に入ります。
* 書式の `?` は省けるもの、`…` は続けて書けるものです。
* アプリでは、スクリプトの画面の「関数リファレンス」から、検索できる形で開けます。

## 目次

| 分類 | 関数 |
|---|---|
| [文書の設定](#文書の設定) | [`paper`](#paper) [`duplex`](#duplex) [`title`](#title) [`profile`](#profile) [`minDistance`](#mindistance) [`cellLayout`](#celllayout) [`pageWidth`](#pagewidth) [`pageHeight`](#pageheight) [`drawArea`](#drawarea) [`readingArrow`](#readingarrow) |
| [表現](#表現) | [`style`](#style) [`resetStyle`](#resetstyle) [`restyle`](#restyle) [`fill`](#fill) |
| [点・線](#点線) | [`dot`](#dot) [`dots`](#dots) [`line`](#line) [`polyline`](#polyline) [`polygon`](#polygon) [`curve`](#curve) [`arc`](#arc) [`arcOf`](#arcof) |
| [形](#形) | [`rect`](#rect) [`circle`](#circle) [`ellipse`](#ellipse) [`regularPolygon`](#regularpolygon) [`star`](#star) [`table`](#table) |
| [点字](#点字) | [`braille`](#braille) [`brailleRaw`](#brailleraw) [`brailleSize`](#braillesize) [`cellPos`](#cellpos) |
| [記号・印](#記号印) | [`marker`](#marker) [`rightAngle`](#rightangle) [`angleMark`](#anglemark) |
| [座標軸・グラフ](#座標軸グラフ) | [`axes`](#axes) [`plot`](#plot) [`functionChart`](#functionchart) [`barChart`](#barchart) [`lineChart`](#linechart) [`scatterChart`](#scatterchart) [`pieChart`](#piechart) [`gridDots`](#griddots) |
| [タートル](#タートル) | [`turtle`](#turtle) |
| [データのまま](#データのまま) | [`shape`](#shape) |
| [変形](#変形) | [`translate`](#translate) [`rotate`](#rotate) [`scale`](#scale) [`mirror`](#mirror) [`rotateCopies`](#rotatecopies) [`roundCorners`](#roundcorners) |
| [測る](#測る) | [`bounds`](#bounds) [`measureBoundingBox`](#measureboundingbox) [`measureDimensions`](#measuredimensions) [`measureCenter`](#measurecenter) [`measureCenterOfMass`](#measurecenterofmass) [`measureArea`](#measurearea) [`measureLength`](#measurelength) [`measureBoundingCircle`](#measureboundingcircle) [`measureDots`](#measuredots) |
| [まとめる・図に加える](#まとめる図に加える) | [`draw`](#draw) [`layer`](#layer) [`group`](#group) [`styleGroup`](#stylegroup) |
| [計算](#計算) | [`polar`](#polar) [`range`](#range) [`lerp`](#lerp) [`dist`](#dist) [`rad`](#rad) [`deg`](#deg) [`degToRad`](#degtorad) [`radToDeg`](#radtodeg) [`sind`](#sind) [`cosd`](#cosd) [`tand`](#tand) [`random`](#random) [`inch`](#inch) [`edel`](#edel) [`mmToEdel`](#mmtoedel) [`dotsToMm`](#dotstomm) [`mmToDots`](#mmtodots) |
| [確かめる](#確かめる) | [`print`](#print) [`assert`](#assert) |
| [定数](#定数) | [`PI`](#pi) [`CELL_W`](#cell_w) [`LINE_H`](#line_h) [`EDEL_X`](#edel_x) [`EDEL_Y`](#edel_y) [`PATTERNS`](#patterns) [`MARKERS`](#markers) [`ROLES`](#roles) |

## 基本事項：座標・角度・単位

![座標系の図：原点は用紙の左下で、x は右、y は上が正。点を打てる範囲は B5 で y が約 24.8 mm から 254 mm まで。長方形の x, y は左下の角、点字の x, y は最初のマスの 1 の点。角度は右が 0 度で、反時計回りが正](images/script-coordinates.svg)

* **座標系**：原点 `(0, 0)` は用紙の左下、x は右、y は上が正（mm）。B5 の点を打てる範囲は y ≈ 24.8 〜 254 mm（`drawArea()`）で、用紙の下の 25 mm ほどには点を打てません。
* **位置の基準**：`rect`・`table`・グラフの `box`・`gridDots`・レイヤの `clip` の `x, y` は**左下の角**、`circle`・`ellipse`・`regularPolygon`・`star`・`arcOf`・`marker` は**中心**、
  `braille`・`brailleRaw` は最初のマスの **1 の点**（左上の点。点字は右と下へ並ぶ）。`cellPos` の行は上から数えます。
* **角度**：度。右（3 時）が 0、上（12 時）が 90 で、**反時計回りが正**（`polar(10, 90)` は `[0, 10]`、`rotate(90, …)` は左回り、`rotate(-30, …)` は時計回りに 30 度）。
* くわしくは仕様の [4. 座標と単位](tenzoo-script.md#4-座標と単位)。

| 量 | 単位・向き | 換算 |
|---|---|---|
| 長さ・座標 | **mm**。原点は**用紙の左下**、x は右、**y は上が正** | ドット（線の長さ・点の間隔。1 ドット 0.3454 mm）：[`dotsToMm`](#dotstomm)・[`mmToDots`](#mmtodots)。エーデルの位置の目盛り（横 0.3454 mm、縦約 0.3356 mm）：[`edel`](#edel)・[`mmToEdel`](#mmtoedel) |
| 角度 | **度**。右が 0、**紙の上で見て反時計回りが正** | ラジアン：[`degToRad`](#degtorad)・[`radToDeg`](#radtodeg)（短い名前 [`rad`](#rad)・[`deg`](#deg)） |

反時計回りが正なのは、`polar`・`arcOf`・`rotate`・`rotateCopies`・`turtle` の `left`・図形の `rotate` オプション（`rect`・`ellipse`・`regularPolygon`・`star`）・
面の `angle`・`sind`・`cosd`・`tand` です。時計回りなのは、`turtle` の `right`、`rotateCopies` の `clockwise: true`、円グラフ（12 時から時計回りに分ける。本の決まり）です。
ラジアンのままなのは、JavaScript の `Math.sin`・`Math.cos`・`Math.atan2` などと、`plot` に渡す関数の x です。
`rightAngle`・`angleMark` の寸法（`length`・`gap`・`radius`）だけは、本の寸法をそのまま書けるようにドットです。

## 表現のオプション

線・形の関数の最後に `{ … }` で渡せる項目です。`style()` で既定を変えることもできます。

| 項目 | 値 | 内容 |
|---|---|---|
| `role` | `ROLES` の名前 | **線の用途**（『まねて覚える点図入門』の表）。点の大きさと間隔をまとめて決める。`'outline1'`（第1輪郭線：中点・6 ドット）、`'outline2'`（第2輪郭線：小点・5）、`'arrowStrong'`（強調矢印：大点・7）、`'aux'`（補助線：小点・10）、`'hidden'`（隠れた輪郭線：中点・11）、`'graph3'`（第3グラフ線：大点・12）、`'double1'`・`'double2'`（二重線）。`null` で用途を外す |
| `dot` | `'S'` `'M'` `'L'` `'A'` | 点の大きさ（小・中・大・補点）。補点は画面だけに出て、印刷されない。`'small'`・`'中'`・`1`〜`3` なども使える |
| `spacing` | mm | 点の間隔（縦・横の線） |
| `spacingDiagonal`、`spacingCurve` | mm | 斜めの線・曲線の点の間隔 |
| `tighten` | 真偽 | `false` で、用途の「斜め・曲線は詰める」をやめる |
| `line` | `'solid'` `'dash2'` `'dash3'` `'dash4'` `'dashed'` `'dotted'` `'double'` | 線の種類（実線・破線・点線・二重線） |
| `width` | mm | 二重線の 2 本の間隔 |
| `lineWidth` | mm | 線の太さ（立体コピー用紙の図だけ。立体コピーの描画モード）。省くと点の大きさから（小 0.6・中 1・大 1.5） |
| `height` | mm | 線の高さ（サーモフォーム原型の図だけ。サーモフォームの原型の描画モード）。台の上面からの高さ。省くと 1 |
| `arrow` | `'none'` `'end'` `'start'` `'both'`（`true` は `'end'`） | 矢印 |
| `arrowHead` | `'narrow'` `'wide'` `'solid'` `'slim'` | 矢じりの形。`'narrow'`（既定）は線と羽根の角度 28°、`'wide'` は 45°（先が直角）、`'solid'` は 45° の三角形を点で埋め、大きさを 1.5 倍にする。`'slim'` は先の角 40° の細長い三角形を埋める（BANA の目安） |
| `stroke` | 真偽 | `false` で輪郭を打たない（面だけ） |
| `fill` | 下の表 | 閉じた図形の中の面 |
| `clear` | mm | この図形のまわり（この距離）の、ほかの図形の点を消す（点字・記号を読みやすくする） |

`fill` は、模様の名前（`'grid'` など。`PATTERNS`）、面の用途の名前（下）、`true`（既定の面）、または次の項目のオブジェクトです。

| 項目 | 内容 |
|---|---|
| `role` | **面の用途**：`'region1'`（第1領域記号：小点のベタ）、`'region2'`（第2領域記号：ランダム）、`'region3'`（第3領域記号：V 字千鳥）、`'water'`（水：横点千鳥）、`'backDots'`（裏の大点の面。裏点使用モードだけ） |
| `pattern` | 模様（`PATTERNS`：`grid` 格子点、`hex` 千鳥、`dense` ベタ、`solid` 塗りつぶし（立体コピーでは黒く塗った面）、`hlines` 横線、`vlines` 縦線、`diag`・`diag2` 斜線、`cross` 格子線、`xcross` 斜め格子、`wave` 波線、`zigzag`、`dashed` 破線、`brick` レンガ、`checker` 市松、`circles` 同心円、`radial` 放射線、`vchidori` V 字千鳥、`hchidori` 横点千鳥、`random` 砂目） |
| `spacing` | 模様の間隔（mm） |
| `pitch` | 線の模様の中の点の間隔（mm） |
| `angle` | 模様の角度（度、反時計回り。0 で横の線） |
| `dot` | 面の点の大きさ |
| `inset` | 輪郭から面までの余白（mm） |
| `height` | 面の高さ（mm。サーモフォーム原型の図だけ）。省くと 0.5 |

## 文書の設定

### paper

用紙を決めます。スクリプトの初めに書きます。省くと点字用紙 B5 です。

```
paper(名前, opts?)
paper(幅, 高さ)
paper({ width, height })
```

| 引数 | 内容 |
|---|---|
| 名前 | `'B5'`・`'A4'`（点字用紙。エーデル・ESA721 の B5・A4）、`'INK-B5'`・`'INK-B5L'`・`'INK-A4'`・`'INK-A4L'`・`'INK-A3'`（墨字の用紙）、`'SWELL-B5'`・`'SWELL-B4'`・`'SWELL-A4'`・`'SWELL-A3'`（立体コピー用紙。図形を点ではなく黒い線・面で描く立体コピーの描画モードになり、出力先も `'swell'` になる）、`'THERMO-DT2'`（サーモフォーム原型。大きさは既定で真空成形機 Vaquform DT2 の成形範囲 280×200mm で、`opts.width`・`opts.height` でそれ以下にできる。向きは変えられない。図形を高さのある線・面・点にして 3D プリンタ用の STL に書き出すサーモフォームの原型の描画モードになり、出力先も `'thermo'` になる）、`'PRINT-3D'`（3D プリント触図。原型と同じく高さで描き STL に書き出すが、出力した物をそのまま触るので、空気穴を開けず、真空成形のための検査をしない。大きさは既定で 300×300mm で、`opts.width`・`opts.height` でそれ以下にできる。向きは変えられない。出力先は `'thermo'`） |
| 幅, 高さ | 大きさを mm で |
| `opts.orientation` | `'landscape'` で点字用紙・立体コピー用紙の横置き（`'portrait'` は縦置き） |
| `opts.topTo` | 横置きの図の上を、紙の `'left'`（既定）か `'right'` に向ける（点字プリンタは紙を縦に通すので、書き出すときに回す） |
| `opts.duplex` | `true` で裏点使用モード（[`duplex`](#duplex)） |
| `opts.width`, `opts.height` | `'THERMO-DT2'`・`'PRINT-3D'` だけ：原型の幅（20〜280）・高さ（20〜200）mm、3D プリント触図の幅・高さ（20〜400）mm。3D プリンタのビルドプレートに収まる大きさにする。省いたほうは、原型はいちばん大きい値、3D プリント触図は 300 |

戻り値：なし

```js
paper('B5', { orientation: 'landscape' })
const a = drawArea()
draw(rect(a.x, a.y, a.w, a.h, { dot: 'S' }))
```

```js
paper('THERMO-DT2', { width: 200, height: 150 }) // ビルドプレートが 200×150mm のプリンタ用の原型
paper('PRINT-3D', { width: 220, height: 220 })   // そのまま触る 3D プリント触図（空気穴なし）
```

関連：[`drawArea`](#drawarea)、[`duplex`](#duplex)、[`profile`](#profile)

### duplex

裏点使用モード（両面印刷）にします。このモードでだけ、裏の面のレイヤ（`layer(…, { side: 'back' })`）、グラフの凹線方眼（`guide: 'back'`）、
面の用途 `'backDots'` が使えます。ESA721 では、表を打ったあと紙を左右に裏返して差し直し、裏から打ちます（`.esa` は表 `-front` と裏 `-back` の 2 つ）。
裏の点は、表から触るとへこみになります。補助線（凹線）や大点の面に向き、点字・細かい図は表に置きます。

```
duplex(on?)
```

| 引数 | 内容 |
|---|---|
| on | `true`（既定）でモードにする、`false` でやめる |

戻り値：なし

```js
duplex()
draw(line(20, 214, 140, 214, { role: 'outline1' }))
draw(layer('うら', line(20, 194, 140, 194, { role: 'outline1' }), { side: 'back' }))
```

関連：[`paper`](#paper)、[`layer`](#layer)、[`fill`](#fill)

### title

図の題名（ファイル名などに使う）を決めます。点字にはなりません。

```
title(文字列)
```

戻り値：なし

```js
title('3かくけい')
draw(polygon([[40, 214], [120, 214], [80, 154]]))
```

### profile

既定の出力先（点の格子と近い点の距離）を決めます。

```
profile(名前)
```

| 引数 | 内容 |
|---|---|
| 名前 | `'esa721'`（既定。ESA721 の格子）、`'generic25'`（2.5 mm 格子の点字プリンタ）、`'dpi20'`、`'swell'`（立体コピー）、`'free'`（格子なし） |

戻り値：なし

```js
profile('swell')
draw(circle(80, 174, 30))
```

### minDistance

これより近い点を 1 つにまとめる距離を決めます。

```
minDistance(mm)
```

| 引数 | 内容 |
|---|---|
| mm | 距離。`0` でまとめない。`null` で出力先の既定 |

戻り値：なし

```js
minDistance(1.5)
draw(dots([[20, 234], [20.5, 234]]))   // 1 点にまとまる
```

### cellLayout

点字の定位置（行の間隔）を決めます。`cellPos`・`drawArea().rows`・点字の行の間隔が従います。

```
cellLayout(種類)
```

| 引数 | 内容 |
|---|---|
| 種類 | `'single'`（片面タイプ：1 行 31 ドット。既定）か `'double'`（両面タイプ：1 行 39 ドット） |

戻り値：なし

```js
cellLayout('double')
draw(braille('1ぎょーめ\n2ぎょーめ', cellPos(1, 1)))
```

関連：[`cellPos`](#cellpos)

### pageWidth

用紙の幅（mm）を返します。

```
pageWidth()
```

戻り値：数

### pageHeight

用紙の高さ（mm）を返します。

```
pageHeight()
```

戻り値：数

```js
print(pageWidth(), pageHeight())   // B5 は 203.2 254
```

### drawArea

点を打てる範囲を返します。点字用紙では ESA721 の作図領域、ほかの用紙では用紙全体です。

```
drawArea()
```

戻り値：`{ x, y, w, h, cx, cy, cols, rows }`（mm。`x`・`y` は範囲の左下の角、`cx`・`cy` は中央、`cols`・`rows` は点字のマスと行の数）。点字用紙 B5 の縦置きでは `x` が 0、`y` が約 24.8（用紙の下の約 25 mm には点を打てない）、上の端 `y + h` が 254 です

```js
const a = drawArea()
draw(circle(a.cx, a.cy, 40))
print(a.cols, 'マス', a.rows, '行')
```

関連：[`cellPos`](#cellpos)、[`paper`](#paper)

### readingArrow

読む向きの矢印を作ります（Polly Edman『Tactile Graphics』の reading-direction arrow）。横置きなど向きを取り違えやすい図で、読む向きに置いたときの右上の角に置き、読む人のほう（下）を指します。点を打てる範囲の右上の角から決まった距離（上から 3 mm、右から矢じりの幅の半分と 3 mm）に、決まった形（長さ 12 mm の大点の線と、塗った矢じり）で作るので、どの図でも同じ所で見つかります。

```
readingArrow()
```

戻り値：図形（`tag: 'readingArrow'` を持つ線）。アプリの「用紙」タブの「読む向きの矢印を置く」と同じ図形です

```js
paper('B5', { orientation: 'landscape' })
draw(readingArrow())
```

関連：[`paper`](#paper)、[`drawArea`](#drawarea)

## 表現

### style

これから作る図形の既定の表現を変えます。

```
style(opts)
```

| 引数 | 内容 |
|---|---|
| opts | [表現のオプション](#表現のオプション) |

戻り値：変える前の表現（`style(前の値)` で戻せる）

```js
const before = style({ role: 'aux' })
draw(line(20, 224, 140, 224))           // 補助線
style(before)
draw(line(20, 204, 140, 204))           // 元の表現
```

関連：[`resetStyle`](#resetstyle)、[`restyle`](#restyle)

### resetStyle

既定の表現を、最初の状態（中点・間隔 2 mm・実線）に戻します。

```
resetStyle()
```

戻り値：なし

### restyle

図形（の集まり）の表現を変えた**新しい**図形を返します。元の図形は変わりません。点字は `dot` と `clear` だけが変わります。

```
restyle(shapes, opts)
```

| 引数 | 内容 |
|---|---|
| shapes | 図形、図形の配列、レイヤ、グループ |
| opts | [表現のオプション](#表現のオプション) |

戻り値：shapes と同じ形

```js
const box = rect(30, 184, 60, 40)
draw(restyle(box, { role: 'outline2', fill: 'region1' }))
```

### fill

閉じた図形の中を面で塗った新しい図形を返します。`restyle(shapes, { fill: … })` と同じです。

```
fill(shapes, 模様?, opts?)
```

| 引数 | 内容 |
|---|---|
| shapes | 図形など |
| 模様 | 模様の名前（既定 `'grid'`）か面の用途の名前、または `{ pattern, spacing, … }` |
| opts | 面の項目（[表現のオプション](#表現のオプション)の `fill` の表） |

戻り値：shapes と同じ形

```js
draw(fill(circle(60, 194, 25), 'hlines', { spacing: 3 }))
draw(fill(rect(100, 174, 50, 40), 'region3'))
```

## 点・線

### dot

点を 1 つ置きます。

```
dot(x, y, 大きさ?, opts?)
```

| 引数 | 内容 |
|---|---|
| x, y | 位置 |
| 大きさ | `'S'` `'M'` `'L'` `'A'`（省くと今の表現の大きさ） |

戻り値：図形（点）

```js
draw(dot(30, 224, 'L'), dot(40, 224), dot(50, 224, 'S'))
```

### dots

点をまとめて置きます。

```
dots(点の並び, opts?)
```

| 引数 | 内容 |
|---|---|
| 点の並び | `[[x, y], …]`。3 つ目に大きさを書ける（`[x, y, 'L']`） |
| `opts.dot` | 大きさの既定 |
| `opts.height` | 点の高さ（mm。サーモフォーム原型の図だけ。省くと 1） |

戻り値：図形（点の集まり）

```js
draw(dots([[20, 234], [30, 234, 'L'], [40, 234]], { dot: 'S' }))
```

関連：[`gridDots`](#griddots)

### line

2 点を結ぶ線です。

```
line(x1, y1, x2, y2, opts?)
```

戻り値：図形（線）

```js
draw(line(20, 214, 140, 214, { role: 'outline1' }))
draw(line([20, 194], [140, 194], { line: 'dash2', arrow: 'end' }))
```

### polyline

点を順に結ぶ折れ線です（閉じない）。

```
polyline(点の並び, opts?)
```

戻り値：図形（線）

```js
draw(polyline([[20, 154], [50, 194], [80, 164], [110, 204]]))
```

関連：[`polygon`](#polygon)、[`roundCorners`](#roundcorners)

### polygon

点を順に結んで閉じた多角形です。面（`fill`）を付けられます。

```
polygon(点の並び, opts?)
```

| 引数 | 内容 |
|---|---|
| 点の並び | 3 点以上 |

戻り値：図形

```js
draw(polygon([[40, 214], [120, 214], [80, 154]], { fill: 'region1' }))
```

### curve

点を通るなめらかな曲線です。

```
curve(点の並び, opts?)
```

| 引数 | 内容 |
|---|---|
| `opts.closed` | `true` で閉じた曲線 |

戻り値：図形

```js
draw(curve([[20, 174], [50, 214], [90, 164], [130, 204]]))
```

### arc

3 点の円弧（始点・終点・ふくらみの点）です。エーデルの弓線と同じです。

```
arc(始点, 終点, ふくらみの点, opts?)
```

戻り値：図形

```js
draw(arc([30, 174], [130, 174], [80, 214]))
```

### arcOf

中心・半径・角度で決める円弧です。角度は度で、右が 0、反時計回りに始めの角度から終わりの角度まで描きます。差が 360 度以上なら円になります。

```
arcOf(cx, cy, 半径, 始めの角度, 終わりの角度, opts?)
```

戻り値：図形

```js
draw(arcOf(80, 174, 30, 0, 90))   // 右から上へ 4 分の 1
```

関連：[`polar`](#polar)

## 形

### rect

長方形です。

```
rect(x, y, 幅, 高さ, opts?)
```

| 引数 | 内容 |
|---|---|
| x, y | **左下の角**（`opts.center: true` なら中心） |
| `opts.rotate` | 回転（度、反時計回り） |

戻り値：図形

```js
draw(rect(20, 194, 60, 40))
draw(rect(120, 204, 40, 20, { center: true, rotate: 30 }))
```

### circle

円です。

```
circle(cx, cy, 半径, opts?)
```

戻り値：図形

```js
draw(circle(80, 174, 30, { fill: 'water' }))
```

### ellipse

楕円です。

```
ellipse(cx, cy, 横の半径, 縦の半径, opts?)
```

| 引数 | 内容 |
|---|---|
| `opts.rotate` | 回転（度、反時計回り） |

戻り値：図形

```js
draw(ellipse(80, 174, 40, 20, { rotate: 20 }))
```

### regularPolygon

正多角形です。最初の頂点は真上です。

```
regularPolygon(cx, cy, 半径, 角の数, opts?)
```

| 引数 | 内容 |
|---|---|
| 半径 | 中心から頂点まで |
| 角の数 | 3〜360 |
| `opts.rotate` | 回転（度、反時計回り） |

戻り値：図形

```js
draw(regularPolygon(80, 174, 30, 6))
```

### star

星形です。

```
star(cx, cy, 外側の半径, 内側の半径?, 角の数?, opts?)
```

| 引数 | 内容 |
|---|---|
| 内側の半径 | 省くと外側の 0.4 倍 |
| 角の数 | 2〜180（既定 5） |
| `opts.rotate` | 回転（度、反時計回り） |

戻り値：図形

```js
draw(star(80, 174, 30))
```

### table

表・方眼の枠線です。交点に必ず点が来ます。

```
table(x, y, 幅, 高さ, 行の数, 列の数, opts?)
```

| 引数 | 内容 |
|---|---|
| x, y | 左下の角 |
| 行の数, 列の数 | 1〜200 |

戻り値：図形

```js
draw(table(20, 164, 120, 60, 3, 4, { role: 'outline2' }))
```

## 点字

### braille

かな・英数字の文を点字にして置きます。`\n` で次の行です。

```
braille(文, x, y, opts?)
```

| 引数 | 内容 |
|---|---|
| x, y | 最初のマスの 1 の点（左上の点）の位置。点字はそこから右へ、2 行目からは下へ並ぶ |
| `opts.dot` | 点の大きさ（既定 `'M'`） |
| `opts.size` | `'L'`（1.3 倍）、`'2L'`（1.7 倍・大点）、または倍率の数 |
| `opts.clear` | まわりのこの距離（mm）の、ほかの図形の点を消す |
| `opts.checkSpacing` | `false` で、点字と線の間の検査から外す（題・凡例） |

戻り値：図形（点字）

```js
draw(braille('てんず', cellPos(1, 1)))
draw(braille('おおきい', 20, 194, { size: 'L' }))
```

関連：[`brailleSize`](#braillesize)、[`cellPos`](#cellpos)、[`brailleRaw`](#brailleraw)

### brailleRaw

点の番号で点字を置きます（かなに直さない）。

```
brailleRaw(マス, x, y, opts?)
```

| 引数 | 内容 |
|---|---|
| マス | `['1', '12', '135']` のような点の番号の配列、点字の文字（`'⠁⠃'`）、6 ビットの数の配列 |

戻り値：図形（点字）。オプションは `braille` と同じ

```js
draw(brailleRaw(['1', '12', '14'], 20, 224))
draw(brailleRaw('⠁⠃⠉', 20, 209))
```

### brailleSize

文を点字にしたときの大きさを返します（置かずに測る）。

```
brailleSize(文, opts?)
```

| 引数 | 内容 |
|---|---|
| `opts.size` | `braille` と同じ |

戻り値：`{ cells, lines, width, height }`（マスの数・行の数、点のある範囲の幅と高さ mm）

```js
const s = brailleSize('まんなか')
const a = drawArea()
draw(braille('まんなか', a.cx - s.width / 2, a.cy))
```

### cellPos

点字用紙のマス目の位置（そのマスの 1 の点の位置）を返します。マスは左から、行は上から数えます（横置きでは、点を打てる範囲の左上から）。

```
cellPos(マス, 行)
```

| 引数 | 内容 |
|---|---|
| マス | 左から 1、2、… |
| 行 | 上から 1、2、…（1 行目はページ行） |

戻り値：`[x, y]`

```js
draw(braille('だい1', cellPos(3, 1)))
```

## 記号・印

### marker

記号を置きます。

```
marker(名前, x, y, opts?)
```

| 引数 | 内容 |
|---|---|
| 名前 | `'star'` 星、`'cross'` 十字、`'square'` 四角、`'diamond'` ひし形、`'circle'` 丸、`'triangle'` 三角、`'dot'` 1 点、`'spot'` 地点（小点の小円）（`MARKERS`） |
| `opts.dot` | 点の大きさ（既定 `'L'`） |
| `opts.scale` | 大きさの倍率 |
| `opts.clear` | まわりの、ほかの図形の点を消す余白（mm） |
| `opts.height` | 記号の高さ（mm。サーモフォーム原型の図だけ。省くと 1.5） |

戻り値：図形（記号）

```js
draw(line(20, 194, 140, 194), marker('star', 80, 194, { clear: 2 }))
```

### rightAngle

直角マークです。角 `c` と、2 本の線の上の点 `p`・`q`（線の向き）で、角の内側に L 字を置きます。線は第2輪郭線、寸法はドットです。

```
rightAngle(c, p, q, opts?)
```

| 引数 | 内容 |
|---|---|
| `opts.length` | L の線の長さ（ドット、既定 15） |
| `opts.gap` | 線からの間（ドット、既定 5） |
| ほかの opts | [表現のオプション](#表現のオプション) |

戻り値：図形

```js
const A = [40, 194], B = [40, 134], C = [120, 134]
draw(polygon([A, B, C], { role: 'outline1' }), rightAngle(B, A, C))
```

### angleMark

角度マークです。角のまわりの円弧で、小さいほうの角に描きます。

```
angleMark(c, p, q, opts?)
```

| 引数 | 内容 |
|---|---|
| `opts.radius` | 円弧の半径（ドット、既定 20） |
| `opts.gap` | 線からの間（ドット、既定 5） |

戻り値：図形

```js
const A = [40, 194], B = [40, 134], C = [120, 134]
draw(polygon([A, B, C], { role: 'outline1' }), angleMark(C, B, A, { radius: 28 }))
```

## 座標軸・グラフ

### axes

座標軸（x 軸・y 軸と目盛り）です。関数のグラフを自分で描くときに `plot` と組み合わせます。

```
axes(opts?)
```

| 引数 | 内容 |
|---|---|
| `opts.origin` | 原点の位置 `[x, y]`（既定は点を打てる範囲の中央） |
| `opts.unit` | 1 目盛りの長さ（mm。数か `[横, 縦]`。既定 10） |
| `opts.x`、`opts.y` | 軸の範囲 `[最小, 最大]`（目盛りの数。既定 `[-5, 5]`） |
| `opts.ticks` | 目盛りの印の間隔（既定 1。`false` で付けない） |
| `opts.arrows` | `false` で矢印なし |

戻り値：図形の配列

```js
draw(axes({ x: [-4, 4], y: [-3, 3] }))
```

関連：[`plot`](#plot)、[`functionChart`](#functionchart)

### plot

関数 `f`（x から y を返す）のグラフの線です。範囲の外や計算できない所では線を切ります。

```
plot(f, opts?)
```

| 引数 | 内容 |
|---|---|
| f | `x => x * x / 4` のような関数 |
| `opts.origin`、`opts.unit` | `axes` と同じ |
| `opts.from`、`opts.to` | x の範囲（既定 −5〜5） |
| `opts.ymin`、`opts.ymax` | これを越える所は描かない |
| `opts.samples` | 計算する点の数 |
| ほかの opts | [表現のオプション](#表現のオプション) |

戻り値：図形の配列（切れ目ごとに 1 つ）

```js
draw(axes({ x: [-4, 4], y: [-1, 4] }), plot(x => x * x / 4, { from: -4, to: 4, role: 'outline1' }))
```

### functionChart

関数のグラフを『まねて覚える点図入門』の第4章の決まりで作ります（軸は原点で交わり、「x」「y」「O」を線から 22 ドット、格子点方眼、目盛りの数字）。

```
functionChart(f, opts?)
```

| 引数 | 内容 |
|---|---|
| f | `'2x - 1'` のような式（かけ算の記号の省略、`^`、`sin` `cos` `tan`（ラジアン）`sqrt` `abs` `log` `ln` `exp` `pi`。`y =` は省ける）か、`x => …` の関数 |
| `opts.xMin`・`xMax`・`yMin`・`yMax` | 範囲（既定 −5〜5） |
| `opts.step` | 目盛りの刻み（既定 1。x と y で同じ長さ） |
| `opts.labels` | 目盛りの数字：`'ends'`（両端だけ。既定）か `'all'` |
| `opts.arrows` | 軸の先の矢印（既定 `true`） |
| ほかの opts | [グラフのオプション](#グラフのオプション) |

戻り値：グループ

```js
draw(functionChart('2x - 1', { title: '1じ かんすー', xMin: -4, xMax: 4, yMin: -4, yMax: 4 }))
```

### グラフのオプション

`barChart`・`lineChart`・`scatterChart`・`pieChart`・`functionChart` に共通です。

| 項目 | 内容 |
|---|---|
| `box` | 置く範囲 `{ x, y, w, h }` か `[x, y, w, h]`（mm。`x, y` は左下の角）。省くと、点を打てる範囲のうち点字の 3 行目から下 |
| `title` | 題（点字。範囲の左上） |
| `yLabel` | 縦軸の名前・単位（点字。軸の上） |
| `xLabel` | 横軸の名前・単位（点字。横軸の右端から 22 ドット右） |
| `series` | 系列の名前の配列（凡例に出る） |
| `guide` | 方眼・補助線：`'none'`、`'grid'`（格子点方眼）、`'hlines'`（横の補助線）、`'vlines'`、`'both'`、`'back'`（凹線：裏から打つ線。棒グラフは横の線、折れ線・散布図・関数は縦と横の方眼。裏点使用モードだけ）。省くと種類ごとのおすすめ（裏点使用モードでは `'back'`）。散布図の `'grid'` など合わない組み合わせでは注意が出る |
| `ticks` | 目盛りの数の目安（2〜12、既定 5） |
| `yMax`・`yMin`・`yStep` | 縦の目盛りの最大・始まり・刻み |
| `xMax`・`xMin`・`xStep` | 散布図の横の目盛り |
| `roles` | 折れ線の系列ごとの線の用途（既定 `['outline1', 'aux', 'graph3']`） |
| `legendSpacing` | 凡例の行の間（行送り）の倍率（1〜3。既定 1。2 で 1 行おき）。系列が 2 つ以上のとき |
| `quiet` | `true` で注意を出さない（大きさを比べるために試しに作るとき） |
| `name` | グループの名前 |

グラフの関数はグループを返し、グループの `info` に軸の位置（`axis`）・目盛りの幅（`tickDots`・`slotDots`）・項目の x 座標（`xs`）などが入ります。
目盛りの幅は軸の点の間隔の倍数、目盛り点は軸から 6 ドット、数字は右ぞろえ、点字と線の間は 22 ドット前後です（本の決まり）。

### barChart

棒グラフです。系列が 2 つ以上なら、棒に系列ごとの領域記号が付き、凡例が出ます。

```
barChart(data, opts?)
```

| 引数 | 内容 |
|---|---|
| data | `{ 名前: 値 }` か `[[名前, 値, 値…], …]`（値が 2 つ以上なら系列が複数） |
| opts | [グラフのオプション](#グラフのオプション) |

戻り値：グループ

```js
draw(barChart([['りんご', 12, 8], ['みかん', 7, 10], ['ぶどー', 5, 6]], { title: 'すきな くだもの', series: ['ひとくみ', 'ふたくみ'], yLabel: 'にん' }))
```

### lineChart

折れ線グラフです。系列（3 つまで）は第1・第2・第3グラフ線で区別します。名前が空の項目は、横の名前を書きません（月の初めだけに名前を付けるときなど）。

```
lineChart(data, opts?)
```

戻り値：グループ。data・opts は `barChart` と同じ

```js
draw(lineChart([['1', 6], ['2', 7], ['3', 10], ['4', 15], ['5', 20]], { title: 'きおん', yLabel: 'ど', xLabel: 'がつ' }))
```

### scatterChart

散布図です。データの点は大点・地点・十字の記号で、系列ごとに変わります。目盛りはデータの少し手前から始まります。

```
scatterChart(data, opts?)
```

| 引数 | 内容 |
|---|---|
| data | `[[x, y], …]` か `{ 系列の名前: [[x, y], …] }` |

戻り値：グループ

```js
draw(scatterChart([[120, 25], [125, 27], [130, 30], [140, 36]], { title: 'しんちょーと たいじゅー', ticks: 4 }))
```

### pieChart

円グラフです。12 時から時計回りに、値の割合で分けます。

```
pieChart(data, opts?)
```

| 引数 | 内容 |
|---|---|
| data | `{ 名前: 値 }` か `[[名前, 値], …]` |

戻り値：グループ

```js
draw(pieChart({ とほ: 45, じてんしゃ: 30, ばす: 25 }, { title: 'つーがく' }))
```

### gridDots

範囲に格子点（小点）を並べます。

```
gridDots(box, 間隔, opts?)
```

| 引数 | 内容 |
|---|---|
| box | `{ x, y, w, h }` か `[x, y, w, h]`（mm。`x, y` は左下の角。点はそこから右と上へ並ぶ） |
| 間隔 | mm。数か `[横, 縦]` |
| `opts.dot` | 点の大きさ（既定 `'S'`） |

戻り値：図形（点の集まり）

```js
draw(gridDots([20, 174, 100, 60], 10))
```

## タートル

### turtle

「亀」を返します。亀を動かすと線が引かれ、`shapes()` で図形の配列にします。メソッドは続けて書けます。

```
turtle(x?, y?, 向き?)
```

| 引数 | 内容 |
|---|---|
| x, y | 初めの位置（省くと点を打てる範囲の中央） |
| 向き | 度（既定 0＝右） |

| メソッド | 内容 |
|---|---|
| `forward(距離)`、`back(距離)` | 前・後ろへ進む（ペンが下りていれば線を引く） |
| `left(角度)`、`right(角度)` | 左（反時計回り）・右へ向きを変える |
| `heading(角度)`、`heading()` | 向きを決める／今の向きを返す |
| `penUp()`、`penDown()` | ペンを上げる・下ろす |
| `moveTo(x, y)`、`lineTo(x, y)` | 線を引かずに移る／線を引いて移る |
| `position()` | 今の位置 `[x, y]` |
| `shapes(opts)` | これまでに引いた線（図形の配列）。opts は表現のオプション |

戻り値：亀

```js
const t = turtle(40, 104)
for (let i = 0; i < 5; i++) t.forward(60).right(144)
draw(t.shapes({ dot: 'S' }))
```

## データのまま

### shape

tenzoo 形式の図形のデータ（tenzoo-format.md 4 章）を、そのまま図形にします。手描きの線など、図形の関数で表せないものに使います。
座標はスクリプトの座標（左下が原点、y は上）で書きます。`rect`・`table` の `x, y` は左下の角、`rot` は反時計回り（ラジアン）、点字・記号の `x, y` は保存形式と同じ点です（保存するときに y の向きを直します）。
図をスクリプトに書き出すと、関数で書けない図形はこの形になります。

```
shape(データ)
```

戻り値：図形

```js
draw(shape({ type: 'freehand', closed: false, points: [[20, 214], [35, 224], [50, 212]], style: { dot: 'S', spacing: 1.5 } }))
```

## 変形

変形の関数は、図形・配列・レイヤ・グループを受け取り、**新しい**図形を同じ形で返します。点の間隔・点の大きさは変わりません。

### translate

ずらします。

```
translate([dx, dy], shapes)
```

戻り値：shapes と同じ形

```js
const s = star(40, 204, 15)
draw(s, translate([60, 0], s))
```

### rotate

回します（度、反時計回り）。

```
rotate(角度, shapes, 中心?)
```

| 引数 | 内容 |
|---|---|
| 中心 | `[x, y]`。省くと図形全体を囲む長方形の中心 |

戻り値：shapes と同じ形

```js
draw(rotate(30, rect(60, 174, 50, 20)))
```

### scale

拡大・縮小します。点の間隔は変わりません（点の数が変わる）。

```
scale(倍率, shapes, 中心?)
```

| 引数 | 内容 |
|---|---|
| 倍率 | 数か `[横, 縦]`（0 以外） |

戻り値：shapes と同じ形

```js
const s = circle(50, 194, 15)
draw(s, translate([70, 0], scale(2, s)))   // 2 倍（中心のまわり）にして右へ
```

### mirror

裏返します。

```
mirror(向き, shapes, 位置?)
```

| 引数 | 内容 |
|---|---|
| 向き | `'x'`（左右を入れ替える）か `'y'`（上下を入れ替える） |
| 位置 | 軸の x（または y）。省くと図形全体の中心 |

戻り値：shapes と同じ形

```js
const s = polygon([[30, 224], [60, 224], [30, 174]])
draw(s, mirror('x', s, 80))
```

### rotateCopies

角度を並べて回した複製の配列を返します（元の図形は含まない）。円グラフの区切り線などに使います。

```
rotateCopies(角度の並び, shapes, 中心?, opts?)
```

| 引数 | 内容 |
|---|---|
| 角度の並び | 度か `'25%'`（一周に対する割合）の配列 |
| `opts.clockwise` | `true` で時計回り |

戻り値：配列

```js
const c = [80, 164]
draw(circle(c[0], c[1], 40), rotateCopies(['0%', '35%', '60%'], line(c, [c[0], c[1] + 38]), c, { clockwise: true }))
```

### roundCorners

折れ線・多角形の角を、半径の円弧で丸めた新しい図形を返します。ほかの図形はそのままです。

```
roundCorners(shapes, 半径, opts?)
```

| 引数 | 内容 |
|---|---|
| 半径 | mm（`dotsToMm(15)` のようにドットからも） |
| `opts.minTurn` | これより小さい曲がり（度、既定 10）の角は丸めない |

戻り値：shapes と同じ形

```js
draw(roundCorners(polygon([[30, 224], [130, 224], [130, 164], [30, 164]]), 8))
```

## 測る

どれも、図形・図形の並び・レイヤ・グループを受け取り、全体を測ります（1 つずつ測るときは `shapes.map(measureArea)` など）。

### bounds

全体を囲む長方形を返します。

```
bounds(shapes)
```

戻り値：`{ x, y, w, h, minX, minY, maxX, maxY, cx, cy }`（`x, y` は左下の角）。図形がなければ `null`

```js
const b = bounds(braille('かこむ', 40, 214))
draw(braille('かこむ', 40, 214), rect(b.x - 4, b.y - 4, b.w + 8, b.h + 8))
```

### measureBoundingBox

外接する長方形を返します。

```
measureBoundingBox(shapes)
```

戻り値：`[[minX, minY], [maxX, maxY]]`（左下の角と右上の角）。図形がなければ `null`

### measureDimensions

幅と高さを返します。

```
measureDimensions(shapes)
```

戻り値：`[w, h]`（図形がなければ `[0, 0]`）

### measureCenter

外接する長方形の中心を返します。

```
measureCenter(shapes)
```

戻り値：`[x, y]`。図形がなければ `null`

### measureCenterOfMass

重心を返します。閉じた図形があれば面積、なければ線の長さ、それもなければ点の位置で重みを付けます。

```
measureCenterOfMass(shapes)
```

戻り値：`[x, y]`

### measureArea

閉じた図形の面積の合計（mm²）を返します。線・点・点字・記号は 0 です。

```
measureArea(shapes)
```

戻り値：数

```js
print(measureArea(rect(0, 0, 30, 20)), measureArea(circle(50, 50, 10)).toFixed(1))
```

### measureLength

線の長さの合計（mm）を返します。閉じた図形は周の長さです。

```
measureLength(shapes)
```

戻り値：数

### measureBoundingCircle

すべてを囲むいちばん小さい円を返します。

```
measureBoundingCircle(shapes)
```

戻り値：`{ center: [x, y], radius }`

### measureDots

印刷・書き出しと同じように点にしたときの点の数を返します（出力先の格子に合わせ、近すぎる点をまとめ、`clear` の点を消した後）。

```
measureDots(shapes, opts?)
```

| 引数 | 内容 |
|---|---|
| `opts.merge` | `false` で近すぎる点をまとめない |
| `opts.snap` | `false` で格子に合わせない |

戻り値：`{ count, S, M, L, aux, front, back, dots: [{ x, y, size, side }] }`

```js
const m = measureDots([line(0, 234, 40, 234), braille('あ', 10, 224)])
print(m.count, '点（中', m.M, '）')
```

## まとめる・図に加える

### draw

図形を図に加えます。`main` の戻り値にするのと同じです。何度でも呼べます。

```
draw(shapes…)
```

戻り値：渡したもの（1 つならそれ、2 つ以上なら配列）

```js
draw(line(20, 234, 100, 234), circle(60, 194, 20))
```

### layer

レイヤを作ります。同じ名前・同じページ（`page`、省くと 1）・同じ面（`side`、省くと表）は 1 枚にまとまります。

```
layer(名前, shapes, opts?)
```

| 引数 | 内容 |
|---|---|
| `opts.side` | `'back'` で裏の面（裏点使用モードだけ） |
| `opts.visible` | `false` で隠す |
| `opts.locked` | `true` でロック |
| `opts.color` | 画面での色 |
| `opts.page` | 複数ページの図のページ番号（1 から。点だけの `.tenzoo` のレイヤの page、`.edl` では `.sebk` の図 Zu_<ページ>.edl） |
| `opts.clip` | 打つ範囲 `{ x, y, w, h }` か `[x, y, w, h]`（`x, y` は左下の角。この中の点だけ。分図） |

戻り値：レイヤ（`draw` や `main` の戻り値に入れる）

```js
draw(layer('みち', [line(10, 204, 150, 204), line(60, 204, 60, 104)]), layer('もじ', braille('みち', 70, 194)))
```

### group

グループを作ります。同じ図形を 2 回以上渡しても図には 1 つだけ入るので、すでにレイヤに入れた図形をグループにできます。

```
group(名前, shapes, opts?)
```

| 引数 | 内容 |
|---|---|
| `opts.kind` | `'set'`（散在。既定）か `'region'`（領域） |
| `opts.area` | 領域の範囲：輪郭になる図形（shapes の中の 1 つ）か点の並び。省くと全体を囲む長方形 |
| `opts.auto` | `true` で、範囲の中に入った図形も含める |
| `opts.hidden` | `true` で隠す |

戻り値：グループ

```js
const pond = ellipse(100, 154, 30, 20)
draw(group('いけ', [pond, marker('cross', 100, 154)], { area: pond, auto: true }))
```

### styleGroup

表現が同じ図形すべてをまとめるグループ（表現のグループ）を作ります。

```
styleGroup(名前, 対象, 条件, opts?)
```

| 引数 | 内容 |
|---|---|
| 対象 | `'fill'`（`pattern`・`dot`・`spacing`）、`'stroke'`（`role`・`dot`・`line`・`spacing`）、`'marker'`（`shape`・`dot`）、`'braille'`（`dot`） |
| 条件 | `{ 項目: 値 }`。書いた項目がすべて同じ図形がメンバー |
| `opts.hidden` | `true` で隠す |

戻り値：表現のグループ（自動で図に加わる）

```js
styleGroup('おおきい てん', 'stroke', { dot: 'L' })
draw(line(20, 224, 140, 224, { dot: 'L' }), line(20, 204, 140, 204))
```

## 計算

### polar

中心から、角度（度。右が 0、反時計回り）の向きに r 離れた点を返します。

```
polar(r, 角度, 中心?)
```

| 引数 | 内容 |
|---|---|
| 中心 | `[x, y]`（既定 `[0, 0]`） |

戻り値：`[x, y]`

```js
const c = [80, 174]
draw(range(6).map(i => dot(polar(30, i * 60, c), 'L')))
```

### range

数の並びを返します。

```
range(n)
range(a, b, 刻み?)
```

戻り値：`range(n)` は 0〜n−1、`range(a, b)` は a〜b−1（刻み既定 1）

```js
draw(range(5).map(i => circle(30 + i * 25, 194, 8)))
```

### lerp

a と b の間を t（0〜1）で内分します。点（配列）でもよい。

```
lerp(a, b, t)
```

戻り値：数か点

```js
draw(dot(lerp([20, 234], [120, 174], 0.5), 'L'))
```

### dist

2 点の距離です。

```
dist(p, q)
```

戻り値：数

### rad

度をラジアンにします。`degToRad` と同じです。

```
rad(度)
```

### deg

ラジアンを度にします。`radToDeg` と同じです。

```
deg(ラジアン)
```

### degToRad

度をラジアンにします（`rad` の別名）。

```
degToRad(度)
```

戻り値：数

### radToDeg

ラジアンを度にします（`deg` の別名）。

```
radToDeg(ラジアン)
```

戻り値：数

```js
print(degToRad(90).toFixed(4), radToDeg(Math.atan2(1, 1)))   // 1.5708 45
draw(line(80, 174, 80 + 30 * Math.cos(degToRad(30)), 174 + 30 * Math.sin(degToRad(30))))   // 右から 30 度（反時計回り）
```

### sind

角度を度で受け取る sin です。

```
sind(度)
```

### cosd

角度を度で受け取る cos です。

```
cosd(度)
```

### tand

角度を度で受け取る tan です。

```
tand(度)
```

```js
print(sind(30), cosd(60).toFixed(3), tand(45).toFixed(3), rad(180).toFixed(4), deg(PI))
```

### random

種（seed）で決まる乱数の関数を返します。同じ種なら毎回同じ並びです（`Math.random` は使えません）。

```
random(種?)
```

戻り値：呼ぶたびに 0 以上 1 未満の数を返す関数

```js
const r = random(7)
draw(range(20).map(() => dot(20 + r() * 120, 154 + r() * 80)))
```

### inch

インチを mm にします。

```
inch(インチ)
```

### edel

エーデルの目盛り（用紙の左上から、横 0.3454 mm・縦 0.3356 mm ずつ右と下へ）を、スクリプトの座標（mm）の点にします。

```
edel(横の目盛り, 縦の目盛り)
```

戻り値：`[x, y]`

```js
draw(dot(edel(100, 200), 'L'))
```

### mmToEdel

スクリプトの座標（mm）の点を、エーデルの目盛り（用紙の左上から右と下へ）にします（`edel` の逆。丸めません）。エーデルの図と位置を合わせるときに使います。

```
mmToEdel(x, y)
mmToEdel([x, y])
```

戻り値：`[横の目盛り, 縦の目盛り]`

```js
const a = drawArea()
print(mmToEdel(a.w, a.h).map(Math.round))   // B5 の作図領域：[479,683]
```

### dotsToMm

線の長さ・間隔のドット（1 ドット 0.3454 mm）を mm にします。縦の線でも同じ値を使います。

```
dotsToMm(ドット)
```

### mmToDots

mm をドットにします。

```
mmToDots(mm)
```

```js
draw(line(20, 214, 140, 214, { spacing: dotsToMm(6) }))   // 6 ドットおき
print(mmToDots(7.6).toFixed(1))                         // 点字と線の間 22 ドット
```

## 確かめる

### print

値を表示します（アプリの出力欄、コマンドの画面）。`console.log` なども同じです。

```
print(値…)
```

```js
print('はんけい', 20, { x: 1 })
```

### assert

条件が成り立たなければ、誤りとして止めます。

```
assert(条件, 文?)
```

```js
const a = drawArea()
assert(a.w > 100, '用紙が狭すぎます')
```

## 定数

### PI

円周率。

### CELL_W

点字 1 マスの幅（15 ドット＝5.181 mm）。

### LINE_H

点字 1 行の高さ（片面タイプ：31 目盛り＝10.40 mm）。

### EDEL_X

エーデルの横 1 目盛り（0.3454 mm）。

### EDEL_Y

エーデルの縦 1 目盛り（0.3356 mm）。

### PATTERNS

面の模様の名前の配列（[表現のオプション](#表現のオプション)）。

### MARKERS

記号の名前の配列（[`marker`](#marker)）。

### ROLES

線の用途の名前の配列（[表現のオプション](#表現のオプション)）。

```js
print(PATTERNS.length, '種類の模様', MARKERS.join(' '), ROLES.join(' '))
```
