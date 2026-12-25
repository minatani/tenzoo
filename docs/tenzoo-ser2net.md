# LAN の点字プリントサーバで ESA721 に送る

日本語 | [English](tenzoo-ser2net.en.md)

LAN の中に**点字プリントサーバ**（Raspberry Pi などの小さなコンピュータ）を 1 台置き、ESA721 を USB シリアル変換ケーブルでつなぐと、
同じ LAN にいる人が、ブラウザの tenzoo から ESA721 に送れます。パソコンにケーブルをつなぐ必要はありません。
Chrome・Edge のほか、ウェブシリアルのない Safari・Firefox、タブレットからも送れます。
1 台の点字プリントサーバに、ESA721 を何台もつなげます。

送るデータは、ウェブシリアルで送るとき・書き出しの「ESA721 送信用データ（.esa）」と同じバイト列です。

## 全体の形

```
                         点字プリントサーバ（esa721.local。Raspberry Pi など）
ブラウザ（tenzoo）        ┌──────────────────────────────────────────────┐
  http://esa721.local:8080/ │ websockify（ポート 8080）            ser2net │
  ──── WebSocket ────────▶│  tenzoo の配信 ＋ WebSocket → TCP  ──▶ 7211 ──┼──シリアル──▶ ESA721（1 台目）
                         │                                    ──▶ 7212 ──┼──シリアル──▶ ESA721（2 台目）
                         │                                    ──▶ 7213 ──┼──シリアル──▶ ESA721（3 台目）
                         └──────────────────────────────────────────────┘
```

- **ser2net**（版 4）が、ESA721 1 台ごとに TCP のポートを開き、シリアルポートにつなぎます。ポートは **7211** を基本とし、2 台目から **7212**・**7213** と使います。
  `max-connections: 1` で、1 台の ESA721 に同時に送れるのは 1 人だけです（ほかの人が送っている間は「使っています」と知らせます）。
- ブラウザは TCP を直接使えないので、**websockify** が WebSocket を ser2net の TCP につなぎます。websockify は、同じポート（8080）で tenzoo も配信します。
  ESA721 が何台もあるときは、アドレスの `?token=esa721-2` で送り先を分けます。
- tenzoo は、点字プリントサーバで配信しているもの（`http://esa721.local:8080/`）を開いて使います。
  GitHub Pages など https のサイトで開いた tenzoo からは、点字プリントサーバ（暗号化しない `ws://`）につなげません（ブラウザの決まり：混在コンテンツ）。
- 送り方は、ウェブシリアルのときと同じです：通信速度に合わせて少しずつ書き、プリンタからの XOFF で止め、XON で続けます（ser2net は XON・XOFF のバイトをそのまま tenzoo に渡します）。
- 点字プリントサーバで動かすプログラムは **ser2net と websockify だけ**です。tenzoo は HTML・JavaScript のファイル（`/opt/tenzoo`）で、websockify がそれを配り、使う人のブラウザの中で動きます（点字プリントサーバで tenzoo を起動する必要はなく、Node.js なども要りません）。
  ESA721 の一覧 `esa721-printers.json` も、websockify がファイルとして配り、ブラウザの tenzoo（`js/netprinter.js` の `loadPrinterList`）が「自動で探す」のときに読みます。

## 用意するもの

- 点字プリントサーバにするコンピュータ：Raspberry Pi など、Raspberry Pi OS・Debian・Ubuntu が動くもの。LAN につなぐ（有線をおすすめします）。
- ESA721 と、1 台ごとに USB シリアル変換ケーブル。
- ESA721 は、ディップスイッチで通信速度を **9600bps**、フロー制御を **XON/XOFF** にしておきます（出荷時は 1200bps）。

## 点字プリントサーバの準備（ESA721 が 1 台のとき）

### 1. 名前を esa721 にする

tenzoo の「自動で探す」は `esa721.local` を試すので、点字プリントサーバの名前を `esa721` にしておきます。

```bash
sudo hostnamectl set-hostname esa721
```

```bash
sudo apt install avahi-daemon
```

Raspberry Pi OS には avahi-daemon（mDNS）が初めから入っています。Windows 10 以降・macOS・iPadOS は、`esa721.local` をそのまま引けます。
名前が引けないネットワークでは IP アドレス（例：`http://192.168.1.50:8080/`）で開きます。ルータで IP アドレスを固定しておくと確かです。

### 2. シリアルポートの名前を確かめる

`/dev/ttyUSB0` は、抜き差しや再起動で番号が変わることがあります。`/dev/serial/by-id/` の名前を使います。

