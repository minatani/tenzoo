# tenzoo script (.tzs) quick start

[日本語](tenzoo-script-quickstart.md)

How to make one tactile graphic with a tenzoo script, with short examples. There are four steps:

1. **Set up the drawing**: paper and title (at the start of the file)
2. **Make shapes**: call the functions that make lines, shapes, braille and symbols (making them does not yet put
   them in the figure)
3. **Return the shapes**: make them the return value of `main`, or pass them to `draw()`
4. **Check and write out**: show and check in the app; convert to `.edl` or `.esa` on the command line

To look up a function, see the [function reference](tenzoo-script-reference.en.md); for the language rules, the
[specification](tenzoo-script.en.md).

## 0. Running a script

**In the app**: open "スクリプト" (Script) from the menu, paste the script and press "実行" (Run, Ctrl+Enter). The figure
appears on screen. "例を入れる…" (Insert an example) also offers this guide's finished example (クイックスタート).

**On the command line** (Node.js 20 or later): save it to a file (say `hello.tzs`) and convert it:

```bash
node bin/tenzoo.mjs hello.tzs -o hello.edl
```

The shortest script is just this:

```js
function main () {
  return [circle(80, 154, 30)]
}
```

## 1. Set up the drawing

Write the paper and the title at the **start** of the file. The file runs from top to bottom, so put them before
making shapes.

```js
paper('B5')                 // B5 braille paper (also the default). 'A4'; sideways: paper('B5', { orientation: 'landscape' })
title('first figure')       // the figure's title (used for file names; not embossed)

const a = drawArea()        // the printable area (mm)
print(a.w, a.h, a.cx, a.cy) // width, height, centre; print shows in the app's output area or on the command line
```

Coordinates and units (the basics):

![Coordinate system: the origin is the bottom left of the paper, x grows to the right and y upward. On B5 the drawing area runs from y ≈ 24.8 mm to 254 mm. The x, y of a rectangle is its bottom-left corner; the x, y of braille is dot 1 of the first cell. Angles: 0 degrees points right, counter-clockwise is positive](images/script-coordinates.en.svg)

* Lengths are in **mm**. The origin is the **bottom left of the paper**; x grows to the right and **y upwards** (like an
  ordinary graph: the top of the paper is +y).
* The `x, y` of rectangles (`rect`) and the like is the **bottom-left corner**. Only braille (`braille`) is placed by dot 1
  of its first cell (the top-left dot); the cells run right and the lines down from there.
* On B5 braille paper the printable area runs from y ≈ 24.8 mm at the bottom to y = 254 mm at the top (`y` and
  `y + h` of `drawArea()`).
* Braille paper has a **printable area** (about 165 × 229 mm on B5). `drawArea()` gives it; dots outside it are left
  out on export.
* `cellPos(col, row)` gives the position of a braille cell (row 1 is the page line).
* Angles are in **degrees**, 0 to the right (3 o'clock), 90 up (12 o'clock), **positive counterclockwise as seen on
  paper** (`rotate(30, …)` turns 30 degrees to the left, `rotate(-30, …)` clockwise; `polar(10, 90)` is `[0, 10]`). Convert with `degToRad` and `radToDeg` (JavaScript's `Math.sin` and friends use radians; for
  degrees use `sind`, `cosd`, `tand`).
