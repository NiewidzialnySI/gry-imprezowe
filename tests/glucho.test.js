// Uruchom: node --test tests
const test = require('node:test'), assert = require('node:assert'), G = require('../gry/glucho-logika.js'), HASLA = require('../gry/glucho-hasla.js');
const zywi = () => true, im = n => Array.from({ length: n }, (_, i) => 'G' + i);
const gra = n => { const ids = im(n); return G.nowa(ids, ids, ids.map((_, i) => 'hasło ' + i), 'paczka', 0); };
const etap = (r, f) => { for (const id of r.gracze) G.wyslij(r, id, f(r, id), 0); G.zamknijEtap(r, zywi, 0, [], () => 'zapas'); };

test('paczka ma co najmniej 30 haseł', () => assert.ok(HASLA.length >= 30));
for (const n of [4, 5, 6]) test(`rotacja dla ${n} graczy`, () => {
  const r = gra(n), P = r.uklad.length;
  assert.equal(P, n === 6 ? 6 : 5);
  for (let k = 1; k <= P; k++) {
    const rz = G.rodzaj(r), ocz = r.gracze.map((id, i) => [id, G.lancuch(n, i, k)]);
    // w każdym etapie każdy łańcuch ma dokładnie jednego wykonawcę
    assert.deepEqual(ocz.map(x => x[1]).sort(), r.gracze.map((_, i) => i));
    for (const id of r.gracze) { const w = G.widokEtapu(r, id), c = G.lancuch(n, r.gracze.indexOf(id), k); assert.equal(w.rodzaj, rz); assert.deepEqual(rz === 'r' ? w.tekst : w.rys, r.lancuchy[c].etapy[k - 1].d); }
    etap(r, (r, id) => rz === 'r' ? [[0, 5, 5, 50, 50]] : 'tekst ' + id + k);
  }
  assert.equal(r.faza, 'pokaz');
  // w jednym łańcuchu nikt nie powtarza się, poza dodatkowym etapem przy 4 osobach
  r.lancuchy.forEach(l => { const a = l.etapy.slice(1).map(e => e.a); assert.equal(l.etapy.length, P + 1); if (n >= 5) assert.equal(new Set(a).size, P); else assert.equal(new Set(a).size, 4); });
  if (n === 6) r.lancuchy.forEach(l => assert.equal(new Set(l.etapy.slice(1).map(e => e.a)).size, 6)); // cała ekipa
});
test('widok nie zawiera historii, tylko poprzedni etap', () => {
  const r = gra(5); etap(r, () => [[0, 1, 1, 9, 9]]); etap(r, (r, id) => 'podpis ' + id);
  const w = G.widokEtapu(r, r.gracze[0]); assert.deepEqual(Object.keys(w).sort(), ['ile', 'rodzaj', 'tekst', 'z']);
  assert.ok(!JSON.stringify(w).includes('hasło'));
});
test('brak odpowiedzi, pominięcie i rozłączenie nie wieszają gry', () => {
  const r = gra(4); G.wyslij(r, 'G0', [[1, 1, 1, 5, 5]], 0); G.pomin(r, 'G1');
  const zyw = id => id === 'G0' || id === 'G1';
  assert.ok(!G.gotowe(r, zyw, 1000));            // G2, G3 jeszcze dostają czas
  assert.ok(G.gotowe(r, zyw, G.OFFLINE + 1));    // po zwłoce rozłączeni nie blokują
  assert.ok(G.doKonca(r, r.koniecCzasu + G.ZWLOKA));
  G.zamknijEtap(r, zyw, 0, [], () => 'z');
  assert.equal(r.lancuchy.filter(l => l.etapy[1].puste).length, 3);
  assert.deepEqual(r.pominieci.sort(), ['G2', 'G3']);
});
test('rysunek: uproszczenie, limity i czyszczenie wejścia', () => {
  const dluga = Array.from({ length: 4000 }, (_, i) => [i % 1000, Math.round(500 + 400 * Math.sin(i / 20))]);
  const k = G.kodujRys([[0, ...dluga.flat()]]); assert.ok(k[0].length / 2 <= 1500);
  assert.deepEqual(G.czystyRys([[9, 1, 1, 2, 2], [0, 5, 5], 'x', [2, 5000, -4, 7, 7]]), [[0, 5, 5], [2, 1000, 0, 7, 7]]);
  assert.equal(G.czystyRys(Array.from({ length: 300 }, () => [0, 1, 1, 2, 2])).length, 120);
});
test('głosowanie: nie na własny łańcuch, wyniki z remisem', () => {
  const r = gra(4); r.faza = 'glos';
  assert.ok(!G.glosuj(r, 'G0', [0, 1, 2]) === false); // wejdą 1 i 2, własny 0 odrzucony
  assert.deepEqual(r.glosy.G0, [null, 1, 2]);
  G.glosuj(r, 'G1', [0, 0, 3]); G.glosuj(r, 'G2', [3, 0, 3]);
  const w = G.wyniki(r); assert.deepEqual(w[0].top, [0, 3]); assert.deepEqual(w[1].top, [0]);
});

test('etap rysowania: 45 s przy 6 graczach, 60 s przy mniejszej ekipie', () => {
  assert.equal(gra(6).koniecCzasu, 45000);
  assert.equal(gra(5).koniecCzasu, 60000);
});
