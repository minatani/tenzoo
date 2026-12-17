# Figure menu

[日本語](tenzoo-figure-menu.md) | English

The "図" (Figure) section of the menu (☰) collects operations on the whole figure and on the selected shapes.
It brings into the menu the selection operations that were only in the settings panel, and adds new operations on the
whole figure (the current page).
This document is the specification and the implementation report.

## Items

### About the figure

| Item | Shortcut | What it does |
|---|---|---|
| Figure info (title, author, description, counts)… | – | **New**. Write the title, author and a print description, and see the counts of shapes, dots and braille |
| Read the figure summary | Q | Existing |
| Check the tactile graphic | I | Existing |

### Whole figure (current page)

| Item | What it does |
|---|---|
| Centre the whole figure… | **New** |
| Resize the whole figure… | **New** |
| Select shapes outside the printable area | **New** |
| Split into two sheets… | Existing |
| Tidy up the figure (remove empty layers and groups) | **New** |

### Selected shapes

Scale…, rotate and copy…, mirror copy left–right, mirror copy top–bottom, point-symmetric copy, round corners….
These were already in the settings panel (Shape tab) and can now be used from the menu too. Without a selection (for
round corners, without a polyline or polygon selected) they are dimmed, and pressing one says why.

### Other

Line role table… (before, only in the Style tab), compare with another figure…, clear screen marks, remove all
auxiliary dots, change history….

## Specification of the new items

### Whole figure

The "whole figure" is every shape on every drawing layer of the current page (front and back, hidden layers
included), except:

- The title (Insert menu "Title (braille)"), the page number and the reading-direction arrow. They sit at fixed
  places on the braille cell grid or in the paper corner, so they are not moved (shapes whose `tag` is `title`,
  `pageNumber` or `readingArrow`).
- Tracing images.

Back layers are drawn as seen from the front, so they move with the front by the same amount (front and back stay
aligned). The print region of a split sheet moves too.
When a layer with shapes is locked, only part of the figure would move, so the operation refuses and asks you to
unlock it.

### Area

When centring or fitting, the area is one of:

- Braille line 3 and below (default): leaves the page line (line 1) and the title line (line 2) free. The same area
  the chart dialog uses.
- The whole printable area.

On paper that is not braille paper, the area is the paper inset by 10 mm.

### Centre the whole figure

Moves the centre of the whole figure's bounds to the centre of the area: both directions, horizontal only or vertical
only. The direction and distance moved are announced.

### Resize the whole figure

- Either "fit the area" (with an inner margin, default 5 mm) or "by percent" (10–1000%).
- Scales about the centre of the figure's bounds, keeping the aspect ratio. It can then centre the result in the area
  (on by default).
- The shape and position of lines, areas and shapes change. Braille and symbols keep their size and only move. Dot
  spacing and fill pattern spacing do not change (they are regenerated when printing).
- After shrinking, the message suggests running the check to see whether braille has come close to lines.

### Select shapes outside the printable area

Selects the shapes on visible layers of the current page whose bounds go outside the printable area, and announces
how many and of which kinds.
The check (I) counts **dots** outside the area; this item selects the **shapes** so that you can fix them.

### Tidy up the figure

- Removes layers with no shapes, but keeps the current layer and the last front layer of each page (removing it would
  remove the page). Tracing-image layers with no image are removed as well.
- Removes groups whose shapes are all gone. Groups that lost some shapes drop the missing ones. Rule-based groups
  (expression groups) are kept.
- The names of the removed layers and groups are announced. It can be undone.

### Figure info

- Title (shown as the file name and at the top of the screen), author and a print description. The author and the
  description are saved in the project (.tenzoo, .tenzooproj).
- The description is for writing, in print, what the figure shows, how to use it or its teaching goal. It is not
  brailled. SVG export includes it as `<desc>`, which screen readers can read.
- Counts for the current page: layers (and back layers), shapes by kind, dots (large, medium, small, and on the
  back), braille cells. The created and modified dates are also shown.
