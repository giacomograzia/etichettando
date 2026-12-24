# Zebra label editor

[Italiano](README.it.md)

A label editor for Zebra printers. It runs in your browser, works offline and sends ZPL straight to the printer: network printers **need no driver**.

![Gallery](docs/gallery.png)

## Features

- Home gallery with ready-made templates and your saved labels.
- Free-form editing: text, barcodes (Code 128), QR codes, lines, boxes and images. Double-click to type on the label, right-click to copy, paste, rotate and center.
- Save designs, and export or import them as files.
- Carrier labels from a PDF, photo or scan, cropped and fitted to your label size.
- Tear-off stub filled in with data read from the label (carrier, recipient, city, order, tracking). If nothing is recognized, it stays empty. [See the examples](#examples).
- Preset and custom sizes, with a test label to check the edges.
- Printer settings and calibration from the editor.
- English and Italian interface.

![Editor](docs/editor.png)

## Getting started

1. Install [Node.js](https://nodejs.org) 18 or later.
2. Download this repository (**Code → Download ZIP**) and unzip it.
3. Double-click `Start.command` (Mac) or `Start.bat` (Windows). Or, from a terminal, run `npm start` and open <http://localhost:8420>.

You do not need `npm install`. If macOS blocks `Start.command` because it was downloaded, use `npm start` or allow it in System Settings → Privacy & Security.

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

Always check the extracted data, and make sure barcodes scan before you ship.

## Development

`npm test` runs the tests. `npm install && npm run vendor` rebuilds the libraries in `public/vendor`. Code comments are in Italian; interface texts are in `public/lingua.js`.

MIT license. Bundled libraries keep their own licenses: see `public/vendor/LICENZE.txt`.

This is an independent project, not affiliated with Zebra Technologies.
