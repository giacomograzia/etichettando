import test from 'node:test';
import assert from 'node:assert/strict';
import { abbina, leggiCsv, leggiOrdini, scomponi } from '../public/ordini.js';
import { FORMATI, talloncinoOrdine } from '../public/modello.js';

const T = 'Name,Financial Status,Cancelled at,Refunded Amount,Lineitem quantity,Lineitem name,Lineitem requires shipping,Shipping Name,Shipping City,Shipping Zip\n';
const ORDINI = T + `#1001,paid,,0.00,1,Grip 3 Pack - Bianco,true,Anna Verdi,Modena,41121
#1002LG,paid,,0.00,2,Grip 12 Pack - Rosa,true,Niccolò D'Amico,"L'Aquila",'67100
#1002LG,,,,1,Grip 3 Pack - Bianco,true,,,
#1002LG,,,,1,Grip 12 Pack - Rosa,true,,,
#1002LG,,,,1,Grip Garanzia,false,,,
#1003LG,refunded,2026-01-01,5.00,1,Grip 3 Pack - Bianco,true,Luca Neri,Roma,00100
#1004LG,paid,,0.00,1,Grip 3 Pack - Bianco,true,Sara Blu,Milano,20100
#1005LG,paid,,0.00,1,Grip 12 Pack - Rosa,true,Sara Blu,Milano,20100
`;
const lista = leggiOrdini(ORDINI), prova = e => { const r = abbina(lista, e); return [r.stato, r.ordine?.numero ?? r.candidati.map(o => o.numero).join('+'), r.motivo] };

