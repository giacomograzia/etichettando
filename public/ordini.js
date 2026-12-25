// Ordini esportati da Shopify (CSV): lettura e abbinamento con le etichette di spedizione. Funzioni pure.

export function leggiCsv(testo) {
  testo = testo.replace(/^\uFEFF/, '');
  const prima = testo.split(/\r?\n/, 1)[0], sep = prima.split(';').length > prima.split(',').length ? ';' : ',';
  const out = []; let riga = [], v = '', dentro = false;
  for (let i = 0; i < testo.length; i++) {
    const c = testo[i];
    if (dentro) { if (c !== '"') v += c; else if (testo[i + 1] === '"') { v += c; i++ } else dentro = false }
    else if (c === '"') dentro = true;
    else if (c === sep) { riga.push(v); v = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && testo[i + 1] === '\n') i++; riga.push(v); out.push(riga); riga = []; v = '' }
    else v += c;
  }
  if (v || riga.length) out.push([...riga, v]);
  return out.filter(r => r.some(x => x.trim()));
}

// Un ordine con più prodotti occupa più righe: i dati dell'ordine stanno solo sulla prima. Restituisce null se il file non è un export di ordini.
export function leggiOrdini(testo) {
  const [testa = [], ...righe] = leggiCsv(testo), col = Object.fromEntries(testa.map((n, i) => [n.trim().toLowerCase(), i]));
  if (['name', 'lineitem name', 'lineitem quantity'].some(n => !(n in col))) return null;
  const ordini = new Map();
  for (const r of righe) {
    const v = n => (r[col[n]] ?? '').trim(), numero = v('name'); if (!numero) continue;
    if (!ordini.has(numero)) ordini.set(numero, {
      numero, nome: v('shipping name') || v('billing name'), citta: v('shipping city') || v('billing city'), cap: (v('shipping zip') || v('billing zip')).replace(/^'/, ''),
      annullato: !!v('cancelled at') || ['refunded', 'voided'].includes(v('financial status').toLowerCase()), rimborsato: v('financial status').toLowerCase() === 'partially_refunded' || parseFloat(v('refunded amount')) > 0, prodotti: [],
    });
    const o = ordini.get(numero), nome = v('lineitem name').replace(/\s+/g, ' '), quantita = parseInt(v('lineitem quantity'), 10);
    if (!nome || !(quantita > 0) || v('lineitem requires shipping').toLowerCase() === 'false') continue;
    const gia = o.prodotti.find(p => p.nome === nome); if (gia) gia.quantita += quantita; else o.prodotti.push({ nome, quantita });
  }
  // Le parole iniziali comuni a tutti i prodotti non aiutano a distinguerli: sul talloncino si tolgono.
  const tutti = [...ordini.values()].flatMap(o => o.prodotti), nomi = [...new Set(tutti.map(p => p.nome))].map(n => n.split(' '));
  let comuni = 0; if (nomi.length > 1) while (nomi.every(n => n.length > comuni + 1 && n[comuni] === nomi[0][comuni] && !/\d/.test(n[comuni]))) comuni++;
  for (const p of tutti) p.breve = p.nome.split(' ').slice(comuni).join(' ');
  return [...ordini.values()];
}

// Divide i prodotti di un ordine nelle colonne del talloncino: "12 Pack Classic - Bianco" diventa 12, Classic, Bianco. Prima i nomi più lunghi, con i prodotti uguali vicini.
// "Pack" si toglie solo se tutti i prodotti dell'ordine sono a pacchi. Se anche la variante indica il pacco ("3 / 6 Pack Classic - 3 pack / Bianco"), vale quella.
export function scomponi(prodotti) {
  const PACCO = /(\d+(?:\s*\/\s*\d+)*)\s*pack\b/i, unisci = (...v) => v.join(' ').replace(/\s+/g, ' ').trim();
  const voci = prodotti.map(({ quantita, nome, breve = nome }) => {
    const i = breve.lastIndexOf(' - '), titolo = i < 0 ? breve : breve.slice(0, i), opzioni = i < 0 ? [] : breve.slice(i + 3).split(' / ');
    const k = opzioni.findIndex(o => new RegExp(`^${PACCO.source}$`, 'i').test(o.trim())), pacco = k >= 0 ? opzioni.splice(k, 1)[0].match(PACCO)[1] : titolo.match(PACCO)?.[1] ?? '';
    const variante = opzioni.pop() ?? '';
    return { quantita, pacco, nome: unisci(pacco ? titolo.replace(PACCO, '') : titolo, ...opzioni), variante: variante.trim() };
  });
  if (!voci.every(v => v.pacco)) for (const v of voci) if (v.pacco) { v.nome = unisci(v.pacco, 'Pack', v.nome); v.pacco = '' }
  return voci.sort((a, b) => b.nome.length - a.nome.length || a.nome.localeCompare(b.nome) || parseInt(b.pacco) - parseInt(a.pacco) || a.variante.localeCompare(b.variante));
}

const norma = s => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const contiene = (testo, parte) => !!parte && ` ${testo} `.includes(` ${parte} `);
const parole = s => norma(s).split(' ').filter(p => p.length > 1);
function simili(a, b) { // al massimo una lettera diversa, in più o in meno
  if (a === b) return true; if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || a.slice(i) === b.slice(i + 1);
}

// Parole che da sole non indicano una persona: particelle dei cognomi e voci scritte prima del nome.
const PARTICELLE = new Set('de del della dello dei degli di da dal dalla la lo le van von der den el al san santa'.split(' '));
const VOCI = new Set('destinatario destinataria dest consegnare consegna spedire ship deliver to recipient receiver consignee sig sigra signor signora mr mrs ms dott dottssa'.split(' '));
const VIA = /^(?:via|viale|vicolo|piazza|piazzale|piazzetta|corso|largo|strada|localita|contrada|vico|calle|rue|street)\b/;

// etichetta: { righe: testi letti, nome: destinatario riconosciuto, file: nome del file, se contiene solo questa etichetta }.
// stato: "ok" quando si capisce qual è l'ordine (motivo segnala annullati e rimborsati); "dubbio" se gli ordini possibili sono più di uno o il destinatario è un altro; "nessuno".
export function abbina(ordini, { righe = [], nome = '', file = '' }) {
  const rr = righe.map(norma).filter(Boolean), testo = rr.join(' '), nomeFile = norma(file.replace(/\.[^.]+$/, '')), grezzo = righe.join(' '), letto = parole(nome);
  const haNome = (o, uguali = (a, b) => a === b) => { const p = parole(o.nome); return p.length > 0 && rr.some(r => { const q = r.split(' '); return p.every(x => q.some(y => uguali(x, y))) }) };
  const haLuogo = o => contiene(testo, norma(o.citta)) || contiene(testo, norma(o.cap));
  // Un secondo nome o cognome presente solo nell'ordine ("Carlotta Esempio Fontanini" per "Carlotta Fontanini"): servono almeno due parole in comune
  // sulla stessa riga. Restituisce le parole trovate e se la riga non ne contiene altre, oppure null.
  const inParte = (o, uguali = (a, b) => a === b) => {
    const p = parole(o.nome); if (p.length < 3) return null; let meglio = null;
    for (const r of letto.length > 1 ? [letto.join(' ')] : rr.filter(r => !VIA.test(r))) {
      const q = r.split(' ').filter(x => x.length > 1 && !VOCI.has(x)), comuni = p.filter(x => q.some(y => uguali(x, y))), forti = comuni.filter(x => !PARTICELLE.has(x));
      if (forti.length > 1 && !(meglio?.tutta)) meglio = { forti, tutta: q.every(y => p.some(x => uguali(x, y))) };
    }
    return meglio;
  };
  // Un altro cliente con lo stesso cognome: con il nome incompleto non si può essere sicuri.
  const omonimi = (o, { forti }) => { const cognomi = forti.filter(x => x !== parole(o.nome)[0]); return ordini.filter(a => norma(a.nome) !== norma(o.nome) && parole(a.nome).slice(1).some(x => cognomi.includes(x))) };
  // Un numero di sole cifre potrebbe essere un civico: nel testo vale solo con il cancelletto.
  const haNumero = o => { const n = norma(o.numero); return contiene(nomeFile, n) || (/\p{L}/u.test(n) ? contiene(testo, n) : new RegExp(`#\\s?${n}(?!\\d)`).test(grezzo)) };
  // Il destinatario letto è chiaramente un'altra persona: il nome trovato può essere quello del mittente.
  const altro = o => letto.length > 1 && !letto.some(p => parole(o.nome).some(q => simili(p, q)));
  const dubbio = (candidati, motivo) => ({ stato: 'dubbio', ordine: null, candidati, motivo });
  const certo = o => o.prodotti.length ? { stato: 'ok', ordine: o, candidati: [o], motivo: o.annullato ? 'annullato' : o.rimborsato ? 'rimborsato' : '' } : dubbio([o], 'vuoto');
  const vivi = l => { const v = l.filter(o => !o.annullato); return v.length ? v : l };

  // Dal criterio più sicuro al meno sicuro: nome e luogo, solo nome (un punto di ritiro ha un altro indirizzo), nome con un errore di lettura.
  const criteri = [o => haNome(o) && haLuogo(o), o => haNome(o), o => haLuogo(o) && haNome(o, simili)];
  let trovati = []; for (const c of criteri) if ((trovati = vivi(ordini.filter(c))).length) break;
  // Il nome completo è di un ordine con un altro indirizzo, ma nel luogo dell'etichetta c'è un nome più lungo che corrisponde: decide chi stampa.
  if (trovati.length && !trovati.some(haLuogo)) trovati = [...new Set([...trovati, ...vivi(ordini.filter(o => haLuogo(o) && inParte(o)))])];
  let parziale = null;
  if (!trovati.length) for (const c of [o => haLuogo(o) && inParte(o), o => inParte(o), o => haLuogo(o) && inParte(o, simili)]) if ((trovati = vivi(ordini.filter(c))).length) { parziale = trovati.length === 1 ? inParte(trovati[0]) ?? inParte(trovati[0], simili) : null; break }
  const numero = ordini.filter(haNumero);
  if (numero.length > 1) return dubbio(numero, 'piu');
  if (numero.length) {
    const [o] = numero; if (haNome(o, simili) || inParte(o, simili)?.tutta) return certo(o);
    return !rr.length || trovati.length || altro(o) ? dubbio([...new Set([o, ...trovati])], 'nome') : certo(o); // senza testo si aspetta l'OCR
  }
  if (!trovati.length) return { stato: 'nessuno', ordine: null, candidati: [], motivo: '' };
  if (parziale) { const altri = omonimi(trovati[0], parziale); if (altri.length) return dubbio([...trovati, ...altri], 'cognome'); if (!parziale.tutta) return dubbio(trovati, 'nome') }
  return trovati.length > 1 ? dubbio(trovati, 'piu') : altro(trovati[0]) ? dubbio(trovati, 'nome') : certo(trovati[0]);
}
