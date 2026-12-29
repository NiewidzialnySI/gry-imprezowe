const test = require('node:test'), assert = require('node:assert'); const R = require('../gry/refleks-logika.js');
const ids = ['a', 'b', 'c', 'd'];
test('sygnał po losowym czasie 2–6 s', () => { const lo = R.nowa(ids, 5, 0, () => 0), hi = R.nowa(ids, 5, 0, () => .999); assert.equal(lo.sygnal, 2000); assert.ok(hi.sygnal < 6000); });
test('falstart przed sygnałem blokuje w rundzie', () => {
  const r = R.nowa(ids, 5, 0, () => 0); assert.ok(R.falstart(r, 'a')); assert.ok(!R.sygnal(r, 1999)); assert.ok(R.sygnal(r, 2000));
  assert.ok(!R.klik(r, 'a', 300, 2400)); assert.equal(r.czasy.a, undefined); assert.ok(!R.falstart(r, 'b')); // po sygnale to już nie falstart
});
test('czas z telefonu jest ograniczony tym, co minęło u hosta; zbyt krótki to oszustwo/falstart', () => {
  const r = R.nowa(ids, 5, 0, () => 0); R.sygnal(r, 2000);
  assert.ok(R.klik(r, 'b', 250, 2300)); assert.equal(r.czasy.b, 250);
  assert.ok(R.klik(r, 'c', 9000, 2600)); assert.equal(r.czasy.c, 600);
  assert.ok(R.klik(r, 'd', 10, 2300)); assert.ok(r.fals.d); assert.ok(!R.klik(r, 'b', 100, 2400));
});
test('ranking, punkty i 5 rund', () => {
  const r = R.nowa(ids, 2, 0, () => 0); R.sygnal(r, 2000); R.falstart; R.klik(r, 'a', 300, 2400); R.klik(r, 'b', 200, 2400); R.klik(r, 'c', 400, 2500); assert.ok(!R.gotowa(r, 2600)); assert.ok(R.gotowa(r, 2000 + R.LIMIT + 1));
  const p = R.podlicz(r); assert.deepEqual(p, { b: 4, a: 3, c: 2 }); assert.equal(r.wygrany, 'b');
  R.nastepna(r, 9000, () => 0); assert.equal(r.kol, 1); assert.equal(r.faza, 'stoj'); R.sygnal(r, 11000); R.klik(r, 'a', 150, 11200); R.podlicz(r); R.nastepna(r, 0); assert.equal(r.faza, 'koniec');
  assert.equal(R.suma(r).a, 3 + 4); assert.equal(R.srednie(r).a, 225);
});
