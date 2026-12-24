// Gruppo di etichette: da più file, o da più pagine, a una sola schermata da cui stampare tutto.
import { apriFile, bordi, datiVeloci, importa, leggiDati, ritaglia, telaDa } from './corriere.js';
import { celle } from './fogli.js';
import { FORMATI, uuid } from './modello.js';
import { t } from './lingua.js';

const MASSIMO = 300;
// strumenti: funzioni dell'editor (vedi app.js).
export function creaGruppo({ $, el, s, mattonella, miniatura, componi, manda, stampaBrowser, scelteFormato, usaRotolo, apriVoce, salvaVoce }) {
  // Ogni gruppo ha il suo oggetto: un'operazione ancora in corso su un gruppo chiuso si riconosce e si ferma.
  let g = null;
  const dico = (testo, no = false) => { $('gStato').textContent = testo; $('gStato').className = no ? 'errore' : '' };
  const fermo = q => q !== g || q.fermo;
  const firma = d => JSON.stringify({ ...d, id: 0 }), modificata = v => firma(v.d) !== v.base;
  const conDati = () => !!g.formato.taglio && $('gDati').checked;
  const daLeggere = () => conDati() && g.voci.some(v => !v.letto);

  async function attivita(tipo, fn) {
    const q = g; if (!q || q.tipo) return;
    q.tipo = tipo; q.fermo = false; dico(''); comandi();
    try { await fn(q) } catch (e) { if (q === g) dico(e.message, true) } finally { q.tipo = ''; if (q === g) comandi() }
  }
  function comandi() {
    const n = g.voci.filter(v => v.scelta).length, occupato = !!g.tipo;
    $('gStampa').textContent = n === 1 ? t('gStampa1') : t('gStampa', n); $('gStampa').disabled = $('gBrowser').disabled = occupato || !n;
    for (const id of ['gFormato', 'gColonne', 'gRighe', 'gDati', 'gAggiungi', 'gCopie']) $(id).disabled = occupato;
    $('gFerma').hidden = !occupato; $('gRileggi').hidden = occupato || !daLeggere(); $('gBoxDati').hidden = !g.formato.taglio;
    $('gConta').textContent = t('gConta', n, g.voci.length);
    $('gTutte').disabled = n === g.voci.length; $('gNessuna').disabled = !n;
  }

  /* ---- Miniature ---- */
  function compila(v) { v.d = { ...componi({ ...v, dati: conDati() ? v.dati : {} }, g.formato).d, nome: v.nome }; v.base = firma(v.d) }
  function disegnaVoce(v) {
    const nome = v.d.nome || v.nome || t('senzaNome'), prova = fn => async () => { try { await fn() } catch (e) { dico(e.message, true) } };
    const libero = fn => () => { if (g.tipo) dico(t('gAttendi')); else fn() };
    const { m, mini } = mattonella(nome, v.da, () => g.tipo === 'stampo' ? dico(t('gAttendi')) : apriVoce(v), [
      { testo: t('modifica'), fn: () => g.tipo === 'stampo' ? dico(t('gAttendi')) : apriVoce(v) },
      { testo: t('gRitaglio'), fn: libero(prova(() => correggi(v))) },
      { testo: t('duplica'), fn: libero(() => duplica(v)) },
      { testo: t('gSalva'), fn: prova(async () => { await salvaVoce(v.d, nome); dico(t('salvato')) }) }, null,
      { testo: t('gTogli'), fn: libero(() => { g.voci = g.voci.filter(x => x !== v); v.nodo.remove(); comandi() }) },
    ]);
    const spunta = el('input', { type: 'checkbox', className: 'scelta', checked: v.scelta }); spunta.setAttribute('aria-label', t('gScegli', nome));
    spunta.onchange = () => { if (g.tipo === 'stampo') { spunta.checked = v.scelta; return } v.scelta = spunta.checked; comandi() };
    m.append(spunta); if (v.stampata) m.append(el('span', { className: 'fatta', textContent: '✓ ' + t('gInviata') }));
    const vecchio = v.nodo; v.nodo = m; if (vecchio?.isConnected) vecchio.replaceWith(m);
    v.pronta = miniatura(mini, v.d, s.dpmm).then(avvisi => {
      v.avvisi = avvisi;
      if (avvisi.length) m.querySelector('.didascalia').append(el('span', { className: 'errore', textContent: t('attenzione', [...new Set(avvisi.map(a => t(a.testo)))].join(', ')) }));
    });
    return v.pronta;
  }
  async function mostra() {
    scelteFormato($('gFormato'), g.formato);
    for (const v of g.voci) { v.nodo = null; disegnaVoce(v) }
    $('gVoci').replaceChildren(...g.voci.map(v => v.nodo)); comandi();
  }
  function duplica(v) {
    const n = { ...v, id: uuid(), d: { ...JSON.parse(JSON.stringify(v.d)), id: null }, nodo: null, scelta: true, stampata: false };
    g.voci.splice(g.voci.indexOf(v) + 1, 0, n); disegnaVoce(n); v.nodo.after(n.nodo); comandi();
  }
  async function correggi(v) {
    const q = g, r = await importa(v.file, v); if (!r || q !== g) return;
    const { dati, ...resto } = r; Object.assign(v, resto, { dati, letto: Object.keys(dati).length > 0, corretta: true, stampata: false, scelta: true });
    if (dati.nome) v.nome = dati.nome;
    compila(v); disegnaVoce(v); comandi();
  }

  /* ---- Lettura dei file ---- */
  const carica = file => attivita('carico', async q => {
    const male = []; let pieno = false;
    for (const f of file) {
      if (fermo(q) || pieno) break;
      let doc; try {
        doc = await apriFile(f); if (!q.file.includes(f)) q.file.push(f);
        for (let n = 1; n <= doc.pagine && !fermo(q) && !pieno; n++) { // una pagina alla volta: a piena risoluzione occupa molta memoria
          dico(t('gCarico', f.name, n, doc.pagine));
          const { src, pezzi } = await doc.rendi(n); if (fermo(q)) break;
          for (const area of celle(src.width, src.height, q.colonne, q.righe)) {
            const crop = bordi(src, area); if (!crop || crop.w < src.width * .03 && crop.h < src.height * .03) continue; // cella vuota
            if (q.voci.length >= MASSIMO) { pieno = true; break }
            const { tela, ...r } = ritaglia(src, pezzi, crop), v = { id: uuid(), file: f, pagina: n, giro: 0, area, crop, ...r, dati: {}, letto: false, scelta: true, stampata: false, avvisi: [] };
            v.nome = datiVeloci(v.testi).nome || ''; v.da = doc.pagine > 1 ? `${f.name} · ${n}` : f.name;
            compila(v); q.voci.push(v); const fatto = disegnaVoce(v); $('gVoci').append(v.nodo); comandi(); await fatto; if (fermo(q)) break;
          }
        }
      } catch (e) { console.error(e); male.push(f.name) } finally { doc?.chiudi() }
    }
    if (q !== g) return;
    const fermata = q.fermo; if (!fermata) await leggi(q); if (q !== g) return;
    const note = [male.length && t('gMale', male.join(', ')), pieno && t('gPieno', MASSIMO), !q.voci.length && !male.length && !fermata && t('gVuoto'), fermata && t('gFermata')].filter(Boolean);
    if (note.length) dico(note.join(' '), true);
  });
  // Dati del talloncino: l'OCR richiede qualche secondo per etichetta, quindi arrivano dopo le miniature.
  async function leggi(q) {
    if (conDati()) for (const v of [...q.voci]) {
      if (fermo(q)) break; if (v.letto) continue;
      dico(t('gLeggo', q.voci.filter(x => x.letto).length + 1, q.voci.length));
      let dati = {}; try { dati = await leggiDati(await telaDa(v.src), v.testi) } catch (e) { console.error(e) }
      if (q !== g) return;
      const intatta = !modificata(v); v.dati = dati; v.letto = true; if (dati.nome) v.nome = dati.nome;
      if (intatta && q.aperta !== v) { compila(v); disegnaVoce(v) }
    }
    if (q === g) dico(q.fermo ? t('gFermata') : '');
  }
  function ricompila() { for (const v of g.voci) { compila(v); v.stampata = false } return mostra() }

  /* ---- Comandi ---- */
  $('gAggiungi').onclick = () => $('fileGruppo').click();
  $('fileGruppo').onchange = () => { const f = [...$('fileGruppo').files]; $('fileGruppo').value = ''; if (f.length) carica(f) };
  $('gFerma').onclick = () => { g.fermo = true; dico(t('gFermo')) };
  $('gRileggi').onclick = () => attivita('leggo', leggi);
  const tutte = si => () => { if (g.tipo === 'stampo') return; for (const v of g.voci) { v.scelta = si; const c = v.nodo.querySelector('.scelta'); if (c) c.checked = si } comandi() };
  $('gTutte').onclick = tutte(true); $('gNessuna').onclick = tutte(false);
  $('gFormato').onchange = () => {
    const f = FORMATI[$('gFormato').value]; if (!f) return;
    if (g.voci.some(modificata) && !confirm(t('gRifai'))) return scelteFormato($('gFormato'), g.formato);
    const { w, h, taglio, inverti } = f; g.formato = { w, h, taglio, inverti }; usaRotolo(f); ricompila(); attivita('leggo', leggi);
  };
  $('gDati').onchange = () => {
    if (g.voci.some(modificata) && !confirm(t('gRifai'))) { $('gDati').checked = !$('gDati').checked; return }
    ricompila(); attivita('leggo', leggi);
  };
  for (const [id, k] of [['gColonne', 'colonne'], ['gRighe', 'righe']]) $(id).onchange = () => {
    const n = +$(id).value;
    if (!Number.isInteger(n) || n < 1 || n > 5 || g.voci.some(v => v.corretta || modificata(v)) && !confirm(t('gRifai'))) { $(id).value = g[k]; return }
    g[k] = n; g.voci = []; $('gVoci').replaceChildren(); carica([...g.file]);
  };
  $('gStampa').onclick = () => attivita('stampo', async q => {
    const copie = +$('gCopie').value; if (!Number.isInteger(copie) || copie < 1 || copie > 500) throw new Error(t('copieNo'));
    const voci = q.voci.filter(v => v.scelta), lavoro = uuid(); let n = 0, persa = false;
    await Promise.all(voci.map(v => v.pronta));
    const vuoti = conDati() ? voci.filter(v => !v.letto && !modificata(v)).length : 0; if (vuoti && !confirm(t('gConfDati', vuoti))) return;
    if (voci.some(v => v.avvisi.length) && !confirm(t('gConfAvvisi'))) return;
    for (const v of voci) {
      if (fermo(q)) break;
      dico(t('gStampo', n + 1, voci.length));
      try { if (!(await manda(v.d, copie, lavoro)).cronologia) persa = true } catch (e) { throw new Error(t('gErrore', n, voci.length, e.message)) }
      n++; v.scelta = false; v.stampata = true; if (q === g) { disegnaVoce(v); comandi() }
    }
    if (q === g) dico((n < voci.length ? t('gParziale', n, voci.length) : n * copie === 1 ? t('inviata') : t('inviate', n * copie)) + (persa ? ' ' + t('cronoNo') : ''), persa);
  });
  $('gBrowser').onclick = () => attivita('stampo', async q => { dico(t('gPreparo')); await stampaBrowser(q.voci.filter(v => v.scelta).map(v => v.d), q.formato); if (q === g) dico('') });

  return {
    apri(file, formato) { g = { formato: { ...formato }, voci: [], file: [], colonne: 1, righe: 1, tipo: '', fermo: false, aperta: null }; $('gColonne').value = $('gRighe').value = $('gCopie').value = 1; $('gVoci').replaceChildren(); scelteFormato($('gFormato'), g.formato); comandi(); carica(file) },
    aggiungi: file => g.tipo ? dico(t('gAttendi')) : carica(file),
    mostra, attivo: () => !!g,
    inSospeso: () => !!g && (g.voci.some(v => !v.stampata) || g.tipo === 'stampo'),
    chiudi() { g = null; $('gVoci').replaceChildren() },
    // Editor di una singola etichetta del gruppo.
    posizione: v => [g.voci.indexOf(v), g.voci.length], vicina: (v, n) => g.voci[g.voci.indexOf(v) + n],
    aperta(v) { g.aperta = v },
    riprendi(v, d) { g.aperta = null; if (firma(d) !== firma(v.d)) { v.stampata = false; v.scelta = true } v.d = JSON.parse(JSON.stringify(d)); if (!modificata(v)) compila(v) },
    inviata(v, d) { v.d = JSON.parse(JSON.stringify(d)); v.stampata = true; v.scelta = false },
  };
}
