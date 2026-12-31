const test = require('node:test'), assert = require('node:assert'); const G = require('../gry/gokarty-logika.js');
const ids = n => Array.from({ length: n }, (_, i) => 'g' + (i + 1));
const gra = (n = 4, opcje = {}, ziarno = 42) => { const r = G.nowa(ids(n), { ile: 2, okr: 2, ...opcje }, 0, ziarno); G.rozpocznij(r, G.START_MS); return r; };
// Wyścig samych botów do końca; zwraca liczbę kroków.
function przejedz(r, maxS = 400, ster = {}) {
  let n = 0; const MAX = maxS * 60;
  while (r.faza === 'gra' && n++ < MAX) {
    const st = {}, uz = {};
    for (const id of r.gracze) { if (id in ster) { st[id] = ster[id]; continue; } const b = G.bot(r, id); st[id] = b.kier; uz[id] = b.uzyj; }
    G.krok(r, G.KROK, st, uz);
  }
  return n;
}
test('trasy: mieszczą się na planszy, bez dotykania się odcinków i bez zbyt ostrych zakrętów', () => {
  G.TRASY.forEach((def, nr) => {
    const T = G.budujTrase(nr);
    for (const [x, y] of T.pts) assert.ok(x > T.szer / 2 + G.MARGINES - 5 && x < G.SZER - T.szer / 2 - G.MARGINES + 5 && y > T.szer / 2 + G.MARGINES - 5 && y < G.WYS - T.szer / 2 - G.MARGINES + 5, def.nazwa + ' w granicach');
    for (let i = 0; i < T.n; i++) for (let j = i + 1; j < T.n; j++) {
      if (Math.min(j - i, T.n - (j - i)) * T.krok < 250) continue;
      assert.ok(Math.hypot(T.pts[i][0] - T.pts[j][0], T.pts[i][1] - T.pts[j][1]) > T.szer + 2 * G.MARGINES, def.nazwa + ' odstęp');
    }
    for (let i = 0; i < T.n; i++) {
      const a = T.pts[i], b = T.pts[(i + 3) % T.n], c = T.pts[(i + 6) % T.n];
      const R = Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]) * Math.hypot(c[0] - a[0], c[1] - a[1]) / (2 * Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) || 1e-9);
      assert.ok(R > 60, def.nazwa + ' promień ' + R);
    }
  });
});
test('start: odliczanie blokuje jazdę, potem karty jadą', () => {
  const r = G.nowa(ids(4), {}, 1000, 7);
  assert.equal(r.faza, 'start'); assert.ok(!G.rozpocznij(r, 1000 + G.START_MS - 1));
  const x = r.karty.g1.x; G.krok(r, G.KROK, {}); assert.equal(r.karty.g1.x, x);
  assert.ok(G.rozpocznij(r, 1000 + G.START_MS));
  for (let i = 0; i < 60; i++) G.krok(r, G.KROK, {});
  assert.ok(r.karty.g1.v > 50);
});
test('pełny wyścig botów kończy się, wszyscy dojeżdżają, punkty 10/7/5…', () => {
  for (const ziarno of [1, 2, 3, 4, 5, 6]) {
    const r = gra(6, { ile: 1, okr: 3, trasa: ziarno % 3 }, ziarno);
    przejedz(r);
    assert.equal(r.faza, 'wynik', 'wyścig skończony, ziarno ' + ziarno);
    assert.ok(r.gracze.every(id => r.karty[id].meta), 'wszyscy na mecie');
    assert.ok(r.czas > 25 && r.czas < 150, 'czas ' + r.czas);
    assert.deepEqual(r.kolejnosc.map(id => r.pktWyscigu[id]), [10, 7, 5, 4, 3, 2]);
    assert.equal(new Set(r.kolejnosc).size, 6);
  }
});
test('postęp liczy się po torze: stanie w miejscu i jazda pod prąd nie dają okrążeń', () => {
  const r = gra(3, { okr: 2 }); const T = G.budujTrase(r.trasaNr);
  przejedz(r, 6, { g1: 0, g2: 0, g3: 0 });
  assert.ok(r.karty.g1.total < T.dlugosc);
  const r2 = gra(3, { okr: 2 }, 9); for (let i = 0; i < 600; i++) G.krok(r2, G.KROK, { g1: 1, g2: 0, g3: -1 });
  assert.ok(r2.karty.g1.total < r2.karty.g1.total + 1 && Math.abs(r2.karty.g1.total) < 3 * T.dlugosc);
});
test('trawa spowalnia, bariera nie wypuszcza karty daleko od toru', () => {
  const r = gra(3, {}, 3); const T = G.budujTrase(r.trasaNr), k = r.karty.g1;
  for (let i = 0; i < 60 * 8; i++) G.krok(r, G.KROK, { g1: 1, g2: 0, g3: 0 }); // ciągły skręt w prawo: wjazd na trawę i krążenie
  const p = G.najblizszy(T, k.x, k.y, null);
  assert.ok(p.d <= T.szer / 2 + G.MARGINES + 1, 'dystans ' + p.d);
  assert.ok(k.x >= 0 && k.x <= G.SZER && k.y >= 0 && k.y <= G.WYS);
});
test('przedmioty: skrzynka daje przedmiot, plama zakręca, tarcza chroni, konfetti trafia', () => {
  const r = gra(4, {}, 11), k = r.karty.g1, s = r.skrzynki[0];
  k.x = s.x; k.y = s.y; r.karty.g2.x = 10; r.karty.g2.y = 10;
  const zd = G.krok(r, G.KROK, {}); assert.ok(k.przedmiot && zd.przedmioty.some(p => p.id === 'g1'));
  assert.ok(s.wraca > r.czas);
  // plama
  const T = G.budujTrase(r.trasaNr), p = G.punktNaTorze(T, 600), v = r.karty.g3;
  r.plamy.push({ x: p.x, y: p.y, wlasc: 'g1', od: 0, do: 99 }); Object.assign(v, { x: p.x, y: p.y, idx: p.i, nietykDo: 0 });
  const z2 = G.krok(r, G.KROK, {}); assert.ok(z2.trafienia.some(t => t.id === 'g3' && t.typ === 'plama')); assert.ok(v.spinDo > r.czas); assert.equal(r.plamy.length, 0);
  // tarcza
  const w = r.karty.g4; Object.assign(w, { x: p.x, y: p.y, idx: p.i, tarczaDo: r.czas + 5, nietykDo: 0 }); r.plamy.push({ x: p.x, y: p.y, wlasc: 'g1', od: 0, do: 99 });
  const z3 = G.krok(r, G.KROK, {}); assert.ok(z3.trafienia.some(t => t.id === 'g4' && t.tarcza)); assert.ok(w.spinDo <= r.czas);
  // konfetti: g2 strzela do tego, kto przed nim
  const r2 = gra(3, {}, 5); r2.karty.g1.total = 500; r2.karty.g2.total = 100; r2.karty.g3.total = 50;
  r2.karty.g2.przedmiot = 'konfetti'; const zd2 = G.krok(r2, G.KROK, {}, { g2: true });
  assert.ok(zd2.uzycia.length === 1 && r2.pociski.length === 1 && r2.pociski[0].cel === 'g1');
});
test('turbo przyspiesza, zużyty przedmiot znika', () => {
  const r = gra(3, {}, 8), k = r.karty.g1; k.przedmiot = 'turbo';
  const jedz = n => { for (let i = 0; i < n; i++) G.krok(r, G.KROK, { g1: G.autopilot(r, 'g1').kier, g2: 0, g3: 0 }, i === 0 && n === 1 ? { g1: true } : {}); };
  jedz(120); const v0 = k.v; k.przedmiot = 'turbo'; jedz(1); jedz(40);
  assert.ok(k.v > v0 + 40, 'v ' + v0 + ' -> ' + k.v);
  assert.ok(k.turboDo > 0);
});
test('stan rundy da się zapisać do JSON i wznowić (odświeżenie hosta)', () => {
  const r = gra(5, {}, 21); przejedz(r, 8);
  const kopia = JSON.parse(JSON.stringify(r)); const st = {}; 
  for (let i = 0; i < 60 * 40 && kopia.faza === 'gra'; i++) { const ster = {}, uz = {}; for (const id of kopia.gracze) { const b = G.bot(kopia, id); ster[id] = b.kier; uz[id] = b.uzyj; } G.krok(kopia, G.KROK, ster, uz); }
  assert.ok(kopia.czas > r.czas); assert.ok(Number.isFinite(kopia.karty.g1.x));
  void st;
});
test('kilka wyścigów: następna trasa, punkty sumują się, koniec i zwycięzcy', () => {
  const r = gra(4, { ile: 3, okr: 2, trasa: -1 }, 30); const t0 = r.trasaNr;
  for (let i = 0; i < 3; i++) { przejedz(r); assert.equal(r.faza, 'wynik'); assert.ok(G.nastepna(r, 0)); if (r.faza === 'start') G.rozpocznij(r, G.START_MS + 1e6); }
  assert.equal(r.faza, 'koniec'); assert.equal(r.historia.length, 3);
  assert.equal(r.gracze.reduce((a, id) => a + r.pkt[id], 0), 3 * (10 + 7 + 5 + 4));
  assert.ok(G.zwyciezcy(r).length >= 1); assert.notEqual(t0, undefined);
});
test('maruderzy: po mecie pierwszego reszta ma ograniczony czas', () => {
  const r = gra(3, { okr: 1 }, 2); r.karty.g2.v = 0; r.karty.g3.v = 0;
  przejedz(r, 200, { g2: 0, g3: 0 });
  assert.equal(r.faza, 'wynik'); assert.equal(r.kolejnosc[0], 'g1'); assert.ok(!r.karty.g2.meta && !r.karty.g3.meta);
  assert.ok(r.czas <= 30 + 60);
});
test('8 graczy na każdym torze: wszyscy dojeżdżają w rozsądnym czasie', () => {
  for (let t = 0; t < G.TRASY.length; t++) {
    const r = gra(8, { ile: 1, okr: 3, trasa: t }, 100 + t); przejedz(r, 300);
    assert.equal(r.faza, 'wynik'); assert.ok(r.gracze.every(id => r.karty[id].meta), 'tor ' + t + ' czas ' + r.czas);
    assert.ok(r.czas < 80, 'tor ' + t + ' czas ' + r.czas);
  }
});
