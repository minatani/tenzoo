# Sending to the ESA721 over Web Serial

[日本語](tenzoo-web-serial.md) | English

tenzoo can now send a figure straight to the ESA721 braille embosser through the browser's Web Serial API. The bytes
sent are the same as the exported "ESA721 送信用データ (.esa)" (the format of edlprt in minatani/dotplotkit and of
Edel's print program EBP).

## How to use it

1. Connect the ESA721 to a serial port (for example with a USB-serial cable). Switch it on and check the speed and flow
   control set by its DIP switches.
2. Set SW3 for B5 or A4 paper, run the paper with the FF switch and load it (that becomes the origin).
3. Menu (☰) → ファイル → **「ESA721 に送る…（ウェブシリアル）」** (Send to the ESA721, Web Serial).
4. Choose the layers, close dots, printing by dot size, aspect correction, speed and flow control. The dialog shows the
   paper, sheets, dots, bytes and an estimated sending time.
5. Press **「ポートを選んで送る」** (Choose a port and send) and pick the ESA721's port in the browser's list. Later sends
   use 「送る」 (Send) with the same port, without choosing again, while the page stays open.
6. While sending, the progress (bytes, %, time left) and 「中止」 (Stop) are shown; the end is announced.

## Specification

- **Where it works**: desktop Chrome and Edge (browsers with Web Serial), on an https page or a page on this computer
  (http://localhost, http://127.0.0.1). Elsewhere (phones, Safari, Firefox, another PC's http address) tenzoo says it is
  not available and **recommends saving in Edel format (`.edl`)** instead, to print from Edel's print program EBP (a
  figure of several pages becomes a `.sebk`, a duplex figure a front and a back `.edl`). Saving ESA721 data (`.esa`) can
  also be chosen.
- **Line settings**: 8 data bits, 1 stop bit, no parity. Speed 1200, 2400, 4800 or 9600 bps (default 9600; a new ESA721
  is set to 1200). Flow control XON/XOFF (default), RTS/CTS or none. The speed and flow control are remembered in this
  browser (`tenzoo:serial`). The settings follow dotplotkit's notes (9600 bps, 8 bit, 1 stop, XON/XOFF).
- **XON/XOFF**: Web Serial has no XON/XOFF, so tenzoo reads the bytes from the printer, stops writing on XOFF (0x13) and
  goes on at XON (0x11). While stopped it shows that the printer asked to wait (XOFF). ESA721 data never contains 0x11 or
  0x13 (coordinates are characters from 32 up; commands are ESC, CR, FF, GS); if it did, tenzoo would refuse to send.
- **Pacing**: data already in the OS or the cable still goes out after an XOFF, so tenzoo writes 16 bytes at a time at
  the line speed and keeps at most about 100 ms of unsent data (about 96 bytes at 9600 bps). It waits until the last
  data has left the line before closing the port. With the tab in the background the browser slows its timers, so
  sending becomes slower (the data is not damaged).
- **What is sent**:
  - A one-sided figure: one sheet per page (layer `page`), sent one after another (each sheet `ESC ESC G` …
    `CR FF ESC ESC D 1`); pages without dots are skipped. A one-page figure gives the same bytes as the exported `.esa`.
  - A double-sided figure: the front (same as `-front.esa`); then 「表を送りました」 (Front sent) says: 「裏面印刷時に用紙を
    保持するために余分に1枚用紙が必要になります。ESA721で紙送りをして用紙を切り離し紙を裏返してセットした後に『裏のデータを送信する』
    を押してください。」 (one extra sheet is needed to hold the paper when printing the back; feed the paper on the ESA721,
    tear it off, turn it over, load it, then press 「裏のデータを送信する」, Send the back data); that button sends the back
    (same as `-back.esa`, mirrored). The text is `BACK_SIDE_MESSAGE` in `js/serial.js`.
  - Close dots: as in export, tenzoo asks first if there are any ("send as is", "merge and send", "check").
  - Braille-paper figures only; ink, swell-paper and thermoform figures get a message. A figure for another embosser is
    snapped to the ESA721 grid, and tenzoo says so.
- **Stopping**: 「中止」 (or Escape) stops writing and closes the port. The printer embosses what it has received, so
  tenzoo says to switch it off to stop at once and to load the paper again before sending again.
- **Errors**: if the port cannot be opened (used by another program or tab, unplugged) tenzoo says why and asks for a
  port again next time. If no port is chosen, it says nothing was sent.
- **Code**: the line handling is `js/serial.js` (no DOM; tests use a fake port and clock), the data comes from
  `documentToESAPages` and `documentToESADuplex` in `js/io/print.js`, and the UI is `sendDialog` and `sendPart` in
  `js/app.js`. The close-dots question is now `askNearDots`, shared with export.
