// Disegna un design in bianco e nero alla risoluzione esatta della stampante: l'anteprima è ciò che si stampa.
import { JsBarcode, qrcode } from './vendor/lib.js';

const FONT = 'Arial, "Liberation Sans", Helvetica, sans-serif';
const immagini = new Map();
function immagine(src) {
  if (!immagini.has(src)) immagini.set(src, new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src }));
  if (immagini.size > 20) immagini.delete(immagini.keys().next().value);
  return immagini.get(src);
}
export function tela(w, h) {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
  const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000';
  return [c, x];
}
export function soglia(x, w, h, s) {
  const d = x.getImageData(0, 0, w, h), a = d.data;
  for (let i = 0; i < a.length; i += 4) { a[i] = a[i + 1] = a[i + 2] = a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11 < s ? 0 : 255; a[i + 3] = 255 }
  x.putImageData(d, 0, 0);
}

function aCapo(x, testo, w) {
  const out = [];
  for (const par of testo.split('\n')) {
    let riga = '';
    for (const p of par.split(/(?<=\s)/)) {
      if (x.measureText((riga + p).trimEnd()).width <= w) { riga += p; continue }
      if (riga) out.push(riga.trimEnd()); riga = '';
      for (const c of p) { if (riga && x.measureText(riga + c).width > w) { out.push(riga); riga = '' } riga += c }
    }
    out.push(riga.trimEnd());
  }
  return out;
}

const tipi = {
  testo(x, e, w, h, k) {
    if (!e.testo.trim()) return;
    const px = e.corpo * k, passo = Math.round(px * 1.22);
    x.font = `${e.grassetto ? 700 : 400} ${px}px ${FONT}`; x.textBaseline = 'alphabetic'; x.textAlign = e.allinea;
    const rr = aCapo(x, e.prefisso + e.testo, w), ax = { left: 0, center: w / 2, right: w }[e.allinea];
    rr.forEach((r, i) => x.fillText(r, ax, Math.round(px * .95) + i * passo));
    if (rr.length * passo > h + passo * .3) return 'il testo non sta nel suo spazio';
  },
  barre(x, e, w, h, k) {
    if (!e.testo.trim()) return;
    const o = {}; let ok = true;
    try { JsBarcode(o, e.testo.trim(), { format: 'CODE128', valid: v => ok = v }) } catch { ok = false }
    if (!ok || !o.encodings) return 'il codice a barre contiene caratteri non ammessi';
    const bit = o.encodings.map(c => c.data).join(''), m = Math.floor(w / bit.length);
    if (m < 2) return 'il codice a barre è troppo lungo per la sua larghezza';
    const px = e.scritta ? Math.min(3.2 * k, h * .3) : 0, x0 = Math.floor((w - bit.length * m) / 2), alt = Math.round(h - px * 1.15);
    for (const r of bit.matchAll(/1+/g)) x.fillRect(x0 + r.index * m, 0, r[0].length * m, alt);
    if (px) { x.font = `${px}px Menlo, Consolas, monospace`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(e.testo.trim(), w / 2, h - px * .15, w) }
  },
  qr(x, e, w, h) {
    if (!e.testo.trim()) return;
    let q; qrcode.stringToBytes = s => [...new TextEncoder().encode(s)];
    try { q = qrcode(0, 'M'); q.addData(e.testo); q.make() } catch { return 'il testo del QR è troppo lungo' }
    const n = q.getModuleCount(), m = Math.floor(Math.min(w, h) / n);
    if (m < 3) return 'il QR è troppo piccolo per il suo contenuto';
    const x0 = Math.floor((w - n * m) / 2), y0 = Math.floor((h - n * m) / 2);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) x.fillRect(x0 + c * m, y0 + r * m, m, m);
  },
  riga(x, e, w, h) { x.fillRect(0, 0, w, h) },
  riquadro(x, e, w, h, k) { const s = Math.max(1, Math.round(e.spessore * k)); x.fillRect(0, 0, w, s); x.fillRect(0, h - s, w, s); x.fillRect(0, 0, s, h); x.fillRect(w - s, 0, s, h) },
  async img(x, e, w, h) {
    if (!e.src) return;
    let i; try { i = await immagine(e.src) } catch { return "un'immagine non si apre" }
    const [c, y] = tela(w, h), s = Math.min(w / i.width, h / i.height), iw = i.width * s, ih = i.height * s;
    y.imageSmoothingQuality = 'high'; y.drawImage(i, Math.round((w - iw) / 2), 0, Math.round(iw), Math.round(ih)); soglia(y, c.width, c.height, e.soglia);
    x.globalCompositeOperation = 'multiply'; x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-over';
  },
};

export async function disegna({ formato: f, elementi }, k) {
  const [c, x] = tela(f.w * k, f.h * k), avvisi = [];
  for (const e of elementi) {
    const X = Math.round(e.x * k), Y = Math.round(e.y * k), W = Math.max(1, Math.round(e.w * k)), H = Math.max(1, Math.round(e.h * k)), g = e.rot % 180 !== 0;
    const w = g ? H : W, h = g ? W : H;
    x.save(); x.beginPath(); x.rect(X, Y, W, H); x.clip();
    x.translate(X + [0, W, W, 0][e.rot / 90], Y + [0, 0, H, H][e.rot / 90]); x.rotate(e.rot * Math.PI / 180);
    const a = await tipi[e.t](x, e, w, h, k); x.restore();
    if (a) avvisi.push({ id: e.id, testo: a });
    if (e.x < 0 || e.y < 0 || e.x + e.w > f.w + .01 || e.y + e.h > f.h + .01) avvisi.push({ id: e.id, testo: "un elemento esce dall'etichetta" });
  }
  soglia(x, c.width, c.height, 128);
  return { canvas: c, x, avvisi };
}
