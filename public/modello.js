// Formati, modelli e struttura dei design. Tutte le misure sono in millimetri.
import { t } from './lingua.js';

export const FORMATI = [
  { nome: 'f_tall', w: 102, h: 173, taglio: 18, inverti: true },
  { nome: 'f_sped', w: 102, h: 152, taglio: 0, inverti: false },
  { nome: 'f_quad', w: 100, h: 100, taglio: 0, inverti: false },
  { nome: 'f_media', w: 100, h: 50, taglio: 0, inverti: false },
  { nome: 'f_picc', w: 57, h: 32, taglio: 0, inverti: false },
];
// Il taglio reale scende un po' al centro: sotto il talloncino si riparte 5 mm più in basso.
export const inizio = f => f.taglio ? f.taglio + 5 : 2;

// Non usa crypto.randomUUID: manca quando la pagina è aperta in http da un altro computer.
export const uuid = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
const uid = () => uuid().slice(0, 8);
const BASE = {
  testo: { testo: 'Testo', corpo: 5, grassetto: false, allinea: 'left', prefisso: '', w: 50, h: 8 },
  barre: { testo: '12345678', scritta: true, w: 60, h: 20 },
  qr: { testo: 'https://', w: 25, h: 25 },
  riga: { w: 50, h: .5 },
  riquadro: { spessore: .5, w: 50, h: 30 },
  img: { src: '', soglia: 150, w: 40, h: 40 },
};
export const nuovo = (t, dati = {}) => ({ id: uid(), t, x: 5, y: 5, rot: 0, campo: '', ...BASE[t], ...dati });

const num = (v, a, b, d) => Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d;
const str = (v, n = 2000) => String(v ?? '').slice(0, n);
// Ricostruisce un design da un file esterno tenendo solo i valori conosciuti.
export function pulisci(d) {
  if (!d || !Array.isArray(d.elementi) || !d.formato) throw new Error(t('designNo'));
  const f = d.formato, h = num(f.h, 10, 500, 100);
  return {
    nome: str(d.nome, 100),
    formato: { w: num(f.w, 10, 170, 100), h, taglio: num(f.taglio, 0, h - 10, 0), inverti: !!f.inverti },
    elementi: d.elementi.slice(0, 300).filter(e => BASE[e?.t]).map(e => {
      const b = BASE[e.t], o = { id: uid(), t: e.t, x: num(e.x, -200, 500, 5), y: num(e.y, -200, 500, 5), w: num(e.w, .125, 500, b.w), h: num(e.h, .125, 500, b.h), rot: [0, 90, 180, 270].includes(e.rot) ? e.rot : 0, campo: str(e.campo, 40) };
      if ('testo' in b) o.testo = str(e.testo);
      if (e.t === 'testo') Object.assign(o, { corpo: num(e.corpo, 1.5, 100, 5), grassetto: !!e.grassetto, allinea: ['left', 'center', 'right'].includes(e.allinea) ? e.allinea : 'left', prefisso: str(e.prefisso, 40) });
      if (e.t === 'barre') o.scritta = e.scritta !== false;
      if (e.t === 'riquadro') o.spessore = num(e.spessore, .125, 10, .5);
      if (e.t === 'img') { o.src = /^data:image\/(png|jpeg|webp);base64,/.test(e.src) ? e.src : ''; o.soglia = num(e.soglia, 1, 254, 150) }
      return o;
    }),
  };
}

