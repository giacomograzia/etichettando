import { FORMATI, MODELLI, inizio, nomeFormato, nuovo, prova, pulisci, talloncino, talloncinoOrdine, uuid } from './modello.js';
import { disegna } from './disegna.js';
import { CALIBRA, configura, etichetta } from './zpl.js';
import { apriFile, importa } from './corriere.js';
import { apriMenu } from './menu.js';
import { creaGruppo, eCsv } from './gruppo.js';
import { creaCronologia } from './cronologia.js';
import { creaAggiornamento } from './aggiornamento.js';
import { cambia, chiavi, lingua, t, traduci } from './lingua.js';

const $ = id => document.getElementById(id);
const el = (tag, attr = {}, ...figli) => { const e = Object.assign(document.createElement(tag), attr); e.append(...figli); return e };
const copiaDi = v => JSON.parse(JSON.stringify(v));
const formatoDi = ({ w, h, taglio, inverti }) => ({ w, h, taglio, inverti });

let s = { dpmm: 8, materiale: 'diretto', sensore: 'spazio', scurezza: 15, velocita: 2 };
try { s = { ...s, ...JSON.parse(localStorage.getItem('zebra-stampa') ?? '{}') }; if (s.dpmm !== 12 || !s.testina300) s.dpmm = 8 } catch {} // 300 dpi vale solo se confermato
let d = { id: null, nome: '', formato: formatoDi(FORMATI[0]), elementi: [] }, scelto = null, salvato = '', giro = 0;
let storia = [], pos = -1, vista = 'home', voce = null, appunti = null, scrivendo = null;
let rotolo = formatoDi(FORMATI[0]); // formato proposto per le nuove etichette
try { const f = JSON.parse(localStorage.getItem('zebra-formato')); if (f) rotolo = pulisci({ formato: f, elementi: [] }).formato } catch {}

/* ---- Server ---- */
async function api(metodo, via, corpo) {
  let r;
  try { r = await fetch(via, { method: metodo, body: corpo === undefined || typeof corpo === 'string' ? corpo : JSON.stringify(corpo) }) }
  catch { throw new Error(t('e_offline')) }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(t('e_' + (j.errore ?? 'generico'), j.dettaglio));
  return j;
}
const esito = (testo, no = false) => { $('esito').textContent = testo; $('esito').className = no ? 'no' : ''; $('esitoHome').textContent = no ? testo : '' };
// Collega un pulsante a un'operazione, evitando i doppi clic.
const azione = (id, fn) => { $(id).onclick = async () => { const b = $(id); if (b.disabled) return; b.disabled = true; esito(''); try { await fn() } catch (e) { esito(e.message, true) } finally { b.disabled = false } } };
const invia = zpl => api('POST', '/api/zpl', zpl);

/* ---- Anteprima ---- */
let scala = 4;
async function ridisegna() {
  if (vista !== 'editor') return;
  const mio = ++giro, f = d.formato;
  scala = Math.min(5.2, Math.max(300, innerHeight - 210) / f.h, Math.max(280, $('foglio').parentElement.clientWidth - 20) / f.w);
  $('foglio').style.width = f.w * scala + 'px'; $('foglio').style.height = f.h * scala + 'px';
  $('taglio').setAttribute('viewBox', `0 0 ${f.w} ${f.h}`);
  $('taglio').firstChild.setAttribute('d', f.taglio ? `M0 ${f.taglio}H${f.w * .28}l4 3H${f.w * .72 - 4}l4 -3H${f.w}` : '');
  // Gli elementi piccoli stanno sopra i grandi, così restano cliccabili dentro i riquadri.
  $('sopra').replaceChildren(...[...d.elementi].sort((a, b) => b.w * b.h - a.w * a.h).map(e => {
    const n = el('div', { className: 'el' + (e.id === scelto ? ' scelto' : ''), title: e.campo || t(e.t) }, el('i')); n.dataset.id = e.id;
    Object.assign(n.style, { left: e.x * scala + 'px', top: e.y * scala + 'px', width: e.w * scala + 'px', height: e.h * scala + 'px' }); return n;
  }));
  const r = await disegna(scrivendo?.t === 'testo' ? { ...d, elementi: d.elementi.filter(e => e !== scrivendo) } : d, s.dpmm); if (mio !== giro) return;
  const c = $('tela'); c.width = r.canvas.width; c.height = r.canvas.height; c.getContext('2d').drawImage(r.canvas, 0, 0);
  $('avvisi').replaceChildren(...[...new Set(r.avvisi.map(a => a.testo))].map(a => el('li', { textContent: t('attenzione', t(a)) })));
}
const trova = id => d.elementi.find(e => e.id === id);
const modificato = () => JSON.stringify({ ...d, id: 0 }) !== salvato;

