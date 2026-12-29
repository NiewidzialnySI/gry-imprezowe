const test = require('node:test'), assert = require('node:assert');
global.TEKST = require('../js/tekst.js'); const P = require('../gry/pixel-logika.js'), O = require('../gry/pixel-obrazy.js');
const gra = () => P.nowa(['a', 'b', 'c', 'd'], [0, 1, 2], 3, 30, 0), AL = ['choinka', 'drzewko'];
test('etapy rozdzielczości rosną, punkty maleją z czasem', () => {
  const e = [0, 4000, 8000, 15000, 29999].map(t => P.etap(t, 30000)); assert.deepEqual(e, [0, 1, 2, 4, 7]);
  assert.ok(P.punkty(1000, 30000) > P.punkty(10000, 30000)); assert.equal(P.punkty(30000, 30000), 100);
});
test('poprawna odpowiedź: wcześniej więcej punktów, pierwszy zapamiętany', () => {
  const r = gra(); P.odp(r, 'a', 'CHOINKA ', AL, 3000); P.odp(r, 'b', 'drzewko', AL, 20000);
  assert.ok(r.wyn.a.pkt > r.wyn.b.pkt); assert.equal(r.pierwszy, 'a');
});
test('zła próba blokuje na 2 s, nie widać jej w wynikach, po blokadzie można znów', () => {
  const r = gra(); assert.equal(P.odp(r, 'c', 'kot', AL, 1000).ocena, 'zle'); assert.ok(P.odp(r, 'c', 'choinka', AL, 2500).blokada); assert.ok(!r.wyn.c);
  assert.equal(P.odp(r, 'c', 'choinka', AL, 3001).ocena, 'ok'); assert.ok(r.wyn.c);
});
test('host zalicza mimo wszystko', () => {
  const r = gra(); P.odp(r, 'd', 'zielone drzewo', AL, 5000); assert.ok(!r.wyn.d); assert.ok(P.zalicz(r, 'd')); assert.equal(r.wyn.d.t, 5000); assert.ok(!P.zalicz(r, 'd'));
});
test('runda kończy się, gdy wszyscy zgadli lub minie czas; kolejne obrazy; suma', () => {
  const r = gra(); ['a', 'b', 'c', 'd'].forEach(i => P.odp(r, i, 'choinka', AL, 1000)); assert.ok(P.wszyscy(r)); P.zamknij(r); P.nastepny(r, 40000); assert.equal(r.kol, 1); assert.equal(r.faza, 'obraz');
  assert.ok(P.koniecCzasu(r, 40000 + 30000)); P.zamknij(r); P.nastepny(r, 0); P.zamknij(r); P.nastepny(r, 0); assert.equal(r.faza, 'koniec'); assert.equal(P.suma(r).a, P.punkty(1000, 30000));
});
test('obrazy mają aliasy i nie powtarzają nazw', () => { assert.ok(O.length >= 20); assert.equal(new Set(O.map(o => o.nazwa)).size, O.length); assert.ok(O.every(o => o.aliasy.length)); });
