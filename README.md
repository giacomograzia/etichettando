# Zebra label editor

[Italiano](README.it.md)

A label editor for Zebra printers. It runs in your browser, works offline and sends ZPL straight to the printer: network printers **need no driver**.

![Gallery](docs/gallery.png)

## Features

- Home gallery with ready-made templates and your saved labels.
- Free-form editing: text, barcodes (Code 128), QR codes, lines, boxes and images. Double-click to type on the label, right-click to copy, paste, rotate and center.
- Save designs, and export or import them as files.
- Carrier labels from a PDF or image, cropped and fitted to your label size.
- Tear-off stub filled in with data read from the PDF (recipient, city, order, tracking). If nothing is recognized, it stays empty.
- Preset and custom sizes, with a test label to check the edges.
- Printer settings and calibration from the editor.
- English and Italian interface.

![Editor](docs/editor.png)

## Getting started

1. Install [Node.js](https://nodejs.org) 18 or later.
2. Download this repository (**Code → Download ZIP**) and unzip it.
3. Double-click `Start.command` (Mac) or `Start.bat` (Windows). Or, from a terminal, run `npm start` and open <http://localhost:8420>.

You do not need `npm install`. If macOS blocks `Start.command` because it was downloaded, use `npm start` or allow it in System Settings → Privacy & Security.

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

## Using it from several computers

`npm start -- --lan` makes the editor reachable from other computers on your local network. Anyone who opens it can print and can change or delete designs, because **there is no password**: use it only on a trusted network or behind a VPN, and never expose the editor or port 9100 to the internet. The printer connection can only be changed on the computer running the program.

Optional variables: `PORT` sets the port, `ZEBRA_HOST` allows extra host names, separated by commas.

Designs and the printer connection are stored in `dati/`, which git ignores.

## Compatibility

Developed on a Mac with a Zebra ZM400 (203 dpi). It should work with other 203 or 300 dpi ZPL printers. Starting it on Windows has not been tested yet.

Always check data extracted from PDFs, and make sure barcodes scan before you ship.

## Development

`npm test` runs the tests. `npm install && npm run vendor` rebuilds the libraries in `public/vendor`. Code comments are in Italian; interface texts are in `public/lingua.js`.

MIT license. Bundled libraries keep their own licenses: see `public/vendor/LICENZE.txt`.

This is an independent project, not affiliated with Zebra Technologies.
