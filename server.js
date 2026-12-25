// Server locale: serve l'editor, salva i design e inoltra lo ZPL alla stampante. Nessuna dipendenza.
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { gunzip, gzip } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { creaAggiornamenti } from './aggiorna.js';
import { conCopie } from './public/zpl.js';

const QUI = path.dirname(fileURLToPath(import.meta.url));
const TIPI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml', '.gz': 'application/octet-stream' };
const CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; img-src 'self' data: blob:; font-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'";
// Se il file cambia mentre il programma è aperto, l'interfaccia chiede di riavviarlo.
const SORGENTE = fileURLToPath(import.meta.url), AVVIATO = readFileSync(SORGENTE, 'utf8');
const MAX = 25 * 1024 * 1024;
const ID = /^[a-f0-9-]{36}$/;

// Il codice viene tradotto dall'interfaccia (vedi public/lingua.js).
class Errore extends Error { constructor(stato, codice, dettaglio = '') { super(codice); Object.assign(this, { stato, codice, dettaglio }) } }

const codeCups = () => new Promise(ok => {
  if (process.platform === 'win32') return ok([]);
  execFile('lpstat', ['-e'], { timeout: 5000 }, (e, out) => ok(e ? [] : out.split('\n').map(s => s.trim()).filter(Boolean)));
});

function viaRete({ host, porta }, dati) {
  return new Promise((ok, no) => {
    const s = net.connect({ host, port: porta });
    s.setTimeout(20000, () => s.destroy(new Error('la stampante non risponde')));
    s.on('error', no).on('connect', () => s.end(dati)).on('close', ko => ko || ok()).resume();
  });
}
function viaCups({ coda }, dati) {
  return new Promise((ok, no) => {
    const p = spawn('lp', ['-d', coda, '-o', 'raw', '-t', 'Etichetta'], { stdio: ['pipe', 'ignore', 'pipe'] });
    let err = ''; p.stderr.on('data', d => err += d);
    p.on('error', no).on('close', c => c ? no(new Error(err.trim() || 'lp non riuscito')) : ok());
    p.stdin.on('error', () => {}); p.stdin.end(dati);
  });
}

async function verificaConfig(c) {
  if (c?.tipo === 'rete') {
    const host = String(c.host ?? '').trim(), porta = Number(c.porta);
    if (!/^[a-z0-9][a-z0-9.:-]{0,252}$/i.test(host)) throw new Errore(400, 'host');
    if (!Number.isInteger(porta) || porta < 1 || porta > 65535) throw new Errore(400, 'porta');
    return { tipo: 'rete', host, porta };
  }
  if (c?.tipo === 'cups') {
    if (!(await codeCups()).includes(c.coda)) throw new Errore(400, 'coda');
    return { tipo: 'cups', coda: c.coda };
  }
  throw new Errore(400, 'generico');
}

// Rifiuta le richieste partite da altri siti aperti nel browser (CSRF e DNS rebinding).
function hostAmmesso(host = '') {
  let nome; try { nome = new URL('http://' + host).hostname.toLowerCase() } catch { return false }
  const mio = os.hostname().toLowerCase(), extra = (process.env.ZEBRA_HOST ?? '').toLowerCase().split(',').filter(Boolean);
  return net.isIP(nome.replace(/^\[|\]$/g, '')) > 0 || ['localhost', mio, mio.split('.')[0], mio.split('.')[0] + '.local', ...extra].includes(nome);
}
const locale = req => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);

const numeroCopie = v => { const n = Number(v ?? 1); if (!Number.isInteger(n) || n < 1 || n > 500) throw new Errore(400, 'generico'); return n };

async function corpo(req) {
  const parti = []; let n = 0;
  for await (const p of req) { if ((n += p.length) > MAX) throw new Errore(413, 'grande'); parti.push(p) }
  return Buffer.concat(parti);
}
async function json(req) {
  let v; try { v = JSON.parse(await corpo(req)) } catch (e) { throw e instanceof Errore ? e : new Errore(400, 'generico') }
  if (!v || typeof v !== 'object') throw new Errore(400, 'generico');
  return v;
}

