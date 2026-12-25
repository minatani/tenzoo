# File menu

[日本語](tenzoo-file-menu.md) | English

The "ファイル" (File) section of the menu (☰) holds the actions for creating, opening, saving, exporting and printing
figures. This document is its specification and the report on the implementation.

## Items

| Item | Shortcut | Status |
|---|---|---|
| 新規作成… (New) | – | Existing. **A title can now be given** |
| 開く… (Open) | Ctrl+O | Existing |
| 図の一覧 (Figure library) | – | Existing |
| 最近使ったファイル… (Recent files) | – | Existing. **Now also lists library figures, works in every browser, and entries can be removed one at a time** |
| 上書き保存 (Save) | Ctrl+S | Existing |
| 名前を付けて保存… (Save As) | Ctrl+Shift+S | Existing |
| コピーを保存… (Save a copy, keeping the current file) | – | **New** |
| 保存した状態に戻す… (Revert to saved) | – | **New** |
| 書き出し… (Export) | Ctrl+E | Existing |
| 前回と同じ設定でもう一度書き出す (Export again with the last settings) | – | **New** |
| エーデル形式（.edl）ですぐ書き出す (Quick export to .edl) | – | Existing |
| 用紙の設定… (Paper settings) | – | **New** (before, the output tab had to be opened by hand) |
| 印刷（実寸）… (Print at real size) | Ctrl+P | Existing. **Now shows a dialog for pages, side and dot size** |
| ファイルの情報… (File information) | – | **New** |

## Specification of the new items

### Save a copy

- Saves a copy of the current figure to a file (project `.tenzooproj` or finished data `.tenzoo`) or to the figure
  library in this browser.
- The suggested name is "current file name + のコピー" (the extension is dropped and "のコピー" is not added twice).
- Unlike Save As, the Save (Ctrl+S) target stays as it is, and the "unsaved changes" mark is not cleared. Use it to keep
  a version, or to make a separate form for handing over.
- A finished-data copy includes hidden layers and tracing images, so nothing that was in the opened file is lost.
- In browsers that write files directly (Chrome, Edge…), the copy is also added to the recent files.

### Revert to saved

- Discards unsaved changes and reads the current file again. If there are changes, tenzoo asks first (discarded changes
  cannot be undone).
- Available for files this browser can read again (opened or saved in Chrome, Edge… through File System Access) and for
  figures in the figure library. A file saved by download cannot be read again, so the menu item is unavailable and the
  reason is announced.
- A project is read with its change history, finished data with the figure only. Save keeps writing to the same file
  afterwards.

### Export again with the last settings

- Remembers the format, target layers, one file per layer, handling of dots that are too close, dot size, resolution and
  so on chosen in the export dialog, and exports with the same settings without opening the dialog.
- The settings are kept only while the page is open. If nothing has been exported yet, the export dialog opens.
- Before exporting, the settings are announced (e.g. "エーデル（.edl）、見えているレイヤ").
- Swell-paper and thermoform-master figures have their own export dialogs, so the dialog always opens for them.

### Paper settings

- Opens the output tab (paper size, orientation, output profile, double-sided mode…) and moves the focus to the tab,
  opening the panel if it was closed.

### Print

- A dialog asks for the following before the browser's print opens. The choices are kept while the page is open.
  - **Pages** (figures with two or more pages): all pages or the current page
  - **Side** (double-sided figures): front dots with back dots overlaid as hollow circles (default), front only, or back
    only (mirrored left to right, as seen with the sheet turned over)
  - **Dot size factor** (0.5 to 2; not for swell-paper figures)
- One page goes on one sheet at real size (the paper size in mm). The dialog reminds the user to set the scale to 100%
  (actual size) and the margins to none in the browser's print dialog.
- Only visible layers are printed; tracing images are not.

### File information

Lists:

- title, file name, location (written directly to a file, downloaded, or the figure library), format
- state (unsaved changes or not), time last opened or saved
- approximate size (when saved as a project), contents (pages, layers, shapes)
- whether Revert is available (with the reason when it is not), whether autosave works, the last export settings

The "図の情報…" button moves to the figure-information dialog (title, author, description; the 図 menu's item).

### Recent files

- Figures opened from or saved to the figure library are now listed too. The library works in every browser, so the
  recent files are shown in every browser's menu (before, only in browsers that read and write files directly).
- Figures deleted from the library are dropped, and renamed figures show their new name.
- Each entry has a "外す" (remove) button that removes it from the list (the file or figure itself is not deleted).

### New

- Besides paper and output profile, a title can be entered. The title and paper are announced after creation.
