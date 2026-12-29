// Kreator postaci: walidacja id opcji, postacie domyślne, stary zapis, paleta.
const test = require('node:test'), assert = require('node:assert');
const { POSTAC, domyslnaPostac, walidujPostac, postacGracza, kolorPostaci } = require('../js/stworki.js');
const { KOLORY, zaloguj } = require('../js/rdzen.js');
global.domyslnaPostac = domyslnaPostac; // w przeglądarce stworki.js ładuje się przed ekranem

test('postacie: zestaw opcji z polskimi nazwami i stabilnymi id', () => {
  assert.equal(POSTAC.ksztalty.length, 6);
  assert.equal(POSTAC.kolory.length, 10);
  assert.equal(POSTAC.oczy.length, 5);
  assert.equal(POSTAC.dodatki.length, 7);
  for (const lista of [POSTAC.ksztalty, POSTAC.kolory, POSTAC.oczy, POSTAC.dodatki]) {
    assert.equal(new Set(lista.map(o => o.id)).size, lista.length);
    for (const o of lista) { assert.match(o.id, /^[a-z]+$/); assert.ok(o.nazwa.length > 1); }
  }
  assert.ok(POSTAC.dodatki.some(o => o.id === 'brak'));
});

test('postacie: paleta zgodna z KOLORY z rdzenia', () => {
  assert.deepEqual(POSTAC.kolory.map(k => k.hex), KOLORY);
  for (const k of POSTAC.kolory) assert.match(k.hex, /^#[0-9a-f]{6}$/);
});

test('postacie: walidacja odrzuca wstrzyknięcia i obce wartości', () => {
  const dobra = { ksztalt: 'gwiazda', kolor: 'fioletowy', oczy: 'zez', dodatek: 'korona' };
  assert.deepEqual(walidujPostac(dobra), dobra);
  const zla = { ksztalt: '<svg onload=alert(1)>', kolor: 'red;}</style><script>', oczy: 42, dodatek: { x: 1 } };
  assert.deepEqual(walidujPostac(zla), domyslnaPostac(0));
  assert.deepEqual(walidujPostac(null), domyslnaPostac(0));
  assert.deepEqual(walidujPostac('korona'), domyslnaPostac(0));
  // Jedno złe pole nie kasuje reszty wyboru.
  assert.deepEqual(walidujPostac({ ...dobra, kolor: '#000000' }), { ...dobra, kolor: domyslnaPostac(0).kolor });
});

test('postacie: domyślne z numeru są zróżnicowane i zawsze poprawne', () => {
  const postacie = Array.from({ length: 10 }, (_, i) => domyslnaPostac(i));
  for (const p of postacie) assert.deepEqual(walidujPostac(p), p);
  assert.equal(new Set(postacie.map(p => p.kolor)).size, 10);
  assert.ok(new Set(postacie.map(p => p.ksztalt)).size >= 5);
  assert.ok(new Set(postacie.map(p => p.dodatek)).size >= 5);
  assert.deepEqual(domyslnaPostac(-3), domyslnaPostac(3));
  assert.deepEqual(domyslnaPostac(undefined), domyslnaPostac(0));
});

test('postacie: stary zapis gracza bez postaci dostaje domyślną', () => {
  assert.deepEqual(postacGracza({ kolor: 3 }), domyslnaPostac(3));
  assert.deepEqual(postacGracza({ kolor: 3, postac: undefined }), domyslnaPostac(3));
  assert.deepEqual(postacGracza(null), domyslnaPostac(0));
  assert.deepEqual(postacGracza(5), domyslnaPostac(5));
  const p = { ksztalt: 'dzwon', kolor: 'blekitny', oczy: 'jedno', dodatek: 'kwiatek' };
  assert.deepEqual(postacGracza({ kolor: 0, postac: p }), p);
  assert.deepEqual(postacGracza(p), p);
  assert.equal(kolorPostaci(p), '#7fe0ea');
  assert.equal(kolorPostaci({ kolor: 'zly' }), POSTAC.kolory[0].hex);
});

test('postacie: zaloguj zapisuje zwalidowaną postać, bez niej domyślną', () => {
  const gra = { gracze: {}, licznik: 0 }, nikt = () => false;
  const p = { ksztalt: 'trojkat', kolor: 'rozowy', oczy: 'usmiech', dodatek: 'kokarda' };
  const a = zaloguj(gra, 'dev-a', 'Ania', nikt, undefined, p);
  assert.deepEqual(gra.gracze[a.id].postac, p);
  const b = zaloguj(gra, 'dev-b', 'Bartek', nikt);
  assert.deepEqual(gra.gracze[b.id].postac, domyslnaPostac(gra.gracze[b.id].kolor));
});
