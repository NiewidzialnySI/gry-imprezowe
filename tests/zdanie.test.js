const test = require('node:test'), assert = require('node:assert'); const Z = require('../gry/zdanie-logika.js'), P = require('../gry/zdanie-pytania.js');
const ids = ['a', 'b', 'c', 'd'], los = () => 0;
test('pytania: co najmniej 30', () => assert.ok(P.length >= 30));
test('odpowiedzi w losowej kolejności i zgadywanie bez własnych', () => {
  const r = Z.nowa(ids, ['p'], 0); ids.forEach(i => assert.ok(Z.pisz(r, i, 'tekst ' + i))); assert.ok(Z.wszyscyPisali(r)); assert.ok(!Z.pisz(r, 'a', 'jeszcze'));
  Z.doZgadywania(r, los, 1); assert.equal(r.faza, 'zgaduj'); assert.equal(r.odp.length, 4);
  const iA = r.odp.findIndex(o => o.a === 'a'), iB = r.odp.findIndex(o => o.a === 'b');
  Z.zgaduj(r, 'a', { [iA]: 'b', [iB]: 'b' }); assert.deepEqual(r.tipy.a, { [iB]: 'b' }); // własna odpowiedź pominięta
});
test('punkty za trafione autorstwo, autor ujawniany po głosowaniu', () => {
  const r = Z.nowa(ids, ['p'], 0); ids.forEach(i => Z.pisz(r, i, 't' + i)); Z.doZgadywania(r, los, 0);
  const idx = Object.fromEntries(r.odp.map((o, i) => [o.a, i]));
  Z.zgaduj(r, 'a', { [idx.b]: 'b', [idx.c]: 'd', [idx.d]: 'd' }); Z.zgaduj(r, 'b', { [idx.a]: 'a', [idx.c]: 'c', [idx.d]: 'a' }); Z.zgaduj(r, 'c', {}); assert.ok(!Z.wszyscyZgadli(r)); Z.zgaduj(r, 'd', {}); assert.ok(Z.wszyscyZgadli(r));
  const t = Z.podlicz(r); assert.deepEqual(t, { a: 2, b: 2 }); assert.deepEqual(Z.ktoTrafil(r, idx.a), ['b']); assert.equal(r.zmylone.d, 1);
});
test('za mało odpowiedzi: runda bez zgadywania; koniec po ostatnim pytaniu', () => {
  const r = Z.nowa(ids, ['p', 'q'], 0); Z.pisz(r, 'a', 'x'); Z.pisz(r, 'b', 'y'); Z.doZgadywania(r, los, 0); assert.equal(r.faza, 'wynik');
  Z.nastepna(r, 1); assert.equal(r.kol, 1); assert.equal(r.faza, 'pisz'); Z.nastepna(r, 2); assert.equal(r.faza, 'koniec');
});
