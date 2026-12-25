// Apre il PDF (o l'immagine) di un corriere, lo ritaglia e ne ricava testo e codici.
import { pdfjs, zxing } from './vendor/lib.js';
import { tela } from './disegna.js';
import { estrai, righe } from './estrai.js';
import { t } from './lingua.js';

const $ = id => document.getElementById(id);
let doc = null, src, pezzi, crop, area, pag, giro, turno = 0, fine;

// Apre un PDF o un'immagine. rendi() disegna una pagina ruotata di giro gradi e ne restituisce anche il testo con le posizioni.
export async function apriFile(f) {
  try {
    if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
      const pdf = await pdfjs.getDocument({ data: await f.arrayBuffer(), useSystemFonts: true, isEvalSupported: false }).promise;
      return { pagine: pdf.numPages, rendi: (n, giro = 0) => paginaPdf(pdf, n, giro), chiudi: () => pdf.destroy() };
    }
    const b = await createImageBitmap(f), k = Math.min(1, 5000 / Math.max(b.width, b.height));
    return { pagine: 1, rendi: async (n, giro = 0) => { const [c, x] = tela(b.width * k, b.height * k); x.drawImage(b, 0, 0, c.width, c.height); return { src: gira(c, (4 - giro / 90) % 4), pezzi: [] } }, chiudi: () => b.close() };
  } catch (e) { console.error(e); throw new Error(t('fileNo')) }
}
async function paginaPdf(pdf, n, giro) {
  const p = await pdf.getPage(n), rotation = (p.rotate + giro) % 360, v1 = p.getViewport({ scale: 1, rotation });
  const v = p.getViewport({ scale: Math.min(600 / 72, 5000 / Math.max(v1.width, v1.height)), rotation }), [c, x] = tela(v.width, v.height);
  const [testo] = await Promise.all([p.getTextContent(), p.render({ canvasContext: x, viewport: v, intent: 'print' }).promise]);
  p.cleanup();
  return { src: c, pezzi: testo.items.filter(i => i.str.trim()).map(i => {
    const m = pdfjs.Util.transform(v.transform, i.transform), h = Math.hypot(m[2], m[3]), g = Math.atan2(m[1], m[0]) * 2 / Math.PI, dir = (Math.round(g) + 4) % 4;
    return { str: i.str, x: m[4], y: m[5], w: i.width * v.scale, h, dir, dritto: Math.abs(g - Math.round(g)) < .05 };
  }).filter(i => i.dritto && i.h) };
}
// Rettangolo che contiene tutto ciò che è stampato dentro l'area, oppure null se è vuota.
export function bordi(src, area = { x: 0, y: 0, w: src.width, h: src.height }) {
  const { w, h } = area, a = src.getContext('2d').getImageData(area.x, area.y, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (a[i] + a[i + 1] + a[i + 2] < 600) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y } }
  return x1 < 0 ? null : { x: area.x + x0, y: area.y + y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
const auto = () => bordi(src, area) ?? area;
function vista(r) {
  const s = $('cTela'), k = Math.min(1, 1000 / Math.max(src.width, src.height));
  s.width = src.width * k; s.height = src.height * k;
  const x = s.getContext('2d'); x.drawImage(src, 0, 0, s.width, s.height);
  x.strokeStyle = '#c62828'; x.lineWidth = 4; x.strokeRect(r.x * k, r.y * k, r.w * k, r.h * k);
}
const errore = m => { $('cErrore').textContent = m };

// Lettori: ognuno restituisce i risultati, o niente se il browser non lo permette.
async function codici(c) {
  if ('BarcodeDetector' in globalThis) try {
    const r = await new BarcodeDetector().detect(c), lato = b => Math.max(b.boundingBox.width, b.boundingBox.height);
    if (r.length) return r.sort((a, b) => lato(b) - lato(a)).map(b => ({ testo: b.rawValue, ...b.boundingBox.toJSON() }));
  } catch {}
  // Altri browser: si cerca una fascia alla volta, perché il lettore trova un solo codice per immagine. Poi si riprova di lato.
  const trovati = new Set(), lettore = new zxing.MultiFormatReader(), hints = new Map([[zxing.DecodeHintType.TRY_HARDER, true]]);
  for (const d of [0, 1]) {
    const g = gira(c, d), k = Math.min(1, 1600 / g.width), alto = Math.round(g.width * k * .35), [r, x] = tela(g.width * k, g.height * k); x.drawImage(g, 0, 0, r.width, r.height);
    for (let y = 0; y < r.height; y += Math.round(alto / 2)) {
      const h = Math.min(alto, r.height - y), a = x.getImageData(0, y, r.width, h).data, l = new Uint8ClampedArray(r.width * h);
      for (let i = 0; i < l.length; i++) l[i] = (a[i * 4] + a[i * 4 + 1] * 2 + a[i * 4 + 2]) >> 2;
      try { trovati.add(lettore.decode(new zxing.BinaryBitmap(new zxing.HybridBinarizer(new zxing.RGBLuminanceSource(l, r.width, h))), hints).getText()) } catch {}
      await new Promise(r => setTimeout(r));
    }
  }
  return [...trovati].map(testo => ({ testo }));
}
// Ruota la tela di d quarti di giro in senso antiorario: un testo con verso d diventa dritto.
function gira(c, d) {
  if (!d) return c;
  const [r, x] = d % 2 ? tela(c.height, c.width) : tela(c.width, c.height);
  x.translate(r.width / 2, r.height / 2); x.rotate(-d * Math.PI / 2); x.drawImage(c, -c.width / 2, -c.height / 2); return r;
}
// Porta un punto nel sistema in cui il testo con verso d si legge da sinistra a destra.
const versoLettura = p => ({ ...p, x: [p.x, p.y, -p.x, -p.y][p.dir], y: [p.y, -p.x, -p.y, p.x][p.dir] });

// OCR nel browser: il file non esce dal computer.
let ocr;
const entro = (ms, p) => { let s; return Promise.race([p, new Promise((_, no) => { s = setTimeout(() => no(new Error('timeout')), ms) })]).finally(() => clearTimeout(s)) };
function avviaOcr() {
  return ocr ??= (async () => {
    const { default: T } = await import('./vendor/ocr/tesseract.esm.min.js'), base = new URL('./vendor/ocr/', import.meta.url).href;
    return T.createWorker('eng', 1, { workerPath: base + 'worker.min.js', corePath: base + 'core.wasm.js', langPath: base.slice(0, -1), workerBlobURL: false, cacheMethod: 'none' }, { debug_file: '/dev/null' });
  })().catch(e => { ocr = null; throw e });
}
async function leggi(c, modo, minimo = 30) {
  const o = await entro(12000, avviaOcr()), out = [];
  await o.setParameters({ tessedit_pageseg_mode: modo });
  const { data } = await entro(20000, o.recognize(c, {}, { blocks: true, text: false }));
  for (const b of data.blocks ?? []) for (const p of b.paragraphs) for (const l of p.lines) for (const w of l.words) {
    if (w.confidence < minimo || !/[\p{L}\d]/u.test(w.text)) continue;
    out.push({ str: w.text, x: w.bbox.x0, y: l.bbox.y1, w: w.bbox.x1 - w.bbox.x0, h: Math.max(1, l.bbox.y1 - l.bbox.y0), dir: 0, incerto: w.confidence < 60 });
  }
  return out;
}

// Isola i loghi rimasti sulla pagina: scarta le cornici, raggruppa le macchie vicine e inverte le zone nere con scritte bianche.
function ritagliLoghi(c) {
  const { width: w, height: h } = c, [pulita, px] = tela(w, h); px.drawImage(c, 0, 0);
  const img = px.getImageData(0, 0, w, h), a = img.data, nero = new Uint8Array(w * h), zone = [];
  for (let i = 0; i < nero.length; i++) nero[i] = a[i * 4] + a[i * 4 + 1] + a[i * 4 + 2] < 420 ? 1 : 0;
  // Gruppi di celle piene che si toccano, a distanza dx, dy.
  const gruppi = (pieno, W, H, dx, dy) => {
    const visto = new Uint8Array(W * H), out = [];
    for (let i = 0; i < pieno.length; i++) {
      if (visto[i] || !pieno[i]) continue;
      const g = { x0: W, x1: 0, y0: H, y1: 0, celle: [i] }; visto[i] = 1;
      for (let k = 0; k < g.celle.length; k++) {
        const n = g.celle[k], x = n % W, y = n / W | 0; g.x0 = Math.min(g.x0, x); g.x1 = Math.max(g.x1, x); g.y0 = Math.min(g.y0, y); g.y1 = Math.max(g.y1, y);
        for (let Y = Math.max(0, y - dy); Y <= Math.min(H - 1, y + dy); Y++) for (let X = Math.max(0, x - dx); X <= Math.min(W - 1, x + dx); X++) { const m = Y * W + X; if (pieno[m] && !visto[m]) { visto[m] = 1; g.celle.push(m) } }
      }
      out.push({ ...g, w: g.x1 - g.x0 + 1, h: g.y1 - g.y0 + 1 });
    }
    return out;
  };
  const q = Math.max(6, Math.round(w / 130)), W = Math.floor(w / q), H = Math.floor(h / q), conta = () => { const n = new Uint32Array(W * H); for (let y = 0; y < H * q; y++) for (let x = 0; x < W * q; x++) n[(y / q | 0) * W + (x / q | 0)] += nero[y * w + x]; return n };
  // Zone nere: celle tutte piene, larghe almeno due celle.
  const tutte = conta().map(n => n === q * q ? 1 : 0), dense = tutte.map((v, i) => v && [[0, 1, W, W + 1], [0, -1, W, W - 1], [0, 1, -W, 1 - W], [0, -1, -W, -W - 1]].some(o => o.every(d => tutte[i + d])) ? 1 : 0);
  for (const g of gruppi(dense, W, H, 1, 1)) if (g.w * q > w * .08 && g.h * q > w * .03) zone.push({ x: g.x0 * q, y: g.y0 * q, w: g.w * q, h: g.h * q, da: c, inverti: true });
  for (const g of gruppi(nero, w, h, 1, 1)) if (Math.max(g.w, g.h) > w * .12 && g.celle.length < g.w * g.h * .2 || Math.max(g.w, g.h) > w * .12 && Math.min(g.w, g.h) < w * .015) for (const i of g.celle) {
    nero[i] = 0; for (const j of [i - 1, i, i + 1, i - w, i + w]) if (j >= 0 && j < nero.length) a.fill(255, j * 4, j * 4 + 4);
  }
  px.putImageData(img, 0, 0);
  for (const g of gruppi(conta().map(n => n > 2 ? 1 : 0), W, H, 3, 1)) if (g.w * q > w * .06 && g.h * q > w * .015 && g.w > g.h * .8) zone.push({ x: g.x0 * q, y: g.y0 * q, w: g.w * q, h: g.h * q, da: pulita });
  return zone.sort((a, b) => !!b.inverti - !!a.inverti || b.w * b.h - a.w * a.h).slice(0, 7).map(r => {
    const k = Math.min(3, 300 / r.w), m = 12, [t, x] = tela(r.w * k + m * 2, r.h * k + m * 2);
    x.imageSmoothingQuality = 'high'; x.drawImage(r.da, r.x, r.y, r.w, r.h, m, m, r.w * k, r.h * k);
    if (r.inverti) { const d = x.getImageData(m, m, t.width - m * 2, t.height - m * 2); for (let i = 0; i < d.data.length; i++) if (i % 4 < 3) d.data[i] = 255 - d.data[i]; x.putImageData(d, m, m) }
    return { tela: t, k };
  });
}

// Ritaglia un'etichetta dalla pagina: immagine per la stampa e testi con le posizioni riferite al ritaglio.
export function ritaglia(src, pezzi, crop) {
  const k = Math.min(1, 1600 / Math.max(crop.w, crop.h / 1.5)), [c, x] = tela(crop.w * k, crop.h * k);
  x.imageSmoothingQuality = 'high'; x.drawImage(src, crop.x, crop.y, crop.w, crop.h, 0, 0, c.width, c.height);
  const testi = pezzi.filter(p => p.x >= crop.x - 2 && p.x < crop.x + crop.w && p.y >= crop.y && p.y <= crop.y + crop.h + 2).map(p => ({ ...p, x: (p.x - crop.x) * k, y: (p.y - crop.y) * k, w: p.w * k, h: p.h * k }));
  return { tela: c, src: c.toDataURL('image/png'), prop: crop.w / crop.h, testi };
}
// Lettura immediata, senza OCR né codici a barre: basta per dare un nome all'etichetta.
export const datiVeloci = testi => testi.length > 3 ? estrai(righe(testi.map(versoLettura))) : {};
export const testoDi = testi => righe(testi.map(versoLettura)).map(r => r.testo);
export async function leggiDati(c, testi) {
  const barre = await codici(c), valori = barre.map(b => b.testo); let loghi = [];
  try {
    let dritta = c;
    if (testi.length > 3) {
      // Il PDF contiene già il testo: si cancellano testo e codici, così all'OCR restano solo i loghi.
      const [g, y] = tela(c.width, c.height); y.drawImage(c, 0, 0); y.fillStyle = '#fff';
      for (const b of barre) if (b.width) y.fillRect(b.x - 6, b.y - 6, b.width + 12, b.height + 12);
      for (const p of testi) { y.save(); y.translate(p.x, p.y); y.rotate(p.dir * Math.PI / 2); y.fillRect(-1, -p.h * .85, p.w + 2, p.h * 1.12); y.restore() }
      const n = [0, 0, 0, 0]; for (const p of testi) n[p.dir] += p.str.length;
      dritta = gira(g, n.indexOf(Math.max(...n)));
    } else testi = await leggi(c, '3'); // foto o scansione: si legge tutto
    loghi = righe(await leggi(dritta, '11', 0));
    for (const r of ritagliLoghi(dritta)) loghi.push(...righe(await leggi(r.tela, '11', 0)).map(l => ({ ...l, h: l.h / r.k * .75 })));
  } catch (e) { console.warn('OCR', e); if (e.message === 'timeout') { ocr = Promise.reject(e); ocr.catch(() => {}) } } // si prosegue senza loghi
  return { ...estrai(righe(testi.map(versoLettura)), valori, loghi), righe: testoDi(testi) };
}
export async function telaDa(src) { const i = new Image(); i.src = src; await i.decode(); const [c, x] = tela(i.width, i.height); x.drawImage(i, 0, 0); return c }

async function usa() {
  const { tela, ...r } = ritaglia(src, pezzi, crop), dove = { pagina: pag, giro, area, crop };
  return { ...r, ...dove, dati: $('cDati').checked ? await leggiDati(tela, r.testi) : {} };
}

async function mostra(nuovoGiro, nuovaArea, nuovoCrop) {
  const mio = ++turno, r = await doc.rendi(pag, nuovoGiro); if (mio !== turno) return;
  ({ src, pezzi } = r); giro = nuovoGiro; area = nuovaArea ?? { x: 0, y: 0, w: src.width, h: src.height }; crop = nuovoCrop ?? auto(); vista(crop);
}
// Mostra la finestra di ritaglio. Restituisce { src, prop, testi, dati, pagina, giro, area, crop }, { gruppo: true } se il foglio contiene più etichette, oppure null se annullata.
// Con "voce" (un'etichetta di un gruppo) riparte dal suo ritaglio.
export async function importa(file, voce) {
  errore(''); const mio = ++turno, d = await apriFile(file); if (mio !== turno) { d.chiudi(); return null }
  doc = d; pag = voce?.pagina ?? 1; $('cGruppo').hidden = !!voce;
  try { await mostra(voce?.giro ?? 0, voce?.area, voce?.crop) } catch (e) { console.error(e); d.chiudi(); throw new Error(t('fileNo')) }
  $('corriere').showModal(); if ($('cDati').checked) avviaOcr().catch(() => {});
  return new Promise(ok => { fine = ok });
}
const chiudi = v => { turno++; $('corriere').close(); doc?.chiudi(); doc = src = null; fine?.(v); fine = null };
$('cUsa').onclick = async () => { $('cUsa').disabled = true; $('cUsa').textContent = t('cLeggo'); const mio = turno; try { const r = await usa(); if (mio === turno) chiudi(r) } catch (e) { console.error(e); errore(t('letturaNo')) } finally { $('cUsa').disabled = false; $('cUsa').textContent = t('cUsa') } };
$('cAnnulla').onclick = () => chiudi(null);
$('cGruppo').onclick = () => chiudi({ gruppo: true });
$('corriere').addEventListener('cancel', e => { e.preventDefault(); chiudi(null) });
$('cAuto').onclick = () => { crop = auto(); vista(crop) };
$('cRuota').onclick = () => { const a = area; return mostra((giro + 90) % 360, { x: src.height - a.y - a.h, y: a.x, w: a.h, h: a.w }) };

let da = null;
const T = $('cTela'), q = (v, m) => Math.max(0, Math.min(m, v));
const punto = e => { const b = T.getBoundingClientRect(); return { x: q((e.clientX - b.left) / b.width * src.width, src.width), y: q((e.clientY - b.top) / b.height * src.height, src.height) } };
const tra = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });
T.onpointerdown = e => { da = punto(e); T.setPointerCapture(e.pointerId) };
T.onpointermove = e => { if (da) vista(tra(da, punto(e))) };
T.onpointerup = e => { if (!da) return; const r = tra(da, punto(e)); da = null; if (r.w > src.width * .05 && r.h > src.height * .05) crop = r; vista(crop) };
T.onpointercancel = () => { da = null; vista(crop) };