```bash
ls -l /dev/serial/by-id/
```

例：`/dev/serial/by-id/usb-FTDI_FT232R_USB_UART_A50285BI-if00-port0`

### 3. ser2net と websockify を入れる

```bash
sudo apt install ser2net websockify git
```

ser2net は版 4 が要ります（`ser2net -v` で確かめる。Debian 12・Ubuntu 24.04 は 4.x）。

### 4. ser2net の設定（/etc/ser2net.yaml）

もとの設定（例）を消して、次のようにします。`connector` の行は、手順 2 の名前に変えます。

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

- `accepter: tcp,localhost,7211`：ポート 7211 で、同じ点字プリントサーバの websockify だけを受ける（LAN には出さない）。
- `timeout: 600`：600 秒やりとりがなければ切る（ブラウザが落ちたときに、つながったままで誰も使えなくなるのを防ぐ）。
  **`options` の下ではなく、`accepter` と同じ深さに書きます**（ser2net 4.6 は、`options` の下の `timeout` を「Unknown config item」として受け付けません）。
- `max-connections: 1`・`kickolduser: false`：同時に 1 人だけ。あとからつないだ人には「Port already in use」と返して切ります（tenzoo は「ほかの人が使っています」と知らせる）。
- `banner`：つないだ人に送る名乗り。tenzoo の「自動で探す」は、`tenzoo ESA721` で始まる名乗りで ESA721 と分かります（名乗りがなくても使えます）。プリンタには送りません。
- `9600n81`：ESA721 のディップスイッチに合わせる。tenzoo の「通信速度」も同じにします。
- `local`：モデムの制御線（DCD）を見ない。
- フロー制御：tenzoo で「XON/XOFF を tenzoo が読む」（既定）にするときは、ここに `xonxoff` を**書きません**（書くと、ser2net が XON・XOFF を受け止めて、tenzoo に届かない）。
  ser2net に任せるときは `9600n81,local,xonxoff`（RTS/CTS なら `rtscts`）と書き、tenzoo で「ser2net に任せる」を選びます。

```bash
sudo systemctl enable ser2net
```

```bash
sudo systemctl restart ser2net
```

### 5. tenzoo のファイルを置く

```bash
sudo git clone --depth 1 https://github.com/minatani/tenzoo /opt/tenzoo
```

新しい版にするときは `sudo git -C /opt/tenzoo pull` です。

### 6. websockify をサービスにする

`/etc/systemd/system/tenzoo-esa721.service` を作ります。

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

- `--web=/opt/tenzoo`：同じポート（8080）で tenzoo を配信する。
- `localhost:7211`：WebSocket をつなぐ先（ser2net の 1 台目）。
- `--heartbeat=30`：30 秒ごとにブラウザへ ping を送り、切れたつながりに早く気づく。
- WebSocket は、どのパスでも受けます。tenzoo は `/websockify` を使います。

### 7. 確かめる

```bash
systemctl status ser2net tenzoo-esa721
```

```bash
ss -ltnp | grep -E ':(7211|7212|7213|8080) '
```

LAN の中のパソコンで `http://esa721.local:8080/` を開き、tenzoo が出れば準備はできています。続けて「tenzoo の設定」の手順で送ってみます。

## 複数の ESA721 をつなぐ

1 台の点字プリントサーバに ESA721 を何台もつなぐときは、ESA721 ごとに ser2net のポートを分け、websockify のトークンで送り先を選びます。

| ESA721 | ser2net のポート | ser2net の名乗り | トークン | tenzoo のアドレス |
|---|---|---|---|---|
| 1 台目 | 7211 | `tenzoo ESA721-1` | `esa721-1` | `ws://esa721.local:8080/websockify?token=esa721-1` |
| 2 台目 | 7212 | `tenzoo ESA721-2` | `esa721-2` | `ws://esa721.local:8080/websockify?token=esa721-2` |
| 3 台目 | 7213 | `tenzoo ESA721-3` | `esa721-3` | `ws://esa721.local:8080/websockify?token=esa721-3` |

### 1. ケーブルを見分ける

`ls -l /dev/serial/by-id/` で、ケーブルごとの名前を確かめます（1 本ずつ差して、増えた名前を書き留めると確かです）。
同じ型のケーブルでも、製造番号（FTDI なら `A50285BI` のような部分）で見分けられます。
製造番号のないケーブル（by-id の名前が同じになる、または出てこない）は、差した USB の口で決まる `/dev/serial/by-path/` の名前を使い、差す口を変えないようにします。

### 2. ser2net の設定を足す

