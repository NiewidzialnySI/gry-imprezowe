// Regresje z audytu: karty specjalne „5 sekund”, pomijanie gracza i wyczerpanie puli Teleturnieju żyć.
const test = require('node:test'), assert = require('node:assert');
const P = require('../gry/piec-logika.js'), KAT = require('../gry/piec-kategorie.js'), T = require('../gry/teleturniej-logika.js');
const ids = ['a', 'b', 'c', 'd'], los0 = () => 0; // los0 zawsze „trafia” kartę specjalną, gdy jest włączona

test('5 sekund: karty wyłączone nie pojawiają się przez wiele tur (wybór, pomijanie)', () => {
  const r = P.nowa(ids, 3, 0, false);
  P.tura(r, 'a', KAT, los0, 0);
  for (let i = 0; i < 30; i++) {
    assert.equal(r.karta, null, `tura ${r.tura}: karta mimo wyłączenia`);
    assert.notEqual(r.faza, 'karta');
    assert.equal(r.T, 5);
    assert.notEqual(KAT[r.kat].kategoria, 'Sześć');
    if (i % 3 === 2) P.pomin(r, KAT, los0, i); // hostowe „Pomiń gracza”
    else { P.rozstrzygnij(r, true); assert.ok(P.wybierz(r, r.aktywny, P.nastepnyPo(r, r.aktywny), KAT, los0, i)); }
  }
  assert.equal(P.kartaLosowa({ ...r, tura: 99 }, los0), null);
});

test('5 sekund: karty włączone nadal się losują', () => {
  const r = P.nowa(ids, 3, 0, true);
  P.tura(r, 'a', KAT, los0, 0); P.tura(r, 'b', KAT, los0, 0);
  assert.equal(r.karta, null); // karty dopiero od 3. tury
  P.tura(r, 'c', KAT, los0, 0);
  assert.ok(r.karta && P.OPISY[r.karta]);
});

test('5 sekund: „Pomiń gracza” w fazie karta nie wysypuje ekranów (faza karta ⇒ karta istnieje)', () => {
  // karty włączone: po pominięciu może wylosować się kolejna karta, ale faza i karta muszą się zgadzać
  let r = P.nowa(ids, 3, 0, true);
  P.tura(r, 'a', KAT, los0, 0, 'wspolpraca'); assert.equal(r.faza, 'karta');
  assert.doesNotThrow(() => P.pomin(r, KAT, los0, 1));
  assert.ok(r.faza !== 'karta' || P.OPISY[r.karta], `faza=${r.faza}, karta=${r.karta}`);
  // karty wyłączone: pominięcie z fazy karta kończy się zwykłą turą bez karty
  r = P.nowa(ids, 3, 0, false);
  P.tura(r, 'a', KAT, los0, 0); r.karta = 'zamiana'; r.faza = 'karta';
  assert.doesNotThrow(() => P.pomin(r, KAT, los0, 1));
  assert.equal(r.karta, null); assert.equal(r.faza, 'gotowy');
});

const mk = n => Array.from({ length: n }, (_, i) => ({ q: 'q' + i, opcje: ['x', 'y', 'z', 'w'], k: 1, w: 'wyj' }));
const bezPowtorzenPodRzad = l => l.every((q, i) => i === 0 || q !== l[i - 1]);

test('teleturniej: po wyczerpaniu puli nie zadaje ostatniego pytania w kółko (przetasowanie)', () => {
  const r = T.nowa(ids, 3, mk(3), [], 0), zadane = [];
  for (let i = 0; i < 20; i++) { T.pytanie(r, ids, 'wsz', i); zadane.push(T.aktualne(r).q); }
  assert.deepEqual(zadane.slice(0, 3), ['q0', 'q1', 'q2']);
  assert.ok(bezPowtorzenPodRzad(zadane), zadane.join(','));
  assert.deepEqual([...new Set(zadane.slice(3))].sort(), ['q0', 'q1', 'q2']); // pula wraca w całości, nie tylko ostatnie
});

test('teleturniej: po wyczerpaniu puli dolosowuje kolejną paczkę, bez powtórki pod rząd', () => {
  let dolosowan = 0;
  const dolosuj = () => { dolosowan++; return [{ q: 'q1', opcje: ['x', 'y', 'z', 'w'], k: 0 }, { q: 'nowe', opcje: ['x', 'y', 'z', 'w'], k: 0 }]; };
  const r = T.nowa(ids, 3, mk(2), [], 0, dolosuj), zadane = [];
  for (let i = 0; i < 4; i++) { T.pytanie(r, ids, 'wsz', i); zadane.push(T.aktualne(r).q); }
  assert.equal(dolosowan, 1);
  assert.deepEqual(zadane, ['q0', 'q1', 'nowe', 'q1']); // paczka zaczynała się od q1, więc zamieniona miejscami
  assert.ok(bezPowtorzenPodRzad(zadane));
});
