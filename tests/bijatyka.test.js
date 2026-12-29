const test = require('node:test'), assert = require('node:assert'); const B = require('../gry/bijatyka-logika.js');
// los = () => 0 tasuje deterministycznie; turniej startuje w chwili 0 od obstawiania.
function turniej(n = 4) {
  const ids = Array.from({ length: n }, (_, i) => 'g' + i);
  return { ids, r: B.nowa(ids, 0, () => 0) };
}
function doWalki(r, od = 0) { B.krok(r, od + B.OBSTAW_MS, 16); assert.equal(r.faza, 'walka'); return od + B.OBSTAW_MS; }
function symuluj(r, od, ms, wej) {
  let teraz = od;
  for (let t = 0; t < ms && r.faza !== 'koniec'; t += 16) { teraz += 16; if (wej) wej(teraz); B.krok(r, teraz, 16); }
  return teraz;
}
// Cały turniej botami: obstawianie, walki i wyniki aż do mistrza.
function calyTurniej(n) {
  const { ids, r } = turniej(n);
  let teraz = 0, bezpiecznik = 0;
  while (r.faza !== 'koniec' && bezpiecznik++ < 200000) {
    teraz += 16;
    for (const id of ids) {
      const ruch = B.botRuch(r, id, teraz, Math.random);
      if (!ruch) continue;
      if (ruch.obstaw) B.obstaw(r, id, ruch.obstaw, teraz);
      else { B.wejscie(r, id, ruch.x, ruch.y, ruch.blok, teraz); if (ruch.akcja) B.atak(r, id, ruch.akcja, teraz); }
    }
    B.krok(r, teraz, 16);
  }
  return { ids, r, teraz };
}

test('drabinka: 4 graczy to półfinały, 5 graczy ma wolne losy, 8 to ćwierćfinały', () => {
  const d4 = B.drabinka(['a', 'b', 'c', 'd'], () => 0);
  assert.equal(d4.rozmiar, 4); assert.equal(d4.rundy[0].length, 2);
  assert.ok(d4.rundy[0].every(p => p.a && p.b && !p.wolnyLos));
  const d5 = B.drabinka(['a', 'b', 'c', 'd', 'e'], () => 0);
  assert.equal(d5.rozmiar, 8);
  assert.equal(d5.rundy[0].filter(p => p.wolnyLos).length, 3);
  assert.equal(B.nazwaRundy(8, 0), 'Ćwierćfinał');
  assert.equal(B.nazwaRundy(8, 1), 'Półfinał');
  assert.equal(B.nazwaRundy(8, 2), 'Finał');
});

test('obstawianie: tylko czekający, tylko na walczącego, tylko przed walką', () => {
  const { ids, r } = turniej(4);
  const [a, b] = r.walczacy, czekajacy = ids.find(id => !r.walczacy.includes(id));
  assert.equal(B.obstaw(r, czekajacy, a, 100), true);
  assert.equal(B.obstaw(r, a, a, 100), false); // walczący nie obstawia siebie
  assert.equal(B.obstaw(r, czekajacy, czekajacy, 100), false);
  doWalki(r);
  assert.equal(B.obstaw(r, czekajacy, b, B.OBSTAW_MS + 100), false); // za późno
});

test('cios w zasięgu zabiera życie, poza zasięgiem nie', () => {
  const { r } = turniej(4); const t0 = doWalki(r);
  const [a, b] = r.walczacy;
  B.atak(r, a, 'cios', t0 + 100); // daleko od siebie
  symuluj(r, t0 + 100, 300);
  assert.equal(r.woj[b].hp, B.HP);
  r.woj[a].x = r.woj[b].x - 24; r.woj[a].kier = 1;
  B.atak(r, a, 'cios', t0 + 600);
  symuluj(r, t0 + 600, 300);
  assert.equal(r.woj[b].hp, B.HP - 6);
});