function segna() { // registra lo stato per Annulla
  const v = JSON.stringify(d); if (storia[pos] === v) return;
  storia = storia.slice(Math.max(0, pos - 59), pos + 1); storia.push(v); pos = storia.length - 1; bottoni();
}
function bottoni() { $('annulla').disabled = pos <= 0; $('ripeti').disabled = pos >= storia.length - 1 }
function tutto() { ridisegna(); campi(); proprieta(); formato(); $('nome').value = d.nome; bottoni() }
function vai(n) { if (!storia[n]) return; pos = n; d = JSON.parse(storia[n]); if (!trova(scelto)) scelto = null; tutto() }
function apri(nuovoD, pulito = true) { d = nuovoD; scelto = null; storia = []; pos = -1; segna(); salvato = pulito ? JSON.stringify({ ...d, id: 0 }) : ''; vista = document.body.dataset.vista = 'editor'; scrollTo(0, 0); tutto() }
const haLavoro = (v = vista === 'altrove' ? prima : vista) => v === 'gruppo' || voce ? gruppo.inSospeso() || !!voce && modificato() : v === 'editor' && modificato();
const lascia = () => vista !== 'editor' || !modificato() || confirm(t('lascia'));

/* ---- Contenuti e proprietà ---- */
function ingresso(etichetta, valore, cambia, { tipo = 'text', ...attr } = {}) {
  const i = tipo === 'area' ? el('textarea', { rows: 2, ...attr }) : tipo === 'scelta' ? el('select', {}, ...attr.voci.map(([v, testo]) => el('option', { value: v, textContent: testo }))) : el('input', { type: tipo, ...attr });
  if (tipo === 'checkbox') i.checked = valore; else i.value = valore;
  i.addEventListener('input', () => { if (tipo === 'number' && (i.value === '' || !i.validity.valid && !i.validity.stepMismatch)) return; cambia(tipo === 'checkbox' ? i.checked : tipo === 'number' ? +i.value : i.value) });
  i.addEventListener('change', segna);
  return el('label', { className: tipo === 'checkbox' ? 'spunta' : '' }, ...(tipo === 'checkbox' ? [i, etichetta] : [etichetta, i]));
}
function scrivi(e, testo) { for (const x of d.elementi) if (x === e || e.campo && x.campo === e.campo) x.testo = testo }
function campi() {
  const visti = new Set(), v = d.elementi.filter(e => e.campo && 'testo' in e && !visti.has(e.campo) && visti.add(e.campo));
  $('boxCampi').hidden = !v.length;
  $('campi').replaceChildren(...v.map(e => ingresso(e.campo, e.testo, v => { scrivi(e, v); ridisegna(); if (trova(scelto)?.campo === e.campo) proprieta() }, { tipo: d.elementi.some(x => x.campo === e.campo && x.t !== 'testo') ? 'text' : 'area' })));
}
function proprieta() {
  const e = trova(scelto), box = $('prop');
  if (!e) return box.replaceChildren(el('p', { className: 'nota', textContent: t('niente') }));
  const n = (k, nome, min, max, step = .5) => ingresso(nome, +e[k].toFixed(3), v => { e[k] = v; ridisegna() }, { tipo: 'number', min, max, step });
  const v = [];
  if ('testo' in e) v.push(ingresso(t(e.t), e.testo, x => { scrivi(e, x); ridisegna(); campi() }, { tipo: e.t === 'testo' ? 'area' : 'text', id: 'pTesto' }));
  const due = [n('x', t('sinistra'), -200, 500), n('y', t('alto'), -200, 500), n('w', t('larghezza'), .125, 500), n('h', t('altezza'), .125, 500)];
  if (e.t === 'testo') due.push(n('corpo', t('dimensione'), 1.5, 100, .1), ingresso(t('allinea'), e.allinea, x => { e.allinea = x; ridisegna() }, { tipo: 'scelta', voci: ['left', 'center', 'right'].map(a => [a, t('a_' + a)]) }));
  if (e.t === 'riquadro') due.push(n('spessore', t('spessore'), .125, 10, .125));
  if (e.t === 'img') due.push(ingresso(t('nero'), e.soglia, x => { e.soglia = x; ridisegna() }, { tipo: 'range', min: 1, max: 254 }));
  due.push(ingresso(t('rotazione'), e.rot, x => { ruota(e, +x); ridisegna(); proprieta() }, { tipo: 'scelta', voci: [[0, '0°'], [90, '90°'], [180, '180°'], [270, '270°']] }));
  v.push(el('div', { className: 'due' }, ...due));
  if (e.t === 'testo') v.push(ingresso(t('grassetto'), e.grassetto, x => { e.grassetto = x; ridisegna() }, { tipo: 'checkbox' }));
  if (e.t === 'barre') v.push(ingresso(t('scritta'), e.scritta, x => { e.scritta = x; ridisegna() }, { tipo: 'checkbox' }));
  if ('testo' in e) v.push(ingresso(t('campo'), e.campo, x => { e.campo = x; campi() }, { maxLength: 40 }));
  v.push(el('div', { className: 'pulsanti' }, el('button', { textContent: t('duplica'), onclick: duplica }), el('button', { textContent: t('elimina'), onclick: togli })));
  box.replaceChildren(...v);
}
function aggiungi(e) { d.elementi.push(e); scelto = e.id; segna(); tutto() }
const ruota = (e, r) => { if ((r - e.rot) % 180) { const x = e.x + e.w / 2, y = e.y + e.h / 2; [e.w, e.h] = [e.h, e.w]; e.x = x - e.w / 2; e.y = y - e.h / 2 } e.rot = r };
const conId = e => ({ ...copiaDi(e), id: nuovo(e.t).id });
function duplica() { const e = trova(scelto); if (e) aggiungi({ ...conId(e), x: e.x + 3, y: e.y + 3 }) }
function togli() { d.elementi = d.elementi.filter(e => e.id !== scelto); scelto = null; segna(); tutto() }
function copia() { const e = trova(scelto); if (e) appunti = copiaDi(e) }
function incolla(punto) { if (!appunti) return; appunti = { ...appunti, ...(punto ?? { x: appunti.x + 3, y: appunti.y + 3 }) }; aggiungi(conId(appunti)) }
const cambiaScelto = fn => { const e = trova(scelto); if (e) { fn(e); segna(); tutto() } };

