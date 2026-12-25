# Import menu

[日本語](tenzoo-import-menu.md) | English

The "取り込む" (Import) section of the menu (☰) collects operations that add other files or data to the current
figure.
All of them keep the current figure and add new layers, tracing images or palette entries (except the one that opens
the chart dialog).
This document is the specification and the implementation report.

## Items

### Figures

| Item | What it does |
|---|---|
| tenzoo figure (.tenzoo / .tenzooproj) as layers… | Existing |
| A figure from the figure list (this browser) as layers… | **New** |
| An example figure as layers… | **New** |
| Edel data (.edl / .ezi / .sebk) as layers… | Existing |
| Add the figure of a script (.tzs)… | Existing |

### Braille, tables and maps

| Item | What it does |
|---|---|
| Braille text file (.txt / .bes / .brf) as braille… | **New** |
| Type text as braille… | **New** |
| Make a chart from table data (.csv)… | **New** |
| Map data (.geojson) as shapes… | **New** |

### Images, SVG and tracing

| Item | What it does |
|---|---|
| SVG as shapes… | Existing |
| Tracing image… | Existing |
| Import an image and turn it into dots automatically… | **New** (imports the image as tracing and opens "Turn into dots automatically" at once; before, two steps) |
| Text as a tracing image… | Before, only in the tracing tab |

### Symbols and parts

| Item | What it does |
|---|---|
| Edel tactile symbols (.tzk) into the symbol palette… | Existing |
| Read a parts file (tenzoo-parts.json)… | Before, only in the parts tab |

## Specification of the new items

### A figure from the figure list or an example, as layers

- Pick one figure from the figure list (figures kept in this browser with File → Figure list), newest first, and add
  its layers and groups to the current figure.
- Add the layers of an example figure (the same 17 figures as Help → Open an example figure).
- When the paper size differs, it asks first (shapes keep their positions).

### Braille text

Places braille text line by line on the braille cell grid (the same fixed positions as the Insert menu's title and page
number).

- Sources
  - **.txt**: kana and alphanumeric text, brailled line by line. Encoding UTF-8 or Shift_JIS (Shift_JIS when it is not
    valid UTF-8). Characters that cannot be brailled (kanji and so on) are dropped, and you are told which.
  - **.bes**: braille documents of the Braille Editing System; the cells are used as they are. The first line of each
    page (the page line) can be left out (default).
  - **.brf, .brl**: ASCII braille (the 64-character North American mapping); the cells are used as they are.
  - **Type text as braille**: text typed in the dialog (kana and alphanumerics).
- Starting line: line 1, line 2 (line 1 is the page line; default) or line 3 (line 2 is the title).
- Lines wrap at the cells per line (32 on B5, 40 on A4), at a blank cell; a word longer than a line is cut. Leading
  blanks of a wrapped line are dropped.
- Empty lines count as blank lines. Page breaks (\f in .txt and .brf, pages in .bes) move to the next page.
- When a page is full (22 lines on B5, 24 on A4; fewer with double-sided spacing), it continues on the next page at
  the same starting line, adding pages if needed.
- Each page gets a new layer (named after the file).

### Make a chart from table data (CSV)

- Reads CSV or TSV (the separator is decided from the first line) and opens the chart dialog with the table filled in;
  choose the type and title there.
- Quoted fields (with commas, newlines and "" for ") are read. Thousands separators in numbers ("1,234") are removed,
  and commas inside text fields become spaces.
- Encoding UTF-8 or Shift_JIS (CSV from spreadsheets is often Shift_JIS in Japan).
- An example table and the whole flow (app, script, command line) are in
  [Making a tactile chart from a CSV table](tenzoo-csv-chart.en.md).

### Map data (GeoJSON) as shapes

- Reads FeatureCollection, Feature and geometries (Point, LineString, Polygon and their Multi forms,
  GeometryCollection).
- Projects longitude and latitude onto a plane shrunk horizontally by the middle latitude (equirectangular), north up,
  keeping the aspect ratio, into the area (braille line 3 and below, or the whole printable area) inset by 5 mm.
- Lines (roads, rivers, borders) become open lines, areas (land, ponds) closed lines (holes too), and points symbols.
  The line role (default outline 1) and the point symbol (default circle) can be chosen. Fills are added later.
- Bends finer than the tolerance (default 0.5 mm) cannot be felt, so they are simplified (Ramer–Douglas–Peucker).
- The result goes on a new layer (named after the file), and the approximate scale (how many km one mm is) and the
  number of named shapes are announced. Place names are not brailled; add them afterwards.
