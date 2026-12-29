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
test('rok na północy i próba', () => {
  assert.equal(O.rok(new Date(2027, 0, 1).getTime()), 2027); assert.ok(O.prawdziwy(new Date(2027, 0, 1).getTime()));
  assert.equal(O.rok(new Date(2026, 11, 30).getTime()), 2027); assert.ok(!O.prawdziwy(new Date(2026, 11, 30).getTime()));
});
test('ogranicznik fajerwerków i scenariusz', () => {
  assert.ok(!O.wolno(1000, 1200)); assert.ok(O.wolno(1000, 1400)); assert.ok(O.wolno(undefined, Date.now()));
  const s = O.scenariusz(0, 3); assert.equal(s.filter(z => z.co === 'ksywka').length, 3); assert.ok(s.every((z, i) => !i || s[i - 1].t <= z.t)); assert.ok(s.every(z => z.t < O.OKNO));
});
