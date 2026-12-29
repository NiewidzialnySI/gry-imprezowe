const test = require('node:test'), assert = require('node:assert');
global.TEKST = require('../js/tekst.js'); const P = require('../gry/para-logika.js'), Q = require('../gry/para-pytania.js');
const ids = ['a', 'b', 'c', 'd'], pyt = Array.from({ length: 5 }, (_, i) => 'p' + i);
test('są co najmniej 60 pytań', () => assert.ok(new Set(Q).size >= 100));
test('pary zmieniają się co rundę, a przy 4 osobach przez 3 rundy nie powtarzają', () => {
  const r = P.nowa(ids, 3, pyt, 0); const k = [r.pary.map(p => p.slice().sort().join()).sort().join()];
  for (let i = 0; i < 2; i++) { P.zamknij(r); P.dalej(r, 0); k.push(r.pary.map(p => p.slice().sort().join()).sort().join()); }
  assert.equal(new Set(k).size, 3);
});
test('nieparzysta liczba: jeden sędzia, rotacja', () => {
  const r = P.nowa(['a', 'b', 'c', 'd', 'e'], 3, pyt, 0), w = [r.wolny]; assert.equal(r.pary.length, 2);
  for (let i = 0; i < 2; i++) { P.zamknij(r); P.dalej(r, 0); w.push(r.wolny); } assert.equal(new Set(w).size, 3);
});
test('zgodność po normalizacji, punkty, zalicz i cofnij', () => {
  const r = P.nowa(ids, 3, pyt, 0), [[a, b], [c, d]] = r.pary;
  P.odp(r, a, ' Pizza! '); P.odp(r, b, 'PIZZA'); P.odp(r, c, 'kot'); P.odp(r, d, 'pies'); assert.ok(P.gotowa(r)); assert.ok(!P.odp(r, a, 'x'));
  P.zamknij(r); assert.deepEqual(r.wynik.map(w => w.ok), [true, false]); assert.equal(r.suma[a], 100); assert.equal(r.suma[c], 0);
  P.zalicz(r, 1); assert.equal(r.suma[c], 100); P.zalicz(r, 1); assert.equal(r.suma[c], 0);
});
test('brak odpowiedzi nie daje zgodności, spectator nie może odpowiadać, koniec gry', () => {
  const r = P.nowa(ids, 1, pyt, 0); assert.ok(!P.odp(r, 'z', 'x')); P.zamknij(r); assert.ok(r.wynik.every(w => !w.ok)); P.dalej(r, 0); assert.equal(r.faza, 'koniec'); assert.equal(r.miejsca.length, 4);
});