test('blok zmniejsza obrażenia do 1 i nie ogłusza', () => {
  const { r } = turniej(4); const t0 = doWalki(r);
  const [a, b] = r.walczacy;
  r.woj[a].x = r.woj[b].x - 24; r.woj[a].kier = 1;
  B.wejscie(r, b, 0, 0, true, t0 + 100);
  B.atak(r, a, 'kopniak', t0 + 150);
  symuluj(r, t0 + 150, 400, teraz => B.wejscie(r, b, 0, 0, true, teraz));
  assert.equal(r.woj[b].hp, B.HP - 1);
  assert.ok(r.woj[b].ogluszonyDo <= t0 + 150);
});

test('kombos Seria: Cios+Cios+Kopniak daje premię', () => {
  const { r } = turniej(4); const t0 = doWalki(r);
  const [a, b] = r.walczacy;
  const ustaw = () => { r.woj[a].x = r.woj[b].x - 24; r.woj[a].kier = 1; r.woj[b].ogluszonyDo = 0; };
  ustaw(); B.atak(r, a, 'cios', t0 + 100); symuluj(r, t0 + 100, 400);
  ustaw(); B.atak(r, a, 'cios', t0 + 600); symuluj(r, t0 + 600, 400);
  ustaw(); B.atak(r, a, 'kopniak', t0 + 1100); symuluj(r, t0 + 1100, 400);
  assert.equal(r.woj[b].hp, B.HP - 6 - 6 - 9 - 6); // ostatni kopniak z premią Serii
  assert.ok(r.zdarzenia.some(z => z.typ === 'kombos' && z.nazwa === 'Seria'));
});

test('KO kończy walkę, punkty za wygraną, KO i trafne obstawienie', () => {
  const { ids, r } = turniej(4);
  const [a, b] = r.walczacy, czekajacy = ids.find(id => !r.walczacy.includes(id));
  B.obstaw(r, czekajacy, a, 100);
  const t0 = doWalki(r);
  r.woj[b].hp = 5; r.woj[a].x = r.woj[b].x - 24; r.woj[a].kier = 1;
  B.atak(r, a, 'cios', t0 + 100);
  symuluj(r, t0 + 100, 300);
  assert.equal(r.faza, 'wynik'); assert.equal(r.ko, true); assert.equal(r.zwyciezcaWalki, a);
  assert.equal(r.pkt[a], B.PKT.wygrana + B.PKT.ko);
  assert.equal(r.pkt[czekajacy], B.PKT.obstawienie);
});

test('koniec czasu: wygrywa więcej życia, remis rozstrzyga rozstawienie', () => {
  const { r } = turniej(4); const t0 = doWalki(r);
  const [a, b] = r.walczacy;
  r.woj[b].hp = 40;
  B.krok(r, t0 + B.WALKA_MS, 16);
  assert.equal(r.faza, 'wynik'); assert.equal(r.zwyciezcaWalki, a); assert.equal(r.ko, false);
});

test('skok i kucnięcie z drążka, ruch w stronę przeciwnika', () => {
  const { r } = turniej(4); const t0 = doWalki(r);
  const [a] = r.walczacy;
  B.wejscie(r, a, 0, -1, false, t0 + 100);
  symuluj(r, t0 + 100, 200, teraz => B.wejscie(r, a, 0, 0, false, teraz));
  assert.ok(r.woj[a].y > 0);
  symuluj(r, t0 + 300, 1200, teraz => B.wejscie(r, a, 0, 0, false, teraz));
  assert.equal(r.woj[a].y, 0);
  B.wejscie(r, a, 1, 1, false, t0 + 1600);
  B.krok(r, t0 + 1616, 16);
  assert.equal(r.woj[a].kuc, true);
});

for (const n of [3, 4, 6, 8]) {
  test(`cały turniej botami do mistrza: ${n} graczy`, () => {
    const { ids, r } = calyTurniej(n);
    assert.equal(r.faza, 'koniec');
    assert.ok(ids.includes(r.mistrz));
    assert.equal(r.historia.length, n - 1); // każda walka eliminuje jednego
    assert.ok(r.pkt[r.mistrz] >= B.PKT.mistrz);
    const ranking = B.ranking(r);
    assert.equal(ranking.length, n);
    assert.ok(r.pkt[ranking[0]] >= r.pkt[ranking[n - 1]]);
  });
}
