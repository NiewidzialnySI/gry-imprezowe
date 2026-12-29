const test = require('node:test'), assert = require('node:assert'), P = require('../gry/podloga-logika.js');
const kat = Array.from({ length: 16 }, (_, i) => 'k' + i), pyt = kat.map(() => [1, 2, 3].map(n => ({ q: 'q', opcje: ['a', 'b', 'c', 'd'], k: n % 4 })));
const mk = (max) => P.nowa([['a1', 'a2', 'a3'], ['b1', 'b2']], kat, pyt, 0, max);
const rusz = (r, cel, dobrze, id) => { const kap = P.kapitan(r, r.na); assert.ok(P.wybierz(r, kap, cel)); const p = P.aktualne(r); P.odp(r, kap, dobrze ? p.k : (p.k + 1) % 4); P.zamknij(r); P.dalej(r, 0); };
test('dobra odpowiedź zajmuje pole, zła przekazuje turę i zostawia pole wolne z nowym pytaniem', () => {
  const r = mk(); rusz(r, 0, true); assert.equal(r.pl[0], 0); assert.equal(r.na, 1); const k0 = P.aktualne(Object.assign({}, r, { cel: 1, faza: 'pyt' })).k; rusz(r, 1, false); assert.equal(r.pl[1], null); assert.equal(r.na, 0); assert.equal(r.u[1], 1);
  assert.ok(!P.wybierz(r, P.kapitan(r, 0), 0), 'zajęte pole'); assert.ok(!P.wybierz(r, 'b1', 2), 'nie ta drużyna');
});
test('kapitan zmienia się, a doradcy: większość decyduje bez kapitana', () => {
  const r = mk(); assert.equal(P.kapitan(r, 0), 'a1'); rusz(r, 0, true); rusz(r, 1, true); assert.equal(P.kapitan(r, 0), 'a2');
  P.wybierz(r, 'a2', 2); P.odp(r, 'a1', 3); P.odp(r, 'a3', 3); assert.equal(P.wybrane(r), 3); assert.ok(!P.odp(r, 'b1', 0)); assert.ok(P.odp(r, 'a2', 0)); assert.equal(P.wybrane(r), 0);
});
test('linia czterech wygrywa, także po przekątnej', () => {
  const r = mk(); r.pl = [0, null, null, null, null, 0, null, null, null, null, 0, null, null, null, null, null]; assert.ok(P.wybierz(r, 'a1', 15)); P.odp(r, 'a1', P.aktualne(r).k); P.zamknij(r); assert.equal(r.wygrany, 0); P.dalej(r, 0); assert.equal(r.faza, 'koniec'); assert.deepEqual(P.punktyKoncowe(r), { a1: 10, a2: 10, a3: 10, b1: 3, b2: 3 });
});
test('limit ruchów: więcej pól wygrywa, równo to remis, zaliczenie przez hosta', () => {
  const r = mk(2); rusz(r, 0, true); rusz(r, 1, false); assert.equal(r.faza, 'koniec'); assert.equal(r.wygrany, 0);
  const q = mk(2); rusz(q, 0, true); P.wybierz(q, 'b1', 5); P.zamknij(q, true); assert.equal(q.pl[5], 1); assert.ok(q.wynik.host); P.dalej(q, 0); assert.equal(q.wygrany, 'remis');
});
test('brak odpowiedzi to błąd, offline kapitan zastępuje kolega', () => {
  const r = mk(); P.wybierz(r, 'a1', 3); P.zamknij(r); assert.ok(!r.wynik.ok); P.dalej(r, 0); const zywy = id => id !== 'b1'; assert.equal(P.kapitan(r, 1, zywy), 'b2');
});
