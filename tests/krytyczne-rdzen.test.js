// Krytyczne zgłoszenia z audytu: reguła wersji widoku, przejęcie gracza, status łączenia.
const test = require('node:test'), assert = require('node:assert');
const { czyPrzyjacWer, zaloguj } = require('../js/rdzen.js');
const { statusLacza } = require('../js/lacze.js');

test('wersja widoku: rośnie o co najwyżej 1000, podrobiony skok odrzucany', () => {
  assert.equal(czyPrzyjacWer(50, 51), true);
  assert.equal(czyPrzyjacWer(50, 1050), true);
  assert.equal(czyPrzyjacWer(50, 1051), false);
  assert.equal(czyPrzyjacWer(50, 999999999), false); // zamrożenie telefonu podrobionym widokiem
  assert.equal(czyPrzyjacWer(50, 50), false);        // powtórka / stara wersja
  assert.equal(czyPrzyjacWer(50, 49), false);
  assert.equal(czyPrzyjacWer(50, '51'), false);
  assert.equal(czyPrzyjacWer(50, 51.5), false);
  assert.equal(czyPrzyjacWer(50, undefined), false);
});

test('wersja widoku: pierwszy widok może mieć dużą wersję po długim wieczorze', () => {
  assert.equal(czyPrzyjacWer(null, 1), true);
  assert.equal(czyPrzyjacWer(null, 5000), true);
  assert.equal(czyPrzyjacWer(null, 1000000), true);
  assert.equal(czyPrzyjacWer(null, 1000001), false);
  assert.equal(czyPrzyjacWer(null, -1), false);
});

const gra = () => ({ gracze: {}, licznik: 0 });
const nikt = () => false, wszyscy = () => true;

test('przejęcie: ten sam telefon wraca od razu, też po „pa”', () => {
  const g = gra();
  const a = zaloguj(g, 'dev-a', 'Ania', nikt);
  assert.equal(zaloguj(g, 'dev-a', 'Ania', wszyscy).id, a.id);
  g.gracze[a.id].dev = null; // „pa”, popDev zostaje
  const w = zaloguj(g, 'dev-a', 'ania', nikt);
  assert.equal(w.id, a.id); assert.equal(w.zmiana, true);
});

test('przejęcie: inny telefon po ciszy tylko za zgodą hosta, nie automatycznie', () => {
  const g = gra();
  const a = zaloguj(g, 'dev-a', 'Ania', nikt);
  g.gracze[a.id].wyg = 3;
  assert.deepEqual(zaloguj(g, 'dev-b', 'Ania', nikt), { przejecie: true, id: a.id });
  assert.equal(g.gracze[a.id].dev, 'dev-a'); // bez zgody nic się nie zmieniło
  const w = zaloguj(g, 'dev-b', 'Ania', nikt, true);
  assert.equal(w.id, a.id); assert.equal(g.gracze[a.id].dev, 'dev-b');
  assert.equal(g.gracze[a.id].wyg, 3); // wynik i rola zostają przy graczu
});

test('przejęcie: inny telefon przy żywym poprzedniku to zajęte', () => {
  const g = gra();
  zaloguj(g, 'dev-a', 'Ania', nikt);
  assert.deepEqual(zaloguj(g, 'dev-b', 'Ania', d => d === 'dev-a'), { zajete: true });
});

test('przejęcie: po „pa” inny telefon też wymaga zgody (popDev pamięta poprzednika)', () => {
  const g = gra();
  const a = zaloguj(g, 'dev-a', 'Ania', nikt);
  g.gracze[a.id].dev = null;
  assert.equal(zaloguj(g, 'dev-b', 'Ania', nikt).przejecie, true);
});

test('urządzenie przypisane do gracza nie przełącza się na inną nazwę, dopóki ślad żyje', () => {
  const g = gra();
  zaloguj(g, 'dev-a', 'Ania', nikt);
  assert.deepEqual(zaloguj(g, 'dev-a', 'Bartek', d => d === 'dev-a'), { zajete: true });
  const w = zaloguj(g, 'dev-a', 'Bartek', nikt); // cisza (np. zgubione „pa” przy zmianie nazwy)
  assert.ok(w.id); assert.equal(g.gracze[w.id].imie, 'Bartek');
});

test('nowy gracz i limit 20 bez zmian', () => {
  const g = gra();
  for (let i = 0; i < 20; i++) assert.ok(zaloguj(g, 'dev-' + i, 'Gracz ' + i, nikt).id);
  assert.deepEqual(zaloguj(g, 'dev-x', 'Jeszcze jeden', nikt), { pelno: true });
});

test('status łączenia: brak dopiero po ~15 s bez połączenia', () => {
  assert.equal(statusLacza(true, 0, 999999), 'ok');
  assert.equal(statusLacza(false, 1000, 1000), 'laczy');
  assert.equal(statusLacza(false, 1000, 15999), 'laczy');
  assert.equal(statusLacza(false, 1000, 16000), 'brak');
  assert.equal(statusLacza(false, 1000, 60000), 'brak');
});

test('P1: powrót tą samą nazwą z nowej karty od razu daje prośbę o zgodę hosta', () => {
  const fs = require('node:fs'), path = require('node:path');
  const ekran = fs.readFileSync(path.join(__dirname, '..', 'js/ekran.js'), 'utf8');
  // Ślad zamkniętej karty jeszcze „żyje”, więc zaloguj zwraca zajete; ekran zamienia to na przejecie (baner Zezwól/Odrzuć).
  assert.match(ekran, /w\.zajete && przed && !tenSam/);
  assert.match(ekran, /przejecie: true/);
});
