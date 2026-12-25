# tenzoo script (.tzs) function reference

[日本語](tenzoo-script-reference.md)

Every function and constant of tenzoo scripts, one by one. The language, the program shape (`main`, `draw`),
coordinates and units, parameters (`getParameterDefinitions`), errors and safety are in the specification
[tenzoo-script.en.md](tenzoo-script.en.md).

* Units are mm. **The origin is the bottom left of the paper**; **x grows to the right and y upwards** (like an ordinary
  graph: the top, far side of the paper is +y). Angles are in degrees, 0 to the right, **counterclockwise** (as seen on paper).
* The `x, y` of rectangles, tables, chart boxes and the like is the **bottom-left corner**. Only braille is placed by dot 1
  of its first cell (the top-left dot); the cells run right and the lines down from there.
* Coordinates may be given as numbers (`line(10, 20, 80, 20)`) or as `[x, y]` (`line([10, 20], [80, 20])`).
* A last argument `{ … }` is options. Styling (dot size, spacing, role and so on) is in "[Style options](#style-options)".
* Shape functions only **return** shapes. Return them from `main` or pass them to `draw()` to put them in the figure.
* In the forms below, `?` marks what may be left out and `…` what may be repeated.
* In the app, "関数リファレンス" (function reference) in the script dialog opens this reference with a search box.

## Contents

