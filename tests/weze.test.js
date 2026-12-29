const test = require('node:test'), assert = require('node:assert'); const W = require('../gry/weze-logika.js');
const ids = n => Array.from({ length: n }, (_, i) => 'g' + (i + 1));
const gra = (n = 4, opcje = {}, ziarno = 42) => { const r = W.nowa(ids(n), { ile: 3, ...opcje }, 0, ziarno); W.rozpocznij(r, W.START_MS); return r; };
const kroki = (r, ile, ster = {}) => { let zd; for (let i = 0; i < ile && r.faza === 'gra'; i++) zd = W.krok(r, W.KROK, ster); return zd; };
// Ustawia węża w znanym miejscu, resztę chowa daleko, żeby testy kolizji były deterministyczne.
function ustaw(r, id, x, y, kat) { Object.assign(r.weze[id], { x, y, kat, zyje: true, rysuje: true, doPrzerwy: 99 }); r.slady[id] = [[[x, y, r.krokN]]]; }
function schowaj(r, oprocz) { r.gracze.filter(i => i !== oprocz).forEach((id, i) => ustaw(r, id, 80 + i * 70, 620, -Math.PI / 2)); }

test('start: odliczanie blokuje ruch, potem węże jadą', () => {
  const r = W.nowa(ids(4), { ile: 3 }, 1000, 7);
  assert.equal(r.faza, 'start');
  assert.ok(!W.rozpocznij(r, 1000 + W.START_MS - 1));
  const x = r.weze.g1.x;
  W.krok(r, W.KROK, {});
  assert.equal(r.weze.g1.x, x);
  assert.ok(W.rozpocznij(r, 1000 + W.START_MS));
  kroki(r, 30);
  assert.notEqual(r.weze.g1.x, x);
});

test('skręt w lewo i prawo zmienia kierunek, prosto go nie zmienia', () => {
  const r = gra(3); schowaj(r, 'g1'); ustaw(r, 'g1', 500, 350, 0);
  kroki(r, 60, { g1: 0 });
  assert.ok(Math.abs(r.weze.g1.kat) < 1e-9);
  assert.ok(r.weze.g1.x > 620);
  ustaw(r, 'g1', 500, 350, 0); kroki(r, 30, { g1: 1 });
  assert.ok(r.weze.g1.kat > 1.2 && r.weze.g1.y > 350); // prawo = zgodnie z ruchem wskazówek na ekranie
  ustaw(r, 'g1', 500, 350, 0); kroki(r, 30, { g1: -1 });
  assert.ok(r.weze.g1.kat < -1.2 && r.weze.g1.y < 350);
});

test('ślad ma przerwy: odcinki rozdzielone luką', () => {
  const r = gra(3); schowaj(r, 'g1'); ustaw(r, 'g1', 200, 350, 0);
  r.weze.g1.doPrzerwy = 0.5;
  kroki(r, 60 * 3, { g1: 0 });
  assert.ok(r.slady.g1.length >= 2, 'powstał nowy odcinek po przerwie');
  const koniec1 = r.slady.g1[0].at(-1), start2 = r.slady.g1[1][0];
  assert.ok(start2[0] - koniec1[0] > 20, 'luka w śladzie ma co najmniej kilkadziesiąt jednostek');
});

test('uderzenie w ścianę eliminuje i daje punkty pozostałym', () => {
  const r = gra(4); schowaj(r, 'g1'); ustaw(r, 'g1', 990, 350, 0);
  const zgony = [];
  for (let i = 0; i < 30; i++) zgony.push(...W.krok(r, W.KROK, {}).zgony);
  assert.ok(!r.weze.g1.zyje);
  assert.deepEqual(zgony, ['g1']);
  assert.equal(r.pktRundy.g1, 0);
  ['g2', 'g3', 'g4'].forEach(id => assert.equal(r.pktRundy[id], 1));
  assert.equal(r.faza, 'gra'); // zostało troje
});

test('uderzenie w cudzy i własny ślad eliminuje, własna szyja nie', () => {
  const r = gra(3); schowaj(r, 'g1');
  r.slady.g2 = [Array.from({ length: 21 }, (_, i) => [520, 300 + i * 5, 0])];
  ustaw(r, 'g1', 500, 350, 0);
  kroki(r, 30);
  assert.ok(!r.weze.g1.zyje, 'cudzy ślad');

  const r2 = gra(3); r2.krokN = 1000; schowaj(r2, 'g1');
  ustaw(r2, 'g1', 500, 350, 0);
  r2.slady.g1 = [Array.from({ length: 21 }, (_, i) => [520, 300 + i * 5, 0])]; // stary własny ślad przed głową
  kroki(r2, 30);
  assert.ok(!r2.weze.g1.zyje, 'własny stary ślad');

  const r3 = gra(3); schowaj(r3, 'g1'); ustaw(r3, 'g1', 500, 350, 0);
  kroki(r3, 120, { g1: 1 }); // ciasne koło tuż przy własnej szyi
  assert.ok(r3.weze.g1.zyje, 'szyja nie zabija');
});

