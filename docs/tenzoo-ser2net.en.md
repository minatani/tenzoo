# Sending to ESA721s on a LAN braille print server

[日本語](tenzoo-ser2net.md) | English

Put one **braille print server** (a small computer such as a Raspberry Pi) on the LAN and connect the ESA721 to it with a
USB serial cable: anyone on the same LAN can then send to the ESA721 from tenzoo in a browser, with no cable to their own
computer. Besides Chrome and Edge, this also works from Safari, Firefox and tablets, which have no Web Serial.
One braille print server can have several ESA721s.

The data sent are the same bytes as with Web Serial and as the exported 「ESA721 送信用データ（.esa）」 (ESA721 data).

## How it fits together

```
                         Braille print server (esa721.local, e.g. a Raspberry Pi)
Browser (tenzoo)         ┌──────────────────────────────────────────────┐
  http://esa721.local:8080/ │ websockify (port 8080)               ser2net │
  ──── WebSocket ────────▶│  serves tenzoo + WebSocket → TCP   ──▶ 7211 ──┼──serial──▶ ESA721 (1st)
                         │                                    ──▶ 7212 ──┼──serial──▶ ESA721 (2nd)
                         │                                    ──▶ 7213 ──┼──serial──▶ ESA721 (3rd)
                         └──────────────────────────────────────────────┘
```

- **ser2net** (version 4) opens one TCP port per ESA721 and connects it to the serial port. The base port is **7211**;
  further printers use **7212** and **7213**. With `max-connections: 1`, only one person can send to one ESA721 at a time
  (while someone else is sending, tenzoo says it is in use).
- A browser cannot use TCP directly, so **websockify** connects WebSocket to ser2net's TCP port. websockify also serves
  tenzoo on the same port (8080). With several ESA721s, `?token=esa721-2` in the address selects the printer.
- Use tenzoo as served by the braille print server (`http://esa721.local:8080/`). tenzoo opened from an https site such
  as GitHub Pages cannot reach the braille print server (unencrypted `ws://`) — a browser rule (mixed content).
- Sending works as with Web Serial: tenzoo writes a little at a time at the line speed, stops on XOFF from the printer
  and goes on at XON (ser2net passes the XON and XOFF bytes through to tenzoo).
- The only programs running on the braille print server are **ser2net and websockify**. tenzoo is a set of HTML and
  JavaScript files (`/opt/tenzoo`); websockify serves them and they run in each user's browser (there is no need to
  start tenzoo on the server, and no Node.js or the like is needed). The ESA721 list `esa721-printers.json` is also
  served as a file by websockify and read by tenzoo in the browser (`loadPrinterList` in `js/netprinter.js`) on Find
  automatically.

## What you need

- A computer for the braille print server: a Raspberry Pi or similar running Raspberry Pi OS, Debian or Ubuntu, connected
  to the LAN (wired is recommended).
- The ESA721s, with one USB serial cable each.
- Set each ESA721's DIP switches to **9600 bps** and **XON/XOFF** flow control (the factory setting is 1200 bps).

## Setting up the braille print server (one ESA721)

### 1. Name it esa721

tenzoo's 「自動で探す」 (Find automatically) tries `esa721.local`, so name the braille print server `esa721`.

```bash
sudo hostnamectl set-hostname esa721
```

```bash
sudo apt install avahi-daemon
```

Raspberry Pi OS has avahi-daemon (mDNS) installed already. Windows 10 and later, macOS and iPadOS resolve `esa721.local`
as is. On a network where the name does not resolve, open it by IP address (e.g. `http://192.168.1.50:8080/`); a fixed
address set on the router makes this reliable.

### 2. Find the serial port name

`/dev/ttyUSB0` can change number after replugging or a reboot. Use the name under `/dev/serial/by-id/`.

```bash
ls -l /dev/serial/by-id/
```

Example: `/dev/serial/by-id/usb-FTDI_FT232R_USB_UART_A50285BI-if00-port0`

### 3. Install ser2net and websockify

```bash
sudo apt install ser2net websockify git
```

ser2net version 4 is needed (check with `ser2net -v`; Debian 12 and Ubuntu 24.04 ship 4.x).

### 4. ser2net settings (/etc/ser2net.yaml)

Replace the example settings with the following. Change the `connector` line to the name from step 2.

