const test = require('node:test'), assert = require('node:assert'); const Q = require('../gry/quiz-logika.js'), { PYTANIA, PACZKI } = require('../gry/pytania.js');
const los = () => 0, ids = ['a', 'b', 'c', 'd'];
test('baza: każda paczka ma pytania, poprawna odpowiedź nie powtarza się wśród błędnych', () => {
  for (const p of PACZKI) assert.ok(PYTANIA.filter(x => x.p === p).length >= 10, p);
  for (const x of PYTANIA.filter(x => !x.ekipa)) { assert.equal(x.zle.length, 3); assert.ok(!x.zle.includes(x.ok), x.q); assert.equal(new Set([x.ok, ...x.zle]).size, 4, x.q); }
});
test('przygotowanie: opcje wymieszane, k wskazuje poprawną', () => { for (let s = 0; s < 20; s++) { let i = 0; const l = n => (i++ * 7 + s) % n, x = PYTANIA[3], p = Q.przygotuj(x, l); assert.equal(p.opcje[p.k], x.ok); assert.equal(p.opcje.length, 4); } });
test('pytania o ekipę: opcje to imiona, k wybiera host', () => { const p = Q.przygotuj(PYTANIA.find(x => x.ekipa), los, ['A', 'B', 'C', 'D', 'E']); assert.equal(p.k, null); assert.equal(p.opcje.length, 4); });
test('losowanie bez powtórzeń do wyczerpania puli', () => {
  const u = [], a = Q.losuj(PYTANIA, ['Sylwester'], 6, u, los), b = Q.losuj(PYTANIA, ['Sylwester'], 5, u, los); assert.equal(new Set([...a, ...b]).size, 11);
  const c = Q.losuj(PYTANIA, ['Sylwester'], 6, u, los); assert.equal(c.length, 6); // pula wyczerpana, zaczyna od nowa
});
test('punkty zależą od szybkości, seria daje bonus', () => {
  assert.equal(Q.punkty(0, 20000, 1), 1000); assert.equal(Q.punkty(20000, 20000, 1), 500); assert.ok(Q.punkty(5000, 20000, 1) > Q.punkty(15000, 20000, 1));
  assert.equal(Q.punkty(0, 20000, 3), 1200); assert.equal(Q.punkty(0, 20000, 20), 1500);
});
test('runda: poprawne, błędne, brak odpowiedzi, ranking i zmiana pozycji', () => {
  const pyt = [{ q: 'a', opcje: ['x', 'y', 'z', 'w'], k: 1 }, { q: 'b', opcje: ['x', 'y', 'z', 'w'], k: 2 }], r = Q.nowa(ids, pyt, 20000, 0);
  Q.odp(r, 'a', 1, 2000); Q.odp(r, 'b', 0, 1000); Q.odp(r, 'c', 1, 10000); assert.ok(!Q.odp(r, 'a', 2, 3000)); assert.ok(!Q.wszyscy(r)); Q.zamknij(r);
  assert.equal(r.wyn.a.ok, true); assert.ok(r.wyn.a.pkt > r.wyn.c.pkt); assert.equal(r.wyn.b.pkt, 0); assert.equal(r.wyn.d.i, null); assert.deepEqual(Q.ranking(r).slice(0, 2), ['a', 'c']);
  Q.nastepne(r, 50000); Q.odp(r, 'c', 2, 51000); Q.odp(r, 'b', 2, 50500); Q.zamknij(r); assert.equal(r.seria.a, 0); assert.equal(r.seria.c, 2); assert.equal(Q.zmiana(r, 'b'), 3 - 3 + (r.poprz.indexOf('b') - Q.ranking(r).indexOf('b')));
  Q.nastepne(r, 0); assert.equal(r.faza, 'koniec');
});
test('import CSV: średniki, cudzysłowy, nagłówek, wyjaśnienie, paczka', () => {
  const { pytania, bledy } = Q.importuj('pytanie;poprawna;zla1;zla2;zla3;wyjasnienie;paczka\n"Stolica Polski?";Warszawa;Kraków;Gdańsk;Łódź;"Tak, ""Warszawa""";Geografia\nZa mało;tylko');
  assert.equal(pytania.length, 1); assert.equal(pytania[0].ok, 'Warszawa'); assert.equal(pytania[0].w, 'Tak, "Warszawa"'); assert.equal(pytania[0].p, 'Geografia'); assert.equal(bledy.length, 1);
});
test('import JSON: obiekty i tablice, mało błędnych odpowiedzi uzupełnia', () => {
  const j = Q.importuj('[{"q":"2+2?","ok":"4","zle":["3","5","6"],"w":"proste"},["Kolor nieba?","niebieski","zielony","czerwony","żółty"],{"q":"x"}]');
  assert.equal(j.pytania.length, 2); assert.equal(j.pytania[1].zle.length, 3); assert.equal(j.bledy.length, 1); assert.equal(Q.importuj('{zepsute').bledy[0], 'niepoprawny JSON');
});
test('baza: pytania z bazy, sekcje zgodne z JSON-em i wygenerowany plik aktualny', () => {
  const fs = require('fs'), j = JSON.parse(fs.readFileSync(__dirname + '/../dane/baza-pytan.json', 'utf8')), B = require('../dane/baza-pytan.js');
  assert.deepEqual(B, j); assert.equal(PYTANIA.filter(x => x.id).length, j.quiz.length); assert.ok(PYTANIA.filter(x => x.id).every(x => x.sek > 0));
  assert.equal(require('../gry/blef-fakty.js').length, j.blef.length); assert.equal(require('../gry/para-pytania.js').filter(x => j.zgodnoscPar.some(z => z.prompt === x)).length, j.zgodnoscPar.length);
});
test('losowanie: mieszanka 40/40/20 i filtr trudności', () => {
  const l = n => Math.floor(Math.random() * n), u = [], w = Q.losuj(PYTANIA, ['Sylwester', 'Ciekawostki', 'Influencerzy', 'Polskie memy'], 10, u, l, true), t = d => w.filter(i => PYTANIA[i].t === d).length;
  assert.deepEqual([t(1), t(2), t(3)], [4, 4, 2]); const tr = Q.losuj(PYTANIA, ['Sylwester', 'Ciekawostki'], 5, [], l, true, 3); assert.ok(tr.length === 5 && tr.every(i => PYTANIA[i].t === 3));
});
test('czas pytania z bazy, a host może nadpisać', () => {
  const p = [{ opcje: ['a', 'b', 'c', 'd'], k: 0, sek: 20 }, { opcje: ['a', 'b', 'c', 'd'], k: 0, sek: 30 }]; let r = Q.nowa(['a'], p, 0, 0); assert.equal(r.T, 20000); Q.zamknij(r); Q.nastepne(r, 0); assert.equal(r.T, 30000);
  r = Q.nowa(['a'], p, 12000, 0); Q.zamknij(r); Q.nastepne(r, 0); assert.equal(r.T, 12000);
});
test('import: CSV w układzie Kahoota i JSON w formacie sekcji quiz', () => {
  const k = Q.importuj('Question,Answer 1,Answer 2,Answer 3,Answer 4,Time limit,Correct answer(s)\nStolica Polski?,Kraków,Warszawa,Gdańsk,Łódź,20,2\nBez poprawnej?,a,b,c,d,20,');
  assert.equal(k.pytania.length, 1); assert.equal(k.pytania[0].ok, 'Warszawa'); assert.equal(k.pytania[0].zle.length, 3); assert.equal(k.pytania[0].sek, 20); assert.equal(k.bledy.length, 1);
  const j = Q.importuj(JSON.stringify([{ question: 'Q?', answers: ['1', '2', '3', '4'], correctIndex: 3, category: 'Moje', explanation: 'bo tak', timeSec: 25 }]));
  assert.equal(j.pytania[0].ok, '4'); assert.equal(j.pytania[0].p, 'Moje'); assert.equal(j.pytania[0].sek, 25);
});
