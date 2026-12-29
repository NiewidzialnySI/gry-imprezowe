const test = require('node:test'), assert = require('node:assert'), Z = require('../js/zegar.js');
// Prawdziwy czas serwera: S (ms). Próbka: nagłówek Date = floor(S/1000)*1000, wysłanie/odebranie w czasie lokalnym = S - offset ± opóźnienie.
const probka = (S, off, rtt = 40) => ({ d: Math.floor(S / 1000) * 1000, wys: S - off - rtt / 2, odb: S - off + rtt / 2 });
test('jedna próbka daje błąd do ±0,5 s, wiele zawęża do kilkudziesięciu ms', () => {
  const off = 7300, S0 = 1.8e12; const jedna = Z.przeciecie([probka(S0 + 123, off)]); assert.ok(Math.abs(jedna.offset - off) <= 520);
  const wiele = Z.przeciecie([0, 137, 290, 420, 611, 790, 912].map(x => probka(S0 + 1000 * (x % 5) + x * 13 + 1000 * Math.floor(x / 5) + x, off)));
  assert.ok(wiele.spojne); assert.ok(wiele.blad < 120, 'błąd ' + wiele.blad); assert.ok(Math.abs(wiele.offset - off) <= wiele.blad + 1);
});
test('zegar laptopa spieszy lub spóźnia się o minuty: korekta ujemna i dodatnia', () => {
  for (const off of [-240000, 95000, 0]) { const pr = Array.from({ length: 7 }, (_, i) => probka(1.8e12 + i * 733 + 211, off)); const w = Z.przeciecie(pr); assert.ok(Math.abs(w.offset - off) < 150, off + ' → ' + w.offset); }
});
test('niespójne próbki (skok zegara) nie wywracają wyniku, tylko dają medianę i flagę', () => {
  const pr = [probka(1.8e12 + 100, 5000), probka(1.8e12 + 900, 5000), probka(1.8e12 + 1700, 90000)]; const w = Z.przeciecie(pr); assert.equal(w.spojne, false); assert.ok(isFinite(w.offset));
  assert.equal(Z.przeciecie([]), null);
});
