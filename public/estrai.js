// Riconosce i dati utili nel testo di un'etichetta di spedizione. Funzioni pure.
const CORRIERI = [/\b1Z[0-9A-Z]{16}\b/, /\b[A-Z]{2}\d{9}[A-Z]{2}\b/, /\bJ?JD\d{14,20}\b/, /\bTBA\d{12}\b/];
const DEST = /^\W*(?:destinatario|dest\.?|consegnare a|consegna a|spedire a|ship to|deliver(?:y)? to|recipient|consignee|to(?=\s*:))\b[\s:.]*/i;
const ALTRO = /^\W*(?:mittente|sender|ship from|from|tel|telefono|phone|note|peso|weight|colli|contenuto|ordine|order|rif|ref|tracking|destinatario|data|date)\b/i;
const CAP = /(?:^|\s)(?:[A-Z]{1,2}-)?\d{5}\s+[A-Za-zÀ-ÿ]|[A-Za-zÀ-ÿ],?\s+\d{5}(?:\s|$)/;
const ETICHETTA_CODICE = /(?:tracking|spedizione|lettera di vettura|ldv|waybill|awb|parcel|segnacollo)[^:#\d]{0,20}[:#]?\s*([A-Z0-9][A-Z0-9 ]{7,34})/i;
const ORDINE = /(?:^|\s)(?:ordine|order|riferimento|rif|reference|ref)\b[\s.:#]*(?:(?:number|numero|n[°ro.]*|id)[\s.:#]*)?([A-Z0-9][A-Z0-9/_-]*\d[A-Z0-9/_-]*)/i;

// pezzi: [{ str, x, y, w, h }] con y verso il basso (linea di base). Li unisce in righe, separando le colonne.
export function righe(pezzi) {
  const out = [];
  for (const p of pezzi.filter(p => p.str.trim()).sort((a, b) => a.y - b.y || a.x - b.x)) {
    const r = out.find(r => Math.abs(r.y - p.y) < Math.min(r.h, p.h) * .5 && p.x - r.fine < Math.max(r.h, p.h) * 1.5 && p.x >= r.x);
    if (r) { r.testo += (p.x - r.fine > p.h * .15 && !/\s$/.test(r.testo) ? ' ' : '') + p.str; r.fine = Math.max(r.fine, p.x + p.w); r.h = Math.max(r.h, p.h) }
    else out.push({ testo: p.str, x: p.x, y: p.y, h: p.h, fine: p.x + p.w });
  }
  return out.map(r => ({ ...r, testo: r.testo.replace(/\s+/g, ' ').trim() }));
}

export function estrai(rr, codici = []) {
  const d = { nome: '', citta: '', ordine: '', tracking: '' };

  const noto = s => { const c = s.toUpperCase().replace(/\s+/g, ''); return CORRIERI.map(r => c.match(r)?.[0] ?? s.toUpperCase().match(r)?.[0]).find(Boolean) };
  const lineari = codici.filter(c => /^[A-Z0-9-]{8,35}$/i.test(c));
  d.tracking = lineari.map(noto).find(Boolean) || rr.map(r => noto(r.testo)).find(Boolean) || '';
  if (!d.tracking) for (const r of rr) {
    const c = r.testo.match(ETICHETTA_CODICE)?.[1].replace(/\s+/g, '');
    if (c && (c.match(/\d/g) ?? []).length >= 6) { d.tracking = c; break }
  }
  d.tracking ||= lineari[0] ?? '';

  for (const r of rr) { const m = r.testo.match(ORDINE); if (m) { d.ordine = m[1]; break } }

  const sotto = r => rr.filter(q => q.y > r.y && q.y - r.y < r.h * 14 && Math.abs(q.x - r.x) < Math.max(r.h, q.h) * 3).sort((a, b) => a.y - b.y);
  const i = rr.find(r => DEST.test(r.testo));
  if (i) {
    const stessa = i.testo.replace(DEST, '').trim(), blocco = sotto(i);
    const fine = blocco.findIndex(r => ALTRO.test(r.testo)), utili = fine < 0 ? blocco : blocco.slice(0, fine);
    d.nome = stessa || utili[0]?.testo || '';
    d.citta = utili.find(r => CAP.test(r.testo))?.testo ?? '';
  } else {
    // Senza la parola "destinatario" ci fidiamo solo se c'è un unico indirizzo.
    const cap = rr.filter(r => CAP.test(r.testo));
    if (cap.length === 1) {
      const sopra = rr.filter(q => q.y < cap[0].y && cap[0].y - q.y < cap[0].h * 6 && Math.abs(q.x - cap[0].x) < cap[0].h * 3).sort((a, b) => b.y - a.y);
      if (sopra[1] && !ALTRO.test(sopra[1].testo)) { d.nome = sopra[1].testo; d.citta = cap[0].testo }
    }
  }
  return d;
}