/* ---- Scrittura diretta sull'etichetta ---- */
function modifica(id) {
  const e = trova(id); if (!e || !('testo' in e)) return;
  finisci(); scelto = id; scrivendo = e;
  const a = el('textarea', { id: 'scrittura', value: e.testo, spellcheck: false }), W = e.w * scala, H = e.h * scala, g = e.rot % 180 !== 0;
  a.setAttribute('aria-label', t('modificaTesto'));
  if (e.t === 'testo') Object.assign(a.style, { left: e.x * scala + [0, W, W, 0][e.rot / 90] + 'px', top: e.y * scala + [0, 0, H, H][e.rot / 90] + 'px', width: (g ? H : W) + 'px', height: (g ? W : H) + 'px', transform: `rotate(${e.rot}deg)`, font: `${e.grassetto ? 700 : 400} ${e.corpo * scala}px/1.22 Arial, "Liberation Sans", Helvetica, sans-serif`, textAlign: e.allinea });
  else { a.className = 'codice'; a.rows = 1; const w = Math.max(W, 170); Object.assign(a.style, { width: w + 'px', left: e.x * scala + (W - w) / 2 + 'px', top: (e.y * scala + H - 30) + 'px' }) }
  a.oninput = () => { if (e.t !== 'testo') a.value = a.value.replace(/\n/g, ''); scrivi(e, a.value); ridisegna(); campi(); if ($('pTesto')) $('pTesto').value = a.value };
  a.onkeydown = ev => { ev.stopPropagation(); if (ev.key === 'Escape' || ev.key === 'Enter' && (e.t !== 'testo' || ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); finisci(); $('foglio').focus() } };
  a.onblur = finisci; $('foglio').append(a); a.focus(); a.select(); ridisegna(); proprieta();
}
function finisci() {
  const e = scrivendo; if (!e) return; scrivendo = null; const a = $('scrittura'); a.onblur = null; a.remove();
  if (e.t === 'testo' && !e.testo.trim() && !e.campo) { d.elementi = d.elementi.filter(x => x !== e); if (scelto === e.id) scelto = null }
  segna(); tutto();
}
function scriviNuovo(p = {}) { const e = nuovo('testo', { testo: t('x_testo'), y: inizio(d.formato) + 3, w: Math.min(50, d.formato.w - 10), ...p }); aggiungi(e); modifica(e.id) }

/* ---- Tasto destro ---- */
const MAC = /Mac|iP/.test(navigator.platform), tasto = k => (MAC ? '⌘' : 'Ctrl+') + k;
function menuElemento(x, y, p) {
  const e = trova(scelto), f = d.formato;
  if (!e) return apriMenu(x, y, [{ testo: t('incollaQui'), fn: () => incolla(p), spento: !appunti, tasto: tasto('V') }, { testo: t('aggiungiQui'), fn: () => scriviNuovo(p) }]);
  apriMenu(x, y, [
    ...('testo' in e ? [{ testo: t('modificaTesto'), fn: () => modifica(e.id), tasto: '↵' }, null] : []),
    { testo: t('taglia'), fn: () => { copia(); togli() }, tasto: tasto('X') }, { testo: t('copia'), fn: copia, tasto: tasto('C') }, { testo: t('incolla'), fn: () => incolla(p), spento: !appunti, tasto: tasto('V') }, { testo: t('duplica'), fn: duplica, tasto: tasto('D') }, null,
    { testo: t('ruota'), fn: () => cambiaScelto(e => ruota(e, (e.rot + 90) % 360)) }, { testo: t('centraO'), fn: () => cambiaScelto(e => { e.x = (f.w - e.w) / 2 }) },
    { testo: t('centraV'), fn: () => cambiaScelto(e => { const a = f.taglio && e.y >= f.taglio ? f.taglio : 0, b = f.taglio && !a ? f.taglio : f.h; e.y = a + (b - a - e.h) / 2 }) }, null,
    { testo: t('elimina'), fn: togli, tasto: '⌫' },
  ]);
}

