const test = require('node:test'), assert = require('node:assert');
const K = require('../gry/kolory-logika.js');
const ids = ['a', 'b', 'c', 'd'];
const nowa = (n = 4, opcje = {}) => K.nowa(ids.slice(0, n).concat(n > 4 ? ['e', 'f', 'g', 'h'].slice(0, n - 4) : []), 0, { ziarno: 42, ...opcje });
// Przestaw gracza na środek wolnego kafala o danym kolorze (dobry albo zły), każdego na inny,
// żeby zderzenia nie wypychały ich z kafli.
function postaw(r, id, dobry) {
  const zajete = new Set(r.gracze.filter(g => g !== id).map(g => K.kafelPod(r, r.stan[g].x, r.stan[g].y)));
  const i = r.kafle.findIndex((h, j) => (dobry ? h === r.cel.hex : h !== r.cel.hex) && !zajete.has(j));
  r.stan[id].x = i % r.kolumny + 0.5; r.stan[id].y = Math.floor(i / r.kolumny) + 0.5;
  r.stan[id].vx = r.stan[id].vy = 0;
}
// Przewiń falę do końca i animację spadania małymi krokami.
function falaDoKonca(r, teraz) {
  let zdarzenia = [];
  const koniec = r.koniecFali + K.SPAD_MS + 100;
  for (let t = teraz; t <= koniec; t += 50) zdarzenia = zdarzenia.concat(K.krok(r, 50, t));
  return zdarzenia;
}

test('poziomy trudności: czas 5 s → 1,5 s, mniej dobrych kafli, nazwa znika', () => {
  assert.equal(K.czasFali(0), 5000); assert.equal(K.czasFali(7), 1500); assert.equal(K.czasFali(9), 1500);
  assert.ok(K.udzialDobrych(0) > K.udzialDobrych(5)); assert.ok(K.udzialDobrych(9) >= 0.12);
  assert.ok(K.nazwaWidoczna(3)); assert.ok(!K.nazwaWidoczna(4));
  const r = nowa(); assert.equal(r.czasMs, 5000); assert.ok(r.cel.pokazNazwe);
  r.fala = 8; K.nowaFala(r, 0); assert.equal(r.poziom, 8); assert.equal(r.czasMs, 1500); assert.ok(!r.cel.pokazNazwe);
});

test('kafle: są dobre i złe, tasowanie zmienia układ, wysoki poziom ma bliskie odcienie', () => {
  const r = nowa();
  const dobre = r.kafle.filter(h => h === r.cel.hex).length;
  assert.ok(dobre >= 3 && dobre < r.kafle.length);
  const uklad = [...r.kafle];
  let zmieniony = false;
  for (let i = 0; i < 5 && !zmieniony; i++) { K.nowaFala(r, 0); zmieniony = r.kafle.some((h, j) => h !== uklad[j]); }
  assert.ok(zmieniony);
  r.fala = 9; K.nowaFala(r, 0);
  const zle = [...new Set(r.kafle.filter(h => h !== r.cel.hex))];
  assert.ok(zle.length >= 2);
  // Podróbki na poziomie 9 różnią się od celu tylko lekko (przesunięcie jasności o kilka procent).
  for (const h of zle) assert.notEqual(h, r.cel.hex);
  assert.notEqual(K.przesun('#e8352b', 0.05), '#e8352b');
  assert.equal(K.przesun('#e8352b', 0), '#e8352b');
});

test('ruch drążkiem, tarcie i ściany planszy', () => {
  const r = nowa(); const s = r.stan.a; s.x = 1; s.y = 1;
  K.wejscie(r, 'a', 1, 0, 0);
  for (let t = 0; t < 1000; t += 16) { K.wejscie(r, 'a', 1, 0, t); K.krok(r, 16, t); }
  assert.ok(s.x > 2, 'stworek jedzie w prawo: ' + s.x);
  assert.ok(s.x <= r.kolumny - K.PROMIEN + 0.001, 'nie wychodzi poza planszę');
  const v1 = Math.hypot(s.vx, s.vy);
  for (let t = 1000; t < 3000; t += 16) K.krok(r, 16, t); // brak odświeżenia drążka = neutralny + tarcie
  assert.ok(Math.hypot(s.vx, s.vy) < v1 * 0.2, 'tarcie zatrzymuje stworka');
});

