// Formati, modelli e struttura dei design. Tutte le misure sono in millimetri.
export const FORMATI = [
  { nome: 'Spedizione con talloncino 102 × 173', w: 102, h: 173, taglio: 18, inverti: true },
  { nome: 'Spedizione 102 × 152', w: 102, h: 152, taglio: 0, inverti: false },
  { nome: 'Quadrata 100 × 100', w: 100, h: 100, taglio: 0, inverti: false },
  { nome: 'Media 100 × 50', w: 100, h: 50, taglio: 0, inverti: false },
  { nome: 'Piccola 57 × 32', w: 57, h: 32, taglio: 0, inverti: false },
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
  if (!d || !Array.isArray(d.elementi) || !d.formato) throw new Error('Questo file non contiene un design.');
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
export function talloncino(f, { nome = '', citta = '', ordine = '', tracking = '' }) {
  if (!f.taglio) return [];
  const barre = !!tracking && f.taglio >= 14 && f.w >= 90, largo = f.w - 8 - (barre ? 52 : 0), el = [];
  const voci = [[nome, 'Destinatario', { grassetto: true }], [citta, 'Città', {}], [ordine, 'Ordine', { prefisso: 'Ordine: ' }], [barre ? '' : tracking, 'Tracking', {}]].filter(v => v[0]);
  const passo = Math.min(5, (f.taglio - 4) / Math.max(1, voci.length));
  voci.forEach(([testo, campo, altro], i) => el.push(nuovo('testo', { x: 4, y: 3 + i * passo, w: largo, h: passo, corpo: Math.min(3.6, passo * .78), testo, campo, ...altro })));
  if (barre) el.push(nuovo('barre', { x: f.w - 54, y: 3, w: 50, h: f.taglio - 5, testo: tracking, campo: 'Tracking' }));
  return el;
}

function spedizione(f) {
  const y = inizio(f), W = f.w - 6, H = f.h - y - 3, a = y + H * .14, b = y + H * .56, c = y + H * .77;
  const t = (testo, campo, yy, h, corpo, altro) => nuovo('testo', { x: 6, y: yy, w: W - 6, h, corpo, testo, campo, ...altro });
  return [
    ...talloncino(f, { nome: 'Mario Esempio', ordine: 'TEST-0001', tracking: 'TEST0001' }),
    nuovo('riquadro', { x: 3, y, w: W, h: H }),
    ...[a, b, c].map(yy => nuovo('riga', { x: 3, y: yy, w: W })),
    t('Negozio di Prova\nVia Inventata 1, 00000 Esempio', 'Mittente', y + 2, a - y - 3, 3.8, { prefisso: '' }),
    t('DESTINATARIO', '', a + 2, 5, 3, { grassetto: true }),
    t('Mario Esempio', 'Destinatario', a + 7, 9, 7, { grassetto: true }),
    t('Via di Prova 123\n00000 Cittaprova (XX)', 'Indirizzo', a + 17, b - a - 18, 5.4),
    nuovo('testo', { x: 6, y: b + 2, w: W - 36, h: c - b - 3, corpo: 4.2, testo: 'Peso: 1,0 kg\nColli: 1 di 1', campo: 'Note' }),
    nuovo('qr', { x: f.w - 6 - (c - b - 4), y: b + 2, w: c - b - 4, h: c - b - 4, testo: 'TEST-0001', campo: 'QR' }),
    nuovo('barre', { x: 8, y: c + 3, w: f.w - 16, h: y + H - c - 5, testo: 'TEST0001', campo: 'Tracking' }),
  ];
}
function prodotto(f) {
  const k = Math.min(1.6, f.h / 32), y = f.taglio ? inizio(f) : 1.5;
  return [
    nuovo('testo', { x: 3, y, w: f.w - 6, h: 6 * k, corpo: 4.2 * k, grassetto: true, testo: 'Nome prodotto', campo: 'Prodotto', allinea: 'center' }),
    nuovo('testo', { x: 3, y: y + 6 * k, w: f.w - 6, h: 9 * k, corpo: 7 * k, grassetto: true, testo: '€ 9,90', campo: 'Prezzo', allinea: 'center' }),
    nuovo('barre', { x: 4, y: y + 16 * k, w: f.w - 8, h: 12 * k, testo: '12345678', campo: 'Codice' }),
  ];
}
// Cornice, righello e croce: serve a verificare formato e centratura.
export function prova(f) {
  const el = [nuovo('riquadro', { x: 1, y: 1, w: f.w - 2, h: f.h - 2, spessore: .25 })];
  for (let x = 10; x < f.w; x += 10) el.push(nuovo('riga', { x, y: 1, w: .25, h: x % 50 ? 2.5 : 5 }));
  for (let y = 10; y < f.h; y += 10) el.push(nuovo('riga', { x: 1, y, w: y % 50 ? 2.5 : 5, h: .25 }));
  el.push(nuovo('riga', { x: f.w / 2 - 5, y: f.h / 2, w: 10, h: .25 }), nuovo('riga', { x: f.w / 2, y: f.h / 2 - 5, w: .25, h: 10 }));
  if (f.taglio) el.push(nuovo('riga', { x: 1, y: f.taglio, w: f.w - 2, h: .25 }));
  el.push(nuovo('testo', { x: 6, y: f.h / 2 + 6, w: f.w - 12, h: 6, corpo: 3.5, allinea: 'center', testo: `Prova formato ${f.w} × ${f.h} mm` }));
  return el;
}
export const MODELLI = { vuota: { nome: 'Vuota', crea: () => [] }, spedizione: { nome: 'Spedizione', crea: spedizione }, prodotto: { nome: 'Prodotto e prezzo', crea: prodotto } };
