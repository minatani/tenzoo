# tenzoo スクリプト（.tzs）クイックスタート

[English](tenzoo-script-quickstart.en.md)

tenzoo スクリプトで点図を 1 枚作るまでの流れを、短い例で説明します。流れは次の 4 つです。

1. **描画環境を設定する**：用紙・題名（ファイルの初めに書く）
2. **図形を作る**：線・形・点字・記号を作る関数を呼ぶ（作るだけでは、まだ図に入らない）
3. **図形を返す**：`main` 関数の戻り値（`return`）にする。または `draw()` に渡す
4. **確かめて書き出す**：アプリで表示・検査する。コマンドで `.edl`・`.esa` にする

関数を 1 つずつ調べるときは [関数リファレンス](tenzoo-script-reference.md)、言語の細かい決まりは [仕様](tenzoo-script.md) を見てください。

## 0. 動かし方

**アプリで**：メニューの「スクリプト」を開き、スクリプトを貼り付けて「実行」（Ctrl+Enter）を押します。図が画面に出ます。
「例を入れる…」から、この文書の完成例（クイックスタート）も入れられます。

**コマンドで**（Node.js 20 以上）：ファイル（例：`hello.tzs`）に保存して、次のように変換します。

```bash
node bin/tenzoo.mjs hello.tzs -o hello.edl
```

いちばん短いスクリプトはこれだけです。

```js
function main () {
  return [circle(80, 154, 30)]
}
```

## 1. 描画環境を設定する

ファイルの**初め**に、用紙と題名を書きます。ファイルは上から順に実行されるので、図形を作る前に書きます。

```js
paper('B5')                 // 点字用紙 B5（省略したときもこれ）。'A4'、横置きは paper('B5', { orientation: 'landscape' })
title('はじめての ず')       // 図の題名（ファイル名などに使う。点字にはならない）

const a = drawArea()        // 点を打てる範囲（mm）
print(a.w, a.h, a.cx, a.cy) // 幅・高さ・中央。print の結果は、アプリの出力欄・コマンドの画面に出る
```

座標と単位（基本事項）：

![座標系の図：原点は用紙の左下で、x は右、y は上が正。点を打てる範囲は B5 で y が約 24.8 mm から 254 mm まで。長方形の x, y は左下の角、点字の x, y は最初のマスの 1 の点。角度は右が 0 度で、反時計回りが正](images/script-coordinates.svg)

* 長さの単位は **mm** です。原点は**用紙の左下**で、x は右、**y は上**が正です（ふつうのグラフと同じ向き。紙の上側が y の正）。
* 長方形（`rect`）などの `x, y` は**左下の角**です。点字（`braille`）の `x, y` だけは最初のマスの 1 の点（左上の点）で、点字はそこから右と下へ並びます。
* 点字用紙 B5 の点を打てる範囲は、下の端が y 約 24.8 mm、上の端が y 254 mm です（`drawArea()` の `y` と `y + h`）。
* 点字用紙には**点を打てる範囲**があります（B5 は約 165 × 229 mm）。`drawArea()` で得られ、範囲の外の点は書き出しで省かれます。
* 点字のマス目の位置は `cellPos(マス, 行)` で得られます（1 行目はページ行）。
* 角度は**度**で、右（3 時）が 0、上（12 時）が 90 で、**紙の上で見て反時計回りが正**です（`rotate(30, …)` は左回りに 30 度、`rotate(-30, …)` は時計回り。`polar(10, 90)` は `[0, 10]`）。ラジアンとは `degToRad`・`radToDeg` で換算します
  （JavaScript の `Math.sin` などはラジアン。度のままなら `sind`・`cosd`・`tand`）。
