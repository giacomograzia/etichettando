import test from 'node:test';
import assert from 'node:assert/strict';
import { bitmap, conCopie, configura, etichetta, leggiEtichetta } from '../public/zpl.js';

function decodifica(zpl) {
  const [, tot, bpr, dati] = zpl.match(/\^GFA,(\d+),\d+,(\d+),([0-9A-F,:]*)\^FS/), out = [], n = bpr * 2;
  for (let i = 0; i < dati.length;) {
    if (dati[i] === ':') { out.push(out.at(-1)); i++; continue }
    let r = ''; while (r.length < n && dati[i] !== ',') r += dati[i++];
    if (r.length < n) { r = r.padEnd(n, '0'); i++ }
    out.push(r);
  }
  const b = Buffer.from(out.join(''), 'hex'); assert.equal(b.length, +tot); return b;
}

test('la bitmap compressa torna identica', () => {
  const w = 53, h = 90, rgba = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (y < 20 ? (x * 7 + y * 13) % 5 === 0 : y < 40 ? x < 9 : y > 60) rgba[(y * w + x) * 4] = 0;
  const z = etichetta({ rgba, w, h, copie: 2, inverti: true });
  assert.deepEqual(decodifica(z), Buffer.from(bitmap(rgba, w, h).bytes));
  const l = leggiEtichetta(z); assert.deepEqual([l.w, l.h], [w, h]); assert.deepEqual(l.bytes, bitmap(rgba, w, h).bytes);
  assert.match(conCopie(z, 7), /\^PQ7\^XZ$/); assert.equal(conCopie(z, 2), z);
  assert.match(z, /^\^XA\^PW53\^LL90\^LH0,0\^POI.*\^PQ2\^XZ$/);
});

test('la configurazione resta nei limiti', () => {
  const z = configura({ materiale: 'diretto', sensore: 'spazio', scurezza: 99, velocita: 1, w: 816, h: 1384 });
  assert.match(z, /~SD30/); assert.match(z, /\^MTD\^MNW/); assert.match(z, /\^PR2\^PW816\^LL1384\^ML2800/);
  assert.match(configura({ materiale: 'ribbon', sensore: 'continuo', scurezza: 0, velocita: 4, w: 1, h: 1 }), /~SD00[^]*\^MTT\^MNN/);
});
