// Conversione in ZPL. Funzioni pure, usate dal browser e dai test.
export const CALIBRA = '~JC';

export function bitmap(rgba, w, h) {
  const bpr = Math.ceil(w / 8), bytes = new Uint8Array(bpr * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (rgba[(y * w + x) * 4] < 128) bytes[y * bpr + (x >> 3)] |= 128 >> (x & 7);
  return { bytes, bpr };
}

// ZPL compatto: ":" ripete la riga precedente, "," riempie di bianco fino a fine riga.
export function gfa(bytes, bpr) {
  let out = '', prima = null;
  for (let i = 0; i < bytes.length; i += bpr) {
    const riga = Array.from(bytes.subarray(i, i + bpr), b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    if (riga === prima) out += ':';
    else { const t = riga.replace(/0+$/, ''); out += t.length < riga.length ? t + ',' : riga }
    prima = riga;
  }
  return `^GFA,${bytes.length},${bytes.length},${bpr},${out}`;
}

export const etichetta = ({ rgba, w, h, copie = 1, inverti = false }) => {
  const { bytes, bpr } = bitmap(rgba, w, h);
  return `^XA^PW${w}^LL${h}^LH0,0^PO${inverti ? 'I' : 'N'}^FO0,0${gfa(bytes, bpr)}^FS^PQ${copie}^XZ`;
};

export const conCopie = (zpl, n) => zpl.replace(/\^PQ\d+/, '^PQ' + n);
// Il contrario di etichetta(): ricostruisce la bitmap di un'etichetta già stampata.
export function leggiEtichetta(zpl) {
  const [, tot, bpr, dati] = zpl.match(/\^GFA,(\d+),\d+,(\d+),([0-9A-F,:]*)\^FS/) ?? [], w = +zpl.match(/\^PW(\d+)/)?.[1], n = bpr * 2;
  if (!w || !n) throw new Error('ZPL');
  const bytes = new Uint8Array(+tot); let riga = '', y = 0;
  for (let i = 0; i < dati.length && y < tot / bpr; y++) {
    if (dati[i] === ':') i++;
    else { const v = dati.indexOf(',', i), fine = v < 0 || v > i + n - 1 ? i + n : v; riga = dati.slice(i, fine).padEnd(n, '0'); i = fine + (fine === v ? 1 : 0) }
    for (let b = 0; b < bpr; b++) bytes[y * bpr + b] = parseInt(riga.substr(b * 2, 2), 16);
  }
  return { w, h: tot / bpr, bytes, bpr: +bpr };
}

const tra = (v, a, b) => Math.min(b, Math.max(a, Math.round(Number(v)) || a));
// Impostazioni salvate nella stampante; nessun avanzamento automatico all'accensione o alla chiusura della testina.
export const configura = ({ materiale, sensore, scurezza, velocita, w, h }) =>
  `~SD${String(tra(scurezza, 0, 30)).padStart(2, '0')}\n~TA000\n~JSN\n^XA^MT${materiale === 'ribbon' ? 'T' : 'D'}^MN${{ tacca: 'M', continuo: 'N' }[sensore] ?? 'W'}^MMT^MFN,N^PR${tra(velocita, 2, 6)}^PW${w}^LL${h}^ML${h * 2 + 32}^LT0^LS0^JUS^XZ`;
