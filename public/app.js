import { FORMATI, MODELLI, inizio, nuovo, prova, pulisci, talloncino, uuid } from './modello.js';
import { disegna } from './disegna.js';
import { CALIBRA, configura, etichetta } from './zpl.js';
import { importa } from './corriere.js';

const $ = id => document.getElementById(id);
const el = (tag, attr = {}, ...figli) => { const e = Object.assign(document.createElement(tag), attr); e.append(...figli); return e };
const copiaDi = v => JSON.parse(JSON.stringify(v));
const formatoDi = ({ w, h, taglio, inverti }) => ({ w, h, taglio, inverti });

let s = { dpmm: 8, materiale: 'diretto', sensore: 'spazio', scurezza: 15, velocita: 2 };
try { s = { ...s, ...JSON.parse(localStorage.getItem('zebra-stampa') ?? '{}') } } catch {}
let d = { id: null, nome: '', formato: formatoDi(FORMATI[0]), elementi: [] }, scelto = null, salvato = '', ultimo = null, giro = 0;
let storia = [], pos = -1;

/* ---- Server ---- */
async function api(metodo, via, corpo) {
  let r;
  try { r = await fetch(via, { method: metodo, body: corpo === undefined || typeof corpo === 'string' ? corpo : JSON.stringify(corpo) }) }
  catch { throw new Error("Il programma non risponde: controlla che la sua finestra sia ancora aperta.") }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.errore ?? 'Operazione non riuscita.');
  return j;
}
const esito = (t, no = false) => { $('esito').textContent = t; $('esito').className = no ? 'no' : '' };
// Collega un pulsante a un'operazione, evitando i doppi clic.
const azione = (id, fn) => { $(id).onclick = async () => { const b = $(id); if (b.disabled) return; b.disabled = true; esito(''); try { await fn() } catch (e) { esito(e.message, true) } finally { b.disabled = false } } };
const invia = zpl => api('POST', '/api/zpl', zpl);

/* ---- Anteprima ---- */
const NOMI = { testo: 'Testo', barre: 'Codice a barre', qr: 'QR', riga: 'Linea', riquadro: 'Riquadro', img: 'Immagine' };
let scala = 4;
async function ridisegna() {
  const mio = ++giro, f = d.formato;
  scala = Math.min(5.2, Math.max(300, innerHeight - 210) / f.h, Math.max(280, $('foglio').parentElement.clientWidth - 20) / f.w);
  $('foglio').style.width = f.w * scala + 'px'; $('foglio').style.height = f.h * scala + 'px';
  $('taglio').setAttribute('viewBox', `0 0 ${f.w} ${f.h}`);
  $('taglio').firstChild.setAttribute('d', f.taglio ? `M0 ${f.taglio}H${f.w * .28}l4 3H${f.w * .72 - 4}l4 -3H${f.w}` : '');
  // Gli elementi piccoli stanno sopra i grandi, così restano cliccabili dentro i riquadri.
  $('sopra').replaceChildren(...[...d.elementi].sort((a, b) => b.w * b.h - a.w * a.h).map(e => {
    const n = el('div', { className: 'el' + (e.id === scelto ? ' scelto' : ''), title: e.campo || NOMI[e.t] }, el('i')); n.dataset.id = e.id;
    Object.assign(n.style, { left: e.x * scala + 'px', top: e.y * scala + 'px', width: e.w * scala + 'px', height: e.h * scala + 'px' }); return n;
  }));
  const r = await disegna(d, s.dpmm); if (mio !== giro) return;
  const t = $('tela'); t.width = r.canvas.width; t.height = r.canvas.height; t.getContext('2d').drawImage(r.canvas, 0, 0); ultimo = r;
  $('avvisi').replaceChildren(...[...new Set(r.avvisi.map(a => a.testo))].map(a => el('li', { textContent: 'Attenzione: ' + a + '.' })));
}
const trova = id => d.elementi.find(e => e.id === id);
const modificato = () => JSON.stringify({ ...d, id: 0 }) !== salvato;

