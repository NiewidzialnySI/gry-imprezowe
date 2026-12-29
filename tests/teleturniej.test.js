const test = require('node:test'), assert = require('node:assert'); const T = require('../gry/teleturniej-logika.js');
const ids = ['a', 'b', 'c', 'd'], mk = n => Array.from({ length: n }, (_, i) => ({ q: 'q' + i, opcje: ['x', 'y', 'z', 'w'], k: 1, w: 'wyj' })), spec = [{ q: 's', opcje: ['a', 'b', 'c', 'd'], k: null }, { q: 's2', opcje: ['a', 'b', 'c', 'd'], k: null }];
const gra = (z = 3, ile = 4) => { const r = T.nowa(ids, z, mk(30), spec, 0); T.pytanie(r, ids, 'wsz', 0); return r; };
test('faza 1: błędna odpowiedź i brak odpowiedzi kosztują życie, najszybszy poprawny wybiera', () => {
  const r = gra(); T.odp(r, 'a', 1, 3000); T.odp(r, 'b', 1, 1000); T.odp(r, 'c', 0, 500); assert.ok(!T.gotowe(r)); T.zamknij(r);
  assert.equal(r.zycia.c, 2); assert.equal(r.zycia.d, 2); assert.equal(r.zycia.a, 3); T.dalej(r, 9); assert.equal(r.faza, 'wybor'); assert.equal(r.chooser, 'b');
});
test('wybór: wskazany odpowiada sam; błąd = strata życia', () => {
  const r = gra(); ['a', 'b', 'c', 'd'].forEach(i => T.odp(r, i, 1, 100)); T.zamknij(r); T.dalej(r, 5); assert.ok(!T.wybor(r, 'c', 'wskaz', 'd', 6)); assert.ok(T.wybor(r, r.chooser, 'wskaz', 'd', 6));
  assert.deepEqual(r.kto, ['d']); T.odp(r, 'd', 0, 7); T.zamknij(r); assert.equal(r.zycia.d, 2);
});
test('wzięcie pytania na siebie: dobrze = ofiara traci, źle = traci sam', () => {
  let r = gra(); ['a', 'b', 'c', 'd'].forEach(i => T.odp(r, i, 1, i === 'a' ? 10 : 99)); T.zamknij(r); T.dalej(r, 5); assert.equal(r.chooser, 'a'); T.wybor(r, 'a', 'wezme', 'b', 6); T.odp(r, 'a', 1, 7); T.zamknij(r); assert.equal(r.zycia.b, 2); assert.equal(r.zycia.a, 3);
  r = gra(); ['a', 'b', 'c', 'd'].forEach(i => T.odp(r, i, 1, i === 'a' ? 10 : 99)); T.zamknij(r); T.dalej(r, 5); T.wybor(r, 'a', 'wezme', 'b', 6); T.odp(r, 'a', 3, 7); T.zamknij(r); assert.equal(r.zycia.a, 2); assert.equal(r.zycia.b, 3);
});
test('odpadanie, pojedynek finałowy z naprzemiennymi pytaniami i wygrany', () => {
  const r = T.nowa(ids, 1, mk(30), spec, 0); T.pytanie(r, ids, 'wsz', 0); T.odp(r, 'a', 1, 1); T.odp(r, 'b', 1, 2); T.zamknij(r); assert.deepEqual(r.odpadl.sort(), ['c', 'd']); assert.deepEqual(T.zywi(r), ['a', 'b']);
  T.dalej(r, 9); assert.equal(r.tryb, 'final'); assert.equal(r.T, 10000); const pierwszy = r.kto[0]; T.odp(r, pierwszy, 1, 9100); T.zamknij(r); T.dalej(r, 9); assert.notEqual(r.kto[0], pierwszy);
  T.odp(r, r.kto[0], 0, 9200); T.zamknij(r); assert.equal(r.faza, 'koniec'); assert.equal(r.miejsca.length, 4); assert.equal(r.miejsca[0], pierwszy);
});
test('wszyscy źli naraz: pytanie anulowane, nikt nie odpada', () => { const r = gra(1); T.zamknij(r); assert.equal(T.zywi(r).length, 4); assert.deepEqual(r.wynik.zdarz, ['anulowane']); });
test('pytanie specjalne: wygrywa większość głosów, remis wymaga hosta, widzowie nie tracą życia', () => {
  const r = gra(); r.licznik = 4; T.zamknij(r); r.zycia.d = 0; r.odpadl.push('d'); T.pytanie(r, ['a', 'b', 'c'], 'wsz', 1); assert.ok(r.special);
  T.odp(r, 'a', 2, 1); T.odp(r, 'b', 2, 2); T.odp(r, 'c', 0, 3); assert.equal(T.specjalne(r), 2); T.zamknij(r); assert.equal(r.zycia.c, 2); assert.equal(r.zycia.a, 3);
});
test('zaliczenie mimo wszystko (host)', () => { const r = gra(); T.odp(r, 'a', 0, 1); T.zamknij(r, ['a']); assert.equal(r.zycia.a, 3); });
test('host cofa stratę życia, także po końcu gry', () => { const r = T.nowa(ids, 1, mk(5), spec, 0); T.pytanie(r, ids, 'wsz', 0); T.odp(r, 'a', 1, 1); T.odp(r, 'b', 1, 1); T.zamknij(r); assert.deepEqual(r.odpadl.sort(), ['c', 'd']); assert.ok(T.cofnij(r, 'c')); assert.equal(r.zycia.c, 1); assert.deepEqual(r.odpadl, ['d']); assert.ok(!T.cofnij(r, 'c')); });