```yaml
%YAML 1.1
---
connection: &esa721-1
  accepter: tcp,localhost,7211
  enable: on
  timeout: 600
  connector: serialdev,/dev/serial/by-id/usb-FTDI_FT232R_USB_UART_A50285BI-if00-port0,9600n81,local
  options:
    max-connections: 1
    kickolduser: false
    banner: "tenzoo ESA721-1\r\n"
```

- `accepter: tcp,localhost,7211`: port 7211, accepting only websockify on the same braille print server (not exposed to
  the LAN).
- `timeout: 600`: close the connection after 600 seconds with no traffic (so a crashed browser does not hold the printer
  forever). **Write it at the same level as `accepter`, not under `options`** (ser2net 4.6 rejects `timeout` under
  `options` as an "Unknown config item").
- `max-connections: 1` and `kickolduser: false`: one person at a time. A later connection gets "Port already in use"
  and is closed (tenzoo says someone else is using it).
- `banner`: the greeting sent to whoever connects. tenzoo's Find automatically recognizes an ESA721 by a greeting that
  starts with `tenzoo ESA721` (it also works without a banner). It is not sent to the printer.
- `9600n81`: match the ESA721 DIP switches. Set tenzoo's 「通信速度」 (line speed) to the same.
- `local`: ignore the modem control line (DCD).
- Flow control: when tenzoo reads XON/XOFF (the default), **do not** add `xonxoff` here (ser2net would then take the XON
  and XOFF bytes and tenzoo would not see them). To leave it to ser2net, write `9600n81,local,xonxoff` (or `rtscts`
  for RTS/CTS) and choose 「ser2net に任せる」 (leave it to ser2net) in tenzoo.

```bash
sudo systemctl enable ser2net
```

```bash
sudo systemctl restart ser2net
```

### 5. Put the tenzoo files in place

```bash
sudo git clone --depth 1 https://github.com/minatani/tenzoo /opt/tenzoo
```

To update, run `sudo git -C /opt/tenzoo pull`.

### 6. Run websockify as a service

Create `/etc/systemd/system/tenzoo-esa721.service`.

```ini
[Unit]
Description=Braille print server for ESA721 (tenzoo)
After=network-online.target ser2net.service
Wants=network-online.target

[Service]
ExecStart=/usr/bin/websockify --heartbeat=30 --web=/opt/tenzoo 8080 localhost:7211
DynamicUser=yes
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
```

```bash
sudo systemctl enable --now tenzoo-esa721
```

- `--web=/opt/tenzoo`: serve tenzoo on the same port (8080).
- `localhost:7211`: where WebSocket connections go (ser2net's first printer).
- `--heartbeat=30`: ping the browser every 30 seconds to notice dead connections sooner.
- WebSocket is accepted on any path. tenzoo uses `/websockify`.

### 7. Check

```bash
systemctl status ser2net tenzoo-esa721
```

```bash
ss -ltnp | grep -E ':(7211|7212|7213|8080) '
```

On a computer on the LAN, open `http://esa721.local:8080/`. If tenzoo appears, the server is ready. Then send a test
page with the steps in "tenzoo settings".

## Connecting several ESA721s

To connect several ESA721s to one braille print server, give each ESA721 its own ser2net port and pick the printer with
a websockify token.

| ESA721 | ser2net port | ser2net greeting | Token | Address in tenzoo |
|---|---|---|---|---|
| 1st | 7211 | `tenzoo ESA721-1` | `esa721-1` | `ws://esa721.local:8080/websockify?token=esa721-1` |
| 2nd | 7212 | `tenzoo ESA721-2` | `esa721-2` | `ws://esa721.local:8080/websockify?token=esa721-2` |
| 3rd | 7213 | `tenzoo ESA721-3` | `esa721-3` | `ws://esa721.local:8080/websockify?token=esa721-3` |

### 1. Tell the cables apart

Check each cable's name with `ls -l /dev/serial/by-id/` (plugging them in one at a time and noting the new name is the
surest way). Cables of the same model are told apart by their serial number (the part like `A50285BI` for FTDI).
For cables with no serial number (the by-id names are the same, or missing), use the `/dev/serial/by-path/` name, which
depends on the USB socket, and keep each cable in the same socket.

### 2. Add ser2net settings

Repeat `connection:` once per ESA721, changing the name (`&esa721-2`), port, `connector` and greeting.

