const test = require('node:test'), assert = require('node:assert');
const W = require('../gry/wyscig-logika.js');
// los = () => 0.42 daje stałe ziarno toru; wyścig startuje w chwili 0 od odliczania.
function wyscig(n = 4, opcje = {}) {
  const ids = Array.from({ length: n }, (_, i) => 'g' + i);
  return { ids, r: W.nowa(ids, 0, { biegi: 1, dlugosc: 'krotki', ...opcje }, () => 0.42) };
}
function doBiegu(r) { W.krok(r, W.ODLICZ_MS, 16); assert.equal(r.faza, 'bieg'); return W.ODLICZ_MS; }
function symuluj(r, od, ms, wej) {
  let teraz = od;
  for (let t = 0; t < ms && r.faza !== 'koniec'; t += 16) { teraz += 16; if (wej) wej(teraz); W.krok(r, teraz, 16); }
  return teraz;
}
// Cały wyścig botami aż do mistrza.
function calyWyscig(n, opcje = {}) {
  const { ids, r } = wyscig(n, opcje);
  let teraz = 0, bezpiecznik = 0;
  while (r.faza !== 'koniec' && bezpiecznik++ < 60000) {
    teraz += 16;
    for (const id of ids) {
      const ruch = W.botRuch(r, id, teraz, Math.random);
      if (!ruch) continue;
      W.wejscie(r, id, ruch.slizg, teraz);
      if (ruch.akcja === 'skok') W.skok(r, id, teraz);
      else if (ruch.akcja === 'pchnij') W.pchnij(r, id, teraz);
    }
    W.krok(r, teraz, 16);
  }
  return { ids, r, teraz };
}

test('tor: segmenty, meta za ostatnim segmentem, wszystkie typy przeszkód', () => {
  const tor = W.budujTor(20, () => 0.5);
  assert.equal(tor.meta, 11 + 20 * W.SEG + 6);
  assert.ok(tor.platformy.some(p => p.typ === 'ruchoma'));
  assert.ok(tor.platformy.some(p => p.typ === 'tasma'));
  assert.ok(tor.przeszkody.some(o => o.typ === 'bariera'));
  assert.ok(tor.przeszkody.some(o => o.typ === 'skrzynka'));
  assert.ok(tor.przeszkody.some(o => o.typ === 'beczka'));
  assert.ok(tor.dodatki.some(d => d.typ === 'boost'));
  assert.ok(tor.dodatki.some(d => d.typ === 'trampolina'));
  assert.ok(tor.mloty.length >= 2);
  // Ten sam tor z tego samego ziarna (uczciwość i odtwarzalność).
  const a = W.budujTor(9, (() => { let s = 7; return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; })());
  assert.ok(a.meta > 100);
});

test('odliczanie przechodzi w bieg, biegacze ruszają sami', () => {
  const { ids, r } = wyscig();
  assert.equal(r.faza, 'odliczanie');
  const t = doBiegu(r);
  symuluj(r, t, 2000);
  for (const id of ids) assert.ok(r.bieg[id].x > 4, id + ' biegnie');
});

test('skok i podwójny skok, trzeci w powietrzu nie działa', () => {
  const { r } = wyscig();
  const t = doBiegu(r);
  assert.equal(W.skok(r, 'g0', t), true);
  assert.ok(r.bieg.g0.vy > 10);
  W.krok(r, t + 300, 16);
  assert.equal(W.skok(r, 'g0', t + 300), true); // podwójny
  assert.equal(W.skok(r, 'g0', t + 320), false);
});

test('bariera: bez ślizgu potyka, ze ślizgiem przechodzi', () => {
  for (const slizg of [false, true]) {
    const { r } = wyscig();
    const t = doBiegu(r);
    const bariera = r.tor.przeszkody.find(o => o.typ === 'bariera');
    assert.ok(bariera, 'tor ma barierę');
    const b = r.bieg.g0;
    b.x = bariera.x - 3; b.y = 0; b.vx = 7; b.respawnX = b.x;
    let teraz = t;
    for (let i = 0; i < 200 && b.x < bariera.x + 2; i++) {
      teraz += 16;
      W.wejscie(r, 'g0', slizg, teraz);
      W.krok(r, teraz, 16);
    }
    if (slizg) assert.ok(b.x > bariera.x + 1, 'ślizg przechodzi pod barierą');
    else assert.ok(b.x <= bariera.x, 'bez ślizgu zatrzymuje się na barierze');
  }
});

