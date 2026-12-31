const test = require('node:test'), assert = require('node:assert');
global.TEKST = require('../js/tekst.js'); const P = require('../gry/panstwa-logika.js');
const ids = ['a', 'b', 'c'], los0 = () => 0;
const nowa = (ile = 2) => { const r = P.nowa(ids, ile, 5, 90, 0, los0); r.litera = 'P'; return r; };
test('litery bez powtórek, kategorie z puli', () => {
  const r = P.nowa(ids, 8, 7, 90, 0); assert.equal(new Set(r.litery).size, 8); assert.equal(r.kat.length, 7); assert.equal(r.kat[0], 'Państwo');
});
test('punkty: 15 sam, 10 unikat, 5 powtórka, 0 zła litera lub pusto', () => {
  const r = nowa();
  P.odp(r, 'a', ['Polska', 'Poznań', 'pies', 'Paweł', ''], 0); P.odp(r, 'b', ['polska', 'Gdańsk', 'Papuga', 'Piotr', ''], 0); P.odp(r, 'c', ['Peru', 'Płock', 'Pies!', 'Paweł', ''], 0);
  P.zamknij(r);
  assert.deepEqual(r.pkt.a.pkt, [5, 10, 5, 5, 0]); assert.deepEqual(r.pkt.b.pkt, [5, 0, 10, 10, 0]); assert.deepEqual(r.pkt.c.pkt, [10, 10, 5, 5, 0]);
});
test('pełne odpowiedzi skracają czas do 10 s, tylko raz od gracza', () => {
  const r = nowa(); assert.ok(P.odp(r, 'a', ['P', 'P', 'P', 'P', 'P'], 1000)); assert.equal(r.koniecCzasu, 11000); assert.ok(!P.odp(r, 'a', ['x'], 2000)); assert.ok(!P.odp(r, 'z', ['x'], 0));
  assert.ok(!P.gotowa(r)); P.odp(r, 'b', [], 0); P.odp(r, 'c', [], 0); assert.ok(P.gotowa(r));
});
test('odrzucenie przez hosta przelicza punkty i można je cofnąć', () => {
  const r = nowa(); P.odp(r, 'a', ['Polska', '', '', '', ''], 0); P.odp(r, 'b', ['Peru', '', '', '', ''], 0); P.zamknij(r);
  assert.equal(r.pkt.a.razem, 10); P.odrzuc(r, 'b', 0); assert.equal(r.pkt.a.razem, 15); assert.equal(r.pkt.b.razem, 0); P.odrzuc(r, 'b', 0); assert.equal(r.pkt.a.razem, 10);
  assert.ok(!P.odrzuc(r, 'a', 1));
});
test('pełna gra: sumy, miejsca, koniec', () => {
  const r = nowa(2); P.odp(r, 'a', ['Polska'], 0); P.zamknij(r); assert.equal(P.suma(r, 'a'), 15); P.dalej(r, 0); assert.equal(r.faza, 'pisz'); assert.equal(r.kol, 1); r.litera = 'K';
  P.odp(r, 'b', ['Kot', 'Kraków'], 0); P.zamknij(r); P.dalej(r, 0); assert.equal(r.faza, 'koniec'); assert.equal(r.miejsca[0], 'b'); assert.equal(P.suma(r, 'a'), 15); assert.equal(P.suma(r, 'b'), 30);
});
test('polskie znaki: Łódź pasuje do L, Źrebak do Z', () => { const r = nowa(); r.litera = 'L'; P.odp(r, 'a', ['Łotwa'], 0); r.litera = 'Z'; P.odp(r, 'b', ['Źrebak'], 0); assert.equal(P.litera('Łotwa'), 'l'); assert.equal(P.litera('Źrebak'), 'z'); });
