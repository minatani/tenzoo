# View menu

[日本語](tenzoo-view-menu.md) | English

The "表示" (View) section of the menu (☰) gathers the commands that change how the figure is shown.
They change only the screen, never the figure, printing or export. This document gives their specification and the
report on the implementation. Labels in quotes are the Japanese UI labels.

## Items

### Zoom and position

| Item | Shortcut | What it does |
|---|---|---|
| Zoom in / out | + / - | By 1.25 each time; also the mouse wheel and a two-finger pinch |
| 用紙全体を表示 (Fit the paper) | 0 | Zoom so that the paper just fits |
| 実寸（100%）で表示 (Actual size) | 1 | 96 screen pixels per inch (25.4 mm), the CSS reference; the real size depends on the screen |
| 選んだ図形に合わせて表示 (Fit the selection) | 2 | Zoom so that the selected shapes just fit, centred |
| 描いた図全体に合わせて表示 (Fit the drawing) | 3 | Zoom so that the dots of the current page just fit (the paper if there are none) |
| 倍率を指定… (Set zoom…) | — | Enter a percentage (100% is actual size) |

The zoom is also shown as a percentage in the top bar (clicking it fits the paper). The zoom ranges from 0.5 to 60
pixels per mm (about 13–1587%). When fitting, a box smaller than 10 mm is treated as 10 mm square, so a single dot is
not blown up too far.

### Display

Dots, dots and outlines, outlines only, or the image of the tactile surface (**D** cycles through them). These are the
choices of the top bar.

### Overlays

| Item | Shortcut | What it does |
|---|---|---|
| 定規 (Rulers, mm) | — | mm scales along the top and left with 0 at the paper's top left corner; the paper's extent is tinted and a red mark follows the mouse or the keyboard cursor. Ticks every 0.5–500 mm depending on the zoom, labels at least 40 px apart |
| 方眼 (Grid) | Ctrl+' | Same as "方眼を表示" in the Output tab |
| 中心線 (Centre lines) | — | Same as "中心線を表示" in the Output tab |
| 点字のマス目と番号 (Braille cells and numbers) | — | Same as the Output tab's braille cell grid |
| 点字の読み (Braille reading in print) | — | Same as the Output tab's reading overlay |
| 補点 (Auxiliary dots) | — | Same as the Output tab's "show auxiliary dots" |
| 下絵 (Tracing image) | U | Show or hide the underlay layers (unavailable without a tracing image) |
| 点を打てる範囲 (Printable area, ESA721) | — | The dashed red frame of the printable area; also in the Output tab |
| ガイド (Guides) | Ctrl+; | Show or hide the guides (below) |

These are the same settings as the Output tab's checkboxes; a change in either place shows in the other. Rulers, grid
and the other overlay settings are remembered in this browser.

### Guides and snapping

Guides are lines that drawing snaps to. They exist on screen only and never go into the figure, printing or export.

- **Placing**: with the rulers shown, drag from the top ruler onto the paper for a horizontal guide, from the left
  ruler for a vertical one. "ガイドを置く・直す…" places guides by direction and position in mm, and can place a
  vertical and a horizontal guide at the paper's centre, or four guides on the selection's bounding box.
- **Moving and removing**: with the select tool, grab a guide where there is no shape and drag it; drop it on a ruler
  to remove it (over a shape, selecting the shape comes first). The dialog can also edit positions or remove guides.
- **Position**: on the grid when snapping to the grid, otherwise to 0.1 mm.
- **Snapping**: with "ガイドに吸着" on, a drawn point within 8 screen pixels of a guide takes the guide's x or y (before
  the grid).
- **Lock**: "ガイドをロック" stops the select tool from moving guides (the rulers can still place new ones).
- **Saving**: guides are part of a project's (`.tenzooproj`) workspace and of the browser's autosave, not of finished
  data (`.tenzoo`).

The "guides and snapping" group of the menu also holds the drawing snap switches, the same settings as in the Output
tab:

| Item | What it does |
|---|---|
| ガイドを置く・直す… (Guides…) | List the guides (edit positions, remove) and add new ones |
| ガイドをすべて消す (Clear guides) | — |
| ガイドをロック (Lock guides) | The select tool does not move guides |
| ガイドに吸着 (Snap to guides) | As above |
| 方眼に吸着 (Snap to grid) | Draw on grid crossings |
| すでにある点に吸着 (Snap to dots) | Draw on nearby existing dots (joins lines neatly) |
| 点字をマス目に合わせる (Braille to cells) | Place braille on the braille cell grid |
| 長さを 1 ドットごとにそろえる (Lengths in dots) | Lengths in steps of 0.3454 mm |

### Moving the view

**Alt+arrow** moves the view by an eighth of the screen (half with Shift). With a mouse: the pan tool (H), dragging
with Space held, or the wheel.

### Pages and screen

| Item | Shortcut | What it does |
|---|---|---|
| 前のページ / 次のページ (Previous / next page) | PageUp / PageDown | Switch the page shown in split or step-by-step figures (the current layer moves to that page) |
| 設定パネル (Settings panel) | — | Show or hide the settings panel, like the top bar's button |
| 全画面 (Full screen) | — | The browser's full screen mode; Esc leaves it. Not shown in browsers that cannot do it (e.g. Safari on iPhone) |
| 配色 (Colour scheme) | — | Follow the device, light or dark; same as the Output tab's setting |
| 画面のデザイン… (UI design…) | — | Opens the Output tab's "画面" section (fancy, simple, high contrast) |

## Screen readers

- Overlays are announced as checkable items (`menuitemcheckbox`), display and colour scheme as radio items
  (`menuitemradio`), with their current state.
- Each command announces its result (e.g. "fitted to the selection (420%)").
- Unavailable items (fitting the selection with nothing selected, previous page on the first page…) are dimmed;
  choosing one says why.