`connection:` を ESA721 の数だけ並べます。名前（`&esa721-2`）・ポート・`connector`・名乗りを、それぞれ変えます。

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

3 台目は、同じように `&esa721-3`・`tcp,localhost,7213`・`tenzoo ESA721-3` で足します。書いたら `sudo systemctl restart ser2net`。

### 3. websockify にトークンの一覧を渡す

`/etc/websockify/esa721.tokens` を作ります（1 行に「トークン: つなぐ先」）。

```
esa721-1: localhost:7211
esa721-2: localhost:7212
```

サービスの `ExecStart` を、つなぐ先の代わりにトークンの一覧を使うように変えます。

```ini
ExecStart=/usr/bin/websockify --heartbeat=30 --web=/opt/tenzoo --token-plugin=TokenFile --token-source=/etc/websockify/esa721.tokens 8080
```

```bash
sudo systemctl daemon-reload
```

```bash
sudo systemctl restart tenzoo-esa721
```

トークンのない、または一覧にないトークンのアドレスにはつながりません（tenzoo は「つなげませんでした」と知らせます）。

### 4. tenzoo が読む ESA721 の一覧を置く

`/opt/tenzoo/esa721-printers.json` を作ります。tenzoo の「自動で探す」は、この一覧の ESA721 をすべて確かめ、何台も見つかれば「送る ESA721」で選べるようにします。
`name` は、どの ESA721 か分かる名前にします（tenzoo の画面と読み上げに出ます）。例では、セットしてある用紙（A4・B5）を名前に入れています。

```json
{
  "printers": [
    { "name": "ESA721-1（A4）", "url": "/websockify?token=esa721-1" },
    { "name": "ESA721-2（B5）", "url": "/websockify?token=esa721-2" }
  ]
}
```

- `url` は、点字プリントサーバからの相対（`/websockify?token=…`）で書けます。tenzoo が `ws://esa721.local:8080/websockify?token=…` に直します。
- このファイルは git の管理の外なので、`git pull` で tenzoo を新しくしても残ります。
- 読むのは、ブラウザの中の tenzoo です（websockify はファイルとして配るだけ）。書き換えたら、tenzoo でもう一度「自動で探す」を押せば反映されます（点字プリントサーバの再起動は要りません）。
- 確かめ方：`curl http://esa721.local:8080/esa721-printers.json`

### ESA721 を 1 台足すとき

1. ケーブルを差し、`ls -l /dev/serial/by-id/` で名前を確かめる。
2. `/etc/ser2net.yaml` に `connection:` を足す（次のポート：7212、7213…）。`sudo systemctl restart ser2net`
3. `/etc/websockify/esa721.tokens` に 1 行足す（トークンの一覧は、websockify が読み直すので、再起動は要りません）。
4. `/opt/tenzoo/esa721-printers.json` に 1 つ足す。

## tenzoo の設定

1. LAN の中のパソコンやタブレットで `http://esa721.local:8080/` を開く。
2. 図を開き、メニュー（☰）→「ファイル」→ **「ESA721 に送る…（ウェブシリアル・ネットワーク）」**。
3. **送り先**を「点字プリントサーバ（ネットワーク）」にする（ウェブシリアルのないブラウザでは、初めの知らせで「ネットワークの ESA721 に送る」を押す）。
4. **「自動で探す」** を押す。ESA721 が 1 台なら、そのアドレスが「点字プリントサーバのアドレス」に入ります。
   何台も見つかったときは、**「送る ESA721」** で選びます（使っている ESA721 には「ほかの人が使っています」と出ます）。
   見つからないときは、アドレスを入れて **「つながるか確かめる」**。
5. **通信速度**を ser2net の設定（ESA721 のディップスイッチ）に合わせる。**フロー制御**は ser2net の設定に合わせる（点字プリントサーバの準備の手順 4）。
6. **「送る」**。進み具合と「中止」が出ます。裏点使用モードの図は、ウェブシリアルのときと同じく、表のあとに裏を送ります。

| 項目 | 内容 |
|---|---|
| 送る ESA721 | 「自動で探す」で何台も見つかったときに出る。一覧の名前と、使えるか・ほかの人が使っているか |
| 点字プリントサーバのアドレス | `ws://esa721.local:8080/websockify` のような形（何台もあるときは `?token=esa721-2` などが付く）。`esa721.local:8080` だけでもよい（パスがなければ `/websockify` を足す）。`http://` で入れても `ws://` に直す |
| 自動で探す | 前に使ったアドレス、点字プリントサーバの一覧（`esa721-printers.json`）の ESA721、一覧がなければこのページを配信している点字プリントサーバ、`esa721.local` を同時に試す |
| つながるか確かめる | 入れたアドレスにつないで、名乗りを見てすぐ切る（何も送らない） |
| 通信速度 | 送る速さと時間の目安に使う。ser2net の設定と同じにする |
| フロー制御 | 「XON/XOFF を tenzoo が読む」（既定。ser2net に `xonxoff` を書かない）か「ser2net に任せる」 |

