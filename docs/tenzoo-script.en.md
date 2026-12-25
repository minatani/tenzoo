# tenzoo script (.tzs): specification and function reference, version 2

[日本語](tenzoo-script.md) | English

A tenzoo script is a file format for **writing tactile graphics in JavaScript** (extension `.tzs`, UTF-8). It works like
[JSCAD](https://openjscad.xyz/): you call functions that make shapes, and the shapes returned from `main` become the
figure. Variables, arithmetic, conditionals, loops and functions are all plain JavaScript.

tenzoo is also the **processor** of this format. A `.tzs` written in a text editor can be opened in the app, where it
is shown, edited and exported as a tactile figure, and converted on the command line straight to Edel's `.edl` or to
data for the ESA721 (`.esa`).

```js
// hello.tzs
paper('B5')
title('First figure')

function main () {
  const shapes = []
  for (let i = 0; i < 5; i++) {
    shapes.push(circle(30 + i * 25, 154, 10, { dot: i % 2 === 0 ? 'L' : 'S' }))
  }
  shapes.push(braille('まる', cellPos(3, 2)))
  return shapes
}
```

If you are writing a script for the first time, start with the [quick start](tenzoo-script-quickstart.en.md), which walks
through set up → make shapes → `return` with examples; look up functions in the [function reference](tenzoo-script-reference.en.md).

Contents: [1. Running](#1-running) · [2. Language](#2-language) · [3. Program structure](#3-program-structure) ·
[4. Coordinates and units](#4-coordinates-and-units) · [5. Function reference](#5-function-reference) ·
[6. Parameters](#6-parameters) · [7. Errors and limits](#7-errors-and-limits) · [8. Safety](#8-safety) ·
[9. Relation to the saved formats](#9-relation-to-the-saved-formats) · [10. Differences from JSCAD](#10-differences-from-jscad) ·
[11. Quick index](#11-quick-index)

---

## 1. Running

### In the app

| Action | Result |
|---|---|
| Menu → 開く (Open), choose a `.tzs` | Runs it and opens the result as a new figure |
| Menu → スクリプト（プログラムで描く）…, or the **J** key | The dialog for writing, fixing and running a script |
| 実行 (Run) in the dialog, or **Ctrl+Enter** in the text box | Runs it and makes the figure (replaces the current figure by default; tracing underlay layers are kept) |
| 今の図は残して、新しいレイヤとして加える | Adds the script's shapes to a hand-drawn figure as new layers |
| パラメータを読む | Turns the script's [parameters](#6-parameters) into input fields |
| 例を入れる… | Loads one of the examples in `examples/` |
| ファイルに保存（.tzs） | Saves the script as a file |

- An error is shown (and spoken) with its **line number** and reason; "○ 行目へ" moves to that line.
- The result consists of **ordinary shapes**. You can then edit them with the tools, work with layers and groups, and
  export to any format. Running again replaces the figure with the script's result (hand edits are lost; undo restores
  them).
- The script is saved with the figure ([section 9](#9-relation-to-the-saved-formats)).

### On the command line (Node.js 20 or later): converting between the three formats

`bin/tenzoo.mjs` converts between tenzoo's three formats. The extensions select the input and output formats.

| Input \ output | `.tzs` (script) | `.tenzoo` (finished data) | `.edl` (Edel) |
|---|---|---|---|
| `.tzs` | — | runs it into a figure | runs it into dots |
| `.tenzoo` | writes the shapes as a script | — | turns it into dots |
| `.edl` | writes the dots as a script | turns the dots into a shape | — |

It also writes `.esa` (data that can be sent to the ESA721 as it is) and `.svg` (real size), and reads `.tenzooproj`
(projects), `.sebk` and `.ezi`.

```bash
node bin/tenzoo.mjs examples/pattern.tzs -o pattern.edl
```

```bash
node bin/tenzoo.mjs figure.edl -o figure.tzs
```

```bash
node bin/tenzoo.mjs examples/*.tzs -t tenzoo -d out
```

```bash
node bin/tenzoo.mjs examples/pattern.tzs -p n=8 -p alternate=false -o pattern.esa
```

| Option | Meaning |
|---|---|
| `-o FILE` | Output file; the extension selects the format (`.tzs`, `.tenzoo`, `.edl`, `.esa`, `.svg`). `-` is standard output. Without `-o` and `-t` only a summary is printed |
| `-f FMT` | Output format (`tzs`, `tenzoo`, `edl`, `esa`, `svg`), e.g. with `-o -` |
| `-t FMT` | **Batch conversion**: any number of inputs, each written with the same name and this format's extension |
| `-d DIR` | Output folder for `-t` (default: the input's folder) |
| `--source` | When writing `.tzs`, write the original script stored in the figure ([section 9](#9-relation-to-the-saved-formats)) if there is one; otherwise the script is written from the shapes |
| `--ezi FILE` | An `.ezi` read together with the `.edl` (lines, circles and so on become editable shapes) |
| `--no-ezi` | Read only the dots of the `.edl` in a `.sebk`, not its `.ezi` |
| `--area edel｜printer` | What goes into `.edl`: `edel` (default) is Edel's drawing area (down to row 683 on B5, 744 on A4), `printer` the ESA721's last row (725 on B5, 790 on A4). Use `printer` for figures made with edlprt or navimap-assistant |
| `-p name=value` | A script parameter; may be repeated. `name=@file` uses the file's contents (long values; write `@@` for a value that starts with `@`) |
| `--params` | List the script's parameters and exit |
| `--aspect N` | Aspect correction of `.esa` (`100`, `50`, `0`, `none`; default 100, as Edel) |
| `--no-by-size` | Do not print one dot size at a time in `.esa` |
| `--no-merge` | Do not merge dots that are too close |
| `-q` | Do not print the summary and the output of `print` |

In back-dot mode `-o NAME.esa` writes two files, `NAME-front.esa` (front) and `NAME-back.esa` (back); they cannot go to
standard output. Sending `.esa` is left to the operating system (e.g. on Linux `node bin/tenzoo.mjs fig.tzs -o - -f esa > /dev/ttyUSB0`).
Exit codes: 0 success, 1 a file could not be converted (with `-t` the others are still converted), 2 wrong usage.
Messages are in Japanese. On the command line, `.tzs` scripts run in a separate Node.js process with narrowed permissions (no file writes, no
starting other programs, no loading other modules; see [chapter 8](#8-safety)). Still, read a `.tzs` file of unknown
origin before running it.

#### What conversion keeps and what it changes

- **Figure → script**: shapes are written with the shape functions (`line`, `circle`, `braille`, …) where possible.
  Shapes that a function would not reproduce exactly (freehand lines, the lines of function graphs, dots and shapes
  read from Edel files, shapes with extension fields) are written as data with [`shape({ ... })`](#raw-data-shape).
  The choice is made by actually calling the function and comparing, so **running the written script gives the same
  shapes**. Numbers are written exactly (so that a dot right on the boundary of the printer grid does not move to the
  next point). Layers (name, back side, visibility, lock, colour) and groups are written too. Underlay layers (tracing
  images) and figure-wide braille dimensions cannot be written; a note at the top of the script says so.
- **`.edl` → figure or script**: the dots become a dots shape at their Edel grid positions. Written back to `.edl` they
  are **byte-identical to the original** (checked with edlprt's 50 real files; several pages and back-side dots are passed on the same way in a dots-only `.tenzoo`; use `--area printer` for figures with dots below Edel's drawing area).
- **`.sebk`, `.edl` + `.ezi`**: lines and circles are read as editable shapes. Their dots are placed again from the
  shapes, so a few dots may differ from Edel's `.edl`. Use `--no-ezi` when the dots must be exactly the same.
- **Figure → `.edl`**: shapes become dots on Edel's grid (the shape information is not kept).

---

## 2. Language

Scripts are **JavaScript** (ECMAScript, run directly by the browser or Node.js), in strict mode.

| Available | Examples |
|---|---|
| Variables | `const r = 20`, `let x = 0`, `x += 5` |
| Arithmetic | `+ - * / % **`, `Math.sqrt(2)`, `Math.sin(a)`, `Math.max(a, b)`, `Math.round(v)` |
| Strings, arrays, objects | `` `dot ${i}` ``, `[1, 2, 3].map(v => v * 2)`, `{ dot: 'L' }`, destructuring, spread `...` |
| Conditionals | `if (…) { … } else { … }`, `cond ? a : b`, `switch` |
| Loops | `for (let i = 0; i < n; i++)`, `for (const p of points)`, `while (…)`, `break`, `continue` |
| Functions | `function tree (x, y) { … }`, `const f = x => x * x`, recursion |
| Standard objects | `Math`, `JSON`, `Array`, `String`, `Number`, `Object`, `Map`, `Set`, `Date`, regular expressions, `parseInt`, `parseFloat` |
| Comments | `// to the end of the line`, `/* block */` |

Not available:

- `import`, `export`, `require` (other files cannot be loaded; a script is one file)
- `async`, `await`, a `main` returning a `Promise`, timers
- `window`, `document`, `fetch` and other browser or Node.js facilities ([section 8](#8-safety))

`null`, `undefined` and `false` count as "nothing" in a list of shapes, so a conditional shape can be written
`cond && shape` or `cond ? shape : null`.

---

## 3. Program structure

```js
// (1) settings: paper, title, default expression (run from the top)
paper('B5')
title('Title')
style({ dot: 'M', spacing: 2 })

// (2) parameter definitions (optional)
function getParameterDefinitions () {
  return [{ name: 'n', type: 'int', initial: 6, caption: 'count' }]
}

// (3) main: returns shapes (an array)
function main (params) {
  return [ /* shapes, arrays of shapes, layers, groups */ ]
}
```

Order of execution:

1. The file is run from the top (settings, constants, function definitions).
2. If `getParameterDefinitions` exists it is called and the parameter values are decided.
3. `main(params)` is called.
4. **The shapes passed to `draw()`** (in call order) and then **the return value of `main`** become the figure.

`main` may be omitted; then the shapes passed to `draw()` while the file runs make the figure.

```js
// without main
for (let y = 154; y <= 234; y += 20) draw(line(10, y, 150, y))
```

**Shape functions only return a shape**; they do not add it to the figure. Only what `main` returns or `draw()`
receives is drawn. Shapes can be kept in variables, passed to functions, transformed and reused. Returned arrays may be
nested (`[shape, [shape, shape], layer]`).

The JSCAD form `module.exports = { main, getParameterDefinitions }` is accepted too.

---

## 4. Coordinates and units

The basics of writing a script. Every figure is drawn with these rules.

![Coordinate system: the origin is the bottom left of the paper, x grows to the right and y upward. On B5 the drawing area runs from y ≈ 24.8 mm to 254 mm. The x, y of a rectangle is its bottom-left corner; the x, y of braille is dot 1 of the first cell. Angles: 0 degrees points right, counter-clockwise is positive](images/script-coordinates.en.svg)

### Coordinate system

- Lengths are in **mm**. The origin `(0, 0)` is the **bottom left corner of the paper**; **x grows to the right** and
  **y upward** (as in an ordinary graph and in JSCAD: the top, far edge of the paper is the larger y).
- Braille paper (`paper('B5')`, `paper('A4')`) has a **drawing area**, returned by `drawArea()` (`x, y` is its
  bottom-left corner). Dots outside it are left out when exporting to Edel formats and the ESA721.

| Paper | Paper size | Drawing area | y of the area | Braille |
|---|---|---|---|---|
| `'B5'` | 203.2 × 254 mm (8 × 10 in) | about 165.4 × 229.2 mm | about 24.8 to 254 mm | 32 cells × 22 lines |
| `'A4'` | 254 × 279.4 mm (10 × 11 in) | about 206.9 × 249.7 mm | about 29.7 to 279.4 mm | 40 cells × 24 lines |

The area is measured down from the top edge of the paper, so **nothing can be embossed in the bottom 25 mm or so**.
The top of the area is `a.y + a.h` and its centre `a.cx, a.cy` (`a = drawArea()`).

- Laid sideways (`paper('B5', { orientation: 'landscape' })`), the origin is the bottom left in the landscape direction,
  y up.
- The app's side panel (position, size) and the saved file (`.tenzoo`) still use the top left of
  the paper as origin with y down. Script coordinates are flipped (y → paper height − y) into the stored form when the
  figure is made ([9](#9-relation-to-the-saved-formats)).

### Anchors (what x, y points at)

| Function | What `x, y` (or `[x, y]`) points at |
|---|---|
| `rect`, `table`, chart `box`, the box of `gridDots`, layer `clip` | the **bottom-left corner**; the width runs right, the height up |
| the answers of `drawArea()`, `bounds()`, `measureBoundingBox()` | the bottom-left corner (`minX, minY`); `maxY` is the top edge |
| `rect(…, { center: true })`, `circle`, `ellipse`, `regularPolygon`, `star`, `arcOf`, `marker` | the **centre** |
| `braille`, `brailleRaw` | **dot 1** (the top-left dot) of the first cell; cells run right, lines run **down** |
| the answer of `cellPos(cell, line)` | dot 1 of that cell; cells count from the left, lines **from the top** (line 1 is the top of the paper) |
| `line`, `polyline`, `polygon`, `curve`, `dot`, `dots` | the points themselves |
| `turtle(x, y, heading)` | the starting point; the heading defaults to 0 (right) |

Only braille runs from top to bottom, because braille lines are read from the top. To align the bottom of braille with a
line, measure its dots first with `bounds(braille(…))` (the example in section 6 of the
[quick start](tenzoo-script-quickstart.en.md)).

### Angles and the direction of rotation

- Angles are in **degrees**: **0 points right (3 o'clock)**, 90 up (12 o'clock), and **counter-clockwise as seen on the
  paper** is positive, as in mathematics.

| Example | Result |
|---|---|
| `polar(10, 0)`, `polar(10, 90)`, `polar(10, 180)` | `[10, 0]` (right), `[0, 10]` (up), `[-10, 0]` (left) |
| `rotate(90, line(0, 0, 10, 0), [0, 0])` | the line pointing right now points up (turned left) |
| `rotate(-30, …)` | 30 degrees clockwise |
| `arcOf(cx, cy, r, 0, 180)` | the upper half circle (counter-clockwise from the right end to the left end) |
| `turtle().left(90)` | turns 90 degrees to the left (counter-clockwise) |

- Counter-clockwise positive: `polar`, `arcOf`, `rotate`, `rotateCopies`, `left` and `heading` of `turtle`, the
  `rotate` option of shapes (`rect`, `ellipse`, `regularPolygon`, `star`), the `angle` of fills, `sind`, `cosd`, `tand`.
- Clockwise: `right` of `turtle`, `rotateCopies` with `clockwise: true`, and pie charts (`pieChart`, divided from
  12 o'clock clockwise, the primer's rule).
- The first vertex of `regularPolygon` and `star` points straight up (90 degrees).
- Convert between degrees and radians with `degToRad(degrees)` and `radToDeg(radians)` (the short names `rad` and
  `deg` are the same).
- Two things **stay in radians**:
  - JavaScript's `Math.sin`, `Math.cos`, `Math.tan`, `Math.atan2` and so on. To calculate in degrees use `sind`, `cosd`,
    `tand`, or convert with `rad(degrees)` to radians and `deg(radians)` to degrees (`Math.sin(rad(30))` is 0.5,
    `deg(Math.atan2(1, 1))` is 45).
  - The x given to the function of `plot`. The value on the graph's scale is passed as it is, so
    `plot(x => Math.sin(x), …)` is a graph in radians (half a period at 3.14 on the scale). For a graph in degrees
    write `plot(x => sind(x), …)`.

### Units of length and conversions

| Quantity | Unit | Conversion |
|---|---|---|
| coordinates, lengths, radii, dot spacing | mm | — |
| dots (one Edel unit, used for line lengths and dot spacing) | 0.3454 mm (taken as the same vertically) | `dotsToMm(dots)`, `mmToDots(mm)` |
| Edel position units | 0.3454 mm across, about 0.3356 mm down, counted right and down from the top left of the paper | `edel(ux, uy)` (units → mm), `mmToEdel(x, y)` (mm → units) |
| inches | 25.4 mm | `inch(inches)` |
| braille cells and lines | a cell is `CELL_W` wide (about 5.18 mm), a line `LINE_H` high (about 10.40 mm) | `cellPos(cell, line)` |
| `length`, `gap`, `radius` of `rightAngle` and `angleMark` | dots (so the primer's sizes can be written as they are) | — |

### Shapes and dots

- Shapes are kept as vectors in mm and turned into dots for display and export. Along a line, **every corner gets a
  dot** and the stretches between are divided evenly, close to `spacing`. When `spacingDiagonal` or `spacingCurve` is
  set, diagonal segments and circles/curves are divided with that spacing instead (a line role `role` sets them for you;
  see [5.2](#52-expression-style)).

---

## 5. Function reference

Every function, one by one (form, arguments, return value, example), is in
[tenzoo-script-reference.en.md](tenzoo-script-reference.en.md) (in the app, "関数リファレンス" in the script dialog opens it
with a search by function name). This chapter is an overview by group.

Conventions:

- Coordinates may be written **as separate numbers or as `[x, y]`**: `line(10, 20, 50, 20)` equals
  `line([10, 20], [50, 20])`.
- The last argument may be an **options object `{ … }`** (optional). The expression options are listed in
  [5.2](#52-expression-style).
- An argument written `shapes` takes one shape, an array of shapes (nested arrays allowed), a layer or a group.
- A wrong argument stops the script with the function's name and the reason ([section 7](#7-errors-and-limits)).

### 5.1 Document settings

| Function | Meaning |
|---|---|
| `paper('B5')`, `paper('A4')` | Braille paper (Edel's B5 and A4). Default `'B5'` |
| `paper('B5', { orientation: 'landscape', topTo })` | Braille paper laid sideways. `drawArea()` and `cellPos()` count in the landscape direction from the top left of the printable area (B5: 44 cells × 16 lines). `.edl` and `.esa` get portrait data turned 90°. `topTo` puts the top of the figure at the paper's `'left'` (default) or `'right'` |
| `paper(width, height)`, `paper({ width, height })` | Paper of a given size in mm (swell paper and the like) |
| `paper('INK-A4')` etc. | Ink paper: `'INK-B5'` (182 × 257), `'INK-B5L'` (landscape), `'INK-A4'` (210 × 297), `'INK-A4L'`, `'INK-A3'` |
| `title(string)` | Title of the figure (used for file names) |
| `profile(name)` | Default output device: `'esa721'` (default), `'generic25'` (embosser with a 2.5 mm grid), `'dpi20'`, `'swell'` (swell paper), `'free'` (no grid) |
| `minDistance(mm)` | Dots closer than this are merged into one; `null` uses the device's default |
| `paper('B5', { duplex: true })` | Back-dot mode (duplex printing; see "Back-dot mode" below); may be combined with `orientation` |
| `duplex()`, `duplex(false)` | Turn back-dot mode on (off); write it before using back layers, the recessed grid or back large-dot areas |
| `cellLayout('single' ｜ 'double')` | Braille cell positions: `'single'` single-sided (31 dots per line, default) or `'double'` double-sided (39 dots per line; the primer p46: 25 dots between dot 3 and dot 1 of the next line). `cellPos`, `drawArea().rows` and the braille line spacing follow it |
| `pageWidth()`, `pageHeight()` | Paper width and height (mm) |
| `drawArea()` | The drawing area `{ x, y, w, h, cx, cy, cols, rows }` (mm; `x, y` its bottom-left corner, `cx`, `cy` its centre; `cols`, `rows` the braille cells and lines) |
| `readingArrow()` | A reading-direction arrow (Edman, "Tactile Graphics"): for landscape figures and the like, an arrow of a fixed shape at a fixed distance from the upper right corner of the embossing area, pointing toward the reader (down) |

```js
paper('A4')
const a = drawArea()
draw(rect(a.x + 5, a.y + 5, a.w - 10, a.h - 10))   // a frame 5 mm inside the drawing area
```

### 5.2 Expression (style)

How lines and areas are rendered as dots. Give the options per shape, or change the defaults with `style()`.

| Option | Values | Default | Meaning |
|---|---|---|---|
| `dot` | `'S'` small, `'M'` medium, `'L'` large, `'A'` auxiliary | `'M'` | Dot size; also `'small'`, `'medium'`, `'large'`, `'aux'` or `1`, `2`, `3`. Auxiliary dots are on-screen marks only and are never printed |
| `role` | a role name (table below), `'free'` | none | What the line is for. Dot size, spacing (and the width of double lines) become the standard values of that role. `'free'` (or `null`) removes the role |
| `tighten` | `true` / `false` | `true` | With a role: space diagonal lines and circles/curves one dot tighter than vertical and horizontal lines |
| `spacing` | number (mm) | `2` | Distance between dots along a line (with a role, along vertical and horizontal lines) |
| `spacingDiagonal` | number (mm) | none (`spacing`) | Spacing on diagonal segments (more than 5° away from vertical and horizontal). Not used by circles and curves |
| `spacingCurve` | number (mm) | none (`spacing`) | Spacing on circles, ellipses, arcs, curves and `plot` |
| `line` | `'solid'`, `'dash2'`, `'dash3'`, `'dash4'` (one dot left out after every 2, 3, 4 dots: Edel's dashed lines), `'dashed'`, `'dotted'` (double spacing), `'double'` | `'solid'` | Line type |
| `arrow` | `'none'`, `'end'`, `'start'`, `'both'`; `true` means `'end'` | `'none'` | Arrow heads (open lines only) |
| `fill` | a pattern name, or `{ pattern, spacing, dot, angle, pitch, inset }`, or `null` | `null` | Fill the inside of a closed shape (table below) |
| `stroke` | `true` / `false` | `true` | Draw the outline (`false`: fill only) |
| `width` | number (mm) | `2.8` | Distance between the two lines of a double line |
| `clear` | number (mm) | `0` | Margin in which other dots are removed. For braille and markers, around the bounding box (keeps lines from running into braille). For lines, fills and other shapes, dots of shapes drawn earlier (under it) closer than this to its dots are not placed (clearing a road around a point mark, for example) |

Fields of `fill`:

| Field | Default | Meaning |
|---|---|---|
| `role` | none | Area role (table below): pattern, dot and spacing become that role's values. A name alone also works: `fill: 'water'` |
| `pattern` | `'grid'` | The pattern (list below) |
| `spacing` | `3` | Distance between lines or dots (mm) |
| `dot` | `'S'` | Dot size |
| `angle` | `0` | Angle (degrees) |
| `pitch` | `1.6` | For line patterns, the distance between dots along a line (mm) |
| `inset` | `1.5` | Margin from the outline (mm), so that outline and fill dots do not touch |

Patterns (their names are in the array `PATTERNS`):

| Name | Pattern | Name | Pattern | Name | Pattern |
|---|---|---|---|---|---|
| `grid` | dot grid | `hex` | staggered (triangular grid) | `dense` | solid (minimum spacing) |
| `hlines` | horizontal lines | `vlines` | vertical lines | `diag` | diagonal lines (/) |
| `diag2` | diagonal lines (\\) | `cross` | cross-hatch (+) | `xcross` | diagonal cross-hatch (×) |
| `wave` | waves | `zigzag` | zigzag | `dashed` | dashed (horizontal) |
| `brick` | bricks | `checker` | checkerboard | `circles` | concentric circles |
| `radial` | radial lines | `random` | random (sand) | `vchidori` | V-shaped staggered |
| `hchidori` | horizontal pairs, staggered | | | | |

Area roles (`role` of `fill`; the area symbols of the Edel primer 『まねて覚える点図入門』. The patterns are the book's;
the spacings are estimates, as the book gives no numbers):

| Name | Use | Pattern | Dot, spacing (dots) |
|---|---|---|---|
| `region1` | First area symbol (bars of bar charts, width of roads and rivers) | grid (small dots, dense solid fill) | small, 5 |
| `region2` | Second area symbol (desert, mountains, fields) | random (small dots, freehand solid fill) | small, 5 |
| `region3` | Third area symbol (wider mountains, fields) | V-shaped staggered | small, 13 |
| `water` | Water (in a beaker, for example) | horizontal pairs, staggered | small, 13 |
| `backDots` | Back large-dot area (on a back layer in back-dot mode; felt as a dimpled area from the front; not from the primer) | triangular grid | large, 29 (about 1 cm) |

Fills with an area role are not counted as dense areas by the check.

### Back-dot mode (duplex printing)

On the ESA721 the sheet can be turned over (left to right) and put in again to emboss dots from the back. Dots from the
back are felt as dimples from the front. Since this needs the paper to be put in again and lined up, it is kept apart
from the usual front-only mode: only in **back-dot mode** (`paper('B5', { duplex: true })` or `duplex()`) can these be
used; using them otherwise is reported as an error.

* Back layers: `layer(name, shapes, { side: 'back' })`, drawn as seen from the front (mirrored when written)
* The recessed grid of charts: `guide: 'back'` (the primer p66: recessed lines in medium dots, 6 dots apart)
* The area role `backDots` (back large-dot area): large dots on a triangular grid about 1 cm apart, felt as a dimpled
  area (after edlprt's double-sided map; not from the primer)

What can be told apart by touch from the back is mostly guide lines (the recessed grid) and sparse large-dot areas
(rivers, ponds). Fine lines, symbols and braille belong on the front. The check reports back dots closer than 2.4 mm
(7 dots) to a front dot (the primer: no overlapping dots), braille on the back, and "back large-dot areas" on a front layer.

Output: `.esa` becomes two files, the front (`NAME-front.esa`) and the back (`NAME-back.esa`, mirrored: B5 x → 479 − x,
A4 x → 599 − x, each row right to left), one sheet per page (`page` of `layer`), with an empty back for a page without
one; the data is the same as dotplotkit's edlprt makes (checked with the same figures). Back-side dots go into a dots-only
`.tenzoo` (`--dots`; printed by dotplotkit), or for Edel, `.edl` becomes a front (`NAME-front.edl`) and a mirrored back
(`NAME-back.edl`). Emboss all the fronts, turn the sheets over left to right, put them in again and emboss the
backs. Line up the front and the back with the alignment figure (move the paper feeder until the hooks' tips meet). It is
provided ready to print: `examples/duplex-align.tenzoo` (B5) and `examples/duplex-align-a4.tenzoo` (A4), and for Edel a
front and a back, `examples/duplex-align-front.edl` and `examples/duplex-align-back.edl` (B5),
`examples/duplex-align-a4-front.edl` and `examples/duplex-align-a4-back.edl` (A4). To change the gap or the number of
pairs, regenerate it from the source script `examples/duplex-align.tzs` with its parameters (`paper`, `gap`, `pairs`).

Line roles (`role`; the standard table of the Edel primer 『まねて覚える点図入門』. Spacing in dots; `ROLES` holds the
names):

| Name | Use | Dot | Vertical/horizontal | Diagonal | Circle/curve |
|---|---|---|---|---|---|
| `outline1` | First outline (first graph line, outer frame of tables, bar outlines, rim of pie charts) | medium | 6 | 5 | 5 |
| `outline2` | Second outline (graph axes, arrows, inner grid lines of tables, outlines of fills, right-angle marks) | small | 5 | 4 | 4 |
| `arrowStrong` | Emphasis arrow (dense) | large | 7 | 6 | 6 |
| `aux` | Auxiliary line (leader lines, second graph line, dimension arcs, borders) | small | 10 | 9 | 9 |
| `hidden` | Hidden outline | medium | 11 | 10 | 10 |
| `graph3` | Third graph line (lines enclosing an area, coarse emphasis arrow) | large | 12 | 11 | 11 |
| `double1` | First double line (rivers, roads, hollow arrows; 10 between the lines) | small | 5 | 4 | 4 |
| `double2` | Second double line (mountain ranges, emphasis; 12 between the lines) | large | 7 | 6 | 6 |

The role is applied first; `dot`, `spacing` and so on in the same options win over it (`{ role: 'outline2', dot: 'M' }`
is a second outline's spacing with medium dots). Even in a document whose role table was changed in the app, `role` in
a script uses the standard values above.

| Function | Meaning |
|---|---|
| `style(opts)` | Changes the **default expression** of shapes made from now on. Returns the previous one (`style(previous)` restores it) |
| `resetStyle()` | Restores the initial defaults |
| `restyle(shapes, opts)` | Returns **new shapes** with a changed expression |
| `fill(shapes, pattern = 'grid', opts)` | Returns new shapes with the inside of closed shapes filled; the same as `restyle(shapes, { fill: { pattern, ...opts } })` |

```js
style({ dot: 'L', spacing: 3 })                 // from here on: large dots, 3 mm apart
const a = line(10, 244, 100, 244)
const prev = style({ dot: 'S', line: 'dash2' })  // change for a while
const b = line(10, 234, 100, 234)
style(prev)                                      // and back

const pond = fill(circle(60, 174, 25), 'wave', { spacing: 5 })          // outline + wave fill
const lawn = rect(10, 94, 80, 40, { fill: 'grid', stroke: false })    // fill only
```

```js
draw(rect(20, 194, 60, 40, { role: 'outline1' }))     // first outline: medium dots, 6 across, 5 on diagonals
style({ role: 'aux' })                              // lines from here on are auxiliary lines
draw(line(20, 174, 80, 144))                         // diagonal, so 9 dots apart
draw(circle(120, 194, 15, { role: 'outline2', tighten: false }))   // not tightened: the circle is 5 dots too
print(mmToDots(measureLength(line(0, 0, 30, 0))).toFixed(1))      // 30 mm is 86.9 dots
```

### 5.3 Making shapes

Every function returns a shape. Besides the options of [5.2](#52-expression-style) some functions have their own.

#### Dots

| Function | Meaning |
|---|---|
| `dot(x, y, size)` | One dot; without a size the default `dot` |
| `dots(points, opts)` | Several dots: `[[x, y], [x, y, 'L'], …]` (the third element sets the size of that dot) |

```js
dot(50, 204, 'L')
dots(range(10).map(i => [20 + i * 5, 174]), { dot: 'S' })
```

#### Lines

| Function | Meaning |
|---|---|
| `line(x1, y1, x2, y2, opts)` | Straight line |
| `polyline(points, opts)` | Open polyline |
| `polygon(points, opts)` | Closed polygon (3 or more points); can be filled |
| `curve(points, opts)` | Smooth curve through the points; `{ closed: true }` closes it |
| `arc(start, end, bulge, opts)` | Three-point arc (as Edel's bow line: the third point gives the bulge over the chord) |
| `arcOf(cx, cy, radius, startAngle, endAngle, opts)` | Arc by centre and angles, in degrees, 0 = right, counter-clockwise; 360 or more gives a circle |

```js
line(10, 244, 100, 244, { arrow: 'end' })
polyline([[10, 224], [40, 234], [70, 224], [100, 234]], { line: 'dash3' })
polygon([[20, 194], [60, 194], [40, 164]], { fill: 'hlines' })
curve([[10, 134], [40, 154], [70, 124], [100, 144]])
arcOf(60, 94, 20, 0, 180)        // the upper half circle
```

#### Shapes that can be filled

| Function | Meaning |
|---|---|
| `rect(x, y, width, height, opts)` | Rectangle; `(x, y)` is the bottom-left corner. `{ center: true }` makes `(x, y)` the centre; `{ rotate: degrees }` turns it |
| `circle(cx, cy, radius, opts)` | Circle |
| `ellipse(cx, cy, rx, ry, opts)` | Ellipse; `{ rotate: degrees }` |
| `regularPolygon(cx, cy, radius, corners, opts)` | Regular polygon, first vertex at the top; `{ rotate: degrees }` |
| `star(cx, cy, outer, inner, points, opts)` | Star; `inner` defaults to 0.4 × outer and `points` to 5 |
| `table(x, y, width, height, rows, cols, opts)` | Frame grid (table); `(x, y)` is the bottom-left corner. **Every crossing gets a dot and no dots coincide.** Cannot be rotated |

```js
rect(20, 194, 60, 40)
rect(100, 214, 30, 30, { center: true, rotate: 45, fill: 'grid' })
circle([50, 154], 20, { dot: 'L', spacing: 3 })
regularPolygon(120, 154, 20, 6)
table(20, 54, 120, 60, 3, 4, { dot: 'S' })
```

#### Function graphs

| Function | Meaning |
|---|---|
| `plot(f, opts)` | Graph of the function `f` (x to y). Returns **an array of shapes** (the line is cut where the value jumps) |
| `axes(opts)` | Coordinate axes (with arrows) and tick marks. Returns an array of shapes |

Options of `plot` and `axes` (the expression options work too):

| Field | Default | Meaning |
|---|---|---|
| `origin` | centre of the drawing area | Position of the origin `[x, y]` (mm) |
| `unit` | `10` | Length of one unit (mm); a number or `[horizontal, vertical]` |
| `from`, `to` (`plot`) | `-5`, `5` | Range of x (units) |
| `ymin`, `ymax` (`plot`) | unlimited | Parts beyond this range are not drawn (near asymptotes, for instance) |
| `samples` (`plot`) | automatic | Number of computed points |
| `x`, `y` (`axes`) | `[-5, 5]` | Range of each axis (units) `[min, max]` |
| `ticks` (`axes`) | `1` | Distance between tick marks; `false` for none |
| `arrows` (`axes`) | `true` | Arrow heads at the ends of the axes |

```js
const o = { origin: [80, 124], unit: 12 }
draw(axes({ ...o, x: [-5, 5], y: [-4, 4] }))
draw(plot(x => x * x / 2 - 2, { ...o, from: -3.5, to: 3.5 }))
draw(plot(x => 1 / x, { ...o, from: -5, to: 5, ymin: -4, ymax: 4, dot: 'S' }))
```

The x passed to `f` is **the value on the scale, unchanged**. With trigonometric functions, `Math.sin(x)` takes x as
radians and `sind(x)` as degrees. For a graph in degrees make the horizontal unit short.

```js
// radians: x from -2π to 2π, 10 mm per unit
draw(plot(x => 2 * Math.sin(x), { origin: [80, 194], unit: 10, from: -2 * PI, to: 2 * PI }))
// degrees: x from -360 to 360, 0.2 mm per degree across, 10 mm per unit up
draw(plot(x => 2 * sind(x), { origin: [80, 114], unit: [0.2, 10], from: -360, to: 360 }))
```

#### Charts (bar, line, scatter, pie)

Builds a chart from data and returns a **group** (scattered) of its shapes. The group keeps the input (`chart`), so
"Edit chart" in the app can rebuild it. The layout follows the rules of the Edel primer 『まねて覚える点図入門』:

- One step of the vertical scale is (usable height ÷ number of ticks) rounded down to a multiple of the axis (second
  outline) dot spacing; what is left stays at the top and right.
- Tick dots 6 dots from the axis, on the side of the numbers. Numbers of the vertical axis are right-aligned (ones
  digits line up), 17 dots from the tick dots (23 from the axis).
- Braille (category names, title) about 22 dots from the lines. The title is left out of the braille-to-line check
  (`checkSpacing: false`).
- Lines: axes are second outlines, bar outlines and the rim of a pie first outlines, graph lines the first, second and
  third graph lines (`outline1`, `aux`, `graph3`). Bars have no bottom edge (the axis is their bottom) and their sides
  sit on axis dots. With two or more series, a legend and a different fill per series.
- Scatter data are large-dot markers (per series `dot`, `spot`, `cross`). When the data are far from 0, the scale
  starts one step below the smallest value.
- Pies are divided from 12 o'clock clockwise by running shares; dividers run from the centre to 5 dots short of the
  rim; names sit outside the rim, in the middle direction of their sector.

| Function | Meaning |
|---|---|
| `barChart(data, opts)` | Bar chart. `data` is `{ name: value }` or `[[name, value, value…], …]` (two or more values make several series, named by `opts.series`) |
| `lineChart(data, opts)` | Line chart; `data` as for bar charts |
| `scatterChart(data, opts)` | Scatter plot. `data` is `[[x, y], …]` or `{ seriesName: [[x, y], …] }` |
| `pieChart(data, opts)` | Pie chart. `data` is `{ name: value }` or `[[name, value], …]` (divided by share of the total) |
| `functionChart(f, opts)` | Function graph (the primer's chapter 4). `f` is an expression such as `'2x - 1'` (implied multiplication, `^`, `sin` `cos` `tan` (radians) `sqrt` `abs` `log` `ln` `exp`, `pi`; `y =` may be left out) or a function `x => …` (graphs made from a function cannot be rebuilt with "Edit chart" in the app) |
| `gridDots(box, step, opts)` | Small dots over `box` (`{ x, y, w, h }` or `[x, y, w, h]`, `x, y` the bottom-left corner) every `step` mm (a number or `[across, down]`); `opts.dot` sets the size |

Fields of `opts`:

| Field | Meaning |
|---|---|
| `box` | Where to place it, `{ x, y, w, h }` or `[x, y, w, h]` (mm; `x, y` the bottom-left corner). Default: the drawing area from braille line 3 down |
| `title` | Title (braille, top left of the box) |
| `yLabel` | Name or unit of the vertical axis (braille, above the axis) |
| `xLabel` | Name or unit of the horizontal axis (braille, 22 dots right of the axis end, measured by the dots) |
| `series` | Names of the series (shown in the legend) |
| `quiet` | `true` hides the notes (crowded labels and so on); for trial charts built only to compare sizes |
| `roles` | Line role of each series of a line chart (default `['outline1', 'aux', 'graph3']`). Use `'hidden'` instead of `'graph3'`, for example, when large dots mark something else |
| `legendSpacing` | Line spacing of the legend as a multiple (1–3, default 1; 2 leaves a line empty between entries), for two or more series |
| `guide` | Grid and guide lines: `'none'`, `'grid'` (grid dots at the tick crossings), `'hlines'` (horizontal guide lines), `'vlines'`, `'both'`, `'back'` (recessed grid: lines punched from the back, medium dots 6 dots apart; only in back-dot mode; goes to a back layer "…（凹線方眼・裏）"). Default: the recommended one for the chart type (table below; `'back'` in back-dot mode) |
| `ticks` | Rough number of ticks (2–12, default 5) |
| `yMax`, `yMin`, `yStep` | Top, start and step of the vertical scale (automatic when left out) |
| `xMax`, `xMin`, `xStep` | The horizontal scale of scatter plots |
| `xMin`, `xMax`, `yMin`, `yMax`, `step` | Range and tick step of a function graph (default −5 to 5, 1). One step is equally long on both axes |
| `labels` | Tick numbers of a function graph: `'ends'` (both ends only, as in the primer; default) or `'all'`. A number close to the graph line moves to the other side of the axis, or is left out |
| `arrows` | Arrow heads on the axes of a function graph (default `true`) |
| `name` | Name of the group (default: the title, or the chart type) |

The group a chart function returns has `info`: the axis position (`axis`), tick widths (`tickDots`, `slotDots`), the x coordinates of the items or points (`xs`) and so on.

**Choose the grid by chart type**: on a tactile chart, grid dots are easily mistaken for data, so each type suits
different guides. An unsuitable choice prints "注意（function）：…" alongside `print` output, and the check (I) reports
it too. Guide lines and grid dots are not placed within 7 dots of bars, graph lines and data points.

| Type | Recommended | Check it | Warning (hard to read) |
|---|---|---|---|
| Bar | horizontal guide lines, none | grid dots (placed between bars), vertical lines | — |
| Line | grid dots (the primer's advice), horizontal lines, none | vertical, both | — |
| Scatter | **none** | horizontal or vertical lines, both | **grid dots** (cannot be told apart from the data by touch) |
| Pie | none | — | any grid or guide lines |
| Function | grid dots (the primer's advice), recessed grid, none | horizontal lines | — |

Recessed lines (embossed from the back) can be used only in back-dot mode, and there they are the default when `guide`
is left out (the app's chart dialog also lists them first as recommended). Bar charts get
horizontal lines at the ticks only (no vertical lines, which would be confused with the bar outlines); line, scatter and
function graphs get a grid of vertical and horizontal lines. They are recommended for every type (the primer's column:
recessed grids and grid dots read equally well; on a scatter plot the recessed lines can be told apart from the raised
data dots by touch).

In a function graph the axes cross at the origin (second outline, arrow heads on the positive ends); "x" goes right of
the end of the x axis, "y" above the y axis and "O" below left of the origin, each 22 dots from the lines measured by the
braille dots ("O" moves to lower right, upper left or upper right when the graph line is near). The graph line (first
graph line) clears the axis dots where it crosses them (a 1.7 mm clearing margin); grid dots stay 7 dots from the graph
line and 17 dots from braille.

```js
draw(barChart([['りんご', 12, 8], ['みかん', 7, 10], ['ぶどー', 5, 6]], { title: 'すきな くだもの', series: ['ひとくみ', 'ふたくみ'] }))
```

```js
const r = scatterChart([[120, 25], [125, 27], [130, 30], [140, 36]], { ticks: 4 })   // no grid (recommended)
draw(r)
```

#### Braille

| Function | Meaning |
|---|---|
| `braille(text, x, y, opts)` | Places kana, letters and digits as Japanese braille. `(x, y)` is the position of **dot 1** of the first cell; `\n` starts a new line |
| `brailleRaw(cells, x, y, opts)` | Places cells by dot numbers: `['135', '12', '']` (dots 1-3-5, …; empty is a blank), braille characters `'⠁⠃'`, or an array of 6-bit numbers |
| `brailleSize(text, opts)` | `{ cells, lines, width, height }` of the text as braille (cells, lines, mm) |
| `cellPos(cell, line)` | Position `[x, y]` (mm) of dot 1 of a cell on braille paper; cells count from 1 at the left, lines from 1 at the top (line 1 is the page line) |
| `CELL_W`, `LINE_H` | Width of one cell and height of one line (mm) |

Options: `dot` (dot size, default `'M'`), `size` (`'L'` = 1.3 ×, medium dots; `'2L'` = 1.7 ×, large dots: enlarged
braille; or a scale factor), `clear` (margin in mm in which other dots are removed), `checkSpacing: false` (titles,
legends: left out of the check of the distance between braille and lines).

- Write the text in **kana, already divided into words**. Digits and letters get their number and letter signs. Kanji
  are not converted.
- Transforms (`rotate`, `scale`) move braille but keep its size and direction.

```js
braille('えき', cellPos(3, 2))                       // cell 3, line 2
braille('いけ', 60, 174, { clear: 2 })                // position in mm; dots within 2 mm are removed
const w = brailleSize('こーえん').width
braille('こーえん', drawArea().cx - w / 2, 54)       // centred
brailleRaw(['1', '12', '14'], 20, 34)               // ⠁⠃⠉
```

#### Markers

| Function | Meaning |
|---|---|
| `marker(shape, x, y, opts)` | Places a marker; `(x, y)` is its centre |

Shapes (names in the array `MARKERS`): `'star'`, `'cross'`, `'square'`, `'diamond'`, `'circle'`, `'triangle'`, `'dot'`
(a single dot), `'spot'` (the first point mark of the Edel primer: a small circle of small dots, radius 8 dots, about
4 dots apart; its dots are always small). Options: `dot` (default `'L'`), `scale`, `clear` (margin in mm).

```js
marker('star', 100, 154)
marker('triangle', 50, 194, { dot: 'M', clear: 1.5 })
marker('spot', 80, 194)
```

#### Right-angle and angle marks

A corner `c` and points `p` and `q` on the two lines (they give the lines' directions; any distance from the corner
will do) put a mark inside the angle. The mark is drawn as a second outline (role `outline2`). Sizes are in dots, and
the expression options of [5.2](#52-expression-style) can be added.

| Function | Meaning |
|---|---|
| `rightAngle(c, p, q, opts)` | Right-angle mark. As in the Edel primer 『まねて覚える点図入門』, the corner of the L is `gap + length` dots from both lines; each leg is `length` dots long and stops `gap` dots short of the line, so its dots do not run into the line's dots. Options `length` (default 15), `gap` (default 5) |
| `angleMark(c, p, q, opts)` | Angle mark: an arc of `radius` dots around the corner, in the smaller angle, stopping `gap` dots short of both lines. Options `radius` (default 20), `gap` (default 5) |

```js
const A = [40, 194], B = [40, 134], C = [120, 134]
draw(polygon([A, B, C], { role: 'outline1' }))
draw(rightAngle(B, A, C))                  // the right angle at B
draw(angleMark(C, B, A, { radius: 28 }))   // the angle at C
```

#### Turtle graphics

`turtle(x, y, heading)` returns a "turtle". Moving it draws lines, and `shapes()` returns them as an array of shapes.
Without a position it starts at the centre of the drawing area, without a heading at 0 degrees (right). Methods can be
chained.

| Method | Meaning |
|---|---|
| `forward(distance)`, `back(distance)` | Move forward or back (drawing when the pen is down) |
| `left(angle)`, `right(angle)` | Turn left (counter-clockwise) or right |
| `heading(angle)`, `heading()` | Set the heading / return the current one |
| `penUp()`, `penDown()` | Lift the pen (move without drawing) / lower it |
| `moveTo(x, y)` | Go to a position without drawing |
| `lineTo(x, y)` | Draw a line to a position |
| `position()` | The current position `[x, y]` |
| `shapes(opts)` | The lines drawn so far (an array of shapes) |

```js
const t = turtle(40, 104)
for (let i = 0; i < 5; i++) t.forward(60).right(144)   // a star in one stroke
draw(t.shapes({ dot: 'S' }))
```

A longer example is [`examples/turtle.tzs`](../examples/turtle.tzs): recursion draws a Koch snowflake and a branching
tree, and the result is measured and centred on the page.

#### Raw data (shape)

| Function | Meaning |
|---|---|
| `shape(data)` | Turns the data of a tenzoo shape (tenzoo-format.en.md section 4) into a shape as it is; coordinates (`points`, `x`, `y` and so on) are script coordinates (origin bottom left, y up) |

Used to reproduce what the shape functions cannot express (freehand lines, dots read from Edel files, …). When a
figure is written as a script (`tenzoo fig.tenzoo -o fig.tzs`), shapes that no function writes take this form. `type`
and the fields each type needs (`points`, `x` and `y`, …) are checked.

```js
draw(shape({ type: 'freehand', closed: false, points: [[20, 214], [35, 224], [50, 212], [70, 219]], style: { dot: 'S', spacing: 1.5 } }))
draw(shape({ type: 'dots', points: [[10, 244, 'L'], [20, 244, 'M'], [30, 244, 'S']] }))
```

### 5.4 Transforming

All of these **return new shapes** and leave the originals unchanged. Given an array, a layer or a group, they
transform the whole and keep its structure.

| Function | Meaning |
|---|---|
| `translate([dx, dy], shapes)` | Move |
| `rotate(angle, shapes, center)` | Rotate (degrees, counter-clockwise). Without `center` `[x, y]`, about **the centre of all the shapes** |
| `scale(factor, shapes, center)` | Scale; the factor is a number or `[horizontal, vertical]`. Without `center`, about the centre of all the shapes. **Dot spacing does not change** |
| `roundCorners(shapes, radius)` | New shapes with the corners (turns of 10° or more) of polylines and polygons rounded to arcs of `radius` mm (the primer's chapter 8: rounding a glass tube's corners); short sides get a smaller radius; other shapes are unchanged; `opts.minTurn` sets the angle |
| `mirror('x' ｜ 'y', shapes, at)` | Mirror. `'x'` swaps left and right (about the vertical line x = at), `'y'` top and bottom. Without `at`, about the centre of all the shapes |
| `rotateCopies(angles, shapes, center, opts)` | An **array of copies** rotated by each angle (the original is not included). An angle is a number of degrees or a string such as `'25%'` (a share of a full turn). `{ clockwise: true }` turns clockwise (the default is counter-clockwise, like `rotate`). For the dividers of a pie chart, turn a line pointing to 12 o'clock clockwise by the running totals |
| `bounds(shapes)` | The bounding rectangle `{ x, y, w, h, minX, minY, maxX, maxY, cx, cy }` (`x, y` the bottom-left corner, `minY` the bottom edge), or `null` without shapes (more measuring functions in [5.5](#55-measuring-measure)) |

```js
const leaf = polygon([[0, 0], [10, -4], [20, 0], [10, 4]])
const flower = range(8).map(i => rotate(i * 45, translate([60, 154], leaf), [60, 154]))
draw(flower, translate([80, 0], scale(0.6, flower)))

const b = bounds(flower)
draw(rect(b.x - 3, b.y - 3, b.w + 6, b.h + 6, { dot: 'S' }))   // a frame around it

// a pie chart (40 %, 35 %, 25 %): the divider turned clockwise from 12 o'clock by 40 % and 75 %
const c = [100, 64]
const sep = line(c, [100, 94 - dotsToMm(5)], { role: 'outline2' })   // up to 5 dots short of the rim
draw(circle(c, 30, { role: 'outline1' }), sep, rotateCopies(['40%', '75%'], sep, c, { clockwise: true }))
```

Note: braille and markers only move (size and direction stay). A `table` cannot be rotated.

A longer example is [`examples/transform.tzs`](../examples/transform.tzs): a teaching sheet that moves, rotates (point
symmetry), mirrors (line symmetry) and enlarges one shape next to the original, and a kaleidoscope pattern made by
repeated mirroring and rotation.

### 5.5 Measuring (measure)

Functions that measure shapes, with the same names and ideas as JSCAD's `measurements` (`measureArea`,
`measureBoundingBox`, …), in two dimensions. Each takes one shape, an array of shapes, a layer or a group and
**measures the whole** (like JSCAD's `measureAggregate…`). To measure one by one, write `shapes.map(measureArea)`.
Lengths are in mm and areas in mm².

| Function | Returns |
|---|---|
| `measureBoundingBox(shapes)` | The bounding rectangle `[[minX, minY], [maxX, maxY]]`, or `null` without shapes |
| `measureDimensions(shapes)` | Width and height `[w, h]`; `[0, 0]` without shapes |
| `measureCenter(shapes)` | The centre of the bounding rectangle `[x, y]` |
| `measureCenterOfMass(shapes)` | The centre of mass `[x, y]`, weighted by **area** when there are closed shapes, otherwise by **line length**, otherwise by **dot positions** |
| `measureArea(shapes)` | Total area of the closed shapes; lines, dots, braille and markers count 0 |
| `measureLength(shapes)` | Total length of the lines; the perimeter for closed shapes; dots, braille and markers count 0 |
| `measureBoundingCircle(shapes)` | **The smallest circle** containing everything, `{ center: [x, y], radius }` (JSCAD's `measureBoundingSphere`) |
| `measureDots(shapes, opts)` | **The dots that will be printed**, `{ count, S, M, L, aux, front, back, dots }` (see below) |

- Rectangles, circles, ellipses and arcs (`arc`) are computed exactly (the perimeter of an ellipse with Ramanujan's
  approximation). Curves, `arcOf`, function graphs and the like are measured along their outline polylines (usually
  less than 0.1 % off). Rotated shapes are measured as they are.
- Braille, markers and dots count in the bounding rectangle, centre, bounding circle and centre of mass (by dot
  position); their area and length are 0.
- `measureDots` turns the shapes into dots exactly as printing and export do: snapped to the grid of the output device
  (`profile`), close dots merged (`minDistance`), and dots inside the margins of braille and markers (`clear`) removed.
  `count` is the number of dots to emboss, `S`, `M`, `L` the counts per size, `aux` the auxiliary dots (not printed),
  `front` and `back` the dots on each side (back-side layers), and `dots` the list `[{ x, y, size, side }]`. opts:
  `merge: false` keeps close dots, `snap: false` does not snap to the grid.

```js
const room = rect(20, 174, 80, 50, { fill: 'grid' })
print('area', measureArea(room), 'mm², perimeter', measureLength(room), 'mm')   // 4000 mm², 260 mm

const parts = [circle(60, 104, 20), rect(100, 94, 40, 20)]
const [w, h] = measureDimensions(parts)
const c = measureCenterOfMass(parts)                       // weighted by area
draw(parts, marker('cross', c[0], c[1]))

const bc = measureBoundingCircle(parts)                    // a slightly larger circle around everything
draw(circle(bc.center, bc.radius + 4, { dot: 'S', line: 'dash3' }))

const d = measureDots(parts)
print('dots', d.count, '(large', d.L, 'medium', d.M, 'small', d.S, ')')
assert(d.count < 2000, 'too many dots')

// one by one
const areas = parts.map(measureArea)
print(areas.map(a => a.toFixed(1)).join(', '))
```

A longer example is [`examples/measure.tzs`](../examples/measure.tzs) (an area comparison): it measures widths and
centres to lay out shapes, shrinks them when they would not fit, writes each area in braille, marks the centres of
mass, frames everything and checks the number of dots.

### 5.6 Organising and drawing

| Function | Meaning |
|---|---|
| `draw(...shapes)` | Adds shapes to the figure; returns what it was given (so it can be assigned) |
| `layer(name, shapes, opts)` | A **layer**; the same name on the same page (`page`, 1 if left out) and side (`side`, the front if left out) gives one layer. opts: `side: 'back'` (the back; only in back-dot mode, `duplex()`), `visible: false`, `locked: true`, `color`, `page` (page number in a multi-page `.edl`, from 1), `clip` (the area dots are placed in, `{ x, y, w, h }` or `[x, y, w, h]` with `x, y` the bottom-left corner; used to split a figure over two sheets) |
| `group(name, shapes, opts)` | A **group** (selected, moved, hidden and restyled as one unit); options below |
| `styleGroup(name, target, match, opts)` | An **expression group**: every shape whose expression equals `match`, including shapes drawn later. Calling it adds the group. opts: `hidden: true` hides it |

Shapes outside any layer go to "レイヤ 1". Layers are stacked bottom-up in the order they first appear.

**Passing the same shape (the same variable) more than once adds it to the figure only once** (where it first
appears). So a group can be given shapes already put in a layer; they just become members of the group. Groups that
span several layers are written this way.

```js
function main () {
  const roads = [line(10, 204, 150, 204), line(60, 204, 60, 54)]
  const rail = line(10, 134, 150, 134, { line: 'dash2' })
  return [
    layer('roads', roads),
    layer('railway', rail),
    group('transport', [roads, rail])   // no new shapes; a group spanning two layers
  ]
}
```

A `page` on layers makes several pages when writing (the layers' `page` in a dots-only `.tenzoo`, or for `.edl`, as Edel keeps figures,
a `.sebk` of figures `Zu_1.edl`, ...); each page gets all of its layers (hidden ones too). A figure read from a multi-page
`.edlx` (read only) or a `.sebk` with several figures has page numbers on its layers.

Options of `group`:

| Field | Meaning |
|---|---|
| `kind` | `'set'` scattered (spread over the figure, like roads; default) or `'region'` (gathered in one area, like a pond) |
| `area` | The area of a region: an outline shape (the very shape you put in `shapes`) or a list of points; without it the bounding rectangle. Giving it makes the group a `'region'` |
| `auto` | `true`: shapes inside the area belong to the group automatically |
| `hidden` | `true`: hidden (left out of display and export) |
| `chart` | The input of a chart (set by `barChart` and the others; used by "Edit chart" in the app) |

Targets and keys of `styleGroup`: `'fill'` (`pattern`, `dot`, `spacing`), `'stroke'` (`role`, `dot`, `line`, `spacing`),
`'marker'` (`shape`, `dot`), `'braille'` (`dot`). Members are the shapes equal in every key given. Groups are specified
in tenzoo-format.en.md 3.7.

```js
duplex() // use a back layer (back-dot mode)
function main () {
  const roads = [line(10, 204, 150, 204), line(60, 204, 60, 54)]
  const edge = fill(ellipse(110, 144, 30, 20), 'wave')
  styleGroup('wave fills', 'fill', { pattern: 'wave' })
  return [
    layer('map', [
      group('roads', roads),
      group('pond', [edge, marker('cross', 110, 144)], { area: edge, auto: true })
    ]),
    layer('text', braille('いけ', 100, 114)),
    layer('back', line(10, 34, 150, 34), { side: 'back' })
  ]
}
```

### 5.7 Helpers for calculation

Besides `Math`:

| Function / constant | Meaning |
|---|---|
| `polar(r, angle, center = [0, 0])` | The point `[x, y]` at distance r from the centre in the direction `angle` (degrees, 0 = right, counter-clockwise) |
| `range(n)`, `range(a, b)`, `range(a, b, step)` | An array of numbers: `range(4)` is `[0, 1, 2, 3]`, `range(2, 5)` is `[2, 3, 4]`, `range(0, 1, 0.25)` is `[0, 0.25, 0.5, 0.75]` |
| `lerp(a, b, t)` | The value between a and b at t (0–1); numbers or `[x, y]` |
| `dist(p, q)` | Distance between two points |
| `rad(degrees)` | Degrees to radians; `rad(180)` is π |
| `deg(radians)` | Radians to degrees; `deg(PI / 2)` is 90 |
| `degToRad(degrees)`, `radToDeg(radians)` | The same as `rad` and `deg` (aliases with self-explaining names) |
| `sind(d)`, `cosd(d)`, `tand(d)` | Trigonometric functions in degrees |
| `random(seed)` | Returns a random function fixed by the seed: `const r = random(7); r()` gives 0 ≤ value < 1. **The same seed always gives the same sequence** (`Math.random()` differs every run) |
| `inch(v)` | Inches to mm |
| `edel(ux, uy)` | Edel units (dots, counted right and down from the top left of the paper) to mm `[x, y]` in script coordinates; `EDEL_X` and `EDEL_Y` are the length of one unit (0.3454 and about 0.3356 mm) |
| `mmToEdel(x, y)` | A point in mm to Edel units `[ux, uy]` (the inverse of `edel`; not rounded) |
| `dotsToMm(dots)`, `mmToDots(mm)` | Convert lengths and spacings between dots and mm (one dot is 0.3454 mm; the same value is used for vertical lines). `dotsToMm(22)` is about 7.6 |
| `PI` | π |
| `PATTERNS`, `MARKERS`, `ROLES` | Arrays of the pattern, marker and line-role names |

```js
const c = [80, 154]
const pts = range(12).map(i => polar(40, i * 30, c))     // 12 points on a circle
draw(polygon(pts), pts.map(p => line(c, lerp(c, p, 0.8))))

const r = random(3)
draw(range(30).map(() => dot(20 + r() * 120, 174 + r() * 60, 'S')))   // the same scatter every time
```

### 5.8 Checking

| Function | Meaning |
|---|---|
| `print(...values)` | Prints values (in the app with the result of the run, on the command line to standard error). `console.log` does the same |
| `assert(condition, message)` | Stops with an error unless the condition holds |

```js
const shapes = [circle(60, 194, 30), rect(20, 114, 100, 40)]
const b = bounds(shapes)
print('size', b.w, b.h)
assert(b.maxX <= drawArea().w, 'too far right')
```

---

## 6. Parameters

Parameters defined by `getParameterDefinitions` become **input fields in the app** and are set with **`-p name=value`
on the command line**. `main` receives the values as an object. The form is the same as in JSCAD.

```js
function getParameterDefinitions () {
  return [
    { name: 'n', type: 'int', initial: 6, min: 3, max: 12, caption: 'corners' },
    { name: 'size', type: 'float', initial: 30, min: 5, max: 80, step: 0.5, caption: 'size (mm)' },
    { name: 'filled', type: 'checkbox', checked: true, caption: 'fill' },
    { name: 'pattern', type: 'choice', values: ['grid', 'hlines', 'wave'], captions: ['dot grid', 'lines', 'waves'], initial: 'grid', caption: 'pattern' },
    { name: 'label', type: 'text', initial: 'ろっかく', caption: 'braille label' }
  ]
}

function main (p) {
  const s = regularPolygon(drawArea().cx, 144, p.size, p.n, { fill: p.filled ? p.pattern : null })
  return [s, braille(p.label, cellPos(3, 2))]
}
```

| `type` | Value | Fields |
|---|---|---|
| `'int'` | integer | `initial`, `min`, `max`, `step` |
| `'float'`, `'number'`, `'slider'` | number | `initial`, `min`, `max`, `step` |
| `'checkbox'` | `true` / `false` | `checked` (or `initial`) |
| `'choice'` | one of `values` | `values` (array), `captions` (names shown), `initial` |
| `'text'` | string | `initial` |
| `'group'` | (no value) | `caption` (a heading between the fields) |

Every type has `name` (required; the key used in `main`) and `caption` (the text shown). Without `type` it is taken
from `initial` (a number gives `float`). A value outside the range is clamped to `min` / `max`; one that is not a number
falls back to the initial value. The values used are saved with the figure.

---

## 7. Errors and limits

On an error no figure is made; the **reason and the line of the script** are reported (in Japanese).

| Kind | Example |
|---|---|
| Syntax error | `3 行目：書き方の誤り（構文エラー）：Unexpected token ';'`, `括弧が閉じていません（最後に「}」が足りません）` (an unclosed bracket) |
| Wrong use of a function | `5 行目：circle：半径は 0 より大きい数にしてください（-2）` (radius must be positive), `line：座標は数で指定してください（undefined）` |
| Run-time error | `8 行目：実行中の誤り：ReferenceError：foo is not defined` |
| Wrong output | `図形ではないものが出力されました（1）。…` (something that is not a shape was returned) |

The line is given when it is known (some browsers do not report the line of a syntax error).

Limits:

| Item | Limit |
|---|---|
| Shapes in a figure | 20,000 |
| Points (vertices) of one shape | 50,000 |
| Output of `print` | 500 lines |
| Running time (app) | 10 seconds, then the run is stopped (endless loops and the like) |

The command line stops a script after 60 seconds.

---

## 8. Safety

A script is a program, so tenzoo runs it as follows.

- In the app it runs in a **worker**, separate from the page. It cannot reach the screen (DOM) or the page's data. Only
  the script text and the parameters go in, and only the figure data comes out.
- Before it runs, **network** facilities (`fetch`, `XMLHttpRequest`, `WebSocket`, …) and **storage** (IndexedDB,
  caches, …) are removed.
- The worker inherits the page's CSP (`script-src 'self'` in `index.html`), so `import()` cannot load files from other
  sites (and so cannot report to the outside) either.
- A run that does not finish in 10 seconds is stopped.

On the command line (Node.js):

- Each script runs in a **separate process with narrowed permissions** (Node.js's permission model, `--permission`).
  It may only read tenzoo's own files: no file writes, no starting other programs, no workers, no add-ons. The
  converted files are written by the original process.
- Inside that process, `process`, `fetch`, `Buffer` and the like are hidden from the script, and `import()` cannot load
  modules (Node.js 22.15 or later; even where the permission model does not stop the network, network modules cannot
  be loaded).
- A run that does not finish in 60 seconds is stopped.

This guards against accidents and mischief; it is not a guarantee of complete isolation. **Read a script of unknown
origin before running it.**

---

## 9. Relation to the saved formats

tenzoo now has three formats of its own.

| Format | Content | Good for |
|---|---|---|
| **Script (`.tzs`)** | The program that makes the figure (JavaScript text) | Writing by hand: figures with repetition or calculation, figures that change with parameters, version control (readable diffs) |
| Finished data (`.tenzoo`) | Shapes (JSON) | Distributing and archiving; opens without running a program |
| Project (`.tenzooproj`) | Shapes + change history + editing state | Continuing work |

A figure made by running a script carries the script in a `script` member (saved in `.tenzoo` and `.tenzooproj`), so
the script dialog can continue from it after reopening.

```json
"script": {
  "language": "tenzoo-script-2",
  "source": "paper('B5')\nfunction main () { ... }",
  "params": { "n": 6 }
}
```

`language` is the version of this specification. Adding functions does not change it; it is raised when a change makes
the same script give a different result. `tenzoo-script-2` changed script coordinates to an origin at the bottom left
of the paper with y up (`tenzoo-script-1` had the top left with y down). The app tells you when you open a figure that
holds a script of the earlier version; to make a current script from the shape data, use
`node bin/tenzoo.mjs figure.tenzoo -o figure.tzs`.

The shape data (the stored form) keeps the origin at the top left of the paper with y down. Script shapes are flipped
into the stored form when the figure is made (y → paper height − y; rectangles and tables y → height − y − their
height; rotation angles change sign) and back again when a script is made from a figure. Data given to `shape()` and
the measuring functions such as `bounds` use script coordinates.

The shape data is specified in tenzoo-format.en.md.

---

## 10. Differences from JSCAD

| | JSCAD | tenzoo script |
|---|---|---|
| Subject | 3D solids | 2D tactile graphics |
| Units, coordinates | any unit, y up | mm, origin at the bottom left of the paper, y up (the same orientation as JSCAD) |
| Getting the functions | taken from `require('@jscad/modeling')` | available without writing anything (`require` and `import` cannot be used) |
| `main`, `getParameterDefinitions` | the same | the same (`module.exports = { main }` works too); `main` may be omitted and `draw()` used alone |
| Shapes | special data | plain objects (the shapes of tenzoo-format.en.md themselves) |
| Argument order | `translate([x, y, z], shape)`, options first | `translate([dx, dy], shape)`, expression options **last** |
| Centre of rotation | the origin | the centre of the shapes when omitted |
| Measuring | `measureArea(a, b)` returns one value per geometry; `measureAggregate…` for the whole | `measureArea([a, b])` measures the whole; per shape `[a, b].map(measureArea)`. `measureBoundingCircle` instead of `measureBoundingSphere`; no volume or `measureEpsilon`; `measureDots` counts the dots to print |

---

## 11. Quick index

| Group | Functions |
|---|---|
| Settings | `paper` `title` `profile` `minDistance` `cellLayout` `pageWidth` `pageHeight` `drawArea` |
| Expression | `style` `resetStyle` `restyle` `fill` |
| Dots and lines | `dot` `dots` `line` `polyline` `polygon` `curve` `arc` `arcOf` |
| Fillable shapes | `rect` `circle` `ellipse` `regularPolygon` `star` `table` |
| Graphs | `plot` `axes` `barChart` `lineChart` `scatterChart` `pieChart` `functionChart` `gridDots` |
| Braille, markers | `braille` `brailleRaw` `brailleSize` `cellPos` `marker` `rightAngle` `angleMark` |
| Turtle | `turtle` → `forward` `back` `left` `right` `heading` `penUp` `penDown` `moveTo` `lineTo` `position` `shapes` |
| Transforms | `translate` `rotate` `rotateCopies` `scale` `mirror` `roundCorners` `bounds` |
| Measuring | `measureBoundingBox` `measureDimensions` `measureCenter` `measureCenterOfMass` `measureArea` `measureLength` `measureBoundingCircle` `measureDots` |
| Organising | `draw` `layer` `group` `styleGroup` |
| Raw data | `shape` |
| Calculation | `polar` `range` `lerp` `dist` `rad` `deg` `degToRad` `radToDeg` `sind` `cosd` `tand` `random` `inch` `edel` `mmToEdel` `dotsToMm` `mmToDots` |
| Checking | `print` `console.log` `assert` |
| Constants | `PI` `CELL_W` `LINE_H` `EDEL_X` `EDEL_Y` `PATTERNS` `MARKERS` `ROLES` |
| Defined by you | `main(params)` `getParameterDefinitions()` |

Examples are in [`examples/`](../examples/): `hello.tzs` (a first figure), `pattern.tzs` (loops and parameters),
`graph.tzs` (function graphs), `map.tzs` (a tactile map with layers, groups, fills and markers) and `measure.tzs` (an
area comparison that lays out, aligns, shrinks and frames shapes with the `measure*` functions), `turtle.tzs` (turtle
graphics with recursion: a snowflake, a tree, a spiral, a star), `transform.tzs` (transforms: a sheet comparing
moving, rotating, mirroring and scaling, and a kaleidoscope pattern), `roles.tzs` (a sampler of the line roles
`role`: a horizontal line, a diagonal line and a circle for each role), `angles.tzs` (right-angle and angle marks,
and a pie chart whose dividers are turned with `rotateCopies`; braille is 22 dots away from the lines) and `chart.tzs`
(`barChart`, `lineChart`, `scatterChart`, `pieChart`; a parameter changes the grid to show when warnings appear) and
`xmas-tree.tzs` (a Christmas tree: the tiered tree traced as one outline, the star and trunk as areas, the ornaments
as large dots, a garland as an auxiliary line and a legend; comments explain how it is made easy to read by
touch, such as keeping dots of different shapes apart and making areas larger than 13 mm square; the number of tiers
and so on are parameters) and
`csv-chart.tzs` (a chart from a CSV table: splitting into rows and cells, turning cells into numbers and passing them to
`barChart` or `lineChart`, with each step explained; see [Making a tactile chart from a CSV table](tenzoo-csv-chart.en.md)) and
`landscape.tzs` (braille paper laid sideways: a number line of the hours of a day). Each is also
provided converted to `.tenzoo` (finished data), made with `node bin/tenzoo.mjs examples/*.tzs -t tenzoo`
(parameters at their initial values).