test('CSV: virgolette, a capo dentro i campi, BOM e punto e virgola', () => {
  assert.deepEqual(leggiCsv('\uFEFFa,b\r\n"x, ""y""","1\n2"\r\n'), [['a', 'b'], ['x, "y"', '1\n2']]);
  assert.deepEqual(leggiCsv('a;b\n1;"2;3"'), [['a', 'b'], ['1', '2;3']]);
});
test('ordini: più righe per ordine, prodotti uguali sommati, voci non spedibili escluse', () => {
  assert.equal(lista.length, 5); const o = lista[1];
  assert.deepEqual(o.prodotti.map(p => [p.quantita, p.breve]), [[3, '12 Pack - Rosa'], [1, '3 Pack - Bianco']]);
  assert.equal(o.cap, '67100'); assert.equal(lista[2].annullato, true); assert.equal(leggiOrdini('a,b\n1,2'), null);
});
test("abbinamento: numero nel nome del file, confermato dal nome sull'etichetta", () => {
  assert.deepEqual(prova({ righe: ['NICCOLO D AMICO', 'VIA ROMA 1'], file: 'label_1002LG_99.pdf' }), ['ok', '#1002LG', '']);
  assert.deepEqual(prova({ righe: ['Mario Rossi'], file: 'label_1002LG_99.pdf' }), ['ok', '#1002LG', '']);
  assert.deepEqual(prova({ righe: ['Mario Rossi'], nome: 'Mario Rossi', file: 'label_1002LG_99.pdf' }), ['dubbio', '#1002LG', 'nome']);
  assert.deepEqual(prova({ file: 'label_1002LG_99.pdf' }), ['dubbio', '#1002LG', 'nome']);
  assert.deepEqual(prova({ righe: ['Anna Verdi', 'Modena'], file: 'label_1002LG.pdf' }), ['dubbio', '#1002LG+#1001', 'nome']);
  assert.deepEqual(prova({ righe: ['Sara Blu', 'Milano'], file: 'label_1005LG.pdf' }), ['ok', '#1005LG', '']);
});
test('abbinamento: nome e luogo, ambiguità, annullati, mittente, errori di lettura', () => {
  assert.deepEqual(prova({ righe: ['NICCOLÒ D’AMICO', "67100 L'AQUILA"] }), ['ok', '#1002LG', '']);
  assert.deepEqual(prova({ righe: ['Sara Blu', '20100 Milano'] }), ['dubbio', '#1004LG+#1005LG', 'piu']);
  assert.deepEqual(prova({ righe: ['Luca Neri', '00100 Roma'] }), ['ok', '#1003LG', 'annullato']);
  assert.deepEqual(prova({ righe: ['Anna Verdi', 'Modena', 'Mario Rossi', 'Torino'], nome: 'Mario Rossi' }), ['dubbio', '#1001', 'nome']);
  assert.deepEqual(prova({ righe: ['Anna Verdl', 'Modena'] }), ['ok', '#1001', '']);
  assert.deepEqual(prova({ righe: ['Anna Verdi', 'Punto di ritiro, Bologna'] }), ['ok', '#1001', '']);
  assert.deepEqual(prova({ righe: ['Via Appia 1001', 'Mario Rossi'] }), ['nessuno', '', '']);
  assert.deepEqual(prova({ righe: ['Ordine #1001', 'Anna Verdi'] }), ['ok', '#1001', '']);
});
test('abbinamento: secondo nome o cognome presente solo da una parte', () => {
  const con = (nomi, e) => { const r = abbina(leggiOrdini(T + nomi.map(([n, c = 'Modena', stato = 'paid'], i) => `#${i + 1}A,${stato},,0,1,Grip,true,${n},${c},`).join('\n')), e); return [r.stato, r.ordine?.numero ?? r.candidati.map(o => o.numero).join('+'), r.motivo] };
  const CEF = ['Carlotta Esempio Fontanini'], CF = { righe: ['CARLOTTA FONTANINI', 'Via Emilia 3', '41121 Modena'], nome: 'Carlotta Fontanini' };
  assert.deepEqual(con([CEF, ['Anna Verdi']], CF), ['ok', '#1A', '']);
  assert.deepEqual(con([CEF], { ...CF, nome: '' }), ['ok', '#1A', '']); // destinatario non riconosciuto: basta la riga
  assert.deepEqual(con([CEF], { righe: ['Destinatario: Fontanini Carlotta', 'Punto di ritiro, Bologna'] }), ['ok', '#1A', '']);
  assert.deepEqual(con([['Carlotta Fontanini']], { righe: ['Carlotta Esempio Fontanini', 'Modena'], nome: 'Carlotta Esempio Fontanini' }), ['ok', '#1A', '']);
  assert.deepEqual(con([['Maria Carlotta Fontanini']], CF), ['ok', '#1A', '']);
  assert.deepEqual(con([CEF], { righe: ['Carlotta Fontaninl', 'Modena'], nome: 'Carlotta Fontaninl' }), ['ok', '#1A', '']);
  // Incertezza: stesso cognome, più ordini, cognome in più che non torna, omonimo completo in un'altra città.
  assert.deepEqual(con([CEF, ['Luca Fontanini', 'Roma']], CF), ['dubbio', '#1A+#2A', 'cognome']);
  assert.deepEqual(con([CEF, CEF], CF), ['dubbio', '#1A+#2A', 'piu']);
  assert.deepEqual(con([CEF], { righe: ['Carlotta Bianchi Fontanini', 'Modena'], nome: 'Carlotta Bianchi Fontanini' }), ['dubbio', '#1A', 'nome']);
  assert.deepEqual(con([['Carlotta Fontanini', 'Roma'], CEF], CF), ['dubbio', '#1A+#2A', 'piu']);
  // Non bastano il solo nome, una particella o una via intitolata a qualcuno.
  assert.deepEqual(con([CEF], { righe: ['Carlotta Rossi', 'Modena'], nome: 'Carlotta Rossi' }), ['nessuno', '', '']);
  assert.deepEqual(con([['Maria De Luca Neri']], { righe: ['Maria De Rossi', 'Modena'], nome: 'Maria De Rossi' }), ['nessuno', '', '']);
  assert.deepEqual(con([['Giuseppe Garibaldi Neri']], { righe: ['Mario Rossi', 'Via Giuseppe Garibaldi 3', 'Modena'] }), ['nessuno', '', '']);
  assert.deepEqual(con([CEF, ['Anna Verdi']], { ...CF, file: 'label_1A.pdf' }), ['ok', '#1A', '']); // il numero conferma
  assert.deepEqual(con([CEF, ['Luca Fontanini', 'Roma']], { ...CF, file: 'label_1A.pdf' }), ['ok', '#1A', '']);
});
test('colonne: pacco, nome e colore, prima i nomi lunghi', () => {
  const c = nomi => scomponi(nomi.map(nome => ({ quantita: 1, nome }))).map(v => [v.pacco, v.nome, v.variante].join('|'));
  assert.deepEqual(c(['12 Pack Classic - Rosso', '3 Pack Love Special Edition - 3 pack / Bianco', '36 Pack Classic - Rosa', '3 / 6 Pack Classic - 3 pack / Bianco', '12 Pack Love Special Edition - Bianco', '12 Pack Classic - Bianco']),
    ['12|Love Special Edition|Bianco', '3|Love Special Edition|Bianco', '36|Classic|Rosa', '12|Classic|Bianco', '12|Classic|Rosso', '3|Classic|Bianco']);
  assert.deepEqual(c(['3 Pack - 6 pack / Rosso']), ['6||Rosso']);
  assert.deepEqual(c(['Polsino', '12 Pack Classic - Rosa']), ['|12 Pack Classic|Rosa', '|Polsino|']); // non tutti a pacchi
  assert.deepEqual(c(['Maglia - L / Blu']), ['|Maglia L|Blu']);
  const l = leggiOrdini(T + '#1,paid,,0,1,Grip 12 Pack A,true,X Y,Z,1\n#2,paid,,0,1,Grip 12 Pack B,true,X Y,Z,1'); assert.equal(l[0].prodotti[0].breve, '12 Pack A');
});
test('talloncino: una riga per prodotto, colori allineati, i troppi riassunti', () => {
  const f = FORMATI[0], p = n => Array.from({ length: n }, (_, i) => ({ quantita: 2, breve: `12 Pack ${i % 2 ? 'Classic' : 'Love Special Edition'} - Colore${i}` }));
  for (const n of [1, 3, 5, 7, 8, 10]) {
    const [nome, ...e] = talloncinoOrdine(f, p(n), 'Sara Blu'), colori = e.filter(x => x.testo.startsWith('Colore')); assert.equal(nome.testo, 'Sara Blu'); assert.equal(e.length, n * 3);
    for (const x of e) assert.ok(x.y + x.h <= f.taglio && x.x + x.w <= f.w - 3.9 && x.corpo >= 2 && x.corpo * 1.22 <= x.h + .01, `${n}: ${x.corpo}`);
    assert.equal(colori.length, n); assert.ok(new Set(colori.map(x => x.x)).size <= 2);
  }
  const e = talloncinoOrdine(f, p(12), 'Sara Blu'); assert.equal(e.length, 1 + 9 * 3 + 1); assert.match(e.at(-1).testo, /6/);
  assert.deepEqual(talloncinoOrdine(f, []), []); assert.deepEqual(talloncinoOrdine(f, [], 'Sara Blu').map(x => x.testo), ['Sara Blu']); assert.deepEqual(talloncinoOrdine(FORMATI[1], p(1)), []);
});