アドレス・通信速度・フロー制御と、前に選んだ送り先は、このブラウザに覚えます（`tenzoo:netprinter`）。次からは「送る」だけで同じ ESA721 に送れます。

| 知らせ | わけと直し方 |
|---|---|
| ESA721 は、いまほかの人（またはほかのタブ）が使っています | その ESA721 の ser2net に、ほかの人がつないでいる。終わってから送る（ほかの ESA721 があれば、そちらを選ぶ） |
| 点字プリントサーバにはつながりましたが、ESA721 の側（ser2net）が切りました | ser2net が動いていない、ポートの誤り、ESA721 のケーブルが抜けている |
| 点字プリントサーバ（…）につなげませんでした／答えません | アドレスやトークンの誤り、websockify が動いていない、別のネットワークにいる、ファイアウォール |
| https のページからは、暗号化しない ws:// のアドレス…につなげません | GitHub Pages などで開いている。点字プリントサーバの tenzoo（`http://esa721.local:8080/`）を開く |
| プリンタが「待って」と伝えています（XOFF） | ESA721 が打っている。長く続くときは紙・電源・オンラインを確かめる |

点字プリントサーバの側で原因を調べるときは、`journalctl -u ser2net -u tenzoo-esa721 -e` でログを見ます。

## LAN の中から自動で見つける（検討）

### ブラウザにできないこと

- **TCP・UDP を直接使えない**：ser2net に直接つなぐことも、ブロードキャストで呼びかけることもできない（だから websockify が要る）。
- **mDNS・DNS-SD で機械を探せない**：`esa721.local` のような名前を引くことは OS がしてくれるが、「LAN にある点字プリントサーバの一覧」を受け取るしくみがない。
- **LAN のアドレスの範囲が分からない**：ブラウザは自分の IP アドレスを隠す（WebRTC でも mDNS の名前になる）。
- **範囲を総当たりで試すのは向かない**：254 か所×ポートを試すと時間がかかり、ブラウザのローカル ネットワークへのアクセスの許可やセキュリティ製品に止められ、ほかの機械にもつないでしまう。

### 採った方法

1. **tenzoo を点字プリントサーバから開く**：tenzoo を配信している機械が、そのまま点字プリントサーバ。いちばん確かな手がかりです。
2. **点字プリントサーバが ESA721 の一覧を配る**（`esa721-printers.json`）：何台つないでも、名前つきで全部見つかる。
3. **決まった名前を試す**（`esa721.local`）：tenzoo を別の場所から開いたときの手がかり。
4. **名乗りで確かめる**：つないで ser2net の名乗りを見る。`tenzoo ESA721…` なら ESA721、`Port already in use` ならほかの人が使っている、すぐ切れたら ser2net の側の不具合。名乗りを見たらすぐ切り、何も送らない。
5. 候補を同時に確かめ、ESA721 と名乗ったもの → 名乗りのないもの → 使っているものの順に並べる。

つまり、**点字プリントサーバの名前を `esa721` にし、ser2net に名乗り（`banner`）を書き、ESA721 が何台もあれば一覧を置けば、「自動で探す」で見つかります**。

| ほかの案 | 判断 |
|---|---|
| アドレスの範囲を総当たりで試す | とらない（遅く、止められる） |
| ser2net の `mdns: true` で `_iostream._tcp` を知らせる | ブラウザからは受け取れない。`avahi-browse -rt _iostream._tcp` などのツールで ESA721 を探すのには使える（任意） |
| ESA721 ごとに websockify を動かす（ポート 8080・8081…） | 動くが、ポートとサービスが増える。トークンで 1 つにまとめた |

## セキュリティ

- 点字プリントサーバのつながりは、**暗号化も認証もありません**。同じ LAN の人は誰でも ESA721 に送れます。インターネットには出さないでください（ルータでポートを開けない）。
- 使う人を絞るときは、ファイアウォールで LAN の範囲だけにします（例：`sudo ufw allow from 192.168.1.0/24 to any port 8080 proto tcp`）。
- ser2net の `accepter` を `localhost` にしておくと、ser2net のポート（7211〜）には、点字プリントサーバの websockify しかつなげません。
- LAN の外から使うときは、VPN（WireGuard など）を使います。