function segna() { // registra lo stato per Annulla
  const v = JSON.stringify(d); if (storia[pos] === v) return;
  storia = storia.slice(Math.max(0, pos - 59), pos + 1); storia.push(v); pos = storia.length - 1; bottoni();
}
function bottoni() { $('annulla').disabled = pos <= 0; $('ripeti').disabled = pos >= storia.length - 1; $('elimina').disabled = !d.id }
function tutto() { ridisegna(); campi(); proprieta(); formato(); $('nome').value = d.nome; bottoni() }
function vai(n) { if (!storia[n]) return; pos = n; d = JSON.parse(storia[n]); if (!trova(scelto)) scelto = null; tutto() }
function apri(nuovoD, pulito = true) { d = nuovoD; scelto = null; storia = []; pos = -1; segna(); salvato = pulito ? JSON.stringify({ ...d, id: 0 }) : ''; $('salvati').value = d.id ?? ''; tutto() }
const lascia = () => !modificato() || confirm('Hai modifiche non salvate. Vuoi continuare e perderle?');

/* ---- Contenuti e proprietà ---- */
function ingresso(etichetta, valore, cambia, { tipo = 'text', ...attr } = {}) {
  const i = tipo === 'area' ? el('textarea', { rows: 2, ...attr }) : tipo === 'scelta' ? el('select', {}, ...attr.voci.map(([v, t]) => el('option', { value: v, textContent: t }))) : el('input', { type: tipo, ...attr });
  if (tipo === 'checkbox') i.checked = valore; else i.value = valore;
  i.addEventListener('input', () => { if (tipo === 'number' && (i.value === '' || !i.validity.valid && !i.validity.stepMismatch)) return; cambia(tipo === 'checkbox' ? i.checked : tipo === 'number' ? +i.value : i.value) });
  i.addEventListener('change', segna);
  return el('label', { className: tipo === 'checkbox' ? 'spunta' : '' }, ...(tipo === 'checkbox' ? [i, etichetta] : [etichetta, i]));
}
function scrivi(e, testo) { for (const x of d.elementi) if (x === e || e.campo && x.campo === e.campo) x.testo = testo }
function campi() {
  const visti = new Set(), v = d.elementi.filter(e => e.campo && 'testo' in e && !visti.has(e.campo) && visti.add(e.campo));
  $('boxCampi').hidden = !v.length;
  $('campi').replaceChildren(...v.map(e => ingresso(e.campo, e.testo, t => { scrivi(e, t); ridisegna(); if (trova(scelto)?.campo === e.campo) proprieta() }, { tipo: d.elementi.some(x => x.campo === e.campo && x.t !== 'testo') ? 'text' : 'area' })));
}
function proprieta() {
  const e = trova(scelto), box = $('prop');
  if (!e) return box.replaceChildren(el('p', { className: 'nota', textContent: "Clicca un elemento sull'etichetta per modificarlo. Trascinalo per spostarlo." }));
  const n = (k, nome, min, max, step = .5) => ingresso(nome, +e[k].toFixed(3), v => { e[k] = v; ridisegna() }, { tipo: 'number', min, max, step });
  const v = [];
  if ('testo' in e) v.push(ingresso(NOMI[e.t], e.testo, t => { scrivi(e, t); ridisegna(); campi() }, { tipo: e.t === 'testo' ? 'area' : 'text', id: 'pTesto' }));
  const due = [n('x', 'Da sinistra (mm)', -200, 500), n('y', "Dall'alto (mm)", -200, 500), n('w', 'Larghezza (mm)', .125, 500), n('h', 'Altezza (mm)', .125, 500)];
  if (e.t === 'testo') due.push(n('corpo', 'Dimensione (mm)', 1.5, 100, .1), ingresso('Allineamento', e.allinea, x => { e.allinea = x; ridisegna() }, { tipo: 'scelta', voci: [['left', 'Sinistra'], ['center', 'Centro'], ['right', 'Destra']] }));
  if (e.t === 'riquadro') due.push(n('spessore', 'Spessore (mm)', .125, 10, .125));
  if (e.t === 'img') due.push(ingresso('Quantità di nero', e.soglia, x => { e.soglia = x; ridisegna() }, { tipo: 'range', min: 1, max: 254 }));
  due.push(ingresso('Rotazione', e.rot, x => { const r = +x; if ((r - e.rot) % 180) [e.w, e.h] = [e.h, e.w]; e.rot = r; ridisegna(); proprieta() }, { tipo: 'scelta', voci: [[0, '0°'], [90, '90°'], [180, '180°'], [270, '270°']] }));
  v.push(el('div', { className: 'due' }, ...due));
  if (e.t === 'testo') v.push(ingresso('Grassetto', e.grassetto, x => { e.grassetto = x; ridisegna() }, { tipo: 'checkbox' }));
  if (e.t === 'barre') v.push(ingresso('Mostra il testo sotto le barre', e.scritta, x => { e.scritta = x; ridisegna() }, { tipo: 'checkbox' }));
  if ('testo' in e) v.push(ingresso('Nome del campo (stesso nome = stesso testo)', e.campo, x => { e.campo = x; campi() }, { maxLength: 40 }));
  v.push(el('div', { className: 'pulsanti' }, el('button', { textContent: 'Duplica', onclick: duplica }), el('button', { textContent: 'Elimina elemento', onclick: togli })));
  box.replaceChildren(...v);
}
function aggiungi(e) { d.elementi.push(e); scelto = e.id; segna(); tutto() }
function duplica() { const e = trova(scelto); if (e) aggiungi({ ...copiaDi(e), id: nuovo(e.t).id, x: e.x + 3, y: e.y + 3 }) }
function togli() { d.elementi = d.elementi.filter(e => e.id !== scelto); scelto = null; segna(); tutto() }

