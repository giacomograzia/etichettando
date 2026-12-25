<img src="docs/icon.png" alt="" width="96">

# Etichettando

[Italiano](README.it.md)

A label editor for Zebra printers. It runs in your browser, works offline and sends ZPL straight to the printer: network printers **need no driver**.

![Gallery](docs/gallery.png)

It was created for the **Zebra ZM400**.

## Features

- Home gallery with ready-made templates and your saved labels.
- Free-form editing: text, barcodes (Code 128), QR codes, lines, boxes and images. Double-click to type on the label, right-click to copy, paste, rotate and center.
- Save designs, and export or import them as files.
- Carrier labels from a PDF, photo or scan, cropped and fitted to your label size.
- Batches: load many files or multi-page PDFs at once, split sheets that hold several labels, review everything on one screen and print. [How it works](#many-labels-at-once).
- Print history with the size of each entry, to review and reprint labels.
- Tear-off stub filled in with data read from the label (carrier, recipient, city, order, tracking). If nothing is recognized, it stays empty. [See the examples](#examples).
- Preset and custom sizes, with a test label to check the edges.
- Printer settings and calibration from the editor.
- English and Italian interface.
- Optional Mac app for the Dock.

![Editor](docs/editor.png)

## Getting started

### Installer

Download the file for your computer from the [releases page](https://github.com/giacomograzia/etichettando/releases). Node.js is included.

| Computer | File |
|---|---|
| Mac with Apple Silicon (M1 or later) | `-mac-arm64.dmg` |
| Intel Mac | `-mac-intel.dmg` |
| Windows 10 or later, 64-bit | `-windows.exe` |

On Linux, use the [project folder](#from-the-project-folder).

**Mac.** Open the `.dmg` and drag **Etichettando** onto Applications. The first time, macOS blocks the app because it is not signed with a paid Apple account: click **Done**, then go to System Settings → Privacy & Security and click **Open Anyway**. To quit, right-click the Dock icon → **Quit**.

**Windows.** Open the `.exe`; no administrator rights are needed. It is not signed, so SmartScreen may appear: click **More info → Run anyway**. While the program is running there is a minimized window in the taskbar: close it to quit.

The editor opens in your browser at <http://localhost:8421>. Designs and the printer connection survive updates: they are kept in `~/Library/Application Support/Etichettando` (Mac) or `%APPDATA%\Etichettando` (Windows).

**Updates.** When a new version is out, the home screen shows a notice: click **Update** and the program downloads it from GitHub, checks it, replaces itself and reopens. Versions up to 1.4.0 do not have this feature: install the next one by hand, once. To look for updates, the program contacts GitHub at most once a day while in use; without internet everything else still works.

### From the project folder

1. Install [Node.js](https://nodejs.org) 18 or later.
2. Download this repository (**Code → Download ZIP**) and unzip it.
3. Double-click `Start.command` (Mac) or `Start.bat` (Windows). Or, from a terminal, run `npm start` and open <http://localhost:8420>.

You do not need `npm install`. If macOS blocks `Start.command` because it was downloaded, use `npm start` or allow it in System Settings → Privacy & Security.

### Mac app for the Dock

Double-click `Create Mac app.command`. It creates **Etichettando** in the Applications folder of your user account; drag it to the Dock.

- Click it to start the program and open the editor in your browser. If the editor is already open, it returns to that tab (Safari, Chrome, Brave, Edge, Vivaldi and Opera). macOS asks once for permission to control the browser.
- Right-click it and choose **Quit** to stop the program.
- macOS may ask for access to the folder that contains the project: the app needs it to start.
- If you move the project folder, create the app again.

### One program, one tab

Only one copy of the program runs at a time. If you open the editor in a second tab of the same browser, the new tab takes over, unsaved work included, and the old one is set aside.

## Many labels at once

Click **From a carrier PDF** and select several files, or drag them onto the home screen. With several files, or a PDF with several pages, all the labels appear on one screen.

- If each sheet holds several labels, set the columns and rows. Empty spaces are skipped. For a single one-page sheet, click **Several labels on this sheet** in the crop window.
- Click a label to edit it. The **⋯** menu lets you adjust the crop, duplicate, save or remove it.
- **Print** sends the selected labels one at a time. If you stop, or the printer does not respond, the ones already sent are marked and deselected: print again to continue.

A batch holds up to 300 labels and stays open until you leave it.

### Order contents from Shopify

Export your orders from Shopify as CSV and click **Shopify orders (CSV)** in the batch, or drop the file together with the labels. Each label is matched to its order by order number, recipient and place, and the items are printed on the stub. An extra middle name or surname is fine when only one customer fits. If several orders are possible, or another customer has the same surname, the label is flagged and you choose the order.

## Print history

Every label you print appears at the bottom of the home screen, with its size on disk. Open an entry to see its labels and reprint one or all of them. Only the printed image is kept, compressed, never the original file. Nothing is deleted automatically: remove single entries, or click **Clear**.

The history contains recipients' names and addresses. It stays on your computer, in `dati/stampe/`, but with `--lan` other computers on the network can see and delete it too.

## Examples

On the home screen choose **From a carrier PDF**, pick the label you received and click **Use this label**. The editor crops it, fits it to your roll and fills in the tear-off stub. You can then edit everything and print.

The sample files are in [`examples/`](examples), so you can try them yourself. Names, addresses and codes are invented; carrier names are only there to show recognition.

**Parcel locker label.** The carrier name is only in the logo and the barcode is vertical.
[`locker.pdf`](examples/locker.pdf)

![InPost locker label and the printable label with its stub](docs/example-locker.png)

**Label printed sideways on an A4 page.** The empty part of the page is removed. The stub shows both the carrier and the platform.
[`returns-a4.pdf`](examples/returns-a4.pdf)

![Sideways A4 label and the printable label with its stub](docs/example-returns-a4.png)

**A carrier the program does not know.** The name is taken from the heading.
[`unlisted-carrier.pdf`](examples/unlisted-carrier.pdf)

![Label from an unlisted carrier and the printable label with its stub](docs/example-unlisted-carrier.png)

**A picture instead of a PDF.** All the text is read with OCR.
[`scan.jpg`](examples/scan.jpg)

![Label picture and the printable label with its stub](docs/example-scan.png)

## How data extraction works

Everything happens in your browser: the label is never uploaded, and no AI service is involved.

1. **Text.** The text stored in the PDF is read with its position, size and direction, then grouped into lines. Photos and scans have no text, so OCR reads it.
2. **Barcodes.** Barcodes are decoded from the picture, including vertical ones.
3. **Logos.** Text and barcodes are blanked out, and OCR reads what is left. This finds names that exist only as a logo, including white on black.
4. **Fields.** Rules look for words such as *Ship to*, *Destinatario*, *Empfänger*, *Order* or *Waybill* and take the value beside or below them. Postcode formats identify the city line. Without a recipient heading, the address is used only if there is just one.
5. **Tracking.** Known number formats come first (UPS `1Z…`, international postal codes such as `RR…IT`, DPD and others), then labelled numbers, then the widest barcode.
6. **Carrier.** About 100 carriers are recognized by name or number format. When there are several, the one written largest comes first. The selling platform, such as Vinted Go, is added after it. For any other carrier, the program looks for a prominent name containing a word such as *Express*, *Courier* or *Logistics*.

No program can recognize every carrier. If one is missed, type it on the stub by hand, or add a line to [`public/vettori.js`](public/vettori.js).

## File formats

| | Format | Notes |
|---|---|---|
| Import a carrier label | PDF, JPG, PNG, WebP | Added to the label as an image; several files or pages open as a batch |
| Add an image or logo | JPG, PNG, WebP | Converted to black and white for printing |
| Save, export and import designs | JSON (`.json`) | Can be edited again; images are included in the file |
| Print | ZPL | Sent to the printer as an image, so it prints as shown in the preview |
| Print from the browser | Any installed printer | You can also choose **Save as PDF** in the print window |

Saved designs are JSON files in `dati/design/`. To back them up or move them to another computer, use **Export file** and **Import file**, or copy that folder.

ZebraDesigner files (`.lbl`, `.nlbl`) and `.zpl` files cannot be imported.

A design file is plain text, with sizes in millimeters. `taglio` is the height of the tear-off stub and `inverti` means the top edge comes out first:

```json
{
  "nome": "Example",
  "formato": { "w": 102, "h": 173, "taglio": 18, "inverti": true },
  "elementi": [
    { "t": "testo", "x": 6, "y": 30, "w": 60, "h": 8, "corpo": 5, "testo": "Hello" },
    { "t": "barre", "x": 6, "y": 45, "w": 80, "h": 20, "testo": "12345678" }
  ]
}
```

## Connecting the printer

Open a label and, in the **Printer** panel, choose:

- **Network:** IP address and port, usually `9100`. This covers Zebra printers with a network card, print servers, and routers that share a USB printer on port 9100 (use the router's address).
- **Installed on this computer** (Mac and Linux): a USB printer already added to the system.

On Windows, for a USB printer, use **Print from the browser with the installed driver**. Calibration and settings from the editor need a network connection to the printer.

## New roll or different size

1. Choose the size.
2. In **Printer**, click **Send settings**. This replaces the settings saved in the printer and turns off automatic feeding at power-up and when the printhead closes.
3. Click **Calibrate roll**: a few blank labels come out.
4. Click **Print test label**: the frame should be complete.

**Ribbon or no ribbon?** Scratch the label with a fingernail. If it leaves a dark mark, it is direct thermal: choose **No ribbon** and remove the ribbon.

If the print comes out upside down relative to the stub, change **Top edge comes out first**.

**Printhead setting:** keep **203 dpi** unless your printer has a 300 dpi printhead. It is a hardware property, not a quality setting: the wrong value makes the print larger or smaller than the label.

## Using it from several computers

`npm start -- --lan` makes the editor reachable from other computers on your local network. Anyone who opens it can print, see the print history, and change or delete designs, because **there is no password**: use it only on a trusted network or behind a VPN, and never expose the editor or port 9100 to the internet. The printer connection can only be changed on the computer running the program.

Optional variables: `PORT` sets the port, `ZEBRA_HOST` allows extra host names, separated by commas.

Designs, print history and the printer connection are stored in `dati/`, which git ignores. `ETICHETTANDO_DATI` selects another folder.

## Compatibility

Developed on a Mac with a Zebra ZM400 (203 dpi). It should work with other 203 or 300 dpi ZPL printers. The Windows and Intel Mac versions have not been tested on real computers yet.

<img src="docs/zebra-zm400.png" alt="Zebra ZM400 label printer" width="300">

Always check the extracted data, and make sure barcodes scan before you ship.

## Development

`npm run installer:mac` creates the `.dmg` in `dist/`, for the architecture of the Node.js in use. It needs the official nodejs.org build, not Homebrew's; `NODE_BIN=/path/to/node` selects another one, such as the x64 build for Intel Macs.

`npm run installer:windows -- node-v…-win-x64.zip` creates the Windows installer from a Mac or Linux. It needs NSIS (`brew install makensis` or `apt install nsis`) and the Windows Node.js zip from nodejs.org.

`npm test` runs the tests. `npm install && npm run vendor` rebuilds the libraries in `public/vendor`. Code comments are in Italian; interface texts are in `public/lingua.js`.

MIT license. Bundled libraries keep their own licenses: see `public/vendor/LICENZE.txt`.

This is an independent project, not affiliated with Zebra Technologies.