/* ---- Mouse e tastiera ---- */
let mossa = null;
const passo = v => Math.round(v * 2) / 2;
function seleziona(id) { if (id === scelto) return; scelto = id; document.querySelectorAll('.el').forEach(n => n.classList.toggle('scelto', n.dataset.id === id)); proprieta() }
$('foglio').addEventListener('pointerdown', ev => {
  if (ev.target.id === 'scrittura') return;
  const id = ev.target.closest('.el')?.dataset.id ?? null; seleziona(id);
  const e = trova(id); if (!e || ev.button || ev.ctrlKey) return;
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
$('foglio').addEventListener('dblclick', ev => { if (ev.target.id !== 'scrittura') modifica(scelto) });
$('foglio').addEventListener('contextmenu', ev => {
  if (ev.target.id === 'scrittura') return; // mentre si scrive resta il menu del browser
  ev.preventDefault(); mossa = null; const b = $('foglio').getBoundingClientRect();
  if (ev.button === 2 || ev.ctrlKey) { seleziona(ev.target.closest('.el')?.dataset.id ?? null); return menuElemento(ev.clientX, ev.clientY, { x: passo((ev.clientX - b.left) / scala), y: passo((ev.clientY - b.top) / scala) }) }
  const e = trova(scelto); menuElemento(b.left + (e ? e.x * scala : 20), b.top + (e ? (e.y + e.h) * scala : 20)); // tasto Menu della tastiera
});
addEventListener('keydown', ev => {
  if (vista !== 'editor' || ev.target.matches('input, textarea, select') || $('corriere').open) return;
  const cmd = ev.metaKey || ev.ctrlKey, k = ev.key.toLowerCase(), e = trova(scelto);
  if (cmd && k === 'z') { ev.preventDefault(); return vai(pos + (ev.shiftKey ? 1 : -1)) }
  if (cmd && k === 'v' && appunti) { ev.preventDefault(); return incolla() }
  if (!e) return;
  if (cmd && (k === 'c' || k === 'x') && !String(getSelection())) { ev.preventDefault(); copia(); if (k === 'x') togli(); return }
  if (k === 'enter' && document.activeElement === $('foglio')) { ev.preventDefault(); return modifica(scelto) }
  if (cmd && k === 'd') { ev.preventDefault(); return duplica() }
  if (k === 'delete' || k === 'backspace') { ev.preventDefault(); return togli() }
  const f = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
  if (f && document.activeElement === $('foglio')) { ev.preventDefault(); const m = ev.shiftKey ? 5 : .5; e.x += f[0] * m; e.y += f[1] * m; segna(); ridisegna(); proprieta() }
});

/* ---- Formato ---- */
function scelteFormato(select, f) {
  const n = FORMATI.findIndex(x => ['w', 'h', 'taglio', 'inverti'].every(k => x[k] === f[k]));
  select.replaceChildren(...FORMATI.map((x, i) => el('option', { value: i, textContent: nomeFormato(x) })), ...(n < 0 ? [el('option', { value: '', textContent: nomeFormato(f) })] : [])); select.value = n < 0 ? '' : n;
}
function usaRotolo(f) { rotolo = formatoDi(f); try { localStorage.setItem('zebra-formato', JSON.stringify(rotolo)) } catch {} }
const inF = [...document.querySelectorAll('[data-f]')];
function formato(tranne) {
  scelteFormato($('formati'), d.formato);
  for (const x of inF) if (x !== tranne) x.type === 'checkbox' ? x.checked = d.formato[x.dataset.f] : x.value = d.formato[x.dataset.f];
}
$('formati').onchange = () => { const f = FORMATI[$('formati').value]; if (f) { d.formato = formatoDi(f); usaRotolo(f); segna(); tutto() } };
for (const x of inF) {
  x.oninput = () => {
    if (x.type === 'checkbox') d.formato.inverti = x.checked;
    else { const v = +x.value; if (x.value === '' || v < +x.min || x.max && v > +x.max || x.dataset.f === 'taglio' && v > d.formato.h - 10) return; d.formato[x.dataset.f] = v; d.formato.taglio = Math.min(d.formato.taglio, d.formato.h - 10) }
    ridisegna(); formato(x);
  };
  x.onchange = () => { usaRotolo(d.formato); segna(); formato() };
}

/* ---- Design ---- */
async function salva(id) {
  d.nome = $('nome').value.trim(); if (!d.nome) { $('nome').focus(); throw new Error(t('daiNome')) }
  await api('PUT', '/api/design/' + id, d); d.id = id; salvato = JSON.stringify({ ...d, id: 0 }); segna(); bottoni(); history.replaceState(null, '', '#' + id); esito(t('salvato'));
}
azione('salva', () => salva(d.id ?? uuid()));
azione('copia', () => salva(uuid()));
$('nome').oninput = () => { d.nome = $('nome').value }; $('nome').onchange = segna;
function esporta({ id, modificato, ...dati }) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(dati, null, 1)], { type: 'application/json' }));
  el('a', { href: url, download: (dati.nome.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'label') + '.json' }).click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}