/* ---- Mouse e tastiera ---- */
let mossa = null;
const passo = v => Math.round(v * 2) / 2;
$('foglio').addEventListener('pointerdown', ev => {
  const id = ev.target.closest('.el')?.dataset.id ?? null;
  if (id !== scelto) { scelto = id; document.querySelectorAll('.el').forEach(n => n.classList.toggle('scelto', n.dataset.id === id)); proprieta() }
  const e = trova(id); if (!e) return;
  mossa = { e, px: ev.clientX, py: ev.clientY, x: e.x, y: e.y, w: e.w, h: e.h, dim: ev.target.tagName === 'I', mosso: false };
  $('foglio').setPointerCapture(ev.pointerId);
});
$('foglio').addEventListener('pointermove', ev => {
  if (!mossa) return;
  const { e } = mossa, dx = (ev.clientX - mossa.px) / scala, dy = (ev.clientY - mossa.py) / scala;
  if (!mossa.mosso && Math.hypot(dx, dy) * scala < 3) return;
  mossa.mosso = true;
  if (!mossa.dim) { e.x = passo(mossa.x + dx); e.y = passo(mossa.y + dy) }
  else {
    const sottile = v => v < 1; // le linee mantengono lo spessore
    if (!sottile(mossa.w)) e.w = Math.max(1, passo(mossa.w + dx));
    if (e.t === 'qr') e.h = e.w; else if (e.t === 'img') e.h = e.w * mossa.h / mossa.w; else if (!sottile(mossa.h)) e.h = Math.max(1, passo(mossa.h + dy));
  }
  ridisegna();
});
const molla = () => { if (mossa?.mosso) { segna(); proprieta() } mossa = null };
$('foglio').addEventListener('pointerup', molla); $('foglio').addEventListener('pointercancel', molla);
$('foglio').addEventListener('dblclick', () => $('pTesto')?.focus());
addEventListener('keydown', ev => {
  if (ev.target.matches('input, textarea, select') || $('corriere').open) return;
  const cmd = ev.metaKey || ev.ctrlKey, k = ev.key.toLowerCase(), e = trova(scelto);
  if (cmd && k === 'z') { ev.preventDefault(); return vai(pos + (ev.shiftKey ? 1 : -1)) }
  if (!e) return;
  if (cmd && k === 'd') { ev.preventDefault(); return duplica() }
  if (k === 'delete' || k === 'backspace') { ev.preventDefault(); return togli() }
  const f = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
  if (f && document.activeElement === $('foglio')) { ev.preventDefault(); const m = ev.shiftKey ? 5 : .5; e.x += f[0] * m; e.y += f[1] * m; segna(); ridisegna(); proprieta() }
});

/* ---- Formato ---- */
$('formati').append(...FORMATI.map((f, i) => el('option', { value: i, textContent: f.nome })), el('option', { value: '', textContent: 'Personalizzato' }));
const inF = [...document.querySelectorAll('[data-f]')];
function formato(tranne) {
  const i = FORMATI.findIndex(f => ['w', 'h', 'taglio', 'inverti'].every(k => f[k] === d.formato[k]));
  $('formati').value = i < 0 ? '' : i;
  for (const x of inF) if (x !== tranne) x.type === 'checkbox' ? x.checked = d.formato[x.dataset.f] : x.value = d.formato[x.dataset.f];
}
$('formati').onchange = () => { const f = FORMATI[$('formati').value]; if (f) { d.formato = formatoDi(f); segna(); tutto() } };
for (const x of inF) {
  x.oninput = () => {
    if (x.type === 'checkbox') d.formato.inverti = x.checked;
    else { const v = +x.value; if (x.value === '' || v < +x.min || x.max && v > +x.max || x.dataset.f === 'taglio' && v > d.formato.h - 10) return; d.formato[x.dataset.f] = v; d.formato.taglio = Math.min(d.formato.taglio, d.formato.h - 10) }
    ridisegna(); formato(x);
  };
  x.onchange = () => { segna(); formato() };
}