// L'app installata tiene i dati fuori dal programma, così un aggiornamento non li cancella.
export function creaServer({ dati = process.env.ETICHETTANDO_DATI || path.join(QUI, 'dati'), porta, aggiornamenti } = {}) {
  const fConfig = path.join(dati, 'stampante.json'), dDesign = path.join(dati, 'design'), dStampe = path.join(dati, 'stampe');
  const leggi = async f => { try { return JSON.parse(await readFile(f, 'utf8')) } catch { return null } };
  const scrivi = async (f, v) => { await mkdir(path.dirname(f), { recursive: true }); const t = `${f}.${randomUUID()}.tmp`; await writeFile(t, JSON.stringify(v)); await rename(t, f) };
  let coda = Promise.resolve(), inChiusura = false; // una stampa alla volta
  aggiornamenti ??= creaAggiornamenti({ porta, primaDiUscire: () => { inChiusura = true; return coda } });
  async function stampa(zpl) {
    if (inChiusura) throw new Errore(503, 'aggiornamento');
    const c = await leggi(fConfig); if (!c) throw new Errore(409, 'nostampante');
    const invio = coda.then(() => c.tipo === 'rete' ? viaRete(c, zpl) : viaCups(c, zpl));
    coda = invio.catch(() => {});
    try { await invio } catch (e) { throw new Errore(502, 'invio', e.message) }
  }

  // Cronologia: per ogni lavoro un lavoro.json e, per ogni etichetta, solo lo ZPL inviato e compresso.
  const cartella = id => path.join(dStampe, id), fLavoro = id => path.join(cartella(id), 'lavoro.json'), fZpl = (id, n) => path.join(cartella(id), n + '.zpl.gz');
  let archivio = Promise.resolve(); // una modifica alla volta
  const inFila = fn => { const r = archivio.then(fn); archivio = r.catch(() => {}); return r };
  const registra = (v, copie) => inFila(async () => {
    const l = await leggi(fLavoro(v.lavoro)) ?? { id: v.lavoro, data: Date.now(), browser: v.invia === false, dpmm: v.dpmm === 12 ? 12 : 8, w: Number(v.w) || 0, h: Number(v.h) || 0, etichette: [] };
    const gz = await promisify(gzip)(v.zpl, { level: 9 }), n = l.etichette.length;
    await mkdir(cartella(l.id), { recursive: true }); await writeFile(fZpl(l.id, n), gz);
    l.etichette.push({ nome: String(v.nome ?? '').slice(0, 100), copie, byte: gz.length }); await scrivi(fLavoro(l.id), l);
  });
  async function elencoStampe() {
    const id = (await readdir(dStampe).catch(() => [])).filter(x => ID.test(x));
    const tutti = await Promise.all(id.map(async x => { const l = await leggi(fLavoro(x)); return l && { ...l, byte: Buffer.byteLength(JSON.stringify(l)) + l.etichette.reduce((s, e) => s + e.byte, 0) } }));
    return tutti.filter(Boolean).sort((a, b) => b.data - a.data);
  }
  async function stampaSalvata(id, n) {
    const l = await leggi(fLavoro(id)), e = l?.etichette[n]; if (!e) throw new Errore(404, 'stampa');
    try { return { ...e, zpl: String(await promisify(gunzip)(await readFile(fZpl(id, n)))) } } catch { throw new Errore(404, 'stampa') }
  }

  async function api(req, url) {
    const via = `${req.method} ${url.pathname}`;
    if (via === 'GET /api/stato') return { stampante: await leggi(fConfig), code: await codeCups(), locale: locale(req), aggiornato: await readFile(SORGENTE, 'utf8').then(s => s === AVVIATO, () => true) };
    // Solo dal computer su cui gira il programma. Agli altri non si dice che c'è una versione nuova.
    if (via === 'GET /api/aggiornamento') return locale(req) ? aggiornamenti.stato() : { nuova: null };
    if (via === 'POST /api/aggiornamento') {
      if (!locale(req)) throw new Errore(403, 'generico');
      if (!await aggiornamenti.avvia()) throw new Errore(409, 'generico');
      return { ok: true };
    }
    if (via === 'PUT /api/stampante') {
      if (!locale(req)) throw new Errore(403, 'locale');
      const c = await verificaConfig(await json(req)); await scrivi(fConfig, c); return c;
    }
    if (via === 'POST /api/zpl') {
      const zpl = await corpo(req); if (!zpl.length) throw new Errore(400, 'generico');
      await stampa(zpl); return { ok: true };
    }
    if (via === 'POST /api/stampa') {
      const v = await json(req), copie = numeroCopie(v.copie);
      if (!ID.test(v.lavoro) || typeof v.zpl !== 'string' || !v.zpl.startsWith('^XA')) throw new Errore(400, 'generico');
      const zpl = v.zpl = conCopie(v.zpl, copie);
      if (v.invia !== false) await stampa(zpl);
      // L'etichetta è già uscita: se la cronologia non si salva non è un errore di stampa.
      return { ok: true, cronologia: await registra(v, copie).then(() => true, e => (console.error(e), false)) };
    }
    if (via === 'GET /api/stampe') return elencoStampe();
    if (via === 'DELETE /api/stampe') { await inFila(() => rm(dStampe, { recursive: true, force: true })); return { ok: true } }
    const [, lavoro, n, ristampa] = url.pathname.match(/^\/api\/stampe\/([a-f0-9-]{36})(?:\/(\d{1,4})(\/ristampa)?)?$/) ?? [];
    if (lavoro) {
      if (req.method === 'DELETE' && !n) { await inFila(() => rm(cartella(lavoro), { recursive: true, force: true })); return { ok: true } }
      if (req.method === 'GET' && n && !ristampa) return stampaSalvata(lavoro, +n);
      if (req.method === 'POST' && ristampa) {
        const e = await stampaSalvata(lavoro, +n); await stampa(conCopie(e.zpl, numeroCopie((await json(req)).copie ?? e.copie)));
        await inFila(async () => { const l = await leggi(fLavoro(lavoro)); if (l) await scrivi(fLavoro(lavoro), { ...l, ristampa: Date.now() }) }).catch(e => console.error(e));
        return { ok: true };
      }
    }
    if (via === 'GET /api/design') {
      const file = await readdir(dDesign).catch(() => []);
      const tutti = await Promise.all(file.filter(f => f.endsWith('.json')).map(f => leggi(path.join(dDesign, f))));
      return tutti.filter(Boolean).map(d => ({ id: d.id, nome: d.nome, modificato: d.modificato ?? 0 })).sort((a, b) => b.modificato - a.modificato);
    }
    const id = url.pathname.match(/^\/api\/design\/([a-f0-9-]{36})$/)?.[1];
    if (id) {
      const f = path.join(dDesign, id + '.json');
      if (req.method === 'GET') { const d = await leggi(f); if (!d) throw new Errore(404, 'design'); return d }
      if (req.method === 'PUT') { const d = await json(req); await scrivi(f, { ...d, id, nome: String(d.nome ?? '').slice(0, 100), modificato: Date.now() }); return { ok: true } }
      if (req.method === 'DELETE') { await rm(f, { force: true }); return { ok: true } }
    }
    throw new Errore(404, 'generico');
  }

  return http.createServer(async (req, res) => {
    const manda = (stato, tipo, b) => { res.writeHead(stato, { 'Content-Type': tipo, 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache' }); res.end(req.method === 'HEAD' ? undefined : b) };
    try {
      if (!hostAmmesso(req.headers.host)) throw new Errore(403, 'generico');
      const url = new URL(req.url, 'http://x');
      if (url.pathname.startsWith('/api/')) {
        if (req.method !== 'GET' && req.headers.origin !== `http://${req.headers.host}` && req.headers.origin !== `https://${req.headers.host}`) throw new Errore(403, 'generico');
        return manda(200, TIPI['.txt'].replace('text/plain', 'application/json'), JSON.stringify(await api(req, url)));
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new Errore(405, 'generico');
      const radice = path.join(QUI, 'public'), f = path.join(radice, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
      const tipo = TIPI[path.extname(f)];
      if (!f.startsWith(radice + path.sep) || !tipo) throw new Errore(404, 'generico');
      manda(200, tipo, await readFile(f).catch(() => { throw new Errore(404, 'generico') }));
    } catch (e) {
      const stato = e.stato ?? (e instanceof URIError ? 400 : 500);
      if (stato === 500) console.error(e);
      if (!res.headersSent) manda(stato, 'application/json; charset=utf-8', JSON.stringify({ errore: e.codice ?? 'generico', dettaglio: e.dettaglio }));
    }
  });
}

function apri(url) {
  const [c, a] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]];
  spawn(c, a, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

// Con --installata (usato dall'installer per Windows) i dati stanno nella cartella dell'utente e la porta è un'altra.
export function cartellaUtente(sistema = process.platform, env = process.env, casa = os.homedir()) {
  const p = sistema === 'win32' ? path.win32 : path.posix;
  const base = sistema === 'win32' ? env.APPDATA || p.join(casa, 'AppData', 'Roaming') : sistema === 'darwin' ? p.join(casa, 'Library', 'Application Support') : env.XDG_DATA_HOME || p.join(casa, '.local', 'share');
  return p.join(base, 'Etichettando');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const installata = process.argv.includes('--installata'), porta = Number(process.env.PORT) || (installata ? 8421 : 8420), rete = (process.argv.includes('--lan') || process.argv.includes('--rete')), url = `http://localhost:${porta}`;
  if (installata) { process.title = 'Etichettando'; process.env.ETICHETTANDO_DATI ||= cartellaUtente() }
  const s = creaServer({ porta });
  s.on('error', e => {
    if (e.code !== 'EADDRINUSE') throw e;
    console.log(`Port ${porta} is already in use: the editor is probably open at ${url}\nLa porta ${porta} è già in uso: probabilmente l'editor è già aperto.`);
    if (process.argv.includes('--open')) apri(url);
  });
  s.listen(porta, rete ? '0.0.0.0' : '127.0.0.1', () => {
    console.log(`Editor ready / Editor pronto: ${url}`);
    if (rete) for (const i of Object.values(os.networkInterfaces()).flat()) if (i.family === 'IPv4' && !i.internal) console.log(`From other computers / Dagli altri computer: http://${i.address}:${porta}`);
    console.log('Press Ctrl+C or close this window to quit. / Per chiudere: Ctrl+C o chiudi questa finestra.');
    if (process.argv.includes('--open')) apri(url);
  });
}
