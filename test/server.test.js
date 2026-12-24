import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { mkdtemp, rm } from 'node:fs/promises';
import { cartellaUtente, creaServer } from '../server.js';

const ascolta = s => new Promise(ok => s.listen(0, '127.0.0.1', () => ok(s.address().port)));

test('server', async t => {
  const dati = await mkdtemp(path.join(os.tmpdir(), 'zebra-')), ricevuti = [];
  const finta = net.createServer(s => { const b = []; s.on('data', d => b.push(d)).on('end', () => { ricevuti.push(Buffer.concat(b).toString()); s.end() }) });
  const pf = await ascolta(finta), s = creaServer({ dati }), p = await ascolta(s), base = `http://127.0.0.1:${p}`;
  t.after(async () => { s.close(); finta.close(); s.closeAllConnections(); await rm(dati, { recursive: true }) });
  const chiama = (metodo, via, body, origin = base) => fetch(base + via, { method: metodo, body: typeof body === 'string' || !body ? body : JSON.stringify(body), headers: origin ? { origin } : {} });

  await t.test('senza stampante avvisa', async () => assert.equal((await chiama('POST', '/api/zpl', '~JC')).status, 409));
  await t.test('stampa in rete, una alla volta e in ordine', async () => {
    assert.equal((await chiama('PUT', '/api/stampante', { tipo: 'rete', host: '127.0.0.1', porta: pf })).status, 200);
    const r = await Promise.all(['A', 'B', 'C'].map(x => chiama('POST', '/api/zpl', x.repeat(300000))));
    assert.ok(r.every(x => x.ok)); assert.equal(ricevuti.length, 3); assert.ok(ricevuti.every(x => /^(A+|B+|C+)$/.test(x) && x.length === 300000));
  });
  await t.test('rifiuta altri siti', async () => {
    for (const o of ['http://male.example', null]) assert.equal((await chiama('POST', '/api/zpl', '~JC', o)).status, 403);
    const stato = await new Promise(ok => http.get({ port: p, host: '127.0.0.1', path: '/', headers: { host: 'male.example' } }, r => { r.resume(); ok(r.statusCode) }));
    assert.equal(stato, 403); assert.equal(ricevuti.length, 3);
  });
  await t.test('configurazioni non valide', async () => {
    for (const c of [{}, { tipo: 'rete', host: '-x', porta: 9100 }, { tipo: 'rete', host: 'a', porta: 0 }, { tipo: 'cups', coda: '-d x' }]) assert.equal((await chiama('PUT', '/api/stampante', c)).status, 400);
  });
  await t.test('design: salva, elenca, legge, elimina', async () => {
    const id = crypto.randomUUID(), via = '/api/design/' + id;
    await chiama('PUT', via, { nome: 'Prova', elementi: [1] });
    const [v] = await (await chiama('GET', '/api/design')).json(); assert.equal(v.id, id); assert.equal(v.nome, 'Prova'); assert.ok(v.modificato > 0);
    assert.deepEqual((await (await chiama('GET', via)).json()).elementi, [1]);
    await chiama('DELETE', via); assert.equal((await chiama('GET', via)).status, 404);
  });
  await t.test('serve solo la cartella public', async () => {
    assert.equal((await fetch(base + '/')).status, 200);
    for (const v of ['/..%2fserver.js', '/%2e%2e/package.json', '/..%2fdati%2fstampante.json', '/%']) assert.ok([400, 404].includes((await fetch(base + v)).status), v);
  });
  await t.test('i dati possono stare fuori dal programma', async () => {
    process.env.ETICHETTANDO_DATI = dati; const altro = creaServer(); delete process.env.ETICHETTANDO_DATI;
    t.after(() => altro.close());
    const stato = await (await fetch(`http://127.0.0.1:${await ascolta(altro)}/api/stato`)).json();
    assert.deepEqual(stato.stampante, { tipo: 'rete', host: '127.0.0.1', porta: pf }); altro.closeAllConnections();
  });
  await t.test('stampante spenta: errore chiaro', async () => {
    await new Promise(ok => finta.close(ok));
    assert.equal((await chiama('POST', '/api/zpl', '~JC')).status, 502);
  });
});

test('cartella dei dati della versione installata', () => {
  assert.equal(cartellaUtente('win32', { APPDATA: 'C:\\Users\\a b\\AppData\\Roaming' }, ''), 'C:\\Users\\a b\\AppData\\Roaming\\Etichettando');
  assert.equal(cartellaUtente('darwin', {}, '/Users/a'), '/Users/a/Library/Application Support/Etichettando');
  assert.equal(cartellaUtente('linux', {}, '/home/a'), '/home/a/.local/share/Etichettando');
});
