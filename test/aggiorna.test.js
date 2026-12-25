import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { creaAggiornamenti, nomeFile, piuNuova } from '../aggiorna.js';

test('versioni e nomi dei file', () => {
  assert.ok(piuNuova('1.10.0', '1.9.9')); assert.ok(piuNuova('v2.0.0', '1.9.9')); assert.ok(!piuNuova('1.4.0', '1.4.0')); assert.ok(!piuNuova('1.3.9', '1.4.0')); assert.ok(!piuNuova('1.5.0-beta', '1.4.0'));
  assert.equal(nomeFile('1.5.0', 'darwin', 'arm64'), 'Etichettando-1.5.0-mac-arm64.dmg'); assert.equal(nomeFile('1.5.0', 'darwin', 'x64'), 'Etichettando-1.5.0-mac-intel.dmg'); assert.equal(nomeFile('1.5.0', 'win32', 'x64'), 'Etichettando-1.5.0-windows.exe');
});

test('controlla, scarica, verifica e applica', async t => {
  const qui = await mkdtemp(path.join(os.tmpdir(), 'prova-agg-')), dati = Buffer.from('installer finto'), sha = createHash('sha256').update(dati).digest('hex');
  await writeFile(path.join(qui, 'package.json'), '{"version":"1.4.0"}');
  let release, stato = 200;
  const s = http.createServer((q, r) => { if (q.url === '/file') return r.end(dati); r.statusCode = stato; r.end(JSON.stringify(release)) });
  await new Promise(ok => s.listen(0, '127.0.0.1', ok)); const base = `http://127.0.0.1:${s.address().port}`;
  t.after(async () => { s.close(); await rm(qui, { recursive: true }) });
  const pubblica = (v, digest = 'sha256:' + sha, altro = {}) => release = { tag_name: 'v' + v, html_url: 'https://github.com/x/y', assets: [{ name: nomeFile(v, 'win32'), size: dati.length, digest, browser_download_url: base + '/file' }], ...altro };
  const crea = altro => creaAggiornamenti({ qui, sistema: 'win32', installata: true, indirizzo: base, ...altro });
  const fine = async a => { for (let i = 0; i < 100; i++) { const x = await a.stato(); if (x.fase !== 'scarico') return x; await new Promise(ok => setTimeout(ok, 20)) } };

  pubblica('1.4.0'); assert.equal((await crea().stato()).nuova, null);
  pubblica('1.5.0', undefined, { prerelease: true }); assert.equal((await crea().stato()).nuova, null);
  stato = 404; assert.equal((await crea().stato()).nuova, null); stato = 200;
  assert.equal((await crea({ indirizzo: 'http://127.0.0.1:1' }).stato()).nuova, null); // senza internet
  pubblica('1.5.0'); const x = await crea().stato(); assert.deepEqual(x.nuova, { versione: '1.5.0', pagina: 'https://github.com/x/y' }); assert.equal(x.automatico, true);
  assert.equal((await crea({ installata: false }).stato()).automatico, false); // cartella del progetto: solo l'avviso
  assert.equal(await crea({ installata: false }).avvia(), false);
  pubblica('1.5.0', null); assert.equal((await crea().stato()).automatico, false); // senza impronta non si installa

  let ricevuto; pubblica('1.5.0');
  const buono = crea({ applica: async (f, c, v) => ricevuto = [String(await readFile(f)), path.basename(f), v] });
  assert.equal(await buono.avvia(), true); assert.equal((await fine(buono)).errore, false);
  for (let i = 0; i < 50 && !ricevuto; i++) await new Promise(ok => setTimeout(ok, 10));
  assert.deepEqual(ricevuto, ['installer finto', 'Etichettando-1.5.0-windows.exe', '1.5.0']);

  let applicato = false; pubblica('1.5.0', 'sha256:' + '0'.repeat(64));
  const alterato = crea({ applica: async () => applicato = true }); const err = console.error; console.error = () => {};
  try { await alterato.avvia(); const y = await fine(alterato); assert.equal(y.errore, true); assert.equal(y.fase, ''); assert.equal(applicato, false) } finally { console.error = err }
});
