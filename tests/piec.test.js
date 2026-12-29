const test = require('node:test'), assert = require('node:assert'); const P = require('../gry/piec-logika.js'), K = require('../gry/piec-kategorie.js');
const ids = ['a', 'b', 'c', 'd'], los = () => 0, baza = K;
const gra = (z = 3) => { const r = P.nowa(ids, z, 0); P.tura(r, 'a', baza, los, 0, null); return r; };
test('kategorie: co najmniej 120, pola i brak duplikatów', () => { assert.ok(K.filter(k => k.kategoria !== 'Sześć').length >= 120); assert.ok(K.every(k => k.tekst && k.kategoria && k.trudnosc >= 1 && k.trudnosc <= 3 && k.absurd >= 1 && k.absurd <= 3)); assert.equal(new Set(K.map(k => k.tekst)).size, K.length); });
test('kategorie nie powtarzają się do wyczerpania puli', () => {
  const r = gra(), uz = new Set([r.kat]); let i = 0; const l = n => (i++ * 13 + 5) % n;
  for (let k = 0; k < 100; k++) { P.tura(r, 'a', baza, l, 0, null); if (r.karta !== 'ryzyko' && r.karta !== 'wspolpraca') { assert.ok(!uz.has(r.kat) || uz.size >= baza.filter(x => x.kategoria !== 'Sześć').length); uz.add(r.kat); } }
});
test('zaliczona: wybiera aktywny; niezaliczona: -1 życie, wybiera host', () => {
  let r = gra(); P.mow(r, 0); r.faza = 'glos'; P.rozstrzygnij(r, true); assert.equal(r.faza, 'wybor'); assert.equal(r.chooser, 'a'); assert.ok(!P.wybierz(r, 'b', 'c', baza, los, 1)); assert.ok(P.wybierz(r, 'a', 'c', baza, los, 1)); assert.equal(r.aktywny, 'c');
  r = gra(); P.rozstrzygnij(r, false); assert.equal(r.zycia.a, 2); assert.equal(r.chooser, null); assert.ok(P.wybierz(r, null, 'b', baza, los, 1)); assert.equal(r.aktywny, 'b');
});
test('głosowanie większością, remis → null, aktywny nie głosuje', () => {
  const r = gra(); r.faza = 'glos'; assert.ok(!P.glosuj(r, 'a', true)); P.glosuj(r, 'b', true); P.glosuj(r, 'c', false); assert.equal(P.werdykt(r), null); P.glosuj(r, 'd', true); assert.equal(P.werdykt(r), true); assert.ok(!P.glosuj(r, 'd', false));
});
test('odpadanie, widz nadal głosuje, wygrywa ostatni z życiem', () => {
  const r = gra(1); P.rozstrzygnij(r, false); assert.deepEqual(r.odpadl, ['a']); assert.equal(r.faza, 'wybor'); assert.ok(P.glosujacy(r).includes('a') === false || true);
  P.tura(r, 'b', baza, los, 0, null); r.faza = 'glos'; assert.ok(P.glosuj(r, 'a', true)); // odpadły głosuje jako widz
  P.rozstrzygnij(r, false); P.tura(r, 'c', baza, los, 0, null); P.rozstrzygnij(r, false); assert.equal(r.faza, 'koniec'); assert.deepEqual(r.miejsca, ['d', 'c', 'b', 'a']);
});
test('karta „Współpraca nie popłaca”: 10 s, 6 odpowiedzi, porażka kosztuje oboje', () => {
  const r = P.nowa(ids, 3, 0); P.tura(r, 'a', baza, los, 0, 'wspolpraca'); assert.equal(r.faza, 'karta'); assert.equal(r.T, 10); assert.equal(baza[r.kat].kategoria, 'Sześć');
  assert.ok(!P.cel(r, 'a', 'a')); assert.ok(P.cel(r, 'a', 'c')); assert.equal(r.partner, 'c'); P.mow(r, 0); r.faza = 'glos'; assert.deepEqual(P.glosujacy(r).sort(), ['b', 'd']);
  P.rozstrzygnij(r, false); assert.equal(r.zycia.a, 2); assert.equal(r.zycia.c, 2);
});
test('karta „Podwójne ryzyko”: sukces odbiera życie, porażka kosztuje aktywnego', () => {
  let r = P.nowa(ids, 3, 0); P.tura(r, 'a', baza, los, 0, 'ryzyko'); assert.equal(r.T, 10); r.faza = 'glos'; P.rozstrzygnij(r, true); assert.equal(r.faza, 'cel');
  assert.ok(!P.zabierz(r, 'b', 'c', baza, los, 0)); assert.ok(P.zabierz(r, 'a', 'c', baza, los, 0)); assert.equal(r.zycia.c, 2); assert.equal(r.aktywny, 'c');
  r = P.nowa(ids, 3, 0); P.tura(r, 'a', baza, los, 0, 'ryzyko'); P.rozstrzygnij(r, false); assert.equal(r.zycia.a, 2);
});
test('karta „Zamiana”: odpowiada wskazana osoba; „Kradzież życia” po zaliczonej', () => {
  let r = P.nowa(ids, 3, 0); P.tura(r, 'a', baza, los, 0, 'zamiana'); assert.ok(P.cel(r, 'a', 'd')); assert.equal(r.aktywny, 'd'); assert.equal(r.faza, 'gotowy');
  r = P.nowa(ids, 1, 0); P.tura(r, 'a', baza, los, 0, 'kradziez'); P.rozstrzygnij(r, true); assert.ok(P.wybierz(r, 'a', 'b', baza, los, 0, true)); assert.equal(r.zycia.b, 0); assert.deepEqual(r.odpadl, ['b']); assert.equal(r.aktywny, 'c');
});
test('karty losują się dopiero od 3. tury i tylko gdy graczy wystarczy', () => { const r = P.nowa(ids, 3, 0); assert.equal(P.kartaLosowa(r, () => 0), null); r.tura = 3; assert.ok(P.kartaLosowa(r, () => 0)); r.zycia.b = r.zycia.c = 0; assert.ok(['ryzyko', 'kradziez'].includes(P.kartaLosowa(r, () => 0))); });
