const test = require('node:test'), assert = require('node:assert');
global.TEKST = require('../js/tekst.js'); const P = require('../gry/pixel-logika.js'), O = require('../gry/pixel-obrazy.js');
const gra = () => P.nowa(['a', 'b', 'c', 'd'], [0, 1, 2], 3, 30, 0), AL = ['choinka', 'drzewko'];
test('pełny obraz wyostrza się etapami, punkty maleją z etapem', () => {
  assert.ok(P.ROZ.length >= 12); assert.ok(P.ROZ[0] <= 4); assert.ok(P.ROZ.at(-1) >= 128);
  const e = [0, 4000, 8000, 15000, 29999, 999999].map(t => P.etap(t, 30000));
  assert.deepEqual(e, [...e].sort((x, y) => x - y)); assert.equal(e[0], 0); assert.equal(e.at(-1), P.ROZ.length - 1);
  assert.ok(P.punktyEtap(0) > P.punktyEtap(6)); assert.ok(P.punktyEtap(6) > P.punktyEtap(P.ROZ.length - 1));
  assert.equal(P.punkty(999999, 30000), 100);
});
test('poprawna odpowiedź: wcześniej więcej punktów, pierwszy zapamiętany', () => {
  const r = gra(); P.odp(r, 'a', 'CHOINKA ', AL, 3000); P.odp(r, 'b', 'drzewko', AL, 20000);
  assert.ok(r.wyn.a.pkt > r.wyn.b.pkt); assert.equal(r.pierwszy, 'a');
});
test('zła próba: od razu ocena, bez blokady i bez limitu czasu można zgadywać dalej', () => {
  const r = gra(); assert.equal(P.odp(r, 'c', 'kot', AL, 1000).ocena, 'zle'); assert.equal(r.ost.c, 'zle'); assert.ok(!r.wyn.c);
  assert.equal(P.odp(r, 'c', 'pies', AL, 1100).ocena, 'zle'); // od razu kolejna próba, bez czekania
  assert.ok(!P.koniecCzasu(r, 999999)); // czas nie kończy zgadywania
  assert.equal(P.odp(r, 'c', 'choinka', AL, 999999).ocena, 'ok'); assert.equal(r.wyn.c.pkt, 100);
});
test('host zalicza mimo wszystko', () => {
  const r = gra(); P.odp(r, 'd', 'zielone drzewo', AL, 5000); assert.ok(!r.wyn.d); assert.ok(P.zalicz(r, 'd')); assert.equal(r.wyn.d.t, 5000); assert.ok(!P.zalicz(r, 'd'));
});
test('runda kończy się, gdy wszyscy zgadli lub minie czas; kolejne obrazy; suma', () => {
  const r = gra(); ['a', 'b', 'c', 'd'].forEach(i => P.odp(r, i, 'choinka', AL, 1000)); assert.ok(P.wszyscy(r)); P.zamknij(r); P.nastepny(r, 40000); assert.equal(r.kol, 1); assert.equal(r.faza, 'obraz');
  P.zamknij(r); P.nastepny(r, 0); P.zamknij(r); P.nastepny(r, 0); assert.equal(r.faza, 'koniec'); assert.equal(P.suma(r).a, P.punkty(1000, 30000));
});
test('obrazy mają aliasy i nie powtarzają nazw', () => { assert.ok(O.length >= 40); assert.equal(new Set(O.map(o => o.nazwa)).size, O.length); assert.ok(O.every(o => o.aliasy.length)); });
test('nowe hasła: influencerzy, politycy i śmieszne rzeczy z aliasami', () => {
  for (const n of ['friz', 'wersow', 'nitro', 'donald tusk', 'jarosław kaczyński', 'marihuana', 'żubrówka', 'kebab', 'pierogi'])
    assert.ok(O.some(o => o.nazwa === n), n);
  assert.ok(O.every(o => o.svg.includes('<svg')));
});
test('telefon czyści pole po wysłaniu i pokazuje ocenę od razu', () => {
  const fs = require('node:fs'), src = fs.readFileSync(__dirname + '/../gry/pixel.js', 'utf8');
  assert.ok(src.includes("pole.value = ''; a.szkic = '';"));
  assert.ok(src.includes('Źle — próbuj dalej')); assert.ok(!src.includes('Czekaj'));
});
