// Riconosce i dati utili nel testo di un'etichetta di spedizione. Funzioni pure.
import { daCodice, riconosci } from './vettori.js';

const DEST = /^\W*(?:destinatari[oa]|dest\.?|consegnare a|consegna a|spedire a|indirizzo di consegna|ship to|deliver(?:y)? to|delivery address|recipient|receiver|consignee|destinataire|livrer [àa]|empf[äa]nger|lieferadresse|destinat[áa]rio|entregar a|ontvanger|bezorgadres|odbiorca|adresat|to(?=\s*:))(?![\p{L}\d])[\s:.]*/iu;
const ALTRO = /^\W*(?:mittente|sender|ship from|from|exp[ée]diteur|absender|remitente|remetente|afzender|nadawca|tel|telefono|phone|contact|note|peso|weight|colli|packages|contenuto|dimensioni|ordine|order|rif|ref|references?|tracking|destinatario|data|date)(?![\p{L}\d])/iu;
const CAP = new RegExp([
  String.raw`(?:^|\s)(?:[A-Z]{1,2}-)?\d{5}\s+\p{L}`, String.raw`\p{L},?\s+\d{5}(?:-\d{4})?(?:\s|$)`, // Italia, Germania, Francia, Spagna, Stati Uniti…
  String.raw`(?:^|\s)\d{2}-\d{3}\s+\p{L}`, String.raw`(?:^|\s)\d{4}-\d{3}\s+\p{L}`, String.raw`(?:^|\s)\d{4}\s?[A-Z]{2}\s+\p{L}`, // Polonia, Portogallo, Paesi Bassi
  String.raw`^(?:[A-Z]{1,2}-)?\d{4}\s+\p{L}{3,}`, String.raw`\b[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$`, // Belgio, Svizzera, Austria, Danimarca; Regno Unito
].join('|'), 'u');
const TRACKING = /(?:tracking|track|spedizione|lettera di vettura|ldv|waybill|awb|parcel|segnacollo|sendungsnummer|num[ée]ro de colis)\b[^:#\d]{0,20}[:#]?\s*/i;
const ORDINE = /(?:^|\s)(?:ordine|order|riferimento|rif|references?|ref)\b[\s.:#]*(?:(?:number|numero|n[°ro.]*|id)(?![a-z])[\s.:#]*)?/i;
const cifre = s => (s.match(/\d/g) ?? []).length;

// pezzi: [{ str, x, y, w, h, dir }] con y verso il basso (linea di base), già nel verso di lettura. Li unisce in righe, separando le colonne.
export function righe(pezzi) {
  const out = [];
  for (const p of pezzi.filter(p => p.str.trim()).sort((a, b) => a.y - b.y || a.x - b.x)) {
    const r = out.find(r => r.dir === p.dir && Math.abs(r.y - p.y) < Math.min(r.h, p.h) * .5 && p.x - r.fine < Math.max(r.h, p.h) * 1.5 && p.x >= r.x);
    if (r) { r.testo += (p.x - r.fine > p.h * .15 && !/\s$/.test(r.testo) ? ' ' : '') + p.str; r.fine = Math.max(r.fine, p.x + p.w); r.h = Math.max(r.h, p.h); r.incerto ||= p.incerto }
    else out.push({ testo: p.str, x: p.x, y: p.y, h: p.h, fine: p.x + p.w, dir: p.dir, incerto: p.incerto });
  }
  return out.map(r => ({ ...r, testo: r.testo.replace(/\s+/g, ' ').trim() }));
}

// loghi: righe lette con l'OCR, usate solo per il corriere.
export function estrai(rr, codici = [], loghi = []) {
  const d = { nome: '', citta: '', ordine: '', tracking: '', corriere: '' };
  const sotto = r => rr.filter(q => q.dir === r.dir && q.y > r.y && q.y - r.y < r.h * 14 && Math.abs(q.x - r.x) < Math.max(r.h, q.h) * 3).sort((a, b) => a.y - b.y);
  // Il valore di una voce sta sulla stessa riga, subito a destra oppure subito sotto.
  const valori = (r, re) => {
    const m = r.testo.match(re); if (!m) return [];
    const resto = r.testo.slice(m.index + m[0].length).trim(); if (resto) return [resto];
    const destra = rr.filter(q => q !== r && q.dir === r.dir && Math.abs(q.y - r.y) < Math.max(q.h, r.h) * .6 && q.x >= r.x && q.x - r.x < r.h * 20).sort((a, b) => a.x - b.x)[0], giu = sotto(r)[0];
    return [destra, giu && giu.y - r.y < Math.max(r.h, giu.h) * 2.5 ? giu : null].filter(Boolean).map(q => q.testo);
  };

  const lineari = codici.map(c => c.replace(/^\]C1|\x1d/g, '')).filter(c => /^%?[A-Z0-9-]{8,35}$/i.test(c));
  d.tracking = lineari.map(daCodice).find(Boolean)?.tracking ?? '';
  if (!d.tracking) for (const r of rr) { // anche dentro una frase, con o senza spazi
    const p = r.testo.toUpperCase().split(' '); let trovato;
    for (let i = 0; i < p.length && !trovato; i++) for (let j = p.length; j > i && !trovato; j--) { const c = daCodice(p.slice(i, j).join('')); if (c && !/^%?[0-9A-Z]{7}\d{20}$/.test(c.tracking)) trovato = c }
    if (trovato) { d.tracking = trovato.tracking; break }
  }
  if (!d.tracking) for (const v of rr.flatMap(r => valori(r, TRACKING))) {
    const c = v.toUpperCase().match(/^[A-Z0-9][A-Z0-9 -]{7,34}/)?.[0].replace(/\s+/g, '');
    if (c && (cifre(c) >= 6 || lineari.includes(c))) { d.tracking = c; break }
  }
  // In mancanza d'altro: il primo codice a barre, oppure il numero più lungo scritto da solo su una riga.
  d.tracking ||= lineari[0]?.replace(/^%/, '') || rr.map(r => r.testo.replace(/ /g, '')).filter(c => /^[A-Z]{0,4}\d{12,30}[A-Z]{0,2}$/.test(c)).sort((a, b) => b.length - a.length)[0] || '';

  for (const v of rr.flatMap(r => valori(r, ORDINE))) {
    const c = /^\d[\d ]*\d$/.test(v) ? v.replace(/ /g, '') : v.match(/^[A-Z0-9][A-Z0-9/_-]*/i)?.[0];
    if (c && /\d/.test(c)) { d.ordine = c; break }
  }
  d.ordine ||= rr.map(r => r.testo.match(/^[A-Z]{2,5}-\d{5,12}$/)?.[0]).find(Boolean) ?? '';

  let blocco = [];
  for (const i of rr.filter(r => DEST.test(r.testo))) {
    const stessa = i.testo.replace(DEST, '').trim(), giu = sotto(i), fine = giu.findIndex(r => ALTRO.test(r.testo)), utili = fine < 0 ? giu : giu.slice(0, fine);
    const citta = utili.find(r => CAP.test(r.testo)), nome = stessa || utili[0]?.testo;
    if (!nome || (!citta && d.nome)) continue;
    d.nome = nome; d.citta = citta?.testo ?? ''; blocco = utili; if (citta) break;
  }
  if (!d.nome) {
    // Senza la parola "destinatario" ci fidiamo solo se, nel verso principale, c'è un unico indirizzo.
    const conta = {}; for (const r of rr) conta[r.dir] = (conta[r.dir] ?? 0) + r.testo.length;
    const verso = Object.entries(conta).sort((a, b) => b[1] - a[1])[0]?.[0], cap = rr.filter(r => String(r.dir) === verso && CAP.test(r.testo));
    if (cap.length === 1) {
      const sopra = rr.filter(q => q.dir === cap[0].dir && q.y < cap[0].y && cap[0].y - q.y < cap[0].h * 6 && Math.abs(q.x - cap[0].x) < cap[0].h * 3).sort((a, b) => b.y - a.y);
      if (sopra[1] && !ALTRO.test(sopra[1].testo)) { d.nome = sopra[1].testo; d.citta = cap[0].testo; blocco = [cap[0], ...sopra.slice(0, 3)] }
    }
  }
  // Un nome di corriere dentro l'indirizzo (un punto di ritiro, per esempio) conta poco.
  d.corriere = riconosci([...rr.map(r => blocco.includes(r) ? { ...r, peso: .3 } : r), ...loghi], [...lineari, d.tracking]);
  return d;
}
