import test from 'node:test';
import assert from 'node:assert/strict';
import { estrai, righe } from '../public/estrai.js';
import { daCodice, riconosci } from '../public/vettori.js';
const R = (...t) => t.map((testo, i) => typeof testo === 'string' ? { testo, x: 10, y: 20 * (i + 1), h: 12 } : testo);

test('destinatario, ordine e tracking', () => {
  assert.deepEqual(estrai(R('MITTENTE', 'Negozio Finto', 'Via Uno 1', '20100 Milano MI', 'DESTINATARIO', 'Anna Prova', 'Via Due 2', '40100 Bologna BO', 'Tel 000', 'Ordine n. ABC-123'), ['1Z999AA10123456784']),
    { nome: 'Anna Prova', citta: '40100 Bologna BO', ordine: 'ABC-123', tracking: '1Z999AA10123456784', corriere: 'UPS' });
});
test('nome sulla stessa riga e tracking con spazi', () => {
  const d = estrai(R('Ship to: John Test', '10115 Berlin', 'Tracking: 1Z 999 AA1 01 2345 6784'));
  assert.equal(d.nome, 'John Test'); assert.equal(d.tracking, '1Z999AA10123456784');
});
test('due indirizzi senza indicazione: non indovina', () => {
  const d = estrai(R('Aldo Uno', 'Via Uno 1', '20100 Milano', 'Bea Due', 'Via Due 2', '40100 Bologna'));
  assert.deepEqual(d, { nome: '', citta: '', ordine: '', tracking: '', corriere: '' });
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
test('corriere dal logo letto con OCR, non dal punto di ritiro', () => {
  const d = estrai(R('MITTENTE:', 'Aldo Finto', 'DESTINATARIO:', 'Bea Prova', 'XXTST00001P', 'presso Edicola GLS Point', '00100 Roma'), ['800000000000000000000001'], [{ testo: '(InPost', h: 60 }]);
  assert.deepEqual(d, { nome: 'Bea Prova', citta: '00100 Roma', ordine: '', tracking: '800000000000000000000001', corriere: 'InPost' });
});
test('corriere e piattaforma insieme', () => {
  const d = estrai(R('Destinatario', 'Magazzino Finto', 'Via Tre 3', '20100 Milano', 'CONTENUTO:', 'Lettera di vettura', '1AB2C3DEF4GHI', 'ABC-00012345', 'consegna della spedizione a Poste Italiane, il mittente accetta'), ['1AB2C3DEF4GHI', '201000000'], [{ testo: 'Vinfed Go', h: 30 }]);
  assert.deepEqual(d, { nome: 'Magazzino Finto', citta: '20100 Milano', ordine: 'ABC-00012345', tracking: '1AB2C3DEF4GHI', corriere: 'Poste Italiane · Vinted Go' });
});
test('voci ruotate, riferimento a destra e tracking dentro il codice DPD', () => {
  const p = (str, x, y, h = 7, dir = 0) => ({ str, x, y, h, dir, w: str.length * h * .55 });
  const d = estrai(righe([p('PUNTO FINTO - DPD PICKUP', 48, 20), p('BEA PROVA', 59, 28), p('TESTSTRASSE 1', 48, 37), p('10115 BERLIN', 48, 51), p('DE Germany', 48, 71, 15), p('References:', 48, 125, 5), p('12 34 5678901', 78, 128, 14), p('DE-DPD-0001', 98, 275, 26),
    p('Delivery Address:', 20, -229, 6, 1), p('Sender', 17, -263, 6, 1), p('VINTED GO UAB', 17, -255, 7, 1), p('BRT S.p.A.', 17, -306, 7, 1), p('20158 Milano', 17, -289, 7, 1)]), ['%001011501234567890123101276']);
  assert.deepEqual(d, { nome: 'BEA PROVA', citta: '10115 BERLIN', ordine: '12345678901', tracking: '01234567890123', corriere: 'DPD · Vinted Go' });
});
test('corrieri: codici, nomi e corrieri fuori elenco', () => {
  assert.equal(daCodice('RR123456785FR').corriere, 'La Poste'); assert.equal(daCodice('420100019400100000000000000000').tracking, '9400100000000000000000'); assert.equal(daCodice('ABC12345'), null);
  const h = (testo, h = 10) => ({ testo, h });
  for (const [scritta, atteso] of [['GLS', 'GLS'], ['www.brt.it BRT', 'BRT'], ['MONDIAL RELAY', 'Mondial Relay'], ['Fed Ex', 'FedEx'], ['J&T Express', 'J&T Express'], ['Zásilkovna', 'Packeta']]) assert.equal(riconosci([h(scritta)]), atteso);
  assert.equal(riconosci([h('Rapida Express', 30), h('Anna Prova'), h('Via Uno 1')]), 'Rapida Express');
  for (const no of ['STANDARD DELIVERY', 'Express', 'presso PAS-Poste Assicurazioni Servizi', 'The speedy fox', 'Post Office Road']) assert.equal(riconosci([h(no, 30), h('Anna'), h('Bea')]), '', no);
});
test('indirizzi di altri Paesi', () => {
  for (const [voce, citta] of [['Ship to:', 'London SW1A 1AA'], ['Destinataire', '75001 Paris'], ['Empfänger:', '1010 Wien'], ['Ontvanger', '1012 AB Amsterdam'], ['Odbiorca', '00-001 Warszawa'], ['Deliver to', 'New York, NY 10001'], ['Destinatário', '1000-001 Lisboa']]) {
    const d = estrai(R(voce, 'Kim Test', 'Street 1', citta)); assert.equal(d.nome, 'Kim Test', voce); assert.equal(d.citta, citta);
  }
});