* When a rule is given in **dots** (Edel units, 0.3454 mm), convert it to mm, as in `dotsToMm(22)` (back with `mmToDots`).
* The `x, y` of circles, regular polygons, symbols and so on is the centre. For a list of what `x, y` points at for
  each function and the full rules on the direction of rotation, see [4. Coordinates and units](tenzoo-script.en.md#4-coordinates-and-units)
  of the specification.

The default style (dot size, spacing) can be set here too:

```js
style({ role: 'outline1' })   // lines made from now on use the first outline (medium dots, 6 dots apart)
draw(line(20, 214, 140, 214))
```

## 2. Make shapes

Shape functions only **return** shapes. Keep them in variables and return them together later.

```js
const a = drawArea()
const frame = rect(a.x + 10, a.y + a.h - 120, 140, 90)              // rectangle (bottom-left x, y, width, height), 30 mm below the top
const sun = circle(a.cx, a.y + a.h - 75, 20, { fill: 'region1' })   // circle (centre, radius), filled with the first area symbol
const road = line(20, 94, 150, 94, { role: 'aux' })          // line (start, end), a guide line (small dots, 10 apart)
const name = braille('たいよー', cellPos(1, 1))                // braille (written in kana)
const spot = marker('star', 140, 54)                          // symbol
draw(frame, sun, road, name, spot)
```

The last `{ … }` holds **options** that change the style. Common ones:

| Option | Example | Meaning |
|---|---|---|
| `role` | `'outline1'` `'outline2'` `'aux'` | Line role (the table of the primer 『まねて覚える点図入門』), setting dot size and spacing |
| `dot` | `'S'` `'M'` `'L'` | Dot size (small, medium, large) |
| `spacing` | `dotsToMm(6)` | Dot spacing (mm) |
| `fill` | `'region1'` `'hlines'` | The area inside a closed shape |
| `line` | `'dash2'` | Dashed lines and so on |

Shapes are ordinary values: make them in loops, transform and reuse them.

```js
const dots3 = range(3).map(i => circle(40 + i * 40, 154, 12))   // an array of three circles
const moved = translate([0, -50], dots3)                         // copies moved 50 mm down (y grows upwards, so −50)
draw(dots3, moved)
```

## 3. Return the shapes

Shapes become the figure when they are the **return value** of `main`. Return an array; arrays may be nested.

```js
function main () {
  const box = rect(30, 154, 100, 60)
  const labels = [braille('はこ', 40, 134), braille('うえ', 40, 229)]
  return [box, labels]          // nested arrays work as they are
}
```

Remember:

* **Shapes that are not returned are not in the figure.** If nothing appears, check that the shapes are in `return`.
* Instead of `main`, `draw(shape, …)` adds shapes (it may be called any number of times). With both, the shapes from
  `draw` come first, then the return value of `main`.
* `null` and `false` in the return value are ignored, so `condition && shape` adds a shape only when needed.
* To organise the figure, return layers (`layer`) or groups (`group`).

```js
function main () {
  const roads = [line(10, 194, 150, 194), line(60, 194, 60, 94)]
  return [
    layer('roads', roads),
    layer('text', braille('みち', 70, 184))
  ]
}
```

## 4. Make values adjustable with parameters (optional)

With `getParameterDefinitions`, the app shows input fields and the command line takes `-p name=value`. The values
arrive in `p` of `main(p)`.

```js
function getParameterDefinitions () {
  return [
    { name: 'n', type: 'int', initial: 5, min: 1, max: 8, caption: 'number of circles' },
    { name: 'big', type: 'checkbox', initial: false, caption: 'large dots' }
  ]
}

function main (p) {
  return range(p.n).map(i => circle(30 + i * 18, 154, 7, { dot: p.big ? 'L' : 'M' }))
}
```

```bash
node bin/tenzoo.mjs circles.tzs -p n=8 -p big=true -o circles.edl
```

## 5. Check and write out

* **App**: once the figure is on screen, run the check (key I) for dots too close together, the distance between
  braille and lines, dots outside the printable area and so on. Export writes `.edl` (Edel), `.esa` (data for the
  ESA721), PDF and more.
* **Command line**: the extension of `-o` selects the format (`.edl`, `.esa`, `.svg`, `.tenzoo`). Without `-o` only a
  summary (number of dots and so on) is shown.
* **In the script**: `print` shows values; `measureDots` counts dots and `bounds` measures sizes.

```js
const fig = [rect(20, 194, 60, 40), braille('しかく', 20, 179)]
const m = measureDots(fig)
print('dots', m.count, 'width', bounds(fig).w.toFixed(1), 'mm')
draw(fig)
```

## 6. Putting it together: a right triangle for teaching

The finished example combining steps 1–5 (the same figure as [`examples/quickstart.tzs`](../examples/quickstart.tzs),
also in the app's "例を入れる…"). It draws a right triangle in the first outline, adds a right-angle mark and places
the vertex names in braille 22 dots from the lines. It passes the check without findings.

```js
// (1) set up
paper('B5')
title('ちょっかく さんかっけい')

// (2) parameters
function getParameterDefinitions () {
  return [
    { name: 'base', type: 'float', initial: 100, min: 40, max: 140, caption: 'base (mm)' },
    { name: 'height', type: 'float', initial: 80, min: 40, max: 150, caption: 'height (mm)' }
  ]
}

// (3) make shapes and (4) return them
function main (p) {
  const a = drawArea()
  const gap = dotsToMm(22)                          // between braille and lines: 22 dots
  const A = [a.cx - p.base / 2, a.cy - p.height / 2] // the right angle (bottom left)
  const B = [A[0] + p.base, A[1]]                    // bottom right
  const C = [A[0], A[1] + p.height]                  // top

  const triangle = polygon([A, B, C], { role: 'outline1' })
  const mark = rightAngle(A, B, C)

  // measure where the braille dots are (bounds of the text placed at (0, 0)) before placing it
  const label = (text, place) => {
    const b = bounds(braille(text, 0, 0))
    if (place === 'left') return braille(text, A[0] - gap - b.maxX, A[1] - b.cy)
    if (place === 'right') return braille(text, B[0] + gap - b.minX, B[1] - b.cy)
    return braille(text, C[0] - b.cx, C[1] + gap - b.minY)
  }

  print(`hypotenuse ${dist(B, C).toFixed(1)} mm`)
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

## Common pitfalls

| If this happens | Check |
|---|---|
| Nothing appears | Are the shapes in the `return` array (making them is not enough)? Is there a `return` in `main`? |
| "…は数で指定してください" (must be a number) | The number and order of arguments; coordinates as pairs `x, y` or `[x, y]` |
| The figure runs off the paper | Does it fit in `drawArea()` (origin at the bottom left, y upwards; nothing can be embossed in the bottom 25 mm or so)? |
| Angles look wrong | `Math.sin` and friends use radians; for degrees use `sind`, `cosd`, `tand` or `rad()` |
| Braille too close to or too far from lines | Keep 16–24 dots (22 standard): `dotsToMm(22)`, and measure the dots with `bounds(braille(…))` |
| "Identifier '…' has already been declared" | A variable has the name of a function (`const star = …`, `const line = …`); choose another name such as `spot` or `road` |
| `Math.random` is not available | Figures must come out the same every time; use `random(seed)` |

## What to read next

* [Function reference](tenzoo-script-reference.en.md): the form, arguments, return value and an example of every function
* [Specification](tenzoo-script.en.md): language, coordinates, parameters, errors and safety, relation to the file formats
* [`examples/`](../examples/): charts, tactile maps, turtle graphics, transforms, back dots and more