| Group | Functions |
|---|---|
| [Document settings](#document-settings) | [`paper`](#paper) [`duplex`](#duplex) [`title`](#title) [`profile`](#profile) [`minDistance`](#mindistance) [`cellLayout`](#celllayout) [`pageWidth`](#pagewidth) [`pageHeight`](#pageheight) [`drawArea`](#drawarea) [`readingArrow`](#readingarrow) |
| [Style](#style) | [`style`](#style-1) [`resetStyle`](#resetstyle) [`restyle`](#restyle) [`fill`](#fill) |
| [Dots and lines](#dots-and-lines) | [`dot`](#dot) [`dots`](#dots) [`line`](#line) [`polyline`](#polyline) [`polygon`](#polygon) [`curve`](#curve) [`arc`](#arc) [`arcOf`](#arcof) |
| [Shapes](#shapes) | [`rect`](#rect) [`circle`](#circle) [`ellipse`](#ellipse) [`regularPolygon`](#regularpolygon) [`star`](#star) [`table`](#table) |
| [Braille](#braille) | [`braille`](#braille-1) [`brailleRaw`](#brailleraw) [`brailleSize`](#braillesize) [`cellPos`](#cellpos) |
| [Symbols and marks](#symbols-and-marks) | [`marker`](#marker) [`rightAngle`](#rightangle) [`angleMark`](#anglemark) |
| [Axes and charts](#axes-and-charts) | [`axes`](#axes) [`plot`](#plot) [`functionChart`](#functionchart) [`barChart`](#barchart) [`lineChart`](#linechart) [`scatterChart`](#scatterchart) [`pieChart`](#piechart) [`gridDots`](#griddots) |
| [Turtle](#turtle) | [`turtle`](#turtle-1) |
| [Raw data](#raw-data) | [`shape`](#shape) |
| [Transforms](#transforms) | [`translate`](#translate) [`rotate`](#rotate) [`scale`](#scale) [`mirror`](#mirror) [`rotateCopies`](#rotatecopies) [`roundCorners`](#roundcorners) |
| [Measuring](#measuring) | [`bounds`](#bounds) [`measureBoundingBox`](#measureboundingbox) [`measureDimensions`](#measuredimensions) [`measureCenter`](#measurecenter) [`measureCenterOfMass`](#measurecenterofmass) [`measureArea`](#measurearea) [`measureLength`](#measurelength) [`measureBoundingCircle`](#measureboundingcircle) [`measureDots`](#measuredots) |
| [Grouping and output](#grouping-and-output) | [`draw`](#draw) [`layer`](#layer) [`group`](#group) [`styleGroup`](#stylegroup) |
| [Calculation](#calculation) | [`polar`](#polar) [`range`](#range) [`lerp`](#lerp) [`dist`](#dist) [`rad`](#rad) [`deg`](#deg) [`degToRad`](#degtorad) [`radToDeg`](#radtodeg) [`sind`](#sind) [`cosd`](#cosd) [`tand`](#tand) [`random`](#random) [`inch`](#inch) [`edel`](#edel) [`mmToEdel`](#mmtoedel) [`dotsToMm`](#dotstomm) [`mmToDots`](#mmtodots) |
| [Checking](#checking) | [`print`](#print) [`assert`](#assert) |
| [Constants](#constants) | [`PI`](#pi) [`CELL_W`](#cell_w) [`LINE_H`](#line_h) [`EDEL_X`](#edel_x) [`EDEL_Y`](#edel_y) [`PATTERNS`](#patterns) [`MARKERS`](#markers) [`ROLES`](#roles) |

## Basics: coordinates, angles and units

![Coordinate system: the origin is the bottom left of the paper, x grows to the right and y upward. On B5 the drawing area runs from y ≈ 24.8 mm to 254 mm. The x, y of a rectangle is its bottom-left corner; the x, y of braille is dot 1 of the first cell. Angles: 0 degrees points right, counter-clockwise is positive](images/script-coordinates.en.svg)

* **Coordinate system**: the origin `(0, 0)` is the bottom left of the paper, x grows to the right and y upward (mm).
  The B5 drawing area runs from y ≈ 24.8 to 254 mm (`drawArea()`); nothing can be embossed in the bottom 25 mm or so.
* **Anchors**: the `x, y` of `rect`, `table`, chart `box`, `gridDots` and layer `clip` is the **bottom-left corner**;
  of `circle`, `ellipse`, `regularPolygon`, `star`, `arcOf` and `marker` the **centre**; of `braille` and `brailleRaw`
  **dot 1** of the first cell (the top-left dot; braille runs right and down). `cellPos` counts lines from the top.
* **Angles**: degrees; 0 to the right (3 o'clock), 90 up (12 o'clock), **counter-clockwise positive**
  (`polar(10, 90)` is `[0, 10]`, `rotate(90, …)` turns left, `rotate(-30, …)` turns 30 degrees clockwise).
* In detail: [4. Coordinates and units](tenzoo-script.en.md#4-coordinates-and-units) of the specification.

| Quantity | Unit and direction | Conversion |
|---|---|---|
| Lengths and coordinates | **mm**; the origin is the **bottom left of the paper**, x grows to the right and **y upwards** | Dots (line lengths and spacing; 1 dot = 0.3454 mm): [`dotsToMm`](#dotstomm), [`mmToDots`](#mmtodots). Edel position units (0.3454 mm across, about 0.3356 mm down): [`edel`](#edel), [`mmToEdel`](#mmtoedel) |
| Angles | **Degrees**; 0 to the right, **positive counterclockwise as seen on paper** | Radians: [`degToRad`](#degtorad), [`radToDeg`](#radtodeg) (short names [`rad`](#rad), [`deg`](#deg)) |

Counterclockwise-positive are `polar`, `arcOf`, `rotate`, `rotateCopies`, `left` of `turtle`, the `rotate` option of
shapes (`rect`, `ellipse`, `regularPolygon`, `star`), the `angle` of fills, `sind`, `cosd` and `tand`. Clockwise are
`right` of `turtle`, `rotateCopies` with `clockwise: true` and pie charts (divided from 12 o'clock clockwise, the
primer's rule). JavaScript's `Math.sin`, `Math.cos`, `Math.atan2` and so on, and the x given to the function of `plot`,
stay in radians. Only the sizes of `rightAngle` and `angleMark` (`length`, `gap`, `radius`) are in dots, so that the
primer's figures can be written as they are.

## Style options

Keys that line and shape functions take in a last `{ … }`; `style()` changes the default.

| Key | Value | Meaning |
|---|---|---|
| `role` | a name in `ROLES` | **Line role** (the table of the primer 『まねて覚える点図入門』), setting dot size and spacing together: `'outline1'` (first outline: medium dots, 6 dots apart), `'outline2'` (second outline: small, 5), `'arrowStrong'` (strong arrow: large, 7), `'aux'` (guide line: small, 10), `'hidden'` (hidden outline: medium, 11), `'graph3'` (third graph line: large, 12), `'double1'`, `'double2'` (double lines). `null` removes the role |
| `dot` | `'S'` `'M'` `'L'` `'A'` | Dot size (small, medium, large, guide dot). Guide dots appear on screen only and are not embossed. `'small'`, `'中'`, `1`–`3` also work |
| `spacing` | mm | Dot spacing (horizontal and vertical lines) |
| `spacingDiagonal`, `spacingCurve` | mm | Spacing on diagonal lines and curves |
| `tighten` | boolean | `false` stops a role's closer spacing on diagonals and curves |
| `line` | `'solid'` `'dash2'` `'dash3'` `'dash4'` `'dashed'` `'dotted'` `'double'` | Line type |
| `width` | mm | Gap between the two lines of a double line |
| `lineWidth` | mm | Line width (swell paper only; see Swell-paper drawing mode). Without it, from the dot size (small 0.6, medium 1, large 1.5) |
| `height` | mm | Line height above the top of the base (thermoform masters only; see Thermoform master drawing mode). 1 when omitted |
| `arrow` | `'none'` `'end'` `'start'` `'both'` (`true` is `'end'`) | Arrow heads |
| `arrowHead` | `'narrow'` `'wide'` `'solid'` | Arrowhead shape. `'narrow'` (default) puts the barbs at 28° to the line, `'wide'` at 45° (a right-angled point), and `'solid'` fills a 45° triangle with dots and makes it 1.5 times larger. `'slim'` fills a long triangle with a 40° point (BANA's guideline) |
| `stroke` | boolean | `false`: no outline (area only) |
| `fill` | below | The area inside a closed shape |
| `clear` | mm | Removes other shapes' dots within this distance around this shape (to keep braille and symbols readable) |

`fill` is a pattern name (`'grid'` and so on; `PATTERNS`), an area role name (below), `true` (the default area) or an
object with these keys:

| Key | Meaning |
|---|---|
| `role` | **Area role**: `'region1'` (first area symbol: dense small dots), `'region2'` (second: random), `'region3'` (third: V-shaped staggered), `'water'` (water: horizontal pairs, staggered), `'backDots'` (back large-dot area; back-dot mode only) |
| `pattern` | Pattern (`PATTERNS`: `grid`, `hex` staggered, `dense`, `solid` (a filled black area on swell paper), `hlines`, `vlines`, `diag`, `diag2`, `cross`, `xcross`, `wave`, `zigzag`, `dashed`, `brick`, `checker`, `circles`, `radial`, `vchidori` V-shaped staggered, `hchidori` horizontal pairs, `random` sand) |
| `spacing` | Pattern spacing (mm) |
| `pitch` | Dot spacing within the lines of a line pattern (mm) |
| `angle` | Pattern angle (degrees, counterclockwise; 0 gives horizontal lines) |
| `dot` | Dot size of the area |
| `inset` | Margin between the outline and the area (mm) |
| `height` | Area height (mm, thermoform masters only). 0.5 when omitted |

## Document settings

### paper

Sets the paper; write it at the start of the script. The default is B5 braille paper.

```
paper(name, opts?)
paper(width, height)
paper({ width, height })
```

| Argument | Meaning |
|---|---|
| name | `'B5'`, `'A4'` (braille paper: Edel's and the ESA721's B5 and A4), `'INK-B5'`, `'INK-B5L'`, `'INK-A4'`, `'INK-A4L'`, `'INK-A3'` (print paper), `'SWELL-B5'`, `'SWELL-B4'`, `'SWELL-A4'`, `'SWELL-A3'` (swell paper: turns on the swell-paper drawing mode, which draws shapes as black lines and areas instead of dots, and sets the profile to `'swell'`), `'THERMO-DT2'` (thermoform master: by default the 280×200mm forming area of the Vaquform DT2 vacuum former, smaller with `opts.width` and `opts.height`, orientation fixed; turns on the thermoform master drawing mode, which makes shapes into lines, areas and dots with height and exports STL for a 3D printer, and sets the profile to `'thermo'`), `'PRINT-3D'` (3D-printed tactile graphic: drawn with heights and exported as STL like the master, but touched as printed, so no air holes and no vacuum-forming checks; by default 300×300mm, smaller with `opts.width` and `opts.height`, orientation fixed; profile `'thermo'`) |
| width, height | A size in mm |
| `opts.orientation` | `'landscape'`: braille or swell paper laid sideways (`'portrait'` upright) |
| `opts.topTo` | Turns the top of a landscape figure to the paper's `'left'` (default) or `'right'` (the embosser feeds paper upright, so the figure is turned on output) |
| `opts.duplex` | `true`: back-dot mode ([`duplex`](#duplex)) |
| `opts.width`, `opts.height` | `'THERMO-DT2'` and `'PRINT-3D'` only: width (20–280) and height (20–200) of the master, or width and height (20–400) of a 3D-printed tactile graphic, in mm, sized to fit the 3D printer's build plate. An omitted one is the largest value for the master and 300 for a 3D-printed tactile graphic |

Returns: nothing

```js
paper('B5', { orientation: 'landscape' })
const a = drawArea()
draw(rect(a.x, a.y, a.w, a.h, { dot: 'S' }))
```

```js
paper('THERMO-DT2', { width: 200, height: 150 }) // a master for a printer with a 200×150mm build plate
paper('PRINT-3D', { width: 220, height: 220 })   // a 3D-printed tactile graphic touched as printed (no air holes)
```

See also: [`drawArea`](#drawarea), [`duplex`](#duplex), [`profile`](#profile)

### duplex

Turns on back-dot mode (duplex printing). Only in this mode can back layers (`layer(…, { side: 'back' })`), the recessed
grid of charts (`guide: 'back'`) and the area role `'backDots'` be used. On the ESA721 the fronts are embossed, the
sheets turned over left to right and put in again, and the backs embossed (`.esa` becomes a front `-front` and a back
`-back`). Back dots are felt as dimples from the front: good for guide lines (recessed grids) and large-dot areas;
braille and fine shapes belong on the front.

```
duplex(on?)
```

| Argument | Meaning |
|---|---|
| on | `true` (default) turns the mode on, `false` off |

Returns: nothing

```js
duplex()
draw(line(20, 214, 140, 214, { role: 'outline1' }))
draw(layer('back', line(20, 194, 140, 194, { role: 'outline1' }), { side: 'back' }))
```

See also: [`paper`](#paper), [`layer`](#layer), [`fill`](#fill)

### title

Sets the figure's title (used for file names); it is not embossed.

```
title(text)
```

Returns: nothing

```js
title('triangle')
draw(polygon([[40, 214], [120, 214], [80, 154]]))
```

### profile

Sets the default output device (dot grid and merge distance).

```
profile(name)
```

| Argument | Meaning |
|---|---|
| name | `'esa721'` (default; the ESA721 grid), `'generic25'` (embossers on a 2.5 mm grid), `'dpi20'`, `'swell'` (swell paper), `'free'` (no grid) |

Returns: nothing

```js
profile('swell')
draw(circle(80, 174, 30))
```

### minDistance

Sets the distance below which dots are merged into one.

```
minDistance(mm)
```

| Argument | Meaning |
|---|---|
| mm | Distance; `0` does not merge; `null` uses the device's default |

Returns: nothing

```js
minDistance(1.5)
draw(dots([[20, 234], [20.5, 234]]))   // merged into one dot
```

### cellLayout

Sets the braille cell positions (line spacing). `cellPos`, `drawArea().rows` and braille line spacing follow it.

```
cellLayout(kind)
```

| Argument | Meaning |
|---|---|
| kind | `'single'` (single-sided: 31 dots per line, default) or `'double'` (double-sided: 39 dots per line) |

Returns: nothing

```js
cellLayout('double')
draw(braille('1ぎょーめ\n2ぎょーめ', cellPos(1, 1)))
```

See also: [`cellPos`](#cellpos)

### pageWidth

Returns the paper width (mm).

```
pageWidth()
```

Returns: number

### pageHeight

Returns the paper height (mm).

```
pageHeight()
```

Returns: number

```js
print(pageWidth(), pageHeight())   // B5: 203.2 254
```

### drawArea

Returns the printable area: the ESA721 drawing area on braille paper, the whole sheet otherwise.

```
drawArea()
```

Returns: `{ x, y, w, h, cx, cy, cols, rows }` (mm; `x`, `y` the bottom-left corner of the area; `cx`, `cy` the centre;
`cols`, `rows` braille cells and lines). On upright B5 braille paper `x` is 0, `y` about 24.8 (nothing can be embossed
in the bottom 25 mm or so) and the top `y + h` is 254

```js
const a = drawArea()
draw(circle(a.cx, a.cy, 40))
print(a.cols, 'cells', a.rows, 'lines')
```

See also: [`cellPos`](#cellpos), [`paper`](#paper)

### readingArrow

Makes a reading-direction arrow (from Polly Edman's "Tactile Graphics"). On a figure whose orientation is easy to
mistake, such as a landscape sheet, it sits in the upper right corner of the figure in reading position and points
toward the reader (down). It is always the same shape (a 12 mm line of large dots with a solid head) at the same
distance from the upper right corner of the embossing area (3 mm from the top; from the right, half the head's width
plus 3 mm), so the reader finds it in the same place on every figure.

```
readingArrow()
```

Returns a shape (a line with `tag: 'readingArrow'`), the same as "Place the reading-direction arrow" on the app's
Paper tab

```js
paper('B5', { orientation: 'landscape' })
draw(readingArrow())
```

See also: [`paper`](#paper), [`drawArea`](#drawarea)

## Style

### style

Changes the default style of shapes made from now on.

```
style(opts)
```

| Argument | Meaning |
|---|---|
| opts | [Style options](#style-options) |

Returns: the style before the change (`style(previous)` restores it)

```js
const before = style({ role: 'aux' })
draw(line(20, 224, 140, 224))           // guide line
style(before)
draw(line(20, 204, 140, 204))           // previous style
```

See also: [`resetStyle`](#resetstyle), [`restyle`](#restyle)

### resetStyle

Resets the default style (medium dots, 2 mm apart, solid).

```
resetStyle()
```

Returns: nothing

### restyle

Returns **new** shapes with the style changed; the originals stay. Braille takes only `dot` and `clear`.

```
restyle(shapes, opts)
```

| Argument | Meaning |
|---|---|
| shapes | A shape, an array of shapes, a layer or a group |
| opts | [Style options](#style-options) |

Returns: the same structure as shapes

```js
const box = rect(30, 184, 60, 40)
draw(restyle(box, { role: 'outline2', fill: 'region1' }))
```

### fill

Returns new shapes with closed shapes filled; the same as `restyle(shapes, { fill: … })`.

```
fill(shapes, pattern?, opts?)
```

| Argument | Meaning |
|---|---|
| shapes | Shapes |
| pattern | A pattern name (default `'grid'`) or an area role name, or `{ pattern, spacing, … }` |
| opts | Area keys (the `fill` table in [Style options](#style-options)) |

Returns: the same structure as shapes

```js
draw(fill(circle(60, 194, 25), 'hlines', { spacing: 3 }))
draw(fill(rect(100, 174, 50, 40), 'region3'))
```

## Dots and lines

### dot

Places one dot.

```
dot(x, y, size?, opts?)
```

| Argument | Meaning |
|---|---|
| x, y | Position |
| size | `'S'` `'M'` `'L'` `'A'` (default: the current style's size) |

Returns: a shape (dots)

```js
draw(dot(30, 224, 'L'), dot(40, 224), dot(50, 224, 'S'))
```

### dots

Places several dots.

```
dots(points, opts?)
```

| Argument | Meaning |
|---|---|
| points | `[[x, y], …]`; a third item gives the size (`[x, y, 'L']`) |
| `opts.dot` | Default size |
| `opts.height` | Dot height (mm, thermoform masters only; 1 when omitted) |

Returns: a shape (dots)

```js
draw(dots([[20, 234], [30, 234, 'L'], [40, 234]], { dot: 'S' }))
```

See also: [`gridDots`](#griddots)

### line

A line between two points.

```
line(x1, y1, x2, y2, opts?)
```

Returns: a shape (line)

```js
draw(line(20, 214, 140, 214, { role: 'outline1' }))
draw(line([20, 194], [140, 194], { line: 'dash2', arrow: 'end' }))
```

### polyline

A line through points in order (open).

```
polyline(points, opts?)
```

Returns: a shape (line)

```js
draw(polyline([[20, 154], [50, 194], [80, 164], [110, 204]]))
```

See also: [`polygon`](#polygon), [`roundCorners`](#roundcorners)

### polygon

A closed polygon through points in order; may take a `fill`.

```
polygon(points, opts?)
```

| Argument | Meaning |
|---|---|
| points | Three or more |

Returns: a shape

```js
draw(polygon([[40, 214], [120, 214], [80, 154]], { fill: 'region1' }))
```

### curve

A smooth curve through points.

```
curve(points, opts?)
```

| Argument | Meaning |
|---|---|
| `opts.closed` | `true`: a closed curve |

Returns: a shape

```js
draw(curve([[20, 174], [50, 214], [90, 164], [130, 204]]))
```

### arc

A three-point arc (start, end, a point on the bulge), like Edel's bow line.

```
arc(start, end, bulge, opts?)
```

Returns: a shape

```js
draw(arc([30, 174], [130, 174], [80, 214]))
```

### arcOf

An arc by centre, radius and angles, drawn counterclockwise from the start angle to the end angle (degrees, 0 to the
right); 360 degrees or more gives a circle.

```
arcOf(cx, cy, radius, startAngle, endAngle, opts?)
```

Returns: a shape

```js
draw(arcOf(80, 174, 30, 0, 90))   // a quarter, from the right to the top
```

See also: [`polar`](#polar)

## Shapes

### rect

A rectangle.

```
rect(x, y, width, height, opts?)
```

| Argument | Meaning |
|---|---|
| x, y | **Bottom-left corner** (the centre with `opts.center: true`) |
| `opts.rotate` | Rotation (degrees, counterclockwise) |

Returns: a shape

```js
draw(rect(20, 194, 60, 40))
draw(rect(120, 204, 40, 20, { center: true, rotate: 30 }))
```

### circle

A circle.

```
circle(cx, cy, radius, opts?)
```

Returns: a shape

```js
draw(circle(80, 174, 30, { fill: 'water' }))
```

### ellipse

An ellipse.

```
ellipse(cx, cy, rx, ry, opts?)
```

| Argument | Meaning |
|---|---|
| `opts.rotate` | Rotation (degrees, counterclockwise) |

Returns: a shape

```js
draw(ellipse(80, 174, 40, 20, { rotate: 20 }))
```

### regularPolygon

A regular polygon; the first vertex points straight up.

```
regularPolygon(cx, cy, radius, corners, opts?)
```

| Argument | Meaning |
|---|---|
| radius | From the centre to a vertex |
| corners | 3–360 |
| `opts.rotate` | Rotation (degrees, counterclockwise) |

Returns: a shape

```js
draw(regularPolygon(80, 174, 30, 6))
```

### star

A star.

```
star(cx, cy, outerRadius, innerRadius?, points?, opts?)
```

| Argument | Meaning |
|---|---|
| innerRadius | Default 0.4 × the outer radius |
| points | 2–180 (default 5) |
| `opts.rotate` | Rotation (degrees, counterclockwise) |

Returns: a shape

```js
draw(star(80, 174, 30))
```

### table

The frame of a table or grid; every crossing gets a dot.

```
table(x, y, width, height, rows, cols, opts?)
```

| Argument | Meaning |
|---|---|
| x, y | Bottom-left corner |
| rows, cols | 1–200 |

Returns: a shape

```js
draw(table(20, 164, 120, 60, 3, 4, { role: 'outline2' }))
```

## Braille

### braille

Places kana or alphanumeric text as braille; `\n` starts a new line.

```
braille(text, x, y, opts?)
```

| Argument | Meaning |
|---|---|
| x, y | Dot 1 (the top-left dot) of the first cell; cells run right from there, further lines downwards |
| `opts.dot` | Dot size (default `'M'`) |
| `opts.size` | `'L'` (1.3 ×), `'2L'` (1.7 ×, large dots) or a scale factor |
| `opts.clear` | Removes other shapes' dots within this distance (mm) |
| `opts.checkSpacing` | `false` leaves it out of the braille-to-line distance check (titles, legends) |

Returns: a shape (braille)

```js
draw(braille('てんず', cellPos(1, 1)))
draw(braille('おおきい', 20, 194, { size: 'L' }))
```

See also: [`brailleSize`](#braillesize), [`cellPos`](#cellpos), [`brailleRaw`](#brailleraw)

### brailleRaw

Places braille by dot numbers (no kana conversion).

```
brailleRaw(cells, x, y, opts?)
```

| Argument | Meaning |
|---|---|
| cells | An array of dot numbers like `['1', '12', '135']`, braille characters (`'⠁⠃'`), or an array of 6-bit numbers |

Returns: a shape (braille); options as for `braille`

```js
draw(brailleRaw(['1', '12', '14'], 20, 224))
draw(brailleRaw('⠁⠃⠉', 20, 209))
```

### brailleSize

Returns the size of text as braille (measures without placing).

```
brailleSize(text, opts?)
```

| Argument | Meaning |
|---|---|
| `opts.size` | As for `braille` |

Returns: `{ cells, lines, width, height }` (cells, lines, and the width and height of the dots in mm)

```js
const s = brailleSize('まんなか')
const a = drawArea()
draw(braille('まんなか', a.cx - s.width / 2, a.cy))
```

### cellPos

Returns the position of a cell on braille paper (its dot 1). Cells count from the left and lines from the top (on
landscape paper from the top left of the printable area).

```
cellPos(col, row)
```

| Argument | Meaning |
|---|---|
| col | 1, 2, … from the left |
| row | 1, 2, … from the top (row 1 is the page line) |

Returns: `[x, y]`

```js
draw(braille('だい1', cellPos(3, 1)))
```

## Symbols and marks

### marker

Places a symbol.

```
marker(name, x, y, opts?)
```

| Argument | Meaning |
|---|---|
| name | `'star'`, `'cross'`, `'square'`, `'diamond'`, `'circle'`, `'triangle'`, `'dot'` (one dot), `'spot'` (a small circle of small dots) (`MARKERS`) |
| `opts.dot` | Dot size (default `'L'`) |
| `opts.scale` | Size factor |
| `opts.clear` | Removes other shapes' dots within this margin (mm) |
| `opts.height` | Marker height (mm, thermoform masters only; 1.5 when omitted) |

Returns: a shape (symbol)

```js
draw(line(20, 194, 140, 194), marker('star', 80, 194, { clear: 2 }))
```

### rightAngle

A right-angle mark: an L inside the corner `c`, given points `p` and `q` on the two lines (their directions). Drawn
in the second outline; sizes in dots.

```
rightAngle(c, p, q, opts?)
```

| Argument | Meaning |
|---|---|
| `opts.length` | Length of the L's lines (dots, default 15) |
| `opts.gap` | Gap to the lines (dots, default 5) |
| other opts | [Style options](#style-options) |

Returns: a shape

```js
const A = [40, 194], B = [40, 134], C = [120, 134]
draw(polygon([A, B, C], { role: 'outline1' }), rightAngle(B, A, C))
```

### angleMark

An angle mark: an arc around the corner, on the smaller angle.

```
angleMark(c, p, q, opts?)
```

| Argument | Meaning |
|---|---|
| `opts.radius` | Arc radius (dots, default 20) |
| `opts.gap` | Gap to the lines (dots, default 5) |

Returns: a shape

```js
const A = [40, 194], B = [40, 134], C = [120, 134]
draw(polygon([A, B, C], { role: 'outline1' }), angleMark(C, B, A, { radius: 28 }))
```

## Axes and charts

### axes

Coordinate axes (x, y and ticks); combine with `plot` to draw function graphs by hand.

```
axes(opts?)
```

| Argument | Meaning |
|---|---|
| `opts.origin` | Position of the origin `[x, y]` (default: the centre of the printable area) |
| `opts.unit` | Length of one unit (mm; a number or `[x, y]`; default 10) |
| `opts.x`, `opts.y` | Axis ranges `[min, max]` in units (default `[-5, 5]`) |
| `opts.ticks` | Tick interval (default 1; `false` for none) |
| `opts.arrows` | `false`: no arrows |

Returns: an array of shapes

```js
draw(axes({ x: [-4, 4], y: [-3, 3] }))
```

See also: [`plot`](#plot), [`functionChart`](#functionchart)

### plot

The line of a function `f` (x to y). The line breaks outside the range
and where `f` cannot be computed.

```
plot(f, opts?)
```

| Argument | Meaning |
|---|---|
| f | A function such as `x => x * x / 4` |
| `opts.origin`, `opts.unit` | As for `axes` |
| `opts.from`, `opts.to` | Range of x (default −5 to 5) |
| `opts.ymin`, `opts.ymax` | Not drawn beyond these |
| `opts.samples` | Number of points computed |
| other opts | [Style options](#style-options) |

Returns: an array of shapes (one per unbroken run)

```js
draw(axes({ x: [-4, 4], y: [-1, 4] }), plot(x => x * x / 4, { from: -4, to: 4, role: 'outline1' }))
```

### functionChart

A function graph by the rules of chapter 4 of the primer (axes crossing at the origin, "x", "y" and "O" 22 dots from
the lines, grid dots, tick numbers).

```
functionChart(f, opts?)
```

| Argument | Meaning |
|---|---|
| f | An expression such as `'2x - 1'` (implicit multiplication, `^`, `sin` `cos` `tan` (radians) `sqrt` `abs` `log` `ln` `exp` `pi`; `y =` may be left out) or a function `x => …` |
| `opts.xMin`, `xMax`, `yMin`, `yMax` | Ranges (default −5 to 5) |
| `opts.step` | Tick step (default 1; equally long on both axes) |
| `opts.labels` | Tick numbers: `'ends'` (both ends; default) or `'all'` |
| `opts.arrows` | Arrow heads on the axes (default `true`) |
| other opts | [Chart options](#chart-options) |

Returns: a group

```js
draw(functionChart('2x - 1', { title: '1じ かんすー', xMin: -4, xMax: 4, yMin: -4, yMax: 4 }))
```

### Chart options

Common to `barChart`, `lineChart`, `scatterChart`, `pieChart` and `functionChart`.

| Key | Meaning |
|---|---|
| `box` | Where to put it: `{ x, y, w, h }` or `[x, y, w, h]` (mm; `x, y` the bottom-left corner); default: the printable area from braille line 3 down |
| `title` | Title (braille, top left of the box) |
| `yLabel` | Name and unit of the vertical axis (braille, above the axis) |
| `xLabel` | Name and unit of the horizontal axis (braille, 22 dots right of its end) |
| `series` | Names of the series (shown in the legend) |
| `guide` | Grid and guide lines: `'none'`, `'grid'` (grid dots), `'hlines'`, `'vlines'`, `'both'`, `'back'` (recessed lines from the back: horizontal lines for bar charts, a grid of vertical and horizontal lines for line, scatter and function graphs; back-dot mode only). Default: the recommended one for the chart type (`'back'` in back-dot mode); unsuitable choices such as grid dots on a scatter plot print a note |
| `ticks` | Rough number of ticks (2–12, default 5) |
| `yMax`, `yMin`, `yStep` | Top, start and step of the vertical scale |
| `xMax`, `xMin`, `xStep` | Horizontal scale of scatter plots |
| `roles` | Line role per series of a line chart (default `['outline1', 'aux', 'graph3']`) |
| `legendSpacing` | Line spacing of the legend as a multiple (1–3, default 1; 2 leaves a line empty between entries), for two or more series |
| `quiet` | `true`: no notes (for trial charts built only to compare sizes) |
| `name` | Name of the group |

Chart functions return a group whose `info` holds the axis position (`axis`), tick widths (`tickDots`, `slotDots`),
the x coordinates of the items (`xs`) and so on. Tick widths are multiples of the axis dot spacing, tick dots are 6
dots from the axis, numbers are right-aligned and braille is about 22 dots from lines (the primer's rules).

### barChart

A bar chart; with two or more series the bars get an area symbol per series and a legend is shown.

```
barChart(data, opts?)
```

| Argument | Meaning |
|---|---|
| data | `{ name: value }` or `[[name, value, value…], …]` (two or more values: several series) |
| opts | [Chart options](#chart-options) |

Returns: a group

```js
draw(barChart([['りんご', 12, 8], ['みかん', 7, 10], ['ぶどー', 5, 6]], { title: 'すきな くだもの', series: ['ひとくみ', 'ふたくみ'], yLabel: 'にん' }))
```

### lineChart

A line chart; up to three series are told apart by the first, second and third graph lines. Items with an empty name
get no label (labelling only the first day of each month, for example).

```
lineChart(data, opts?)
```

Returns: a group; data and opts as for `barChart`

```js
draw(lineChart([['1', 6], ['2', 7], ['3', 10], ['4', 15], ['5', 20]], { title: 'きおん', yLabel: 'ど', xLabel: 'がつ' }))
```

### scatterChart

A scatter plot; points are large dots, spots or crosses by series. The scale starts a little below the data.

```
scatterChart(data, opts?)
```

| Argument | Meaning |
|---|---|
| data | `[[x, y], …]` or `{ seriesName: [[x, y], …] }` |

Returns: a group

```js
draw(scatterChart([[120, 25], [125, 27], [130, 30], [140, 36]], { title: 'しんちょーと たいじゅー', ticks: 4 }))
```

### pieChart

A pie chart, divided by share from 12 o'clock clockwise.

```
pieChart(data, opts?)
```

| Argument | Meaning |
|---|---|
| data | `{ name: value }` or `[[name, value], …]` |

Returns: a group

```js
draw(pieChart({ とほ: 45, じてんしゃ: 30, ばす: 25 }, { title: 'つーがく' }))
```

### gridDots

Grid dots (small dots) over an area.

```
gridDots(box, step, opts?)
```

| Argument | Meaning |
|---|---|
| box | `{ x, y, w, h }` or `[x, y, w, h]` (mm; `x, y` the bottom-left corner, dots run right and up from there) |
| step | mm; a number or `[x, y]` |
| `opts.dot` | Dot size (default `'S'`) |

Returns: a shape (dots)

```js
draw(gridDots([20, 174, 100, 60], 10))
```

## Turtle

### turtle

Returns a turtle. Moving it draws lines; `shapes()` turns them into shapes. Methods can be chained.

```
turtle(x?, y?, heading?)
```

| Argument | Meaning |
|---|---|
| x, y | Start (default: the centre of the printable area) |
| heading | Degrees (default 0 = right) |

| Method | Meaning |
|---|---|
| `forward(d)`, `back(d)` | Moves forward or back (drawing when the pen is down) |
| `left(deg)`, `right(deg)` | Turns left (counterclockwise) or right |
| `heading(deg)`, `heading()` | Sets / returns the heading |
| `penUp()`, `penDown()` | Lifts / lowers the pen |
| `moveTo(x, y)`, `lineTo(x, y)` | Moves without / with drawing |
| `position()` | The current position `[x, y]` |
| `shapes(opts)` | The lines drawn so far (an array of shapes); opts are style options |

Returns: a turtle

```js
const t = turtle(40, 104)
for (let i = 0; i < 5; i++) t.forward(60).right(144)
draw(t.shapes({ dot: 'S' }))
```

## Raw data

### shape

Turns tenzoo shape data (tenzoo-format.en.md chapter 4) into a shape as it is; for shapes no
function can make, such as freehand lines. When a figure is written as a script, such shapes take this form.
Coordinates are script coordinates (origin bottom left, y up): the `x, y` of `rect` and `table` is the bottom-left
corner and `rot` is counterclockwise (radians); braille and symbols keep their point (the y direction is converted
when saving).

```
shape(data)
```

Returns: a shape

```js
draw(shape({ type: 'freehand', closed: false, points: [[20, 214], [35, 224], [50, 212]], style: { dot: 'S', spacing: 1.5 } }))
```

## Transforms

Transforms take shapes, arrays, layers or groups and return **new** shapes in the same structure. Dot spacing and
dot sizes do not change.

### translate

Moves.

```
translate([dx, dy], shapes)
```

Returns: the same structure as shapes

```js
const s = star(40, 204, 15)
draw(s, translate([60, 0], s))
```

### rotate

Rotates (degrees, counterclockwise).

```
rotate(angle, shapes, centre?)
```

| Argument | Meaning |
|---|---|
| centre | `[x, y]`; default: the centre of the bounding rectangle |

Returns: the same structure as shapes

```js
draw(rotate(30, rect(60, 174, 50, 20)))
```

### scale

Enlarges or shrinks. Dot spacing stays (the number of dots changes).

```
scale(factor, shapes, centre?)
```

| Argument | Meaning |
|---|---|
| factor | A number or `[x, y]` (not 0) |

Returns: the same structure as shapes

```js
const s = circle(50, 194, 15)
draw(s, translate([70, 0], scale(2, s)))   // twice the size (about its centre), moved right
```

### mirror

Mirrors.

```
mirror(axis, shapes, at?)
```

| Argument | Meaning |
|---|---|
| axis | `'x'` (swap left and right) or `'y'` (swap top and bottom) |
| at | x (or y) of the mirror line; default: the centre of the shapes |

Returns: the same structure as shapes

```js
const s = polygon([[30, 224], [60, 224], [30, 174]])
draw(s, mirror('x', s, 80))
```

### rotateCopies

Returns an array of copies rotated by each angle (without the original); for pie dividers and the like.

```
rotateCopies(angles, shapes, centre?, opts?)
```

| Argument | Meaning |
|---|---|
| angles | An array of degrees or `'25%'` (share of a full turn) |
| `opts.clockwise` | `true`: clockwise |

Returns: an array

```js
const c = [80, 164]
draw(circle(c[0], c[1], 40), rotateCopies(['0%', '35%', '60%'], line(c, [c[0], c[1] + 38]), c, { clockwise: true }))
```

### roundCorners

Returns new shapes with the corners of polylines and polygons rounded by arcs of the radius; other shapes stay.

```
roundCorners(shapes, radius, opts?)
```

| Argument | Meaning |
|---|---|
| radius | mm (or from dots: `dotsToMm(15)`) |
| `opts.minTurn` | Corners turning less than this (degrees, default 10) stay |

Returns: the same structure as shapes

```js
draw(roundCorners(polygon([[30, 224], [130, 224], [130, 164], [30, 164]]), 8))
```

## Measuring

Each takes shapes, an array, a layer or a group and measures the whole (to measure one by one, use
`shapes.map(measureArea)` and so on).

### bounds

Returns the rectangle around everything.

```
bounds(shapes)
```

Returns: `{ x, y, w, h, minX, minY, maxX, maxY, cx, cy }` (`x, y` the bottom-left corner); `null` without shapes

```js
const b = bounds(braille('かこむ', 40, 214))
draw(braille('かこむ', 40, 214), rect(b.x - 4, b.y - 4, b.w + 8, b.h + 8))
```

### measureBoundingBox

Returns the bounding rectangle.

```
measureBoundingBox(shapes)
```

Returns: `[[minX, minY], [maxX, maxY]]` (the bottom-left and top-right corners); `null` without shapes

### measureDimensions

Returns the width and height.

```
measureDimensions(shapes)
```

Returns: `[w, h]` (`[0, 0]` without shapes)

### measureCenter

Returns the centre of the bounding rectangle.

```
measureCenter(shapes)
```

Returns: `[x, y]`; `null` without shapes

### measureCenterOfMass

Returns the centre of mass, weighted by area if there are closed shapes, otherwise by length, otherwise by points.

```
measureCenterOfMass(shapes)
```

Returns: `[x, y]`

### measureArea

Returns the total area of closed shapes (mm²); lines, dots, braille and symbols count 0.

```
measureArea(shapes)
```

Returns: number

```js
print(measureArea(rect(0, 0, 30, 20)), measureArea(circle(50, 50, 10)).toFixed(1))
```

### measureLength

Returns the total length of lines (mm); closed shapes count their perimeter.

```
measureLength(shapes)
```

Returns: number

### measureBoundingCircle

Returns the smallest circle around everything.

```
measureBoundingCircle(shapes)
```

Returns: `{ center: [x, y], radius }`

### measureDots

Returns the number of dots as embossed or written (snapped to the device grid, close dots merged, `clear` applied).

```
measureDots(shapes, opts?)
```

| Argument | Meaning |
|---|---|
| `opts.merge` | `false`: do not merge close dots |
| `opts.snap` | `false`: do not snap to the grid |

Returns: `{ count, S, M, L, aux, front, back, dots: [{ x, y, size, side }] }`

```js
const m = measureDots([line(0, 234, 40, 234), braille('あ', 10, 224)])
print(m.count, 'dots (medium', m.M, ')')
```

## Grouping and output

### draw

Adds shapes to the figure, like returning them from `main`; may be called any number of times.

```
draw(shapes…)
```

Returns: what was passed (itself for one, an array for more)

```js
draw(line(20, 234, 100, 234), circle(60, 194, 20))
```

### layer

Makes a layer; the same name on the same page (`page`, 1 if left out) and the same side (`side`, the front if left out) gives one layer.

```
layer(name, shapes, opts?)
```

| Argument | Meaning |
|---|---|
| `opts.side` | `'back'`: the back of the sheet (back-dot mode only) |
| `opts.visible` | `false`: hidden |
| `opts.locked` | `true`: locked |
| `opts.color` | Colour on screen |
| `opts.page` | Page number of a figure of several pages (from 1: the layer's `page` in a dots-only `.tenzoo`; for `.edl`, the figure Zu_<page>.edl of a `.sebk`) |
| `opts.clip` | Area dots are placed in, `{ x, y, w, h }` or `[x, y, w, h]` (`x, y` the bottom-left corner; for splitting a figure over sheets) |

Returns: a layer (put it in `draw` or the return value of `main`)

```js
draw(layer('roads', [line(10, 204, 150, 204), line(60, 204, 60, 104)]), layer('text', braille('みち', 70, 194)))
```

### group

Makes a group. Passing the same shape twice adds it once, so shapes already in a layer can be grouped.

```
group(name, shapes, opts?)
```

| Argument | Meaning |
|---|---|
| `opts.kind` | `'set'` (scattered; default) or `'region'` |
| `opts.area` | Area of a region: an outline shape (one of shapes) or points; default: the bounding rectangle |
| `opts.auto` | `true`: shapes inside the area join too |
| `opts.hidden` | `true`: hidden |

Returns: a group

```js
const pond = ellipse(100, 154, 30, 20)
draw(group('pond', [pond, marker('cross', 100, 154)], { area: pond, auto: true }))
```

### styleGroup

Makes a style group: all shapes with the same style.

```
styleGroup(name, target, match, opts?)
```

| Argument | Meaning |
|---|---|
| target | `'fill'` (`pattern`, `dot`, `spacing`), `'stroke'` (`role`, `dot`, `line`, `spacing`), `'marker'` (`shape`, `dot`), `'braille'` (`dot`) |
| match | `{ key: value }`; members are the shapes equal in every key given |
| `opts.hidden` | `true`: hidden |

Returns: a style group (added to the figure automatically)

```js
styleGroup('large dots', 'stroke', { dot: 'L' })
draw(line(20, 224, 140, 224, { dot: 'L' }), line(20, 204, 140, 204))
```

## Calculation

### polar

Returns the point r away from the centre in the direction of the angle (degrees; 0 to the right, counterclockwise).

```
polar(r, angle, centre?)
```

| Argument | Meaning |
|---|---|
| centre | `[x, y]` (default `[0, 0]`) |

Returns: `[x, y]`

```js
const c = [80, 174]
draw(range(6).map(i => dot(polar(30, i * 60, c), 'L')))
```

### range

Returns a list of numbers.

```
range(n)
range(a, b, step?)
```

Returns: `range(n)` 0 to n−1; `range(a, b)` a to b−1 (step default 1)

```js
draw(range(5).map(i => circle(30 + i * 25, 194, 8)))
```

### lerp

Interpolates between a and b by t (0–1); works on points (arrays) too.

```
lerp(a, b, t)
```

Returns: a number or a point

```js
draw(dot(lerp([20, 234], [120, 174], 0.5), 'L'))
```

### dist

Distance between two points.

```
dist(p, q)
```

Returns: number

### rad

Degrees to radians; the same as `degToRad`.

```
rad(degrees)
```

### deg

Radians to degrees; the same as `radToDeg`.

```
deg(radians)
```

### degToRad

Degrees to radians (an alias of `rad`).

```
degToRad(degrees)
```

Returns: number

### radToDeg

Radians to degrees (an alias of `deg`).

```
radToDeg(radians)
```

Returns: number

```js
print(degToRad(90).toFixed(4), radToDeg(Math.atan2(1, 1)))   // 1.5708 45
draw(line(80, 174, 80 + 30 * Math.cos(degToRad(30)), 174 + 30 * Math.sin(degToRad(30))))   // 30 degrees from the right, counterclockwise
```

### sind

sin taking degrees.

```
sind(degrees)
```

### cosd

cos taking degrees.

```
cosd(degrees)
```

### tand

tan taking degrees.

```
tand(degrees)
```

```js
print(sind(30), cosd(60).toFixed(3), tand(45).toFixed(3), rad(180).toFixed(4), deg(PI))
```

### random

Returns a random number function fixed by a seed: the same seed gives the same sequence (`Math.random` is not available).

```
random(seed?)
```

Returns: a function returning a number from 0 up to (not including) 1 at each call

```js
const r = random(7)
draw(range(20).map(() => dot(20 + r() * 120, 154 + r() * 80)))
```

### inch

Inches to mm.

```
inch(inches)
```

### edel

Edel units (from the top left of the paper, 0.3454 mm across and 0.3356 mm down per unit) to a point in script
coordinates (mm).

```
edel(ux, uy)
```

Returns: `[x, y]`

```js
draw(dot(edel(100, 200), 'L'))
```

### mmToEdel

A point in script coordinates (mm) to Edel units (from the top left of the paper, right and down; the inverse of
`edel`; not rounded); for lining up with Edel figures.

```
mmToEdel(x, y)
mmToEdel([x, y])
```

Returns: `[ux, uy]`

```js
const a = drawArea()
print(mmToEdel(a.w, a.h).map(Math.round))   // the B5 drawing area: [479,683]
```

### dotsToMm

Dots of line length and spacing (1 dot = 0.3454 mm) to mm; the same value is used for vertical lines.

```
dotsToMm(dots)
```

### mmToDots

mm to dots.

```
mmToDots(mm)
```

```js
draw(line(20, 214, 140, 214, { spacing: dotsToMm(6) }))   // every 6 dots
print(mmToDots(7.6).toFixed(1))                         // 22 dots between braille and lines
```

## Checking

### print

Shows values (in the app's output area, or on the command line); `console.log` and the like do the same.

```
print(values…)
```

```js
print('radius', 20, { x: 1 })
```

### assert

Stops with an error if the condition does not hold.

```
assert(condition, text?)
```

```js
const a = drawArea()
assert(a.w > 100, 'the paper is too narrow')
```

## Constants

### PI

Pi.

### CELL_W

Width of one braille cell (15 dots = 5.181 mm).

### LINE_H

Height of one braille line (single-sided: 31 units = 10.40 mm).

### EDEL_X

One Edel unit across (0.3454 mm).

### EDEL_Y

One Edel unit down (0.3356 mm).

### PATTERNS

Array of the area pattern names ([Style options](#style-options)).

### MARKERS

Array of the symbol names ([`marker`](#marker)).

### ROLES

Array of the line role names ([Style options](#style-options)).

```js
print(PATTERNS.length, 'patterns', MARKERS.join(' '), ROLES.join(' '))
```
