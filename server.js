// Server locale: serve l'editor, salva i design e inoltra lo ZPL alla stampante. Nessuna dipendenza.
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const QUI = path.dirname(fileURLToPath(import.meta.url));
const TIPI = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml' };
const CSP = "default-src 'self'; img-src 'self' data: blob:; font-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'";
const MAX = 25 * 1024 * 1024;

class Errore extends Error { constructor(stato, msg) { super(msg); this.stato = stato } }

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
    if (!/^[a-z0-9][a-z0-9.:-]{0,252}$/i.test(host)) throw new Errore(400, 'Indirizzo della stampante non valido.');
    if (!Number.isInteger(porta) || porta < 1 || porta > 65535) throw new Errore(400, 'Porta non valida.');
    return { tipo: 'rete', host, porta };
  }
  if (c?.tipo === 'cups') {
    if (!(await codeCups()).includes(c.coda)) throw new Errore(400, 'Stampante non trovata su questo computer.');
    return { tipo: 'cups', coda: c.coda };
  }
  throw new Errore(400, 'Configurazione non valida.');
}

// Rifiuta le richieste partite da altri siti aperti nel browser (CSRF e DNS rebinding).
function hostAmmesso(host = '') {
  let nome; try { nome = new URL('http://' + host).hostname.toLowerCase() } catch { return false }
  const mio = os.hostname().toLowerCase(), extra = (process.env.ZEBRA_HOST ?? '').toLowerCase().split(',').filter(Boolean);
  return net.isIP(nome.replace(/^\[|\]$/g, '')) > 0 || ['localhost', mio, mio.split('.')[0], mio.split('.')[0] + '.local', ...extra].includes(nome);
}
const locale = req => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);

async function corpo(req) {
  const parti = []; let n = 0;
  for await (const p of req) { if ((n += p.length) > MAX) throw new Errore(413, 'Dati troppo grandi.'); parti.push(p) }
  return Buffer.concat(parti);
}
async function json(req) {
  let v; try { v = JSON.parse(await corpo(req)) } catch (e) { throw e instanceof Errore ? e : new Errore(400, 'JSON non valido.') }
  if (!v || typeof v !== 'object') throw new Errore(400, 'JSON non valido.');
  return v;
}

export function creaServer({ dati = path.join(QUI, 'dati') } = {}) {
  const fConfig = path.join(dati, 'stampante.json'), dDesign = path.join(dati, 'design');
  const leggi = async f => { try { return JSON.parse(await readFile(f, 'utf8')) } catch { return null } };
  const scrivi = async (f, v) => { await mkdir(path.dirname(f), { recursive: true }); const t = `${f}.${randomUUID()}.tmp`; await writeFile(t, JSON.stringify(v)); await rename(t, f) };
  let coda = Promise.resolve(); // una stampa alla volta

  async function api(req, url) {
    const via = `${req.method} ${url.pathname}`;
    if (via === 'GET /api/stato') return { stampante: await leggi(fConfig), code: await codeCups(), locale: locale(req) };
    if (via === 'PUT /api/stampante') {
      if (!locale(req)) throw new Errore(403, 'La stampante si cambia solo dal computer su cui gira il programma.');
      const c = await verificaConfig(await json(req)); await scrivi(fConfig, c); return c;
    }
    if (via === 'POST /api/zpl') {
      const zpl = await corpo(req), c = await leggi(fConfig);
      if (!zpl.length) throw new Errore(400, 'Niente da stampare.');
      if (!c) throw new Errore(409, 'Prima imposta la stampante.');
      const invio = coda.then(() => c.tipo === 'rete' ? viaRete(c, zpl) : viaCups(c, zpl));
      coda = invio.catch(() => {});
      try { await invio } catch (e) { throw new Errore(502, `Invio non riuscito: ${e.message}`) }
      return { ok: true };
    }
    if (via === 'GET /api/design') {
      const file = await readdir(dDesign).catch(() => []);
      const tutti = await Promise.all(file.filter(f => f.endsWith('.json')).map(f => leggi(path.join(dDesign, f))));
      return tutti.filter(Boolean).map(d => ({ id: d.id, nome: d.nome })).sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'it'));
    }
    const id = url.pathname.match(/^\/api\/design\/([a-f0-9-]{36})$/)?.[1];
    if (id) {
      const f = path.join(dDesign, id + '.json');
      if (req.method === 'GET') { const d = await leggi(f); if (!d) throw new Errore(404, 'Design non trovato.'); return d }
      if (req.method === 'PUT') { const d = await json(req); await scrivi(f, { ...d, id, nome: String(d.nome ?? '').slice(0, 100) }); return { ok: true } }
      if (req.method === 'DELETE') { await rm(f, { force: true }); return { ok: true } }
    }
    throw new Errore(404, 'Non trovato.');
  }

  return http.createServer(async (req, res) => {
    const manda = (stato, tipo, b) => { res.writeHead(stato, { 'Content-Type': tipo, 'Content-Security-Policy': CSP, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache' }); res.end(req.method === 'HEAD' ? undefined : b) };
    try {
      if (!hostAmmesso(req.headers.host)) throw new Errore(403, 'Indirizzo non ammesso.');
      const url = new URL(req.url, 'http://x');
      if (url.pathname.startsWith('/api/')) {
        if (req.method !== 'GET' && req.headers.origin !== `http://${req.headers.host}` && req.headers.origin !== `https://${req.headers.host}`) throw new Errore(403, 'Richiesta da un altro sito.');
        return manda(200, TIPI['.txt'].replace('text/plain', 'application/json'), JSON.stringify(await api(req, url)));
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new Errore(405, 'Metodo non ammesso.');
      const radice = path.join(QUI, 'public'), f = path.join(radice, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
      const tipo = TIPI[path.extname(f)];
      if (!f.startsWith(radice + path.sep) || !tipo) throw new Errore(404, 'Non trovato.');
      manda(200, tipo, await readFile(f).catch(() => { throw new Errore(404, 'Non trovato.') }));
    } catch (e) {
      const stato = e.stato ?? (e instanceof URIError ? 400 : 500);
      if (stato === 500) console.error(e);
      if (!res.headersSent) manda(stato, 'application/json; charset=utf-8', JSON.stringify({ errore: stato === 500 ? 'Errore interno.' : e.message }));
    }
  });
}

function apri(url) {
  const [c, a] = process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]];
  spawn(c, a, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const porta = Number(process.env.PORT) || 8420, rete = process.argv.includes('--rete'), url = `http://localhost:${porta}`;
  const s = creaServer();
  s.on('error', e => {
    if (e.code !== 'EADDRINUSE') throw e;
    console.log(`La porta ${porta} è già in uso: probabilmente l'editor è già aperto su ${url}`);
    if (process.argv.includes('--apri')) apri(url);
  });
  s.listen(porta, rete ? '0.0.0.0' : '127.0.0.1', () => {
    console.log(`Editor pronto: ${url}`);
    if (rete) for (const i of Object.values(os.networkInterfaces()).flat()) if (i.family === 'IPv4' && !i.internal) console.log(`Dagli altri computer: http://${i.address}:${porta}`);
    console.log('Per chiudere: Ctrl+C, oppure chiudi questa finestra.');
    if (process.argv.includes('--apri')) apri(url);
  });
}
