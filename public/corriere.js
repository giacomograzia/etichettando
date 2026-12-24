// Apre il PDF (o l'immagine) di un corriere, lo ritaglia e ne ricava testo e codici.
import { pdfjs, zxing } from './vendor/lib.js';
import { tela } from './disegna.js';
import { estrai, righe } from './estrai.js';

const $ = id => document.getElementById(id);
let src, pezzi, crop, pdf, pag, giro, turno = 0, fine;

async function paginaPdf() {
  const mio = ++turno, p = await pdf.getPage(pag), rotation = (p.rotate + giro) % 360, v1 = p.getViewport({ scale: 1, rotation });
  const v = p.getViewport({ scale: Math.min(600 / 72, 5000 / Math.max(v1.width, v1.height)), rotation }), [c, x] = tela(v.width, v.height);
  const [testo] = await Promise.all([p.getTextContent(), p.render({ canvasContext: x, viewport: v, intent: 'print' }).promise]);
  if (mio !== turno) return;
  pezzi = testo.items.filter(i => i.str).map(i => {
    const m = pdfjs.Util.transform(v.transform, i.transform), h = Math.hypot(m[2], m[3]);
    return { str: i.str, x: m[4], y: m[5], w: i.width * v.scale, h, dritto: m[0] > 0 && Math.abs(m[1]) < Math.abs(m[0]) * .05 };
  }).filter(i => i.dritto && i.h);
  $('cPagine').hidden = pdf.numPages < 2; $('cNum').textContent = `Pagina ${pag} di ${pdf.numPages}`;
  imposta(c);
}
function imposta(c) { src = c; crop = bordi(); vista(crop) }
function bordi() {
  const { width: w, height: h } = src, a = src.getContext('2d').getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (a[i] + a[i + 1] + a[i + 2] < 600) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y } }
  return x1 < 0 ? { x: 0, y: 0, w, h } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
function vista(r) {
  const s = $('cTela'), k = Math.min(1, 1000 / Math.max(src.width, src.height));
  s.width = src.width * k; s.height = src.height * k;
  const x = s.getContext('2d'); x.drawImage(src, 0, 0, s.width, s.height);
  x.strokeStyle = '#c62828'; x.lineWidth = 4; x.strokeRect(r.x * k, r.y * k, r.w * k, r.h * k);
}
const errore = m => { $('cErrore').textContent = m };

async function carica(f) {
  const mio = ++turno; errore('');
  try {
    giro = 0;
    if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
      const doc = await pdfjs.getDocument({ data: await f.arrayBuffer(), useSystemFonts: true, isEvalSupported: false }).promise;
      if (mio !== turno) return false;
      pdf = doc; pag = 1; await paginaPdf();
    } else {
      const b = await createImageBitmap(f); if (mio !== turno) return false;
      const k = Math.min(1, 5000 / Math.max(b.width, b.height)), [c, x] = tela(b.width * k, b.height * k);
      x.drawImage(b, 0, 0, c.width, c.height); pdf = null; pezzi = []; $('cPagine').hidden = true; imposta(c);
    }
    return true;
  } catch (e) { console.error(e); throw new Error('Non riesco ad aprire questo file: è danneggiato, protetto da password o in un formato non supportato.') }
}

async function codici(c) {
  if ('BarcodeDetector' in globalThis) try {
    const r = await new BarcodeDetector().detect(c); if (r.length) return r.sort((a, b) => b.boundingBox.width - a.boundingBox.width).map(b => b.rawValue);
  } catch {}
  // Altri browser: si cerca una fascia alla volta, perché il lettore trova un solo codice per immagine.
  const trovati = new Set(), lettore = new zxing.MultiFormatReader(), hints = new Map([[zxing.DecodeHintType.TRY_HARDER, true]]);
  const k = Math.min(1, 1600 / c.width), alto = Math.round(c.width * k * .35);
  const [t, x] = tela(c.width * k, c.height * k); x.drawImage(c, 0, 0, t.width, t.height);
  for (let y = 0; y < t.height; y += Math.round(alto / 2)) {
    const h = Math.min(alto, t.height - y), a = x.getImageData(0, y, t.width, h).data, l = new Uint8ClampedArray(t.width * h);
    for (let i = 0; i < l.length; i++) l[i] = (a[i * 4] + a[i * 4 + 1] * 2 + a[i * 4 + 2]) >> 2;
    try { trovati.add(lettore.decode(new zxing.BinaryBitmap(new zxing.HybridBinarizer(new zxing.RGBLuminanceSource(l, t.width, h))), hints).getText()) } catch {}
    await new Promise(r => setTimeout(r));
  }
  return [...trovati];
}

async function usa() {
  const k = Math.min(1, 1600 / Math.max(crop.w, crop.h / 1.5)), [c, x] = tela(crop.w * k, crop.h * k);
  x.imageSmoothingQuality = 'high'; x.drawImage(src, crop.x, crop.y, crop.w, crop.h, 0, 0, c.width, c.height);
  let dati = {};
  if ($('cDati').checked) {
    const dentro = pezzi.filter(p => p.x >= crop.x - 2 && p.x < crop.x + crop.w && p.y >= crop.y && p.y <= crop.y + crop.h + 2);
    dati = estrai(righe(dentro), await codici(c));
  }
  return { src: c.toDataURL('image/png'), prop: crop.w / crop.h, dati };
}

// Mostra la finestra di ritaglio. Restituisce { src, prop, dati }, oppure null se annullata.
export async function importa(file) {
  if (!await carica(file)) return null;
  $('corriere').showModal();
  return new Promise(ok => { fine = ok });
}
const chiudi = v => { turno++; $('corriere').close(); fine?.(v); fine = null };
$('cUsa').onclick = async () => { $('cUsa').disabled = true; try { chiudi(await usa()) } catch (e) { console.error(e); errore('Lettura non riuscita.') } finally { $('cUsa').disabled = false } };
$('cAnnulla').onclick = () => chiudi(null);
$('corriere').addEventListener('cancel', e => { e.preventDefault(); chiudi(null) });
$('cAuto').onclick = () => { crop = bordi(); vista(crop) };
$('cRuota').onclick = () => {
  if (pdf) { giro = (giro + 90) % 360; return paginaPdf() }
  const [c, x] = tela(src.height, src.width); x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(src, 0, 0); imposta(c);
};
$('cPrec').onclick = () => { if (pag > 1) { pag--; paginaPdf() } };
$('cSucc').onclick = () => { if (pag < pdf.numPages) { pag++; paginaPdf() } };

let da = null;
const T = $('cTela'), q = (v, m) => Math.max(0, Math.min(m, v));
const punto = e => { const b = T.getBoundingClientRect(); return { x: q((e.clientX - b.left) / b.width * src.width, src.width), y: q((e.clientY - b.top) / b.height * src.height, src.height) } };
const area = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });
T.onpointerdown = e => { da = punto(e); T.setPointerCapture(e.pointerId) };
T.onpointermove = e => { if (da) vista(area(da, punto(e))) };
T.onpointerup = e => { if (!da) return; const r = area(da, punto(e)); da = null; if (r.w > src.width * .05 && r.h > src.height * .05) crop = r; vista(crop) };
T.onpointercancel = () => { da = null; vista(crop) };