$('esporta').onclick = () => esporta(d);
const scegli = (bottone, input, fn) => { if (bottone) $(bottone).onclick = () => $(input).click(); $(input).onchange = async () => { const tutti = [...$(input).files], f = tutti[0]; $(input).value = ''; if (!f) return; esito(''); try { await fn(f, tutti) } catch (e) { esito(e instanceof SyntaxError ? t('designNo') : e.message, true) } } };

/* ---- Galleria ---- */
// Ogni schermata ha il suo indirizzo, così il tasto Indietro del browser riporta alla galleria.
function entra(design, pulito) { esito(''); apri(design, pulito); const h = '#' + (design.id ?? 'new'); if (location.hash !== h) history.pushState(null, '', h); if (!stampante && locale) { $('boxStampante').open = true; esito(t('impostaPrima')) } }
async function apriSalvato(id) { entra({ ...pulisci(await api('GET', '/api/design/' + id)), id }) }
async function mostraHome() { finisci(); vista = document.body.dataset.vista = 'home'; d = { id: null, nome: '', formato: rotolo, elementi: [] }; await galleria() }
$('home').onclick = () => { if (voce) return mostraGruppo(); if (vista === 'gruppo') { if (!lasciaGruppo()) return } else if (!lascia()) return; history.pushState(null, '', location.pathname); mostraHome() };
addEventListener('popstate', async () => {
  if (vista === 'altrove') return;
  const id = location.hash.slice(1); finisci();
  if (voce || vista === 'gruppo') { if (id === 'group' || !lasciaGruppo()) return mostraGruppo() }
  else if (!lascia()) return history.pushState(null, '', d.id ? '#' + d.id : '#new');
  vista = 'home';
  try { if (/^[a-f0-9-]{36}$/.test(id)) return await apriSalvato(id) } catch (e) { esito(e.message, true) }
  if (id === 'group') history.replaceState(null, '', location.pathname); // gruppo già chiuso
  mostraHome();
});

/* ---- Gruppo di etichette ---- */
function navigaVoce() { // comandi dell'editor quando l'etichetta fa parte di un gruppo
  $('nelGruppo').hidden = !voce; $('boxFormato').hidden = !!voce; $('home').dataset.i = voce ? 'tornaGruppo' : 'home'; $('home').textContent = t($('home').dataset.i);
  if (!voce) return; const [i, n] = gruppo.posizione(voce); $('vNum').textContent = t('diN', i + 1, n); $('vPrec').disabled = !i; $('vSucc').disabled = i === n - 1;
}
function ritira() { if (!voce) return; finisci(); gruppo.riprendi(voce, d); voce = null; navigaVoce() }
function apriVoce(v) {
  const dentro = !!voce; ritira(); esito(''); voce = v; gruppo.aperta(v); apri(copiaDi(v.d)); navigaVoce();
  history[dentro ? 'replaceState' : 'pushState'](null, '', '#new');
  if (!stampante && locale) { $('boxStampante').open = true; esito(t('impostaPrima')) }
}
function mostraGruppo() { ritira(); vista = document.body.dataset.vista = 'gruppo'; if (location.hash !== '#group') history.pushState(null, '', '#group'); scrollTo(0, 0); gruppo.mostra() }
function lasciaGruppo() { ritira(); if (gruppo.inSospeso() && !confirm(t('gLascia'))) return false; gruppo.chiudi(); return true }
function apriGruppo(file) { esito(''); vista = document.body.dataset.vista = 'gruppo'; history.pushState(null, '', '#group'); scrollTo(0, 0); gruppo.apri(file, rotolo) }
$('vPrec').onclick = () => apriVoce(gruppo.vicina(voce, -1)); $('vSucc').onclick = () => apriVoce(gruppo.vicina(voce, 1));