```yaml
%YAML 1.1
---
connection: &esa721-1
  accepter: tcp,localhost,7211
  enable: on
  timeout: 600
  connector: serialdev,/dev/serial/by-id/usb-FTDI_FT232R_USB_UART_A50285BI-if00-port0,9600n81,local
  options:
    max-connections: 1
    kickolduser: false
    banner: "tenzoo ESA721-1\r\n"

connection: &esa721-2
  accepter: tcp,localhost,7212
  enable: on
  timeout: 600
  connector: serialdev,/dev/serial/by-id/usb-FTDI_FT232R_USB_UART_A6008XYZ-if00-port0,9600n81,local
  options:
    max-connections: 1
    kickolduser: false
    banner: "tenzoo ESA721-2\r\n"
```

Add a third the same way with `&esa721-3`, `tcp,localhost,7213` and `tenzoo ESA721-3`. Then run
`sudo systemctl restart ser2net`.

### 3. Give websockify a token list

Create `/etc/websockify/esa721.tokens` (one "token: target" per line).

```
esa721-1: localhost:7211
esa721-2: localhost:7212
```

Change the service's `ExecStart` to use the token list instead of a single target.

```ini
ExecStart=/usr/bin/websockify --heartbeat=30 --web=/opt/tenzoo --token-plugin=TokenFile --token-source=/etc/websockify/esa721.tokens 8080
```

```bash
sudo systemctl daemon-reload
```

```bash
sudo systemctl restart tenzoo-esa721
```

An address with no token, or with a token not in the list, does not connect (tenzoo says it could not connect).

### 4. Put the ESA721 list for tenzoo in place

Create `/opt/tenzoo/esa721-printers.json`. tenzoo's Find automatically checks every ESA721 in this list and, if it finds
several, lets you pick one with 「送る ESA721」 (ESA721 to send to). Make `name` say which ESA721 it is (it is shown on
screen and read out). The example names each by the paper loaded in it (A4, B5).

```json
{
  "printers": [
    { "name": "ESA721-1（A4）", "url": "/websockify?token=esa721-1" },
    { "name": "ESA721-2（B5）", "url": "/websockify?token=esa721-2" }
  ]
}
```

- `url` can be relative to the braille print server (`/websockify?token=…`). tenzoo turns it into
  `ws://esa721.local:8080/websockify?token=…`.
- This file is not tracked by git, so it stays when tenzoo is updated with `git pull`.
- It is read by tenzoo in the browser (websockify only serves it as a file). After editing it, press Find automatically
  again in tenzoo (no server restart is needed).
- To check: `curl http://esa721.local:8080/esa721-printers.json`

### Adding one more ESA721

1. Plug in the cable and check its name with `ls -l /dev/serial/by-id/`.
2. Add a `connection:` to `/etc/ser2net.yaml` (the next port: 7212, 7213, …). Run `sudo systemctl restart ser2net`.
3. Add a line to `/etc/websockify/esa721.tokens` (websockify reads the token list again on each connection, so no
   restart is needed).
4. Add an entry to `/opt/tenzoo/esa721-printers.json`.

## tenzoo settings

1. On a computer or tablet on the LAN, open `http://esa721.local:8080/`.
2. Open a figure, then menu (☰) → 「ファイル」 → **「ESA721 に送る…（ウェブシリアル・ネットワーク）」** (Send to the ESA721).
3. Set **送り先** (destination) to 「点字プリントサーバ（ネットワーク）」 (braille print server). In a browser without Web
   Serial, press 「ネットワークの ESA721 に送る」 (send to a network ESA721) in the first message.
4. Press **「自動で探す」** (Find automatically). With one ESA721, its address goes into 「点字プリントサーバのアドレス」
   (braille print server address). If several are found, choose one in **「送る ESA721」** (an ESA721 in use shows
   「ほかの人が使っています」). If nothing is found, enter the address and press **「つながるか確かめる」** (Check the
   connection).
5. Set **通信速度** (line speed) to the ser2net setting (the ESA721 DIP switches). Set **フロー制御** (flow control) to
   match ser2net (step 4 of the server setup).
6. Press **「送る」** (Send). Progress and 「中止」 (Stop) are shown. A double-sided figure sends the front, then the
   back, as with Web Serial.