test('zderzenie stworków rozsuwa je i odbija', () => {
  const r = nowa(); const a = r.stan.a, b = r.stan.b;
  a.x = 2; a.y = 2; a.vx = 2; a.vy = 0; b.x = 2.5; b.y = 2; b.vx = 0; b.vy = 0; r.stan.c.x = 0.4; r.stan.c.y = 0.4; r.stan.d.x = 5.6; r.stan.d.y = 3.6;
  K.krok(r, 16, 0);
  assert.ok(Math.hypot(b.x - a.x, b.y - a.y) >= K.PROMIEN * 2 - 0.01, 'stworki się nie nakładają');
  assert.ok(b.vx > 0.5, 'uderzony stworek dostaje prędkość');
});

test('pchnij odpycha sąsiadów i ma czas ładowania', () => {
  const r = nowa(); const a = r.stan.a, b = r.stan.b, c = r.stan.c;
  a.x = 3; a.y = 2; b.x = 3.8; b.y = 2; b.vx = 0; c.x = 0.5; c.y = 0.5; r.stan.d.x = 5.6; r.stan.d.y = 3.6;
  const trafieni = K.pchnij(r, 'a', 100);
  assert.deepEqual(trafieni, ['b']); assert.ok(b.vx > 1);
  assert.equal(K.pchnij(r, 'a', 200), null, 'drugie pchnięcie w czasie ładowania nie działa');
  assert.ok(K.pchnij(r, 'a', 100 + K.LADOWANIE_PCHNIECIA) !== null);
  r.stan.a.zywy = false; assert.equal(K.pchnij(r, 'a', 99999), null, 'martwy nie pcha');
});

test('spadanie: kto nie stoi na dobrym kaflu, odpada; ocaleni grają dalej', () => {
  const r = nowa();
  postaw(r, 'a', true); postaw(r, 'b', true); postaw(r, 'c', false); postaw(r, 'd', true);
  const zdarzenia = falaDoKonca(r, 0);
  assert.ok(zdarzenia.some(z => z.typ === 'spad' && z.ids.includes('c')));
  assert.ok(!r.stan.c.zywy); assert.ok(r.stan.a.zywy);
  assert.equal(r.faza, 'fala'); assert.equal(r.fala, 1, 'następna fala trudniejsza');
});

test('wygrana rundy, gra do 3 wygranych i podium', () => {
  const r = nowa(3, { doWygranych: 2 });
  for (let runda = 0; runda < 2; runda++) {
    postaw(r, 'a', true); postaw(r, 'b', false); postaw(r, 'c', false);
    falaDoKonca(r, runda * 20000);
    if (r.faza === 'runda') K.rozpocznijRunde(r, (runda + 1) * 20000);
  }
  assert.equal(r.faza, 'koniec'); assert.equal(r.mistrz, 'a'); assert.equal(r.wygrane.a, 2);
  assert.equal(K.ranking(r)[0], 'a');
});

test('remis: wszyscy spadają w tej samej fali, nikt nie wygrywa rundy', () => {
  const r = nowa(3);
  postaw(r, 'a', false); postaw(r, 'b', false); postaw(r, 'c', false);
  const zdarzenia = falaDoKonca(r, 0);
  assert.equal(r.faza, 'runda'); assert.ok(r.remis); assert.equal(r.zwyciezcaRundy, null);
  assert.ok(zdarzenia.some(z => z.typ === 'runda' && z.remis));
  assert.deepEqual(Object.values(r.wygrane), [0, 0, 0]);
});