function mattonella(nome, formato, fai, menu) {
  const mini = el('span', { className: 'mini' }), b = el('button', { type: 'button' }, mini, el('span', { className: 'didascalia' }, el('b', { textContent: nome }), formato && el('span', { textContent: formato })));
  b.onclick = async () => { try { await fai() } catch (e) { esito(e.message, true) } };
  const m = el('div', { className: 'mattonella' }, b);
  if (menu) {
    const altro = el('button', { type: 'button', className: 'altro', textContent: '⋯', title: t('opzioni', nome) }); altro.setAttribute('aria-label', t('opzioni', nome));
    altro.onclick = () => { const r = altro.getBoundingClientRect(); apriMenu(r.left, r.bottom + 4, menu) }; m.append(altro);
    m.oncontextmenu = e => { e.preventDefault(); const r = altro.getBoundingClientRect(); e.button === 2 || e.ctrlKey ? apriMenu(e.clientX, e.clientY, menu) : apriMenu(r.left, r.bottom + 4, menu) };
  }
  return { m, mini };
}
async function miniatura(mini, design, dpmm = 8) {
  const { canvas: c, avvisi } = await disegna(design, dpmm), k = Math.min(1, 440 / Math.max(c.width, c.height)), p = el('canvas', { width: Math.max(1, c.width * k), height: Math.max(1, c.height * k) }), x = p.getContext('2d');
  x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, p.width, p.height); mini.replaceChildren(p); return avvisi;
}
let turnoGalleria = 0;
async function galleria() {
  const mio = ++turnoGalleria, f = rotolo;
  scelteFormato($('rotolo'), f); cronologia.mostra();
  const nuovi = MODELLI.filter(m => !m.adatto || m.adatto(f)).map(m => { const x = { id: null, nome: '', formato: { ...f }, elementi: m.crea(f) }, r = mattonella(t(m.nome), '', () => entra(x)); miniatura(r.mini, x); return r.m });
  const pdf = mattonella(t('m_pdf'), '', () => $('filePdf').click()); pdf.mini.append(el('span', { className: 'foglia', textContent: 'PDF' })); nuovi.splice(1, 0, pdf.m);
  $('modelli').replaceChildren(...nuovi);
  let elenco; try { elenco = await api('GET', '/api/design') } catch (e) { return esito(e.message, true) }
  const tutti = await Promise.all(elenco.map(async v => { try { return { ...pulisci(await api('GET', '/api/design/' + v.id)), id: v.id } } catch { return null } }));
  if (mio !== turnoGalleria) return;
  $('nessuna').hidden = tutti.length > 0;
  $('salvati').replaceChildren(...tutti.filter(Boolean).map(x => {
    const nome = x.nome || t('senzaNome'), prova = fn => async () => { try { await fn() } catch (e) { esito(e.message, true) } };
    const r = mattonella(nome, `${x.formato.w} × ${x.formato.h} mm`, () => apriSalvato(x.id), [
      { testo: t('apri'), fn: prova(() => apriSalvato(x.id)) },
      { testo: t('duplica'), fn: prova(async () => { const id = uuid(); await api('PUT', '/api/design/' + id, { ...x, id, nome: t('x_copia', nome) }); await galleria() }) },
      { testo: t('esporta'), fn: () => esporta(x) }, null,
      { testo: t('elimina'), fn: prova(async () => { if (confirm(t('confElimina', nome))) { await api('DELETE', '/api/design/' + x.id); await galleria() } }) },
    ]); miniatura(r.mini, x); return r.m;
  }));
}
$('rotolo').onchange = () => { const f = FORMATI[$('rotolo').value]; if (f) { usaRotolo(f); galleria() } };
$('lingua').value = lingua();
const aggiornamento = creaAggiornamento(api);
$('lingua').onchange = () => { finisci(); cambia($('lingua').value); aggiornamento.mostra(); esito(''); vista === 'home' ? galleria() : vista === 'gruppo' ? gruppo.mostra() : (navigaVoce(), tutto()) };

scegli('importa', 'fileDesign', async f => entra({ ...pulisci(JSON.parse(await f.text())), id: null }, false));
// Mette sul formato scelto l'etichetta ritagliata, centrata nello spazio sotto il talloncino, con il talloncino compilato.
function componi(r, formato) {
  const f = formatoDi(formato), y = inizio(f), W = f.w - 4, H = f.h - y - 2, w = Math.min(W, H * r.prop), h = w / r.prop, tall = r.prodotti ? talloncinoOrdine(f, r.prodotti, r.cliente) : talloncino(f, r.dati);
  return { d: { id: null, nome: '', formato: f, elementi: [nuovo('img', { x: (f.w - w) / 2, y: y + (H - h) / 2, w, h, src: r.src }), ...tall] }, tall };
}
// Un file con una sola pagina si ritaglia e si apre nell'editor; tutto il resto diventa un gruppo.
async function accogli(file) {
  if (file.length > 1 || eCsv(file[0])) return apriGruppo(file);
  const doc = await apriFile(file[0]), { pagine } = doc; doc.chiudi(); if (vista !== 'home') return;
  if (pagine > 1) return apriGruppo(file);
  const r = await importa(file[0]); if (!r) return;
  if (r.gruppo) return apriGruppo(file);
  const { d: nuovoD, tall } = componi(r, rotolo); entra(nuovoD, false);
  if (rotolo.taglio) esito(t(!tall.length ? 'tallNo' : r.dati.corriere ? 'tallOk' : 'tallCorr'));
}
scegli(null, 'filePdf', (_, tutti) => accogli(tutti));
const conFile = ev => ev.dataTransfer?.types.includes('Files');
addEventListener('dragover', ev => { if (conFile(ev)) { ev.preventDefault(); document.body.classList.toggle('trascina', ['home', 'gruppo'].includes(vista) && !document.querySelector('dialog[open]')) } });
addEventListener('dragleave', ev => { if (!ev.relatedTarget) document.body.classList.remove('trascina') });
addEventListener('drop', async ev => {
  if (!conFile(ev)) return; ev.preventDefault(); document.body.classList.remove('trascina');
  const file = [...ev.dataTransfer.files]; if (!file.length || document.querySelector('dialog[open]')) return;
  if (vista === 'gruppo') return gruppo.aggiungi(file);
  if (vista === 'home') { esito(''); try { await accogli(file) } catch (e) { esito(e.message, true) } }
});
for (const b of document.querySelectorAll('#aggiungi [data-t]')) { const tipo = b.dataset.t; b.onclick = () => tipo === 'testo' ? scriviNuovo() : aggiungi(nuovo(tipo, { y: inizio(d.formato) + 3, w: Math.min(nuovo(tipo).w, d.formato.w - 10) })) }
scegli('apriImg', 'fileImg', async f => {
  const b = await createImageBitmap(f).catch(() => { throw new Error(t('imgNo')) }), k = Math.min(1, 1600 / Math.max(b.width, b.height));
  const c = el('canvas', { width: Math.max(1, b.width * k), height: Math.max(1, b.height * k) }), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
  const w = Math.min(40, d.formato.w - 10); aggiungi(nuovo('img', { y: inizio(d.formato) + 3, w, h: w * b.height / b.width, src: c.toDataURL('image/png') }));
});

