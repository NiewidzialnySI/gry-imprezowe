const test = require('node:test'), assert = require('node:assert'), O = require('../js/odliczanie.js');
test('najbliższa północ lokalna', () => {
  const t = new Date(2026, 11, 31, 23, 59, 50).getTime(); assert.equal(O.nastepnaPolnoc(t), new Date(2027, 0, 1).getTime());
  const p = new Date(2027, 0, 1, 0, 0, 0, 0).getTime(); assert.equal(O.nastepnaPolnoc(p), new Date(2027, 0, 2).getTime());
  assert.equal(O.nastepnaPolnoc(new Date(2026, 11, 29, 8).getTime()), new Date(2026, 11, 30).getTime());
});
test('fazy, korekta i tryb testowy', () => {
  const t = Date.now(), o = O.nowe('test', t); assert.equal(o.cel - t, 30000);
  assert.deepEqual([61000, 60000, 10001, 10000, 1, 0, -59999, -60000].map(O.faza), ['licz', 'min', 'min', 'fin', 'fin', 'polnoc', 'polnoc', 'po']);
  o.korekta = -1; assert.equal(O.ms(o, t), 29000); o.korekta = 2; assert.equal(O.ms(o, t), 32000);
  assert.equal(O.widok(o, t).zostalo, 32);
});
test('format licznika i cyfra', () => { assert.equal(O.format(65000), '1:05'); assert.equal(O.format(3725000), '1:02:05'); assert.equal(O.cyfra(9001), 10); assert.equal(O.cyfra(-5), 0); });
test('rok na północy i próba (czas polski, niezależnie od strefy urządzenia)', () => {
  const ny = Date.UTC(2026, 11, 31, 23, 0, 0); assert.equal(O.nowyRokPL(2027), ny); assert.ok(O.prawdziwy(ny)); assert.equal(O.rok(ny), 2027);
  assert.ok(!O.prawdziwy(ny + 1000)); assert.equal(O.rok(Date.UTC(2026, 11, 30)), 2027);
});
test('ogranicznik fajerwerków i scenariusz', () => {
  assert.ok(!O.wolno(1000, 1200)); assert.ok(O.wolno(1000, 1400)); assert.ok(O.wolno(undefined, Date.now()));
  const s = O.scenariusz(0, 3); assert.equal(s.filter(z => z.co === 'ksywka').length, 3); assert.ok(s.every((z, i) => !i || s[i - 1].t <= z.t)); assert.ok(s.every(z => z.t < O.OKNO));
});

test('następny Nowy Rok: przed, w oknie i po', () => {
  const ny = Date.UTC(2026, 11, 31, 23, 0, 0);
  assert.equal(O.nastepnyNowyRok(Date.UTC(2026, 11, 29, 12)), ny); assert.equal(O.nastepnyNowyRok(ny - 1), ny); assert.equal(O.nastepnyNowyRok(ny + 30000), ny);
  assert.equal(O.nastepnyNowyRok(ny + O.OKNO + 130000), O.nowyRokPL(2028)); assert.equal(O.nastepnyNowyRok(Date.UTC(2027, 5, 1)), O.nowyRokPL(2028));
});
test('tryby: sylwester celuje w polską północ, proba trwa 5 minut', () => {
  const t = Date.UTC(2026, 11, 31, 20, 0, 0), s = O.nowe('sylwester', t); assert.equal(s.cel, Date.UTC(2026, 11, 31, 23)); assert.equal(s.dzwiek, true);
  const p = O.nowe('proba', t); assert.ok(p.cel - t > O.START && p.cel - t < O.START + 10000); assert.equal(O.widok(s, t).rok, 2027); assert.equal(O.widok(s, t).nowy, true); assert.equal(O.widok(p, t).nowy, false);
});
test('automatyczny start od 23:55 do końca okna, nie po zamknięciu przez hosta', () => {
  const c = Date.UTC(2026, 11, 31, 23), s = (t, o, w) => O.czyAutoStart(t, o, w);
  assert.equal(s(c - 300001), null); assert.equal(s(c - 300000), c); assert.equal(s(c - 1), c); assert.equal(s(c + 30000), c); assert.equal(s(c + O.OKNO + 105000), c, '00:02:45 jeszcze włącza'); assert.equal(s(c + O.OKNO + 119999), c); assert.equal(s(c + O.OKNO + 120000), null, 'okno startu = okno zamykania');
  assert.equal(s(c - 100000, null, c), null, 'host zamknął'); assert.equal(s(c - 100000, { tryb: 'sylwester' }), null, 'już trwa');
  assert.equal(s(c - 100000, { tryb: 'test' }), c, 'próba ustępuje prawdziwej północy');
  assert.ok(O.czyKoniecAuto({ tryb: 'sylwester', cel: c, korekta: 0 }, c + O.OKNO + 120001)); assert.ok(!O.czyKoniecAuto({ tryb: 'test', cel: c, korekta: 0 }, c + 999999));
});
test('program 5 minut: komunikaty w odpowiednich momentach', () => {
  assert.equal(O.komunikat(300001), null); assert.equal(O.komunikat(300000)[1], 'Za 5 minut Nowy Rok!'); assert.equal(O.komunikat(239999)[1], 'Jeszcze 4 minuty'); assert.equal(O.komunikat(60000)[1], 'Ostatnia minuta'); assert.equal(O.komunikat(5000)[1], '10 sekund!');
  assert.equal(O.postep(300000), 1); assert.equal(O.postep(150000), .5); assert.equal(O.postep(-5), 0); assert.ok(O.PROGRAM.every((x, i, a) => !i || a[i - 1][0] > x[0]));
});
