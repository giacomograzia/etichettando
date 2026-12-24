// Ricrea public/vendor/lib.js. Serve solo a chi vuole aggiornare le librerie.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
      import * as worker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';
      import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
      import JsBarcode from 'jsbarcode';
      import qrcode from 'qrcode-generator';
      import { MultiFormatReader, BinaryBitmap, HybridBinarizer, RGBLuminanceSource, DecodeHintType } from '@zxing/library';
      globalThis.pdfjsWorker = worker;
      const zxing = { MultiFormatReader, BinaryBitmap, HybridBinarizer, RGBLuminanceSource, DecodeHintType };
      export { pdfjs, JsBarcode, qrcode, zxing };`,
  },
  bundle: true, format: 'esm', minify: true, charset: 'utf8', platform: 'browser',
  target: ['safari16.4', 'chrome110', 'firefox115'], outfile: 'public/vendor/lib.js', logLevel: 'error',
});

const pacchetti = ['pdfjs-dist', 'jsbarcode', 'qrcode-generator', '@zxing/library'];
writeFileSync('public/vendor/LICENZE.txt', pacchetti.map(p => {
  const dir = `node_modules/${p}`, j = JSON.parse(readFileSync(`${dir}/package.json`, 'utf8'));
  const f = readdirSync(dir).find(n => /^(mit-)?licen[sc]e/i.test(n));
  return `${p} ${j.version} (${j.license ?? 'vedi progetto'})\n${j.homepage ?? ''}\n\n${f ? readFileSync(`${dir}/${f}`, 'utf8') : ''}`;
}).join('\n\n' + '='.repeat(70) + '\n\n'));