// Talloncino: solo i dati presenti. Senza dati resta vuoto.
export function talloncino(f, { nome = '', citta = '', ordine = '', tracking = '', corriere = '' }) {
  if (!f.taglio) return [];
  const barre = !!tracking && f.taglio >= 14 && f.w >= 90, moduli = (/^\d+$/.test(tracking) ? Math.ceil(tracking.length / 2) + 1 : tracking.length) * 11 + 35, wBarre = Math.min(f.w - 38, Math.max(50, moduli * .25 + 6)), largo = f.w - 8 - (barre ? wBarre + 2 : 0), el = [];
  const testo = (testo, campo, y, w, h, altro) => el.push(nuovo('testo', { x: 4, y, w, h, corpo: Math.max(2, Math.min(3.8, h * .8, w / (((altro.prefisso ?? '') + testo).length * .58))), testo, campo, ...altro }));
  if (corriere) testo(corriere, t('c_corriere'), 2, f.w - 8, 4.6, { grassetto: true });
  const y0 = corriere ? 6.8 : 3, voci = [[nome, t('c_dest'), { grassetto: !corriere }], [citta, t('c_citta'), {}], [ordine, t('c_ordine'), { prefisso: t('c_ordine') + ': ' }], [barre ? '' : tracking, 'Tracking', {}]].filter(v => v[0]);
  const passo = Math.min(5, (f.taglio - 1 - y0) / Math.max(1, voci.length));
  voci.forEach(([v, campo, altro], i) => testo(v, campo, y0 + i * passo, largo, passo, altro));
  if (barre) el.push(nuovo('barre', { x: f.w - 4 - wBarre, y: y0, w: wBarre, h: f.taglio - y0 - 1.5, testo: tracking, campo: 'Tracking' }));
  return el;
}