* 点図の決まりを**ドット**（エーデルの 1 目盛り、0.3454 mm）で考えるときは、`dotsToMm(22)` のように mm に直して渡します（逆は `mmToDots`）。
* 円・正多角形・記号などの `x, y` は中心です。どの関数の `x, y` がどこを指すかの一覧と、回転の向きのくわしい決まりは、仕様の [4. 座標と単位](tenzoo-script.md#4-座標と単位)。

必要なら、既定の表現（点の大きさ・間隔）もここで決めます。

```js
style({ role: 'outline1' })   // これから作る線を、第1輪郭線（中点・6 ドット）にする
draw(line(20, 214, 140, 214))
```

## 2. 図形を作る

図形を作る関数は、図形を**返すだけ**です。変数に入れておき、あとでまとめて返します。

```js
const a = drawArea()
const frame = rect(a.x + 10, a.y + a.h - 120, 140, 90)              // 長方形（左下の角の x, y、幅、高さ）。上の端から 30 mm 下
const sun = circle(a.cx, a.y + a.h - 75, 20, { fill: 'region1' })   // 円（中心、半径）。中を第1領域記号で塗る
const road = line(20, 94, 150, 94, { role: 'aux' })          // 線（始点、終点）。補助線（小点・10 ドット）
const name = braille('たいよー', cellPos(1, 1))                // 点字（かなで書く）
const spot = marker('star', 140, 54)                          // 記号
draw(frame, sun, road, name, spot)
```

最後の `{ … }` は**オプション**で、表現を変えます。よく使うもの：

| オプション | 例 | 意味 |
|---|---|---|
| `role` | `'outline1'` `'outline2'` `'aux'` | 線の用途（『まねて覚える点図入門』の表）。点の大きさと間隔が決まる |
| `dot` | `'S'` `'M'` `'L'` | 点の大きさ（小・中・大） |
| `spacing` | `dotsToMm(6)` | 点の間隔（mm） |
| `fill` | `'region1'` `'hlines'` | 閉じた図形の中の面 |
| `line` | `'dash2'` | 破線など |

図形は普通の値なので、ループで作ったり、変形して使い回したりできます。

```js
const dots3 = range(3).map(i => circle(40 + i * 40, 154, 12))   // 3 つの円の配列
const moved = translate([0, -50], dots3)                         // 50 mm 下にずらした複製（y は上が正なので −50）
draw(dots3, moved)
```

## 3. 図形を返す

作った図形は、`main` 関数の**戻り値**にすると図になります。配列で返し、配列の中に配列を入れても構いません。

```js
function main () {
  const box = rect(30, 154, 100, 60)
  const labels = [braille('はこ', 40, 134), braille('うえ', 40, 229)]
  return [box, labels]          // 入れ子の配列もそのまま図になる
}
```

覚えておくこと：

* **返さなかった図形は図に入りません**。図形を作ったのに何も出ないときは、`return` に入れたか確かめてください。
* `main` を書かずに、`draw(図形, …)` で図に加えることもできます（`draw` は何度でも呼べます）。両方使うと、`draw` の図形のあとに `main` の戻り値が入ります。
* 戻り値の中の `null`・`false` は無視されます。`条件 && 図形` で、条件のときだけ入れられます。
* まとまりを付けたいときは、レイヤ（`layer`）やグループ（`group`）に入れて返します。

```js
function main () {
  const roads = [line(10, 194, 150, 194), line(60, 194, 60, 94)]
  return [
    layer('みち', roads),
    layer('もじ', braille('みち', 70, 184))
  ]
}
```

## 4. パラメータで値を変えられるようにする（省略可）

`getParameterDefinitions` を書くと、アプリでは入力欄になり、コマンドでは `-p 名前=値` で変えられます。値は `main(p)` の `p` に入ります。

```js
function getParameterDefinitions () {
  return [
    { name: 'n', type: 'int', initial: 5, min: 1, max: 8, caption: '円の数' },
    { name: 'big', type: 'checkbox', initial: false, caption: '大点にする' }
  ]
}

function main (p) {
  return range(p.n).map(i => circle(30 + i * 18, 154, 7, { dot: p.big ? 'L' : 'M' }))
}
```

```bash
node bin/tenzoo.mjs circles.tzs -p n=8 -p big=true -o circles.edl
```

## 5. 確かめて書き出す

* **アプリ**：図が画面に出たら、点図の検査（I キー）で、近すぎる点・点字と線の間・点を打てる範囲の外などを確かめます。
  書き出しで `.edl`（エーデル）・`.esa`（ESA721 に送るデータ）・PDF などにします。
* **コマンド**：`-o` の拡張子で形式が決まります（`.edl`・`.esa`・`.svg`・`.tenzoo`）。`-o` を付けなければ、図の概要（点の数など）だけを表示します。
* **スクリプトの中で**：`print` で値を表示し、`measureDots` で点の数を、`bounds` で大きさを測れます。

```js
const fig = [rect(20, 194, 60, 40), braille('しかく', 20, 179)]
const m = measureDots(fig)
print('点の数', m.count, '大きさ', bounds(fig).w.toFixed(1), 'mm')
draw(fig)
```

## 6. 全部をまとめる：直角三角形の教材図

1〜5 をまとめた完成例です（[`examples/quickstart.tzs`](../examples/quickstart.tzs) と同じ図。アプリの「例を入れる…」からも入れられます）。
直角三角形を第1輪郭線で描き、直角マークを付け、頂点の名前を点字で線から 22 ドット離して置きます。点図の検査で問題が出ないように作ってあります。

```js
// (1) 描画環境
paper('B5')
title('ちょっかく さんかっけい')

// (2) パラメータ
function getParameterDefinitions () {
  return [
    { name: 'base', type: 'float', initial: 100, min: 40, max: 140, caption: '底辺の長さ（mm）' },
    { name: 'height', type: 'float', initial: 80, min: 40, max: 150, caption: '高さ（mm）' }
  ]
}

// (3) 図形を作り、(4) 返す
function main (p) {
  const a = drawArea()
  const gap = dotsToMm(22)                          // 点字と線の間：22 ドット
  const A = [a.cx - p.base / 2, a.cy - p.height / 2] // 直角（左下）
  const B = [A[0] + p.base, A[1]]                    // 右下
  const C = [A[0], A[1] + p.height]                  // 上

  const triangle = polygon([A, B, C], { role: 'outline1' })
  const mark = rightAngle(A, B, C)

  // 点字の点がある範囲を測ってから置く（(0, 0) に置いたときの bounds）
  const label = (text, place) => {
    const b = bounds(braille(text, 0, 0))
    if (place === 'left') return braille(text, A[0] - gap - b.maxX, A[1] - b.cy)
    if (place === 'right') return braille(text, B[0] + gap - b.minX, B[1] - b.cy)
    return braille(text, C[0] - b.cx, C[1] + gap - b.minY)
  }

  print(`斜辺 ${dist(B, C).toFixed(1)} mm`)
  return [
    braille('ちょっかく さんかっけい', cellPos(1, 1)),
    triangle,
    mark,
    [label('あ', 'left'), label('い', 'right'), label('う', 'top')]
  ]
}
```

```bash
node bin/tenzoo.mjs examples/quickstart.tzs -p base=120 -p height=90 -o triangle.edl
```

## つまずきやすいこと

| こうなったら | 確かめること |
|---|---|
| 何も出ない | 図形を `return` の配列に入れたか（作っただけでは図に入らない）。`main` の中で `return` を書いたか |
| 「○○は数で指定してください」 | 引数の数・順番。座標は `x, y` の 2 つずつか `[x, y]` |
| 図が用紙からはみ出す | `drawArea()` の範囲に収まっているか（原点は用紙の左下、y は上が正。用紙の下の約 25 mm には点を打てない） |
| 角度がおかしい | `Math.sin` などはラジアン。度で計算するときは `sind`・`cosd`・`tand` か `rad()` |
| 点字と線が近すぎる・遠すぎる | 点字と線の間は 16〜24 ドット（標準 22 ドット）。`dotsToMm(22)` 離し、点の範囲は `bounds(braille(…))` で測る |
| 「Identifier '○○' has already been declared」 | 変数の名前が関数と同じ（`const star = …`、`const line = …` など）。`spot`・`road` など別の名前にする |
| `Math.random` が使えない | 毎回同じ図になるように使えない。`random(種)` を使う |

## 次に読むもの

* [関数リファレンス](tenzoo-script-reference.md)：すべての関数の書式・引数・戻り値・例
* [仕様](tenzoo-script.md)：言語・座標・パラメータ・誤りと安全性・保存形式との関係
* [`examples/`](../examples/)：グラフ・触地図・タートル・変形・裏点などの例