/* ---- Stampa ---- */
$('annulla').onclick = () => vai(pos - 1); $('ripeti').onclick = () => vai(pos + 1);
async function zplDi(design, copie) { const { canvas: c, x } = await disegna(design, s.dpmm); return etichetta({ rgba: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height, copie, inverti: design.formato.inverti }) }
// Il destinatario, se c'è, dà il nome alla voce della cronologia.
const nomeDi = x => x.nome || x.elementi.find(e => e.campo && ['c_dest', 'c_prod'].some(k => chiavi[k].includes(e.campo)))?.testo.split('\n')[0] || '';
// Stampa un'etichetta e la registra nella cronologia. Con invia = false la registra soltanto (stampa dal browser).
const manda = async (design, copie, lavoro = uuid(), invia = true) => api('POST', '/api/stampa', { lavoro, nome: nomeDi(design), copie, invia, dpmm: s.dpmm, w: design.formato.w, h: design.formato.h, zpl: await zplDi(design, copie) });
azione('stampa', async () => {
  const n = +$('copie').value; if (!Number.isInteger(n) || n < 1 || n > 500) throw new Error(t('copieNo'));
  await ridisegna();
  if ($('avvisi').childElementCount && !confirm(t('confAvvisi'))) return;
  const v = voce, mandata = copiaDi(d), r = await manda(mandata, n); if (v && v === voce) gruppo.inviata(v, mandata);
  esito((n === 1 ? t('inviata') : t('inviate', n)) + (r.cronologia ? '' : ' ' + t('cronoNo')), !r.cronologia);
});
azione('provaFormato', async () => { await invia(await zplDi({ formato: d.formato, elementi: prova(d.formato) }, 1)); esito(t('provaOk')) });
azione('calibra', async () => { if (!confirm(t('confCalibra'))) return; await invia(CALIBRA); esito(t('calibraOk')) });
azione('configura', async () => {
  if (!confirm(t('confConfigura', d.formato.w, d.formato.h))) return;
  await invia(configura({ ...s, w: Math.round(d.formato.w * s.dpmm), h: Math.round(d.formato.h * s.dpmm) })); esito(t('configuraOk'));
});
async function stampaBrowser(design, f) {
  const imm = []; for (const x of design) { const i = el('img', { alt: '', src: (await disegna(x, s.dpmm)).canvas.toDataURL('image/png') }); await i.decode(); imm.push(i) }
  $('perStampa').replaceChildren(...imm);
  $('pagina')?.remove(); document.head.append(el('style', { id: 'pagina', textContent: `@page { size: ${f.w}mm ${f.h}mm; margin: 0 } #perStampa { width: ${f.w}mm } #perStampa img { height: ${f.h - .3}mm }` }));
  print();
  const lavoro = uuid(); for (const x of design) if (!(await manda(x, 1, lavoro, false)).cronologia) throw new Error(t('cronoNo'));
}
azione('browser', () => stampaBrowser([copiaDi(d)], d.formato));
const gruppo = creaGruppo({ $, el, s, mattonella, miniatura, componi, manda, stampaBrowser, scelteFormato, usaRotolo, apriVoce, salvaVoce: (x, nome) => { const id = uuid(); return api('PUT', '/api/design/' + id, { ...x, id, nome }) } });
const cronologia = creaCronologia({ $, el, api, s, mattonella, esito });
for (const x of document.querySelectorAll('[data-s]')) {
  x.value = s[x.dataset.s];
  x.onchange = () => { if (!x.validity.valid || x.dataset.s === 'dpmm' && x.value === '12' && !confirm(t('confDpi'))) { x.value = s[x.dataset.s]; return } if (x.dataset.s === 'dpmm') s.testina300 = x.value === '12'; s[x.dataset.s] = x.tagName === 'INPUT' || x.dataset.s === 'dpmm' ? +x.value : x.value; localStorage.setItem('zebra-stampa', JSON.stringify(s)); ridisegna() };
}
const tipo = () => { $('pRete').hidden = $('pTipo').value !== 'rete'; $('pCups').hidden = $('pTipo').value !== 'cups' };
$('pTipo').onchange = tipo;
let stampante = null, locale = false, daRiavviare = false;
azione('pSalva', async () => { stampante = await api('PUT', '/api/stampante', $('pTipo').value === 'rete' ? { tipo: 'rete', host: $('pHost').value.trim(), porta: +$('pPorta').value } : { tipo: 'cups', coda: $('pCoda').value }); esito(t('collOk')) });

