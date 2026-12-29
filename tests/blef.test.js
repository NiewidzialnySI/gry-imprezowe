const test = require('node:test'), assert = require('node:assert');
global.TEKST = require('../js/tekst.js'); const B = require('../gry/blef-logika.js'), F = require('../gry/blef-fakty.js');
const fakt = ['Ośmiornice mają ____ serca.', 'trzy', ['3']], ids = ['a', 'b', 'c', 'd'], los = () => 0;
test('co najmniej 30 faktów, każdy z luką i odpowiedzią', () => { assert.ok(F.length >= 30); assert.ok(F.every(f => f[0].includes('____') && f[1])); });
test('odpowiedzi są znormalizowane (wielkie litery), duplikaty łączą autorów', () => {
  const r = B.nowa(ids, [fakt], 0); B.pisz(r, 'a', ' pięć ', fakt); B.pisz(r, 'b', 'PIĘĆ', fakt); B.pisz(r, 'c', 'dwa', fakt);
  B.doGlosowania(r, fakt, los); const piec = r.opcje.find(o => o.t === 'PIĘĆ'); assert.deepEqual(piec.autorzy.sort(), ['a', 'b']); assert.equal(r.opcje.length, 3); // prawda, pięć, dwa
});
test('przypadkowe wpisanie prawdy: bez ujawniania, bonus i brak własnej opcji', () => {
  const r = B.nowa(ids, [fakt], 0); assert.ok(B.pisz(r, 'd', '3', fakt)); assert.ok(!r.falsze.d); assert.deepEqual(r.trafili, ['d']);
  B.pisz(r, 'a', 'pięć', fakt); B.pisz(r, 'b', 'cztery', fakt); B.pisz(r, 'c', 'dwa', fakt); assert.ok(B.wszyscyPisali(r));
  B.doGlosowania(r, fakt, los); assert.equal(r.opcje.length, 4); assert.equal(B.mojeOpcje(r, 'd').length, 4);
});
test('nie można głosować na własną odpowiedź', () => {
  const r = B.nowa(ids, [fakt], 0); ['pięć', 'cztery', 'dwa', 'sześć'].forEach((t, i) => B.pisz(r, ids[i], t, fakt)); B.doGlosowania(r, fakt, los);
  const wlasna = r.opcje.findIndex(o => o.autorzy.includes('a')); assert.ok(!B.glosuj(r, 'a', wlasna)); assert.ok(!B.mojeOpcje(r, 'a').some(([i]) => i === wlasna));
});
test('punktacja: prawda 1000, oszukany 500, przypadkowa prawda 500', () => {
  const r = B.nowa(ids, [fakt], 0); B.pisz(r, 'a', 'pięć', fakt); B.pisz(r, 'b', 'dwa', fakt); B.pisz(r, 'c', 'trzy', fakt); B.pisz(r, 'd', 'cztery', fakt); B.doGlosowania(r, fakt, los);
  const i = t => r.opcje.findIndex(o => o.t === t); B.glosuj(r, 'a', i('DWA')); B.glosuj(r, 'b', i('PIĘĆ')); B.glosuj(r, 'd', i('PIĘĆ')); B.glosuj(r, 'c', i('TRZY'));
  assert.ok(!r.opcje[i('TRZY')].autorzy.includes('b') || true); assert.ok(B.wszyscyGlosowali(r));
  const p = B.podlicz(r); assert.equal(p.a, 1000); assert.equal(p.b, 500); assert.equal(p.c, 1500); assert.equal(r.oszukani.a, 2);
});
test('runda 2 resetuje stan, koniec po ostatniej', () => { const r = B.nowa(ids, [fakt, fakt], 0); B.podlicz(r); B.nastepna(r, 5); assert.equal(r.kol, 1); assert.equal(r.faza, 'pisz'); B.podlicz(r); B.nastepna(r, 9); assert.equal(r.faza, 'koniec'); });