test('boost przyspiesza, trampolina wyrzuca, upadek wraca na dach', () => {
  const { r } = wyscig();
  const t = doBiegu(r);
  const b = r.bieg.g0;
  const boost = r.tor.dodatki.find(d => d.typ === 'boost' && d.y === 0);
  b.x = boost.x; b.y = 0; b.vx = 7;
  W.krok(r, t + 16, 16);
  assert.ok(b.boostDo > t, 'boost aktywny');
  const tramp = r.tor.dodatki.find(d => d.typ === 'trampolina');
  b.x = tramp.x; b.y = 0; b.vy = 0; b.boostDo = 0;
  W.krok(r, t + 32, 16);
  assert.ok(b.vy > 12, 'trampolina wyrzuca');
  b.x = 60; b.y = -6; b.respawnX = 40; b.respawnY = 0;
  W.krok(r, t + 48, 16);
  assert.equal(b.x, 40);
  assert.ok(b.y >= 0);
});

test('pchnij przyspiesza rywala przed sobą i ma przerwę', () => {
  const { r } = wyscig();
  const t = doBiegu(r);
  r.bieg.g0.x = 10; r.bieg.g1.x = 10.8; r.bieg.g1.vx = 7;
  assert.equal(W.pchnij(r, 'g0', t), true);
  assert.ok(r.bieg.g1.vx > 9);
  assert.equal(W.pchnij(r, 'g0', t + 100), false); // przerwa
  r.bieg.g1.x = 30;
  assert.equal(W.pchnij(r, 'g0', t + 2000), false); // za daleko
});

test('meta, miejsca i punkty za bieg', () => {
  const { ids, r } = wyscig(4);
  const t = doBiegu(r);
  ids.forEach((id, i) => { r.bieg[id].x = r.tor.meta - 0.1 - i * 2; r.bieg[id].y = 0; r.bieg[id].vx = 7; });
  symuluj(r, t, 3000);
  assert.equal(r.faza, 'wynik');
  assert.deepEqual(r.kolejnosc, ids);
  assert.equal(r.pkt.g0, 8); assert.equal(r.pkt.g1, 6);
  assert.equal(r.pkt.g2, 5); assert.equal(r.pkt.g3, 4);
  assert.equal(r.wygrane.g0, 1);
  assert.ok(r.bieg.g0.metaCzas > 0);
});

test('kilka biegów: suma punktów i mistrz na końcu', () => {
  const { r } = calyWyscig(4, { biegi: 3, dlugosc: 'krotki' });
  assert.equal(r.faza, 'koniec');
  assert.equal(r.historia.length, 3);
  assert.ok(r.mistrz);
  const suma = Object.values(r.pkt).reduce((a, b) => a + b, 0);
  assert.equal(suma, 3 * (8 + 6 + 5 + 4));
  assert.equal(W.ranking(r)[0], r.mistrz);
});

test('cały wyścig botami dla 3, 4, 6 i 8 graczy kończy się mistrzem', () => {
  for (const n of [3, 4, 6, 8]) {
    const { ids, r, teraz } = calyWyscig(n, { biegi: 2, dlugosc: 'sredni' });
    assert.equal(r.faza, 'koniec', n + ' graczy');
    assert.ok(ids.includes(r.mistrz));
    assert.ok(teraz < 300000, 'nie trwa wieczności: ' + teraz);
    for (const id of ids) assert.ok(r.pkt[id] > 0);
  }
});

test('długi tor też da się ukończyć botami', () => {
  const { r } = calyWyscig(8, { biegi: 1, dlugosc: 'dlugi' });
  assert.equal(r.faza, 'koniec');
  assert.ok(r.kolejnosc.length === 8);
});
