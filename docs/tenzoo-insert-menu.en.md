# Insert menu

[日本語](tenzoo-insert-menu.md) | English

The "挿入" (Insert) section of the menu (☰) collects the operations that add something to the figure.
It gathers features that already existed elsewhere, and adds new ones that tactile graphics need: a title, a page
number, a legend, a number line and a north arrow.
This document is the specification and the implementation report.

## Items

### Shapes, braille and symbols

| Item | Shortcut | What it does |
|---|---|---|
| Add a shape by numbers… | N | Place a shape by typing its type, position and size (existing) |
| Braille… | – | The same dialog, opened with the type "braille": place braille at a typed position |
| Symbol… | – | The same dialog, opened with the type "symbol" |
| Frame (table, grid)… | – | The same dialog, opened with the type "frame" (a table by rows and columns) |
| Parts… | – | Opens the "Parts" tab of the settings panel |

Braille, symbols and frames can also be placed by clicking with the tools (B, K, T). The menu items are for typing
the position without a mouse.

### Graphs and figures

| Item | What it does |
|---|---|
| Add a function graph… | Existing |
| Make a chart (bar, line, scatter, pie)… | Existing |
| Number line… | **New** (see below) |
| Script (draw with a program)… (J) | Existing |

### Describing the figure

| Item | What it does |
|---|---|
| Title (braille)… | Puts a title on braille line 2 |
| Page number (braille)… | Puts the page number at the right end of braille line 1 (the page line) |
| Legend… | Builds a legend from the symbols, areas and lines in use |
| North arrow… | Places an arrow pointing north and the braille word "きた" (north) |
| Reading-direction arrow (landscape) | Places or removes the arrow in the top-right corner of landscape paper that points towards the reader (a checkbox item; before, it was only in the Paper tab) |

### Layout marks (not printed)

Place a grid of auxiliary dots…, Place layout lines (auxiliary dots)… (existing).

## Specification of the new items

### Braille cell grid

The title and the page number are placed on the braille cell grid (the same fixed positions as "snap to cells" of the
braille tool).
For Edel single-sided layout a cell is 15 units and a line 31 units (39 for double-sided), and dot 1 of line r is at
8 + 31r units.
The cells that fit in the printable area are counted, so a line has 32 cells on braille paper B5 and 40 on A4, the
same as the paper specification.
On paper that is not braille paper, the area is the paper inset by 10 mm.

### Title (braille)

- Placed on line 2. Line 1 is the page line, and line 3 and below hold charts and auxiliary grids (the same rule the
  chart dialog uses).
- Alignment: centred, from cell 7 (main heading) or from the left.
- A title that does not fit on one line is placed from the left, and the message asks to shorten it. It also tells
  you when line 2 already has braille.
- Nothing is placed when the text has characters that cannot be brailled (kanji and so on).

### Page number (braille)

- Placed at the right end of line 1 as digits with the number sign (for example ⠼⠁⠃), ending in the last cell.
- With two or more pages, numbers can be placed on every page in order.
- On a page with the reading-direction arrow, about 13 mm on the right is left free for the arrow.
- Placing again replaces the earlier page number (page numbers carry `tag: 'pageNumber'`).

### Legend

- Collects, from the visible shapes on the current page, **symbols** (shape and dot size), **areas** (fill pattern,
  dot size and spacing) and **lines** (open lines: type, dot size and spacing). Identical looks are merged into one
  item with a count. Braille, the outlines of closed shapes without a fill, the reading-direction arrow and the
  contents of earlier legends are left out.
- For each item you type its meaning as the name to braille (kana or alphanumerics). Items with an empty name are
  left out.
- Samples: lines are 15 mm long, areas 13 mm square, symbols keep their shape (a line sample shorter than 13 mm is hard
  to recognise). The sample column has one width, and names are 22 dots (about 7.6 mm) from the sample (the same gap
  as chart legends).
- It starts with the braille word "はんれい" (legend).
- By default it goes on a new layer "凡例" (Legend), with its top left at the left end of braille line 3. The result is
  one group (Legend) and is selected, so it can be moved at once. You are told when it goes outside the printable
  area.

### Number line

- Enter the first number, the last number, the tick step, how often to label (every n ticks), the length, the
  position and the arrows (right end, both ends, none).
- The line is an outline 2 line (the axis line), ticks are short vertical lines 6 mm long across the line, and the
  numbers are braille under the line. With arrows the line is extended by 8 mm.
- Nothing is made when the last number is not greater than the first, the range is not a multiple of the step, or
  there would be more than 201 ticks.
- When labels are less than one cell apart, or ticks are closer than 4 mm, the message lists it as a concern (for
  example −5 to 5 over 150 mm with every tick labelled is too tight; labelling every 2 ticks clears it).

### North arrow

- Enter the position of the arrow's base and its length. The arrow is a strong arrow (large dots, filled head)
  pointing up (north), with the braille word "きた" (or N) centred above the head.
- For a map whose north is not up, rotate it after placing.

## Screen reader

- After placing, the result is announced (for example "Placed the title 'ちず の れい' on line 2 from cell 13 (8
  cells; 32 cells per line)").
- "Reading-direction arrow" is a checkbox item (`menuitemcheckbox`) and reads whether the current page has one. On
  portrait paper it is dimmed, and pressing it says it works only on landscape paper.
- Everything can be undone (history headings: place title, place page number, make legend, make number line, place
  north arrow).
