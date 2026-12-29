const test = require('node:test'), assert = require('node:assert'); const Z = require('../gry/zepchnij-logika.js');
const ids = ['a', 'b', 'c', 'd'];
const predkosc = p => Math.hypot(p.vx, p.vy);
// Runda już w fazie gry: start w chwili 0, odliczanie kończy się w START_MS.
function wGrze(gracze = ids, los = () => 0) {
  const r = Z.nowa(gracze, 0, los);
  assert.ok(Z.krok(r, Z.START_MS, 16));
  assert.equal(r.faza, 'gra');
  return r;
}
// Symuluje ms milisekund krokami co 16 ms, opcjonalnie odświeżając wejście gracza co krok.
function symuluj(r, od, ms, wej) {
  let teraz = od;
  for (let t = 0; t < ms; t += 16) {
    teraz += 16;
    if (wej) wej(teraz);
    Z.krok(r, teraz, 16);
  }
  return teraz;
}

test('nowa: max 8 graczy, rozstawienie na okręgu 60, kierunek ku środkowi, zerowe konto', () => {
  const r = Z.nowa(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'], 1000, () => 0.25);
  assert.equal(r.gracze.length, 8);
  assert.equal(r.faza, 'start'); assert.equal(r.kol, 0); assert.equal(r.czas, 0);
  assert.equal(r.doStartu, 1000 + Z.START_MS);
  assert.equal(r.zwyciezca, null); assert.equal(r.remis, false); assert.deepEqual(r.historia, []);
  for (const id of r.gracze) {
    const p = r.postacie[id];
    assert.ok(Math.abs(Math.hypot(p.x, p.y) - 60) < 0.001, id);
    assert.ok(p.x * p.kier.x + p.y * p.kier.y < 0, 'kier ku środkowi: ' + id);
    assert.equal(p.zyje, true); assert.equal(predkosc(p), 0); assert.equal(p.wypadl, null);
    assert.equal(r.wygrane[id], 0); assert.equal(r.pkt[id], 0);
  }
  // Losowy obrót: inny los to inne pozycje, ten sam los to te same pozycje.
  const r2 = Z.nowa(ids, 0, () => 0), r3 = Z.nowa(ids, 0, () => 0), r4 = Z.nowa(ids, 0, () => 0.5);
  assert.deepEqual(r2.postacie, r3.postacie);
  assert.notDeepEqual(r2.postacie.a.x, r4.postacie.a.x);
});

test('faza start: brak ruchu, przejście do gry ze zdarzeniem start', () => {
  const r = Z.nowa(ids, 0, () => 0);
  const przed = { ...r.postacie.a };
  Z.wejscie(r, 'a', 1, 0, 100); // celowanie przed startem jest dozwolone
  assert.ok(!Z.krok(r, 1000, 16));
  assert.equal(r.faza, 'start');
  assert.equal(r.postacie.a.x, przed.x); assert.equal(r.postacie.a.y, przed.y);
  assert.ok(!Z.szarza(r, 'a', 1000)); // szarża dopiero w grze
  assert.ok(Z.krok(r, Z.START_MS, 16));
  assert.equal(r.faza, 'gra'); assert.equal(r.czas, 0);
  assert.deepEqual(r.zdarzenia, [{ typ: 'start' }]);
  assert.equal(r.postacie.a.x, przed.x); // krok przejścia jeszcze nie rusza stworków
});

test('wejscie: przycięcie do długości 1, aktualizacja kier, odrzucenie martwego i nieznanego', () => {
  const r = wGrze();
  assert.ok(Z.wejscie(r, 'a', 3, 4, 4000));
  assert.ok(Math.abs(Math.hypot(r.postacie.a.wej.x, r.postacie.a.wej.y) - 1) < 1e-9);
  assert.ok(Math.abs(r.postacie.a.kier.x - 0.6) < 1e-9 && Math.abs(r.postacie.a.kier.y - 0.8) < 1e-9);
  assert.equal(r.postacie.a.wej.czas, 4000);
  const kier = { ...r.postacie.a.kier };
  assert.ok(Z.wejscie(r, 'a', 0.1, 0, 4100)); // słaby wychył nie zmienia kierunku
  assert.deepEqual(r.postacie.a.kier, kier);
  assert.ok(!Z.wejscie(r, 'nie-ma', 1, 0, 4100));
  r.postacie.b.zyje = false;
  assert.ok(!Z.wejscie(r, 'b', 1, 0, 4100));
  assert.ok(!Z.szarza(r, 'b', 4100));
});

test('ruch i tarcie: drążek na maksa daje 70–90 j/s, po puszczeniu stworek staje w ok. sekundę', () => {
  const r = wGrze(['a', 'b', 'c']);
  Object.assign(r.postacie.a, { x: -60, y: 0, vx: 0, vy: 0 });
  Object.assign(r.postacie.b, { x: 60, y: 60, vx: 0, vy: 0 });
  Object.assign(r.postacie.c, { x: 60, y: -60, vx: 0, vy: 0 });
  let teraz = symuluj(r, Z.START_MS, 2000, t => Z.wejscie(r, 'a', 1, 0, t));
  const vMax = predkosc(r.postacie.a);
  assert.ok(vMax >= 70 && vMax <= 90, 'prędkość graniczna ' + vMax);
  assert.ok(r.postacie.a.x > -60 + 80, 'stworek faktycznie jedzie');
  teraz = symuluj(r, teraz, 1000, t => Z.wejscie(r, 'a', 0, 0, t));
  assert.ok(predkosc(r.postacie.a) < vMax * 0.1, 'po sekundzie prawie stoi: ' + predkosc(r.postacie.a));
});

test('wejście starsze niż 600 ms jest neutralne', () => {
  const swieze = wGrze(['a', 'b', 'c']), stare = wGrze(['a', 'b', 'c']);
  for (const r of [swieze, stare]) {
    Object.assign(r.postacie.a, { x: 0, y: 0, vx: 0, vy: 0 });
    Object.assign(r.postacie.b, { x: -60, y: 60, vx: 0, vy: 0 });
    Object.assign(r.postacie.c, { x: 60, y: 60, vx: 0, vy: 0 });
  }
  Z.wejscie(swieze, 'a', 1, 0, Z.START_MS + 1000);
  Z.wejscie(stare, 'a', 1, 0, Z.START_MS);
  Z.krok(swieze, Z.START_MS + 1000, 16);
  Z.krok(stare, Z.START_MS + 1000, 16); // wejście sprzed 1000 ms: cisza, brak przyspieszenia
  assert.ok(predkosc(swieze.postacie.a) > 3);
  assert.equal(predkosc(stare.postacie.a), 0);
});

test('dt jest przycinane do 50 ms', () => {
  const r = wGrze();
  Z.krok(r, Z.START_MS + 5000, 5000);
  assert.equal(r.czas, 50);
});

test('szarza: impuls, ładowanie, blokada przed naładowaniem, kierunek z kier przy neutralnym drążku', () => {
  const r = wGrze(['a', 'b', 'c']);
  Object.assign(r.postacie.a, { x: 0, y: 0, vx: 0, vy: 0 });
  const t = Z.START_MS + 100;
  Z.wejscie(r, 'a', 0, 1, t);
  assert.equal(Z.ladunek(r, 'a', t), 1);
  assert.ok(Z.szarza(r, 'a', t));
  assert.ok(r.postacie.a.vy > 120 && Math.abs(r.postacie.a.vx) < 0.001);
  assert.equal(r.postacie.a.szarzaDo, t + Z.SZARZA_MS);
  assert.equal(r.postacie.a.gotowaOd, t + Z.LADOWANIE);
  assert.deepEqual(r.zdarzenia.at(-1), { typ: 'szarza', id: 'a' });
  assert.equal(Z.ladunek(r, 'a', t), 0);
  assert.ok(Math.abs(Z.ladunek(r, 'a', t + Z.LADOWANIE / 2) - 0.5) < 0.01);
  assert.ok(!Z.szarza(r, 'a', t + Z.LADOWANIE - 1));
  assert.equal(Z.ladunek(r, 'a', t + Z.LADOWANIE), 1);
  // Druga szarża bez wychyłu drążka idzie w ostatni kierunek (tu: +y po pierwszej szarży).
  Object.assign(r.postacie.a, { vx: 0, vy: 0 });
  Z.wejscie(r, 'a', 0, 0, t + Z.LADOWANIE);
  assert.ok(Z.szarza(r, 'a', t + Z.LADOWANIE));
  assert.ok(r.postacie.a.vy > 120);
  assert.equal(Z.ladunek(r, 'nie-ma', t), 0);
});

test('szarża ze środka nie wyrzuca szarżującego z areny', () => {
  const r = wGrze(['a', 'b', 'c']);
  Object.assign(r.postacie.a, { x: 0, y: 0, vx: 0, vy: 0 });
  Object.assign(r.postacie.b, { x: -60, y: 0, vx: 0, vy: 0 });
  Object.assign(r.postacie.c, { x: 0, y: -60, vx: 0, vy: 0 });
  Z.wejscie(r, 'a', 1, 0, Z.START_MS + 100);
  assert.ok(Z.szarza(r, 'a', Z.START_MS + 100));
  symuluj(r, Z.START_MS + 100, 2000); // bez dalszego sterowania
  assert.ok(r.postacie.a.zyje);
  assert.ok(Math.hypot(r.postacie.a.x, r.postacie.a.y) < Z.ARENA_R);
});

test('zderzenie sprężyste i wyraźnie mocniejsze odepchnięcie przy szarży', () => {
  function zderzenie(szarzuje) {
    const r = wGrze(['a', 'b', 'c']);
    Object.assign(r.postacie.a, { x: -6, y: 0, vx: szarzuje ? 130 : 80, vy: 0, szarzaDo: szarzuje ? Z.START_MS + 1000 : 0 });
    Object.assign(r.postacie.b, { x: 6, y: 0, vx: 0, vy: 0 });
    Object.assign(r.postacie.c, { x: -60, y: -60, vx: 0, vy: 0 });
    Z.krok(r, Z.START_MS + 16, 16);
    return r;
  }
  const zwykle = zderzenie(false), szarza = zderzenie(true);
  assert.ok(zwykle.postacie.b.vx > 60, 'zwykłe zderzenie przekazuje prędkość: ' + zwykle.postacie.b.vx);
  assert.ok(zwykle.postacie.a.vx < 20, 'uderzający zwalnia: ' + zwykle.postacie.a.vx);
  assert.ok(Math.hypot(szarza.postacie.b.x - szarza.postacie.a.x, 0) >= 2 * Z.GRACZ_R - 0.001, 'stworki rozdzielone');
  assert.ok(szarza.postacie.b.vx > zwykle.postacie.b.vx + 80, 'szarża odpycha mocniej: ' + szarza.postacie.b.vx);
  assert.ok(szarza.postacie.a.vx < 30, 'szarżujący zwalnia po trafieniu: ' + szarza.postacie.a.vx);
});

test('trafiony szarżą przy krawędzi wypada, żywi dostają po punkcie', () => {
  const r = wGrze(['a', 'b', 'c']);
  Object.assign(r.postacie.a, { x: 74, y: 0, vx: 130, vy: 0, szarzaDo: Z.START_MS + 1000 });
  Object.assign(r.postacie.b, { x: 86, y: 0, vx: 0, vy: 0 });
  Object.assign(r.postacie.c, { x: -60, y: 0, vx: 0, vy: 0 });
  symuluj(r, Z.START_MS, 1000);
  assert.ok(!r.postacie.b.zyje);
  assert.ok(r.postacie.b.wypadl != null && r.postacie.b.wypadl <= 1000);
  assert.ok(r.zdarzenia.some(z => z.typ === 'wypadl' && z.id === 'b'));
  assert.equal(r.pkt.a, 1); assert.equal(r.pkt.c, 1); assert.equal(r.pkt.b, 0);
  assert.equal(r.faza, 'gra'); // dwóch żywych gra dalej
});

test('promienAreny i ostrzezenie na granicach etapów', () => {
  const promien = [[0, 100], [9999, 100], [10000, 100], [11500, 91], [13000, 82], [19999, 82],
    [21500, 73], [23000, 64], [29500, 56], [31000, 48], [37500, 41], [39000, 34], [120000, 34]];
  for (const [czas, oczekiwany] of promien) assert.ok(Math.abs(Z.promienAreny(czas) - oczekiwany) < 1e-9, czas + ' ms');
  assert.equal(Z.promienAreny(999999), Z.MIN_R);
  assert.ok(!Z.ostrzezenie(7499)); assert.ok(Z.ostrzezenie(7500)); assert.ok(Z.ostrzezenie(9999));
  assert.ok(!Z.ostrzezenie(10000)); assert.ok(!Z.ostrzezenie(11500)); // kurczenie już trwa
  assert.ok(Z.ostrzezenie(17500)); assert.ok(Z.ostrzezenie(25500)); assert.ok(Z.ostrzezenie(35999));
  assert.ok(!Z.ostrzezenie(36000)); assert.ok(!Z.ostrzezenie(60000));
});

test('wypadnięcie i punkty za przeżycie kolejnych graczy', () => {
  const r = wGrze();
  r.postacie.d.x = 105; // poza areną
  assert.ok(Z.krok(r, Z.START_MS + 16, 16));
  assert.ok(!r.postacie.d.zyje); assert.equal(r.postacie.d.wypadl, 16);
  assert.deepEqual([r.pkt.a, r.pkt.b, r.pkt.c, r.pkt.d], [1, 1, 1, 0]);
  assert.equal(r.faza, 'gra');
  r.postacie.c.x = -105;
  Z.krok(r, Z.START_MS + 32, 16);
  assert.deepEqual([r.pkt.a, r.pkt.b, r.pkt.c, r.pkt.d], [2, 2, 1, 0]);
  assert.equal(r.faza, 'gra');
});

test('wygrana rundy: wygrane +1, zwycięzca +3 pkt ponad punkty za przeżycie', () => {
  const r = wGrze(['a', 'b', 'c']);
  r.postacie.b.x = 105;
  Z.krok(r, Z.START_MS + 16, 16);
  r.postacie.c.x = 105;
  assert.ok(Z.krok(r, Z.START_MS + 32, 16));
  assert.equal(r.faza, 'wynik'); assert.equal(r.zwyciezca, 'a'); assert.equal(r.remis, false);
  assert.equal(r.wynikOd, Z.START_MS + 32);
  assert.equal(r.wygrane.a, 1);
  assert.equal(r.pkt.a, 1 + 1 + 3); assert.equal(r.pkt.c, 1); assert.equal(r.pkt.b, 0);
  assert.deepEqual(r.historia, [{ zwyciezca: 'a', remis: false }]);
  assert.deepEqual(r.zdarzenia.at(-1), { typ: 'wynik', zwyciezca: 'a', remis: false });
  assert.ok(!Z.krok(r, Z.START_MS + 48, 16)); // w fazie wynik krok nic nie robi
  assert.equal(r.faza, 'wynik');
});

test('remis przy jednoczesnym wypadnięciu ostatnich graczy', () => {
  const r = wGrze(['a', 'b', 'c']);
  r.postacie.c.x = 105;
  Z.krok(r, Z.START_MS + 16, 16); // a i b dostają po punkcie
  r.postacie.a.x = 105; r.postacie.b.x = -105;
  Z.krok(r, Z.START_MS + 32, 16);
  assert.equal(r.faza, 'wynik'); assert.equal(r.remis, true); assert.equal(r.zwyciezca, null);
  assert.deepEqual([r.wygrane.a, r.wygrane.b, r.wygrane.c], [0, 0, 0]);
  assert.deepEqual([r.pkt.a, r.pkt.b, r.pkt.c], [1, 1, 0]); // nikt nie dostaje punktów za remisową rundę
  assert.deepEqual(r.historia.at(-1), { zwyciezca: null, remis: true });
});

test('gra do CEL wygranych przez nastepna', () => {
  const r = Z.nowa(['a', 'b', 'c'], 0, () => 0);
  assert.equal(Z.nastepna(r, 0, () => 0), null); // poza fazą wynik
  let teraz = 0;
  for (let runda = 1; runda <= Z.CEL; runda++) {
    Z.krok(r, teraz + Z.START_MS, 16);
    r.postacie.b.x = 105; r.postacie.c.x = -105;
    Z.krok(r, teraz + Z.START_MS + 16, 16);
    assert.equal(r.faza, 'wynik'); assert.equal(r.wygrane.a, runda);
    teraz += 10000;
    const wynik = Z.nastepna(r, teraz, () => 0);
    if (runda < Z.CEL) {
      assert.equal(wynik, 'gra');
      assert.equal(r.kol, runda); assert.equal(r.faza, 'start'); assert.equal(r.czas, 0);
      assert.ok(r.gracze.every(id => r.postacie[id].zyje && Math.abs(Math.hypot(r.postacie[id].x, r.postacie[id].y) - 60) < 0.001));
      assert.deepEqual(r.zdarzenia, []);
    } else {
      assert.equal(wynik, 'koniec');
      assert.equal(r.faza, 'koniec');
    }
  }
  assert.equal(r.historia.length, Z.CEL);
  assert.ok(!Z.krok(r, teraz + 1000, 16)); // po końcu krok nic nie robi
  assert.equal(Z.nastepna(r, teraz + 1000, () => 0), null);
});

test('ranking: wygrane, potem punkty, potem kolejność graczy', () => {
  const r = Z.nowa(ids, 0, () => 0);
  r.wygrane = { a: 1, b: 2, c: 1, d: 0 };
  r.pkt = { a: 10, b: 0, c: 12, d: 99 };
  assert.deepEqual(Z.ranking(r), ['b', 'c', 'a', 'd']);
  r.wygrane = { a: 0, b: 0, c: 0, d: 0 }; r.pkt = { a: 5, b: 5, c: 5, d: 5 };
  assert.deepEqual(Z.ranking(r), ids);
});

test('botRuch: przy krawędzi jedzie ku środkowi i nie szarżuje, w środku szarżuje na bliskiego przeciwnika', () => {
  const r = wGrze(['a', 'b', 'c']);
  Object.assign(r.postacie.a, { x: 92, y: 0, vx: 0, vy: 0 });
  Object.assign(r.postacie.b, { x: 0, y: 0, vx: 0, vy: 0 });
  Object.assign(r.postacie.c, { x: -60, y: 0, vx: 0, vy: 0 });
  const przyKrawedzi = Z.botRuch(r, 'a', Z.START_MS + 100);
  assert.ok(przyKrawedzi.x < -0.8 && Math.abs(przyKrawedzi.y) < 0.2);
  assert.equal(przyKrawedzi.szarza, false);
  // Bot bliżej środka niż przeciwnik 30 j dalej na zewnątrz: szarża w jego stronę.
  Object.assign(r.postacie.a, { x: 10, y: 0, vx: 0, vy: 0, gotowaOd: 0 });
  Object.assign(r.postacie.b, { x: 40, y: 0, vx: 0, vy: 0 });
  const atak = Z.botRuch(r, 'a', Z.START_MS + 100);
  assert.equal(atak.szarza, true);
  assert.ok(atak.x > 0.8);
  r.postacie.a.gotowaOd = Z.START_MS + 10000; // szarża jeszcze się ładuje
  assert.equal(Z.botRuch(r, 'a', Z.START_MS + 100).szarza, false);
  r.postacie.a.zyje = false;
  assert.deepEqual(Z.botRuch(r, 'a', Z.START_MS + 100), { x: 0, y: 0, szarza: false });
});

// Deterministyczny generator losowości na potrzeby symulacji.
function generator(ziarno) {
  let s = ziarno >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
// Pełna gra samych botów: drążek i szarża wyłącznie z botRuch, krok co 33 ms.
function graBotow(ilu, ziarno) {
  const gracze = Array.from({ length: ilu }, (_, i) => 'bot' + i);
  const los = generator(ziarno);
  const r = Z.nowa(gracze, 0, los);
  let teraz = 0, kroki = 0;
  while (r.faza !== 'koniec' && kroki < 60000) {
    teraz += 33; kroki++;
    if (r.faza === 'wynik') { Z.nastepna(r, teraz, los); continue; }
    for (const id of gracze) {
      if (!r.postacie[id].zyje) continue;
      const ruch = Z.botRuch(r, id, teraz);
      Z.wejscie(r, id, ruch.x, ruch.y, teraz);
      if (ruch.szarza) Z.szarza(r, id, teraz);
    }
    Z.krok(r, teraz, 33);
    r.zdarzenia = [];
  }
  return { r, kroki };
}

test('symulacja pełnej gry 3 botów kończy się czyjąś trzecią wygraną', () => {
  const { r, kroki } = graBotow(3, 12345);
  assert.equal(r.faza, 'koniec', 'kroki: ' + kroki);
  assert.ok(kroki < 60000);
  assert.equal(Math.max(...Object.values(r.wygrane)), Z.CEL);
  assert.ok(r.historia.length >= Z.CEL);
  // Determinizm: to samo ziarno daje tę samą historię.
  assert.deepEqual(graBotow(3, 12345).r.historia, r.historia);
});

test('symulacja pełnej gry 8 botów kończy się czyjąś trzecią wygraną', () => {
  const { r, kroki } = graBotow(8, 987654);
  assert.equal(r.faza, 'koniec', 'kroki: ' + kroki);
  assert.ok(kroki < 60000);
  assert.equal(Math.max(...Object.values(r.wygrane)), Z.CEL);
  assert.ok(r.historia.length >= Z.CEL);
});

test('domyślnie do 2 wygranych, a przy 6+ graczach arena kurczy się szybciej', () => {
  assert.equal(Z.CEL, 2);
  const a = Z.nowa(['a', 'b', 'c'], 0, () => 0), b = Z.nowa(['a', 'b', 'c', 'd', 'e', 'f'], 0, () => 0);
  for (const r of [a, b]) { Z.krok(r, Z.START_MS, 16); Z.krok(r, Z.START_MS + 16, 1000 / 1000); r.czas = 0; Z.krok(r, Z.START_MS + 100, 0.1); }
  assert.ok(b.czas > a.czas * 1.4);
});

test('cel gry: domyślnie 2 wygrane, host może ustawić 3', () => {
  assert.equal(Z.CEL, 2);
  assert.equal(Z.nowa(['a', 'b', 'c'], 0, () => 0).cel, 2);
  const r = Z.nowa(['a', 'b', 'c'], 0, () => 0, 3);
  assert.equal(r.cel, 3);
  r.faza = 'wynik'; r.wygrane.a = 2;
  assert.equal(Z.nastepna(r, 0, () => 0), 'gra'); // przy celu 3 dwie wygrane to jeszcze nie koniec
});