function spedizione(f) {
  const y = inizio(f), W = f.w - 6, H = f.h - y - 3, a = y + H * .14, b = y + H * .56, c = y + H * .77, lato = Math.min(c - b - 4, 30);
  const T = (testo, campo, yy, h, corpo, altro) => nuovo('testo', { x: 6, y: yy, w: W - 6, h, corpo, testo, campo, ...altro });
  return [
    ...talloncino(f, { nome: t('x_nome'), ordine: 'TEST-0001', tracking: 'TEST0001', corriere: t('c_corriere') }),
    nuovo('riquadro', { x: 3, y, w: W, h: H }),
    ...[a, b, c].map(yy => nuovo('riga', { x: 3, y: yy, w: W })),
    T(t('x_mitt'), t('c_mitt'), y + 2, a - y - 3, 3.8),
    T(t('x_dest'), '', a + 2, 5, 3, { grassetto: true }),
    T(t('x_nome'), t('c_dest'), a + 7, 9, 7, { grassetto: true }),
    T(t('x_ind'), t('c_ind'), a + 17, b - a - 18, 5.4),
    T(t('x_note'), t('c_note'), b + 2, c - b - 3, 4.2, { w: W - 8 - lato }),
    nuovo('qr', { x: f.w - 6 - lato, y: b + 2, w: lato, h: lato, testo: 'TEST-0001', campo: 'QR' }),
    nuovo('barre', { x: 8, y: c + 3, w: f.w - 16, h: y + H - c - 5, testo: 'TEST0001', campo: 'Tracking' }),
  ];
}
// I modelli semplici si adattano allo spazio disponibile sotto l'eventuale talloncino.
const spazio = f => { const y = inizio(f); return { y, W: f.w - 6, H: f.h - y - 2 } };
function prodotto(f) {
  const { y, W, H } = spazio(f), k = Math.min(2.2, H / 28, W / 51), y0 = y + (H - 28 * k) / 2;
  return [
    nuovo('testo', { x: 3, y: y0, w: W, h: 6 * k, corpo: 4.2 * k, grassetto: true, testo: t('x_prod'), campo: t('c_prod'), allinea: 'center' }),
    nuovo('testo', { x: 3, y: y0 + 6 * k, w: W, h: 9 * k, corpo: 7 * k, grassetto: true, testo: t('x_prezzo'), campo: t('c_prezzo'), allinea: 'center' }),
    nuovo('barre', { x: 3, y: y0 + 16 * k, w: W, h: 12 * k, testo: '12345678', campo: t('c_codice') }),
  ];
}
function indirizzo(f) {
  const { y, W, H } = spazio(f), k = Math.min(2, H / 28, W / 51), y0 = y + (H - 26 * k) / 2;
  return [
    nuovo('testo', { x: 3, y: y0, w: W, h: 8 * k, corpo: 5.6 * k, grassetto: true, testo: t('x_nome'), campo: t('c_dest') }),
    nuovo('testo', { x: 3, y: y0 + 9 * k, w: W, h: 17 * k, corpo: 4.2 * k, testo: t('x_ind'), campo: t('c_ind') }),
  ];
}
function fragile(f) {
  const { y, W, H } = spazio(f), k = Math.min(H / 28, W / 51), y0 = y + (H - 22 * k) / 2;
  return [
    nuovo('riquadro', { x: 3, y, w: W, h: H, spessore: Math.min(1.5, H / 40) }),
    nuovo('testo', { x: 5, y: y0, w: W - 4, h: 14 * k, corpo: 10.5 * k, grassetto: true, testo: t('x_fragile'), allinea: 'center' }),
    nuovo('testo', { x: 5, y: y0 + 14 * k, w: W - 4, h: 7 * k, corpo: 4.2 * k, testo: t('x_cura'), allinea: 'center' }),
  ];
}
function inventario(f) {
  const { y, W, H } = spazio(f), lato = Math.min(H, W * .42), k = Math.min(2, lato / 21.4), y0 = y + (H - lato) / 2, x = 3 + lato + 3, w = f.w - 3 - x;
  return [
    nuovo('qr', { x: 3, y: y0, w: lato, h: lato, testo: 'INV-0001', campo: t('c_codice') }),
    nuovo('testo', { x, y: y0 + 1, w, h: 11 * k, corpo: 4.2 * k, grassetto: true, testo: t('x_ogg'), campo: t('c_prod') }),
    nuovo('testo', { x, y: y0 + 13 * k, w, h: 6 * k, corpo: 3.6 * k, testo: 'INV-0001', campo: t('c_codice') }),
  ];
}
// Cornice, righello e croce: serve a verificare formato e centratura.
export function prova(f) {
  const el = [nuovo('riquadro', { x: 1, y: 1, w: f.w - 2, h: f.h - 2, spessore: .25 })];
  for (let x = 10; x < f.w; x += 10) el.push(nuovo('riga', { x, y: 1, w: .25, h: x % 50 ? 2.5 : 5 }));
  for (let y = 10; y < f.h; y += 10) el.push(nuovo('riga', { x: 1, y, w: y % 50 ? 2.5 : 5, h: .25 }));
  el.push(nuovo('riga', { x: f.w / 2 - 5, y: f.h / 2, w: 10, h: .25 }), nuovo('riga', { x: f.w / 2, y: f.h / 2 - 5, w: .25, h: 10 }));
  if (f.taglio) el.push(nuovo('riga', { x: 1, y: f.taglio, w: f.w - 2, h: .25 }));
  el.push(nuovo('testo', { x: 6, y: f.h / 2 + 6, w: f.w - 12, h: 6, corpo: 3.5, allinea: 'center', testo: t('x_prova', f.w, f.h) }));
  return el;
}
export const MODELLI = [
  { nome: 'm_vuota', crea: () => [] },
  { nome: 'm_spedizione', crea: spedizione, adatto: f => f.w >= 90 && f.h - inizio(f) >= 120 },
  { nome: 'm_indirizzo', crea: indirizzo },
  { nome: 'm_prodotto', crea: prodotto },
  { nome: 'm_inventario', crea: inventario },
  { nome: 'm_fragile', crea: fragile },
];
export const nomeFormato = f => { const n = FORMATI.find(x => ['w', 'h', 'taglio', 'inverti'].every(k => x[k] === f[k])); return n ? `${t(n.nome)} ${f.w} × ${f.h}` : t('persN', f.w, f.h) };
