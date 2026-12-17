# Help menu

[日本語](tenzoo-help-menu.md) | English

The "ヘルプ" (Help) section of the menu (☰) collects items for looking things up, learning, and finding out about this
tenzoo.
This document is the specification and the implementation report.

## Items

| Item | Shortcut | What it does |
|---|---|---|
| Find a command… | F1 | **New**. Find a menu item by name and run it |
| How to use | – | Existing (how drawing works, screen-reader use, shortcuts) |
| Keyboard shortcuts… | ? | **New**. The shortcut table, filtered by key or description |
| Manuals (list of documents)… | – | **New**. Opens tenzoo's documents in a new tab |
| Tactile graphics rules (guide) | – | Existing |
| Practice by copying… | – | Existing |
| Open an example figure… | – | **New** |
| What's new in this version… | – | **New** |
| Check for a new version | – | **New** |
| Data stored in this browser… | – | **New** |
| Information for reporting a problem or request… | – | **New** |
| About tenzoo | – | Existing |

## Specification of the new items

### Find a command (F1)

- Searches every menu item (except hidden ones) by its name, its section name (Edit, View and so on) and its shortcut.
- Words separated by spaces must all match (for example "編集 位置" finds "paste in place"). Full-width and half-width
  characters, upper and lower case, and katakana and hiragana are treated alike ("がいど" finds "ガイド").
- Order: items whose name starts with the first word, then items whose name contains it, then items where it is in
  the section or shortcut; ties keep the menu order. Up to 40 items are shown.
- Enter in the field runs the top item, and Down arrow moves into the list (Up and Down move, Enter runs).
- Running an item is the same as pressing it in the menu. Unavailable items (such as Cut with nothing selected) are
  marked "unavailable now" and running one announces why. Checkbox items also read whether they are on or off.
- The number found is announced as you type.
- F1 is ignored in text fields and while a dialog is open. tenzoo takes it before the browser's own help.

### Keyboard shortcuts (?)

The same table as in "How to use", in its own dialog, filtered by key or description with the field at the top (for
example "Ctrl" or "ガイド").
The table is `SHORTCUTS` in `js/help.js`, which "How to use" also uses. A test checks that every shortcut written in the
menu is in this table.

### Manuals (list of documents)

Opens tenzoo's documents in help.html (the document reader) in a new tab, in Japanese and English:

- Script quick start, function reference and specification
- The Edit, View, Insert, Figure and Help menus
- Tactile graphics guidelines

The table of documents help.html shows is now also in `js/help.js` (`DOC_LIST`), shared with the app. All documents are
cached for offline use, so once opened they can be read without a network.

### Open an example figure

Opens one of 14 figures (examples/*.tenzoo) made by running the script examples (examples/*.tzs).

- It replaces the current figure, asking first when there are unsaved changes.
- The opened figure is treated as a new unnamed figure (there is no overwrite target, so you name it when saving).
- Example figures are cached for offline use too.

### What's new in this version

Shows the current version number and its changes.

### Check for a new version

- Reads sw.js from the server without the cache and compares the version written there (`tenzoo-vX`) with the current
  one.
- When there is a newer version, it asks the service worker to update and offers "Reload". It autosaves first, so the
  figure comes back.
- When it is up to date, or cannot check (offline and so on), it says so.

### Data stored in this browser

- Shows whether there is an autosave, and how many figures in the figure list, parts and recent files there are.
- Shows the usage and the browser's quota estimate (`navigator.storage.estimate`; browsers without it are told so).
- Shows whether the data is "persistent", and if not, "Make persistent" asks for it (`navigator.storage.persist`; the
  browser decides).
- Explains that the data lives only in this browser on this device, and clearing site data removes it.

### Information for reporting a problem or request

Builds a text with the version, browser (User-Agent), language, screen size, network state, whether it runs as an
installed app, the offline cache state, paper, output profile, counts of pages, layers, shapes and dots, and storage
usage, and lets you copy it.

- It does not include the figure's contents, title or file name.
- It is not sent anywhere. You copy it and paste it into your message yourself.
