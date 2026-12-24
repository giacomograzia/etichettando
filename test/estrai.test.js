import test from 'node:test';
import assert from 'node:assert/strict';
import { estrai, righe } from '../public/estrai.js';
const R = (...t) => t.map((testo, i) => typeof testo === 'string' ? { testo, x: 10, y: 20 * (i + 1), h: 12 } : testo);

test('destinatario, ordine e tracking', () => {
  assert.deepEqual(estrai(R('MITTENTE', 'Negozio Finto', 'Via Uno 1', '20100 Milano MI', 'DESTINATARIO', 'Anna Prova', 'Via Due 2', '40100 Bologna BO', 'Tel 000', 'Ordine n. ABC-123'), ['1Z999AA10123456784']),
    { nome: 'Anna Prova', citta: '40100 Bologna BO', ordine: 'ABC-123', tracking: '1Z999AA10123456784' });
});
test('nome sulla stessa riga e tracking con spazi', () => {
  const d = estrai(R('Ship to: John Test', '10115 Berlin', 'Tracking: 1Z 999 AA1 01 2345 6784'));
  assert.equal(d.nome, 'John Test'); assert.equal(d.tracking, '1Z999AA10123456784');
});
test('due indirizzi senza indicazione: non indovina', () => {
  const d = estrai(R('Aldo Uno', 'Via Uno 1', '20100 Milano', 'Bea Due', 'Via Due 2', '40100 Bologna'));
  assert.deepEqual(d, { nome: '', citta: '', ordine: '', tracking: '' });
});
test('le colonne affiancate restano separate', () => {
  const p = (str, x, y) => ({ str, x, y, w: str.length * 6, h: 12 });
  const r = righe([p('MITTENTE', 10, 20), p('DESTINATARIO', 300, 20), p('Aldo', 10, 40), p('Uno', 37, 40), p('Bea Due', 300, 40), p('40100 Bologna', 300, 60)]);
  assert.ok(r.some(x => x.testo === 'Aldo Uno'));
  assert.equal(estrai(r).nome, 'Bea Due');
});
test('parole comuni non diventano ordini o destinatari', () => {
  const d = estrai(R('Reference', 'Total 12', 'Order confirmed', 'Tom Smith'));
  assert.equal(d.ordine, ''); assert.equal(d.nome, '');
});