addEventListener('beforeunload', e => { if (haLavoro()) e.preventDefault() });

/* ---- Una sola scheda attiva ---- */
// La scheda aperta per ultima prende il posto delle altre e riceve l'eventuale lavoro non salvato.
const canale = 'BroadcastChannel' in globalThis ? new BroadcastChannel('zebra-editor') : null;
let io = '', da = 0, attesa = null, prima = '';
function prendi() {
  if (!canale) return Promise.resolve(null);
  io = uuid(); da = Date.now();
  return new Promise(ok => { const s = setTimeout(() => ok(null), 300); attesa = m => { if (m.lavoro) { clearTimeout(s); canale.postMessage({ t: 'preso', a: m.io }); ok(m.lavoro) } }; canale.postMessage({ t: 'prendo', io, da }) }).finally(() => { attesa = null });
}
function cedi(a) {
  finisci(); if ($('corriere').open) $('cAnnulla').click();
  // Un gruppo resta in questa scheda: contiene file aperti e forse una stampa in corso.
  const mio = haLavoro(), lavoro = mio && vista === 'editor' && !voce ? { d, salvato } : null; prima = vista; vista = 'altrove';
  document.body.dataset.vista = 'altrove'; $('altrove').hidden = false; $('altroveNota').textContent = t(mio ? 'altroveQui' : 'altroveNota'); document.title = '⏸ ' + t('titolo');
  canale.postMessage({ t: 'cedo', a, io, lavoro }); if (!mio) close();
}
if (canale) canale.onmessage = ({ data: m }) => {
  if (m.t === 'prendo' && vista !== 'altrove' && (m.da > da || m.da === da && m.io > io)) cedi(m.io);
  if (m.t === 'cedo' && m.a === io) attesa?.(m);
  if (m.t === 'preso' && m.a === io && vista === 'altrove') { salvato = JSON.stringify({ ...d, id: 0 }); $('altroveNota').textContent = t('altroveNota'); close() } // il browser chiude solo alcune schede
};
function ricevi(l) { voce = null; navigaVoce(); apri(l.d, false); salvato = l.salvato; history.replaceState(null, '', '#' + (d.id ?? 'new')) }
$('riprendi').onclick = async () => {
  const mio = haLavoro(); if (mio) { io = uuid(); da = Date.now(); canale.postMessage({ t: 'prendo', io, da }) }
  const l = mio ? null : await prendi(); $('altrove').hidden = true; vista = document.body.dataset.vista = prima; traduci();
  if (l) ricevi(l); else prima === 'editor' ? tutto() : prima === 'gruppo' ? gruppo.mostra() : galleria();
};
const inArrivo = prendi();
addEventListener('resize', () => { finisci(); ridisegna() });

traduci();
try {
  const r = await api('GET', '/api/stato'), p = stampante = r.stampante; locale = r.locale; daRiavviare = r.aggiornato !== true;
  $('pCoda').append(...r.code.map(c => el('option', { value: c, textContent: c })));
  $('pTipo').lastElementChild.disabled = !r.code.length;
  if (p) { $('pTipo').value = p.tipo; if (p.tipo === 'rete') { $('pHost').value = p.host; $('pPorta').value = p.porta } else $('pCoda').value = p.coda }
  $('collegamento').hidden = !locale; $('pRemoto').hidden = locale; tipo();
} catch (e) { esito(e.message, true) }
const richiesto = location.hash.slice(1), lavoro = await inArrivo;
if (vista === 'altrove') { /* nel frattempo se n'è aperta un'altra */ } else if (lavoro) ricevi(lavoro); else try { if (!/^[a-f0-9-]{36}$/.test(richiesto)) throw 0; await apriSalvato(richiesto) } catch { history.replaceState(null, '', location.pathname); await mostraHome() }
if (daRiavviare) esito(t('riavvia'), true); else aggiornamento.controlla();