| Item | What it does |
|---|---|
| ESA721 to send to | Shown when Find automatically finds several. The name from the list, and whether it is free or in use |
| Braille print server address | Like `ws://esa721.local:8080/websockify` (with `?token=esa721-2` etc. when there are several). `esa721.local:8080` alone also works (`/websockify` is added when there is no path). `http://` is turned into `ws://` |
| Find automatically | Tries, at the same time: the address used before, the ESA721s in the server's list (`esa721-printers.json`), or, with no list, the braille print server serving this page, and `esa721.local` |
| Check the connection | Connects to the address entered, reads the greeting and disconnects at once (sends nothing) |
| Line speed | Used for the sending pace and the time estimate. Make it the same as ser2net |
| Flow control | 「XON/XOFF を tenzoo が読む」 (tenzoo reads XON/XOFF; the default, with no `xonxoff` in ser2net) or 「ser2net に任せる」 (leave it to ser2net) |

The address, line speed, flow control and the last destination are remembered in this browser (`tenzoo:netprinter`), so
next time 「送る」 sends to the same ESA721.

| Message | Cause and fix |
|---|---|
| ESA721 は、いまほかの人…が使っています (someone else is using the ESA721) | Someone else is connected to that ESA721's ser2net. Send when they have finished (or choose another ESA721) |
| 点字プリントサーバにはつながりましたが、ESA721 の側（ser2net）が切りました (the server answered but ser2net closed) | ser2net is not running, the port is wrong, or the ESA721 cable is unplugged |
| 点字プリントサーバ（…）につなげませんでした／答えません (cannot reach the server / no answer) | Wrong address or token, websockify not running, a different network, or a firewall |
| https のページからは、暗号化しない ws:// のアドレス…につなげません (no ws:// from an https page) | tenzoo is open from GitHub Pages or similar. Open the braille print server's tenzoo (`http://esa721.local:8080/`) |
| プリンタが「待って」と伝えています（XOFF） (the printer says wait) | The ESA721 is printing. If it lasts long, check the paper, power and online state |

To look into a problem on the braille print server, read the logs with `journalctl -u ser2net -u tenzoo-esa721 -e`.

## Finding it on the LAN automatically (study)

### What a browser cannot do

- **No direct TCP or UDP**: it can neither connect to ser2net directly nor call out by broadcast (hence websockify).
- **No mDNS or DNS-SD browsing**: the OS resolves names like `esa721.local`, but there is no way to get a list of the
  braille print servers on the LAN.
- **The LAN address range is unknown**: browsers hide their own IP address (WebRTC gives an mDNS name too).
- **Trying every address does not suit**: 254 addresses times the ports is slow, runs into the browser's local network
  permission and security software, and connects to other machines.

### What we do

1. **Open tenzoo from the braille print server**: the machine serving tenzoo is the braille print server — the surest
   clue.
2. **The server hands out its list of ESA721s** (`esa721-printers.json`): however many are connected, all are found,
   with names.
3. **Try a known name** (`esa721.local`): the clue when tenzoo was opened from somewhere else.
4. **Check the greeting**: connect and read ser2net's greeting. `tenzoo ESA721…` means an ESA721, `Port already in use`
   means someone else is using it, and an immediate close means a problem on the ser2net side. Disconnect as soon as the
   greeting is read; nothing is sent.
5. Check the candidates at the same time and order them: those greeting as an ESA721, then those with no greeting, then
   those in use.

So **if the braille print server is named `esa721`, ser2net has a greeting (`banner`), and there is a list when there are
several ESA721s, Find automatically finds them**.

| Other option | Decision |
|---|---|
| Try every address in the range | Not taken (slow and blocked) |
| Announce `_iostream._tcp` with ser2net's `mdns: true` | Browsers cannot receive it. It can help tools such as `avahi-browse -rt _iostream._tcp` find the ESA721s (optional) |
| One websockify per ESA721 (ports 8080, 8081, …) | Works, but adds ports and services. Tokens put it all on one |

## Security

- The braille print server's connections have **no encryption and no authentication**. Anyone on the same LAN can send
  to the ESA721s. Do not expose them to the internet (do not open ports on the router).
- To limit who can use it, allow only the LAN range in a firewall (e.g.
  `sudo ufw allow from 192.168.1.0/24 to any port 8080 proto tcp`).
- With ser2net's `accepter` on `localhost`, only websockify on the braille print server can reach ser2net's ports
  (7211 and up).
- From outside the LAN, use a VPN (such as WireGuard).