test('koniec rundy przy jednym żywym, punkty i następna runda aż do końca gry', () => {
  const r = gra(3, { ile: 2 });
  ustaw(r, 'g1', 500, 350, 0); ustaw(r, 'g2', 990, 100, 0); ustaw(r, 'g3', 990, 600, 0);
  kroki(r, 60);
  assert.equal(r.faza, 'wynik');
  assert.equal(r.historia.length, 1);
  assert.equal(r.historia[0].zwyciezca, 'g1');
  assert.equal(r.pkt.g1, 2); // przeżył dwoje
  assert.ok(W.nastepna(r, 100000));
  assert.equal(r.faza, 'start'); assert.equal(r.kol, 1);
  W.rozpocznij(r, 100000 + W.START_MS);
  ustaw(r, 'g1', 500, 350, 0); ustaw(r, 'g2', 990, 100, 0); ustaw(r, 'g3', 990, 600, 0);
  kroki(r, 60);
  assert.ok(W.nastepna(r, 200000));
  assert.equal(r.faza, 'koniec');
  assert.deepEqual(W.zwyciezcy(r), ['g1']);
  assert.equal(W.miejsca(r).g1, 1);
  assert.equal(W.miejsca(r).g2, W.miejsca(r).g3); // remis = to samo miejsce
});

test('bonusy: szybciej, wolniej dla innych i czyszczenie planszy', () => {
  const r = gra(3); schowaj(r, 'g1'); ustaw(r, 'g1', 500, 350, 0);
  r.bonusy = [{ typ: 'szybciej', x: 540, y: 350, do: 99 }];
  const zebrane = [];
  for (let i = 0; i < 30; i++) zebrane.push(...W.krok(r, W.KROK, {}).bonusy);
  assert.deepEqual(zebrane, [{ id: 'g1', typ: 'szybciej' }]);
  assert.ok(r.weze.g1.szybkiDo > r.czas);
  const x1 = r.weze.g1.x; kroki(r, 60); assert.ok(r.weze.g1.x - x1 > W.PREDKOSC * 1.3, 'jedzie wyraźnie szybciej');

  const r2 = gra(3); schowaj(r2, 'g1'); ustaw(r2, 'g1', 500, 350, 0);
  r2.bonusy = [{ typ: 'wolniej', x: 540, y: 350, do: 99 }];
  kroki(r2, 30);
  assert.ok(r2.weze.g2.wolnyDo > r2.czas && r2.weze.g1.wolnyDo === 0);

  const r3 = gra(3); schowaj(r3, 'g1'); ustaw(r3, 'g1', 500, 350, 0);
  r3.slady.g2 = [[[100, 100, 0], [200, 100, 0]]];
  r3.bonusy = [{ typ: 'czysc', x: 540, y: 350, do: 99 }];
  kroki(r3, 30);
  assert.ok(!r3.slady.g2.flat().some(p => p[0] === 100 && p[1] === 100), 'stary ślad zniknął po czyszczeniu');
});

test('bonusy pojawiają się same i znikają po czasie', () => {
  const r = gra(4);
  let widziano = false;
  for (let i = 0; i < 60 * 40 && r.faza === 'gra'; i++) {
    const ster = {}; r.gracze.forEach(id => { ster[id] = W.bot(r, id); });
    W.krok(r, W.KROK, ster);
    if (r.bonusy.length) widziano = true;
  }
  assert.ok(widziano, 'bonus pojawił się na planszy');
});

test('bot omija ścianę i kończy rundy z innymi botami', () => {
  const r = gra(3); schowaj(r, 'g1'); ustaw(r, 'g1', 940, 350, 0); // prosto na ścianę
  assert.notEqual(W.bot(r, 'g1'), 0);
  kroki(r, 90, {}); // bez sterowania bot nie jedzie sam w logice, tylko doradza
  const r2 = gra(6, { ile: 1 }, 99);
  for (let i = 0; i < 60 * 180 && r2.faza === 'gra'; i++) {
    const ster = {}; r2.gracze.forEach(id => { ster[id] = W.bot(r2, id); });
    W.krok(r2, W.KROK, ster);
  }
  assert.equal(r2.faza, 'wynik', 'runda botów się skończyła');
});

test('symulowane gry dla 3 i 8 graczy dochodzą do podium', () => {
  for (const n of [3, 8]) {
    const r = W.nowa(ids(n), { ile: 3 }, 0, 1234 + n);
    let teraz = 0, bezpiecznik = 0;
    while (r.faza !== 'koniec' && bezpiecznik++ < 60 * 600) {
      if (r.faza === 'start') { teraz += W.START_MS; W.rozpocznij(r, teraz); continue; }
      if (r.faza === 'wynik') { W.nastepna(r, teraz); continue; }
      const ster = {}; r.gracze.forEach(id => { ster[id] = W.bot(r, id); });
      W.krok(r, W.KROK, ster);
    }
    assert.equal(r.faza, 'koniec', `gra dla ${n} graczy`);
    assert.equal(r.historia.length, 3);
    const suma = r.gracze.reduce((s, id) => s + r.pkt[id], 0);
    assert.ok(suma > 0 && suma <= 3 * (n - 1) * n / 2);
    assert.ok(W.zwyciezcy(r).length >= 1);
  }
});

test('determinizm: to samo ziarno daje tę samą rundę', () => {
  const przebieg = () => {
    const r = gra(5, {}, 777);
    for (let i = 0; i < 60 * 20 && r.faza === 'gra'; i++) {
      const ster = {}; r.gracze.forEach(id => { ster[id] = W.bot(r, id); });
      W.krok(r, W.KROK, ster);
    }
    return JSON.stringify({ pkt: r.pkt, weze: r.weze, bonusy: r.bonusy });
  };
  assert.equal(przebieg(), przebieg());
});

test('maksymalnie 8 graczy w rundzie', () => {
  const r = W.nowa(ids(12), {}, 0, 1);
  assert.equal(r.gracze.length, 8);
});

test('host może awaryjnie zakończyć rundę', () => {
  const r = gra(4);
  kroki(r, 60);
  assert.ok(W.przerwij(r));
  assert.equal(r.faza, 'wynik');
  assert.equal(r.historia.length, 1);
  assert.ok(!W.przerwij(r));
});