test('zamrożenie raz na rundę, nie w ostatniej sekundzie, ofiara stoi', () => {
  const r = nowa();
  postaw(r, 'a', true); postaw(r, 'b', true); postaw(r, 'c', false); postaw(r, 'd', true);
  falaDoKonca(r, 0); // c odpada, nowa fala od ok. 6300
  assert.ok(!r.stan.c.zywy);
  assert.equal(K.zamroz(r, 'a', 'b', r.koniecFali - 5000), null, 'żywy nie zamraża');
  const cel = K.zamroz(r, 'c', 'b', r.koniecFali - 2000);
  assert.equal(cel, 'b'); assert.ok(r.stan.b.mrozDo > r.koniecFali - 2000);
  assert.equal(K.zamroz(r, 'c', 'a', r.koniecFali - 1900), null, 'tylko raz na rundę');
  const x = r.stan.b.x;
  K.wejscie(r, 'b', 1, 0, r.koniecFali - 1900);
  K.krok(r, 100, r.koniecFali - 1900);
  assert.ok(Math.abs(r.stan.b.x - x) < 0.05, 'zamrożony nie jedzie mimo drążka');
  // Ostatnia sekunda: świeży odpadnięty nie może zamrozić.
  const r2 = nowa(); r2.stan.c.zywy = false;
  assert.equal(K.zamroz(r2, 'c', 'a', r2.koniecFali - 500), null);
  assert.ok(K.zamroz(r2, 'c', 'a', r2.koniecFali - 1500));
});

test('bot biegnie na dobry kafel i rundy z botami się kończą (3 i 8 graczy)', () => {
  for (const n of [3, 8]) {
    const r = nowa(n, { doWygranych: 1 });
    let t = 0, kroki = 0;
    while (r.faza !== 'koniec' && kroki++ < 20000) {
      for (const id of r.gracze) {
        const w = K.botWejscie(r, id, t); K.wejscie(r, id, w.x, w.y, t);
        if (K.botPchnij(r, id, t)) K.pchnij(r, id, t);
        if (!r.stan[id].zywy && !r.stan[id].mrozUzyte) K.zamroz(r, id, null, t);
      }
      const zdarzenia = K.krok(r, 50, t); t += 50;
      if (zdarzenia.some(z => z.typ === 'runda')) K.rozpocznijRunde(r, t);
    }
    assert.equal(r.faza, 'koniec', `gra ${n} botów kończy się, faza=${r.faza} po ${kroki} krokach`);
    assert.ok(r.mistrz);
  }
});

test('determinizm przy tym samym ziarnie', () => {
  const a = nowa(4, { ziarno: 7 }), b = nowa(4, { ziarno: 7 });
  assert.deepEqual(a.kafle, b.kafle); assert.deepEqual(a.cel, b.cel);
  K.nowaFala(a, 0); K.nowaFala(b, 0);
  assert.deepEqual(a.kafle, b.kafle);
});

test('model 3D: mapowanie postaci z kreatora na bryłę, oczy i dodatek', () => {
  const M = require('../gry/kolory-model.js');
  const { POSTAC } = require('../js/stworki.js');
  for (const ks of POSTAC.ksztalty) {
    const m = M.modelPostaci({ ksztalt: ks.id, kolor: 'czerwony', oczy: 'zwykle', dodatek: 'brak' }, '#ff5b45');
    assert.equal(m.ksztalt, ks.id); assert.ok(m.cialo.bryla); assert.ok(m.wysokosc > 0);
  }
  for (const o of POSTAC.oczy) assert.equal(M.modelPostaci({ oczy: o.id }, '#fffdf5').oczy, o.id);
  for (const d of POSTAC.dodatki) assert.equal(M.modelPostaci({ dodatek: d.id }, '#fffdf5').dodatek, d.id);
  assert.equal(M.modelPostaci({ oczy: 'jedno' }, '#fffdf5').oczyPar.liczba, 1);
  assert.ok(M.modelPostaci({ oczy: 'zez' }, '#fffdf5').oczyPar.zrenica > 0);
  // Nieznane id i zły kolor wracają do bezpiecznych domyślnych.
  const zly = M.modelPostaci({ ksztalt: 'smok', oczy: 'laser', dodatek: 'skrzydla' }, 'red;}</style>');
  assert.equal(zly.ksztalt, 'kropla'); assert.equal(zly.oczy, 'zwykle'); assert.equal(zly.dodatek, 'brak');
  assert.match(zly.kolor, /^#[0-9a-f]{6}$/);
  assert.notEqual(M.modelPostaci({ ksztalt: 'klocek', kolor: 'zielony' }, '#19b36b').podpis,
    M.modelPostaci({ ksztalt: 'klocek', kolor: 'rozowy' }, '#ff9ccf').podpis);
});
