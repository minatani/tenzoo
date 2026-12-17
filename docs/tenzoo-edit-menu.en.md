# Edit menu

[日本語](tenzoo-edit-menu.md) | English

The "編集" (Edit) section of the menu (☰) gathers the editing commands familiar from image editors.
This document gives their specification and the report on the implementation. Labels in quotes are the Japanese UI
labels.

## Items

| Item | Shortcut | What it does |
|---|---|---|
| 元に戻す / やり直す (Undo / Redo) | Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z) | Undo the last change / redo it. The full history is under "図" → "変更履歴…" |
| 切り取り (Cut) | Ctrl+X | Copy the selected shapes and delete them; shapes on locked layers stay |
| コピー (Copy) | Ctrl+C | Copy the selected shapes. They also go to the browser's clipboard, so another tab or window of tenzoo can paste them |
| 貼り付け (Paste) | Ctrl+V | Paste onto the current layer and select the result; each further paste moves 5 mm down and right. An image on the clipboard is imported as a tracing image |
| 同じ位置に貼り付け (Paste in place) | Ctrl+Shift+V | Paste without the offset (where the shapes were copied, or last pasted), e.g. to copy shapes to the same place on another page or layer |
| 複製 (Duplicate) | Ctrl+D | Copy the selected shapes 5 mm away, leaving the clipboard as it was |
| 削除 (Delete) | Delete / Backspace | Delete the selected shapes |
| すべて選択 (Select all) | Ctrl+A | Select every shape on the current layer (from all visible layers while the select tool's filter is set) |
| 選択を解除 (Deselect) | Esc | Clear the selection |
| 選択を反転 (Invert selection) | Ctrl+I | Select the shapes not selected, on the current layer (visible layers while filtering) |
| Bring to front / forward / backward / send to back | Ctrl+Shift+] / Ctrl+] / Ctrl+[ / Ctrl+Shift+[ | Change the stacking order within the layer; a single step swaps with the nearest unselected shape |
| 左右反転 / 上下反転 (Flip horizontal / vertical) | — | About the centre of the selection's bounding box |
| 右に / 左に 90° 回転 (Rotate 90° right / left) | — | About the centre of the selection's bounding box |
| そろえる・等間隔に並べる… (Align / distribute) | — | Align left, centre, right, top, middle, bottom; distribute horizontally or vertically (below) |
| グループにする… (Group) | Ctrl+G | Make a set or region group of the selection |
| グループを解除 (Ungroup) | Ctrl+Shift+G | Dissolve the set / region groups whose members are all selected; the shapes stay |

Items that cannot be used now (e.g. Cut or Copy with nothing selected) are dimmed and announced as unavailable
(`aria-disabled`). They stay focusable, so the menu can still be read with the arrow keys; choosing one says why it is
unavailable.

The shapes tab's "操作" section has the flip, rotate and order buttons as well, and an "align / distribute" section
while shapes are selected.

## Align and distribute

- With two or more selected, shapes align to the bounding box of the whole selection (align left → to the left edge of
  the leftmost shape).
- With one selected, it aligns to the printable area of the paper (centre → the paper's horizontal centre).
- A set or region group whose members are all selected moves as one unit, a region group's area with it; style
  groups are not units.
- Distribute needs three or more units: the outermost stay, and the gaps between bounding boxes become equal.
- Shapes on locked layers do not move.
- Each command is one entry in the change history, undone in one step.

Uses: lining up braille labels, spacing legend symbols evenly, centring a figure on the paper.

## Copy and paste between tabs and windows

Copy and Cut also write the shapes to the browser's clipboard as text (JSON):

```json
{ "format": "tenzoo-clipboard", "version": 1, "page": { "width": 182, "height": 257 }, "objects": [ … ] }
```

- `objects` are shapes as in the .tenzoo format.
- Ctrl+V reads the clipboard from the browser's paste event, so no permission is asked:
  - tenzoo shapes are pasted;
  - an image becomes a tracing image (for SVG you choose shapes or tracing image);
  - otherwise the shapes copied in this tab are pasted.
- Shapes read from the clipboard go through the same completion as opening a `.tenzoo` and get new ids.
- Paste from the menu uses `navigator.clipboard.readText()`; the browser may ask for permission. If reading fails, the
  shapes copied in this tab are used.
- Where the clipboard cannot be written (e.g. a page served over http), copy and paste still work within the tab.