/* ---- Design ---- */
async function elenco() {
  const v = await api('GET', '/api/design');
  $('salvati').replaceChildren(el('option', { value: '', textContent: v.length ? 'Apri un design salvato…' : 'Nessun design salvato' }), ...v.map(x => el('option', { value: x.id, textContent: x.nome || 'Senza nome' })));
  $('salvati').value = d.id ?? '';
}
async function salva(id) {
  d.nome = $('nome').value.trim(); if (!d.nome) { $('nome').focus(); throw new Error('Scrivi un nome per il design.') }
  await api('PUT', '/api/design/' + id, d); d.id = id; salvato = JSON.stringify({ ...d, id: 0 }); segna(); await elenco(); bottoni(); esito('Design salvato.');
}
azione('salva', () => salva(d.id ?? uuid()));
azione('copia', () => salva(uuid()));
$('elimina').onclick = async () => { if (!d.id || !confirm(`Eliminare il design "${d.nome}"? Non si può recuperare.`)) return; try { await api('DELETE', '/api/design/' + d.id); d.id = null; salvato = ''; await elenco(); bottoni(); esito('Design eliminato. Resta aperto qui finché non ne apri un altro.') } catch (e) { esito(e.message, true) } };
$('salvati').onchange = async () => { const id = $('salvati').value; if (!id || !lascia()) { $('salvati').value = d.id ?? ''; return } try { const v = await api('GET', '/api/design/' + id); apri({ ...pulisci(v), id }); esito('') } catch (e) { esito(e.message, true) } };
$('nome').oninput = () => { d.nome = $('nome').value }; $('nome').onchange = segna;
$('esporta').onclick = () => {
  const { id, ...dati } = d, url = URL.createObjectURL(new Blob([JSON.stringify(dati, null, 1)], { type: 'application/json' }));
  el('a', { href: url, download: (d.nome.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'etichetta') + '.json' }).click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
};
const scegli = (bottone, input, fn) => { $(bottone).onclick = () => $(input).click(); $(input).onchange = async () => { const f = $(input).files[0]; $(input).value = ''; if (!f) return; esito(''); try { await fn(f) } catch (e) { esito(e instanceof SyntaxError ? 'Questo file non contiene un design.' : e.message, true) } } };
scegli('importa', 'fileDesign', async f => { if (lascia()) apri({ ...pulisci(JSON.parse(await f.text())), id: null }, false) });
$('modelli').append(...Object.values(MODELLI).map(m => el('button', { textContent: m.nome, onclick: () => { if (lascia()) { apri({ id: null, nome: '', formato: d.formato, elementi: m.crea(d.formato) }); esito('') } } })));

