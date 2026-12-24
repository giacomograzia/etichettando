// Cronologia: le etichette mandate in stampa, da rivedere, ristampare o eliminare.
import { leggiEtichetta } from './zpl.js';
import { lingua, t } from './lingua.js';

const PASSO = 20;
export const peso = b => b < 1e6 ? `${Math.max(1, Math.round(b / 1000)).toLocaleString(lingua())} KB` : `${(b / 1e6).toLocaleString(lingua(), { maximumFractionDigits: 1 })} MB`;

export function creaCronologia({ $, el, api, s, mattonella, esito }) {
  let turno = 0, mostrate = PASSO, aperta = null, fermo = false, occupato = false;
  // Le miniature si scaricano solo quando entrano nello schermo.
  const vista = new IntersectionObserver(vv => { for (const v of vv) if (v.isIntersecting) { vista.unobserve(v.target); v.target.carica().catch(() => {}) } }, { rootMargin: '200px' });
  function conMiniatura(mini, id, n) {
    mini.carica = async () => {
      const { w, h, bytes, bpr } = leggiEtichetta((await api('GET', `/api/stampe/${id}/${n}`)).zpl), c = el('canvas', { width: w, height: h }), x = c.getContext('2d'), d = x.createImageData(w, h);
      for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) { const i = (y * w + X) * 4; d.data[i] = d.data[i + 1] = d.data[i + 2] = bytes[y * bpr + (X >> 3)] & 128 >> (X & 7) ? 0 : 255; d.data[i + 3] = 255 }
      x.putImageData(d, 0, 0);
      const k = Math.min(1, 440 / Math.max(w, h)), p = el('canvas', { width: Math.max(1, w * k), height: Math.max(1, h * k) }), y = p.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, p.width, p.height); mini.replaceChildren(p);
    };
    vista.observe(mini);
  }
  const quante = l => l.etichette.reduce((n, e) => n + e.copie, 0);
  const titolo = l => { const nome = l.etichette[0]?.nome || t('senzaNome'); return l.etichette.length > 1 ? t('eAltre', nome, l.etichette.length - 1) : nome };
  const quando = v => new Date(v).toLocaleString(lingua(), { dateStyle: 'medium', timeStyle: 'short' });
  const info = l => quando(l.data) + '\n' + [quante(l) === 1 ? t('etichetta1') : t('etichetteN', quante(l)), peso(l.byte)].join(' · ') + (l.browser ? ' · ' + t('dalBrowser') : '') + (l.ristampa ? ' · ' + t('ristampata', quando(l.ristampa)) : '');
  const prova = fn => async () => { try { await fn() } catch (e) { esito(e.message, true) } };

  async function mostra() {
    const mio = ++turno; let tutte; try { tutte = await api('GET', '/api/stampe') } catch (e) { return esito(e.message, true) }
    if (mio !== turno) return;
    $('cronoTotale').textContent = tutte.length ? t('cronoTotale', peso(tutte.reduce((n, l) => n + l.byte, 0))) : '';
    $('cronoSvuota').hidden = !tutte.length; $('cronoVuota').hidden = tutte.length > 0; $('cronoAltre').hidden = tutte.length <= mostrate;
    $('cronologia').replaceChildren(...tutte.slice(0, mostrate).map(l => {
      const { m, mini } = mattonella(titolo(l), info(l), () => apri(l), [
        { testo: t('cronoApri'), fn: () => apri(l) }, null,
        { testo: t('elimina'), fn: prova(async () => { if (confirm(t('confStampa', titolo(l)))) { await api('DELETE', '/api/stampe/' + l.id); await mostra() } }) },
      ]);
      if (l.etichette.length) conMiniatura(mini, l.id, 0); return m;
    }));
  }
  $('cronoAltre').onclick = () => { mostrate += PASSO; mostra() };
  $('cronoSvuota').onclick = prova(async () => { if (confirm(t('confSvuota'))) { await api('DELETE', '/api/stampe'); await mostra() } });

  /* ---- Dettaglio e ristampa ---- */
  const dico = (testo, no = false) => { $('dStato').textContent = testo; $('dStato').className = no ? 'errore' : 'nota' };
  function apri(l) {
    aperta = l; dico(''); $('dTitolo').textContent = titolo(l); $('dInfo').textContent = info(l);
    $('dVoci').replaceChildren(...l.etichette.map((e, n) => {
      const r = mattonella(e.nome || t('senzaNome'), `${e.copie === 1 ? t('copia1') : t('copieN', e.copie)} · ${peso(e.byte)}`, () => ristampa([n])); conMiniatura(r.mini, l.id, n); r.m.title = t('ristampa'); return r.m;
    }));
    $('dTutte').textContent = l.etichette.length > 1 ? t('ristampaTutte') : t('ristampa'); $('dettaglio').showModal();
  }
  async function ristampa(voci) {
    const l = aperta, copie = voci.reduce((n, i) => n + l.etichette[i].copie, 0); if (occupato || !confirm(copie === 1 ? t('confRistampa1') : t('confRistampa', copie))) return;
    if (l.dpmm !== s.dpmm && !confirm(t('confTestina'))) return;
    occupato = true; fermo = false; $('dTutte').disabled = true; $('dFerma').hidden = false; let n = 0;
    try {
      for (const i of voci) { if (fermo) break; dico(t('gStampo', n + 1, voci.length)); await api('POST', `/api/stampe/${l.id}/${i}/ristampa`, {}); n++ }
      dico(n < voci.length ? t('gParziale', n, voci.length) : copie === 1 ? t('inviata') : t('inviate', copie));
    } catch (e) { dico(t('gErrore', n, voci.length, e.message), true) }
    occupato = false; $('dTutte').disabled = false; $('dFerma').hidden = true;
  }
  $('dTutte').onclick = () => ristampa(aperta.etichette.map((_, i) => i));
  $('dFerma').onclick = () => { fermo = true; dico(t('gFermo')) };
  $('dChiudi').onclick = () => { if (!occupato) $('dettaglio').close() };
  $('dettaglio').addEventListener('cancel', e => { if (occupato) e.preventDefault() });
  $('dettaglio').addEventListener('close', () => { $('dVoci').replaceChildren(); mostra() });
  return { mostra };
}