scegli('apriPdf', 'filePdf', async file => {
  if (!lascia()) return;
  const r = await importa(file); if (!r) return;
  const f = d.formato, y = inizio(f), W = f.w - 4, H = f.h - y - 2, w = Math.min(W, H * r.prop);
  const tall = talloncino(f, r.dati);
  apri({ id: null, nome: '', formato: f, elementi: [nuovo('img', { x: (f.w - w) / 2, y, w, h: w / r.prop, src: r.src }), ...tall] }, false);
  if (f.taglio) esito(tall.length ? 'Talloncino compilato in automatico: controlla che i dati siano giusti.' : 'Nessun dato riconosciuto: il talloncino è vuoto.');
});
for (const b of document.querySelectorAll('#aggiungi button')) if (b.dataset.t !== 'img') b.onclick = () => aggiungi(nuovo(b.dataset.t, { y: inizio(d.formato) + 3, w: Math.min(nuovo(b.dataset.t).w, d.formato.w - 10) }));
document.querySelector('#aggiungi [data-t=img]').id = 'apriImg';
scegli('apriImg', 'fileImg', async f => {
  const b = await createImageBitmap(f).catch(() => { throw new Error("Questa immagine non si apre.") }), k = Math.min(1, 1600 / Math.max(b.width, b.height));
  const c = el('canvas', { width: Math.max(1, b.width * k), height: Math.max(1, b.height * k) }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
  const w = Math.min(40, d.formato.w - 10); aggiungi(nuovo('img', { y: inizio(d.formato) + 3, w, h: w * b.height / b.width, src: c.toDataURL('image/png') }));
});

/* ---- Stampa ---- */
$('annulla').onclick = () => vai(pos - 1); $('ripeti').onclick = () => vai(pos + 1);
async function zplDi(design, copie) { const { canvas: c, x } = await disegna(design, s.dpmm); return etichetta({ rgba: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height, copie, inverti: design.formato.inverti }) }
azione('stampa', async () => {
  const n = +$('copie').value; if (!Number.isInteger(n) || n < 1 || n > 500) throw new Error('Le copie devono essere tra 1 e 500.');
  await ridisegna();
  if ($('avvisi').childElementCount && !confirm("Ci sono avvisi sull'etichetta. Vuoi stamparla lo stesso?")) return;
  await invia(await zplDi(d, n)); esito(n === 1 ? 'Etichetta inviata alla stampante.' : `${n} etichette inviate alla stampante.`);
});
azione('provaFormato', async () => { await invia(await zplDi({ formato: d.formato, elementi: prova(d.formato) }, 1)); esito('Etichetta di prova inviata: la cornice deve essere intera su tutti i lati.') });
azione('calibra', async () => { if (!confirm('Il rotolo è montato e la testina è chiusa? Usciranno alcune etichette vuote.')) return; await invia(CALIBRA); esito('Calibrazione inviata.') });
azione('configura', async () => {
  if (!confirm(`Salvare nella stampante queste impostazioni e il formato ${d.formato.w} × ${d.formato.h} mm? Sostituiscono quelle attuali.`)) return;
  await invia(configura({ ...s, w: Math.round(d.formato.w * s.dpmm), h: Math.round(d.formato.h * s.dpmm) })); esito('Impostazioni inviate. Se hai cambiato rotolo, ora calibra.');
});
$('browser').onclick = async () => {
  await ridisegna(); const f = d.formato, i = $('perStampa');
  $('pagina')?.remove(); document.head.append(el('style', { id: 'pagina', textContent: `@page { size: ${f.w}mm ${f.h}mm; margin: 0 } #perStampa { width: ${f.w}mm; height: ${f.h - .3}mm }` }));
  i.src = ultimo.canvas.toDataURL('image/png'); await i.decode(); print();
};
for (const x of document.querySelectorAll('[data-s]')) {
  x.value = s[x.dataset.s];
  x.onchange = () => { if (!x.validity.valid) { x.value = s[x.dataset.s]; return } s[x.dataset.s] = x.tagName === 'INPUT' || x.dataset.s === 'dpmm' ? +x.value : x.value; localStorage.setItem('zebra-stampa', JSON.stringify(s)); ridisegna() };
}
const tipo = () => { $('pRete').hidden = $('pTipo').value !== 'rete'; $('pCups').hidden = $('pTipo').value !== 'cups' };
$('pTipo').onchange = tipo;
azione('pSalva', async () => { await api('PUT', '/api/stampante', $('pTipo').value === 'rete' ? { tipo: 'rete', host: $('pHost').value.trim(), porta: +$('pPorta').value } : { tipo: 'cups', coda: $('pCoda').value }); esito('Collegamento salvato.') });

addEventListener('beforeunload', e => { if (modificato()) e.preventDefault() });
addEventListener('resize', ridisegna);
apri({ ...d, elementi: MODELLI.spedizione.crea(d.formato) });
try {
  const { stampante: p, code, locale } = await api('GET', '/api/stato');
  $('pCoda').append(...code.map(c => el('option', { value: c, textContent: c })));
  $('pTipo').lastElementChild.disabled = !code.length;
  if (p) { $('pTipo').value = p.tipo; if (p.tipo === 'rete') { $('pHost').value = p.host; $('pPorta').value = p.porta } else $('pCoda').value = p.coda }
  else { $('boxStampante').open = true; if (locale) esito('Prima di stampare, imposta la stampante nel riquadro a destra.') }
  $('collegamento').hidden = !locale; $('pRemoto').hidden = locale; tipo();
  await elenco();
} catch (e) { esito(e.message, true) }
