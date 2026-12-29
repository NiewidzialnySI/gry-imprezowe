// Poprawki krytyczne: bot i limity czasu Impostora,
// brak treści cudzych prób Pixel Peek na telewizorze.
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
global.TEKST = require('../js/tekst.js'); const P = require('../gry/pixel-logika.js');
const kod = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const ids = ['a', 'b', 'c', 'd'], imiona = { a: 'Ala', b: 'Bob', c: 'Celina', d: 'Darek' };
// Minimalny zamiennik el() z js/rdzen.js: drzewo { tag, attrs, dzieci } zamiast prawdziwego DOM.
const el = (tag, attrs, ...dzieci) => ({ tag, attrs: attrs || {}, dzieci: dzieci.flat(9).filter(x => x !== null && x !== undefined && x !== false), dataset: {}, getContext: () => ({ drawImage() {} }), addEventListener() {}, classList: { add() {}, remove() {}, toggle() {} } });
const api = () => ({ im: i => imiona[i] || i, ekipa: (lista, opis) => el('ul', {}, lista.map(i => el('li', {}, imiona[i] || i, opis ? opis(i).dopisek || '' : ''))),
  duzy: (t, f, a = {}) => el('button', { onclick: f, ...a }, t), link: (t, f, a = {}) => el('button', { onclick: f, ...a }, t),
  zmiana() {}, rysuj() {}, start() {}, punkty() {}, odznaka() {} });
const tekst = x => JSON.stringify(x, (k, v) => typeof v === 'function' ? undefined : v);
function znajdz(x, pred, w = []) { if (Array.isArray(x)) x.forEach(y => znajdz(y, pred, w)); else if (x && typeof x === 'object') { if (pred(x)) w.push(x); (x.dzieci || []).forEach(y => znajdz(y, pred, w)); } return w; }
const przyciski = (x, t) => znajdz(x, n => n.tag === 'button' && n.dzieci.includes(t));

// Impostor nie ma module.exports, więc ładujemy logikę i ekran do wspólnego kontekstu vm ze stubami rdzenia.
function impostor() {
  const ctx = { console, GRY: {}, MIN: 3, el, stworek: () => el('span', {}), minuty: () => '0:45',
    HASLA: { Test: ['kot', 'pies', 'dom', 'las', 'rzeka', 'góra', 'morze', 'słońce', 'księżyc', 'gwiazda', 'drzewo', 'kwiat', 'ptak'].map(h => [h, 'podpowiedź']) },
    los: () => 0, tasuj: t => [...t], norm: s => String(s).trim().toLowerCase(),
    Math: Object.assign(Object.create(Math), { random: () => 0.9 }) };
  vm.createContext(ctx);
  const L = vm.runInContext(kod('gry/impostor-logika.js') + '\n;({ nowaRunda, dyskusja, glosowanie, doDecyzji, decyduj, zamknijDecyzje, zamknijGlosy, poWyrzuceniu, widok, uplynal, terminPisz, terminStrzal, PISZ_SEK, STRZAL_SEK })', ctx);
  vm.runInContext(kod('gry/impostor.js'), ctx);
  return { L, G: ctx.GRY.impostor };
}
function graImp(L, teraz = 1000) {
  const S = { nr: 0, uzyte: [], runda: null, bilans: { ekipa: 0, imp: 0 }, podp: 'slowo', ileImp: 1, znaja: true, szansa: true, sek: 60, wlasne: [], bez: [],
    gracze: Object.fromEntries(ids.map(i => [i, { imie: imiona[i], wyg: 0 }])) };
  L.nowaRunda(S, ids, teraz); return S; // los/tasuj są deterministyczne: hasło „kot”, impostor „a”
}

test('impostor: bot pisze skojarzenie (nie hasło), głosuje i strzela po wyrzuceniu', () => {
  const { L, G } = impostor(), S = graImp(L), r = S.runda;
  assert.equal(r.haslo, 'kot'); assert.deepEqual([...r.imp], ['a']);
  for (const id of ids) { const m = G.bot(S, id); assert.equal(m.typ, 'slowo'); assert.equal(m.kol, r.kol); assert.notEqual(m.slowo, r.haslo); assert.ok(G.odbierz(S, id, m)); assert.equal(G.bot(S, id), null); }
  assert.equal(r.faza, 'gadka'); L.glosowanie(r);
  for (const id of ids) { const m = G.bot(S, id); if (r.faza !== 'glos') break; assert.equal(m.typ, 'glos'); assert.notEqual(m.na, id); assert.ok(G.odbierz(S, id, m)); }
  assert.equal(r.faza, 'strzal'); assert.equal(r.wyrzucony, 'a');
  assert.equal(G.bot(S, 'b'), null); // strzela tylko wyrzucony bot
  const m = G.bot(S, 'a'); assert.equal(m.typ, 'strzal'); assert.ok(r.opcje.includes(m.haslo)); assert.ok(G.odbierz(S, 'a', m));
  assert.equal(r.faza, 'koniec');
});

test('impostor: bot nie gra za gracza, który wypadł, ani poza rundą', () => {
  const { L, G } = impostor(), S = graImp(L);
  S.runda.out = ['b']; assert.equal(G.bot(S, 'b'), null);
  assert.equal(G.bot({ runda: null }, 'a'), null); assert.equal(G.bot(S, 'nie-ma'), null);
});

test('impostor: limit 45 s na pisanie, kolejka resetuje znacznik, stara runda bez pola nie traci czasu od razu', () => {
  const { L } = impostor(), S = graImp(L, 1000), r = S.runda;
  assert.equal(r.piszOd, 1000); assert.equal(L.terminPisz(r), 1000 + L.PISZ_SEK * 1000);
  assert.ok(!L.uplynal(S, 1000 + 44999)); assert.equal(r.faza, 'pisz');
  assert.ok(L.uplynal(S, 1000 + 45000)); assert.equal(r.faza, 'gadka'); assert.equal(r.koniecCzasu, 1000 + 45000 + 60000);
  L.glosowanie(r); r.glosy = { a: 'dalej', b: 'dalej', c: 'dalej', d: 'dalej' }; L.zamknijGlosy(S, 200000);
  assert.equal(r.faza, 'pisz'); assert.equal(r.kol, 2); assert.equal(r.piszOd, 200000);
  delete r.piszOd; assert.ok(L.uplynal(S, 999999)); assert.equal(r.faza, 'pisz'); assert.equal(r.piszOd, 999999);
  assert.ok(L.uplynal(S, 999999 + 45000)); assert.equal(r.faza, 'gadka');
});

test('impostor: limit 30 s na strzał, po czasie gra idzie dalej; pominięcie strzału nie działa dwa razy', () => {
  const { L } = impostor(), S = graImp(L, 1000), r = S.runda;
  r.faza = 'glos'; r.glosy = { a: 'b', b: 'a', c: 'a', d: 'a' }; L.zamknijGlosy(S, 2000);
  assert.equal(r.faza, 'strzal'); assert.equal(r.strzalOd, 2000); assert.equal(L.terminStrzal(r), 2000 + L.STRZAL_SEK * 1000);
  assert.ok(!L.uplynal(S, 31999)); assert.ok(L.uplynal(S, 32000));
  assert.equal(r.faza, 'koniec'); assert.equal(r.wynik, 'zlapany');
  // Drugi impostor zostaje: pominięcie strzału przechodzi do kolejki, powtórne wywołanie nic nie zmienia.
  const S2 = graImp(L, 1000), r2 = S2.runda; r2.imp = ['a', 'b']; r2.out = ['a']; r2.wyrzucony = 'a'; r2.faza = 'strzal'; r2.strzalOd = 5000;
  L.poWyrzuceniu(S2, 'Ala', 7000); assert.equal(r2.faza, 'pisz'); assert.equal(r2.kol, 2); assert.equal(r2.piszOd, 7000);
  L.poWyrzuceniu(S2, 'Ala', 8000); assert.equal(r2.kol, 2);
  // Stara runda w fazie strzal bez znacznika: najpierw go dostaje, nie pomija strzału od razu.
  const S3 = graImp(L, 1000), r3 = S3.runda; r3.faza = 'strzal'; r3.wyrzucony = 'a'; r3.out = ['a']; delete r3.strzalOd;
  assert.ok(L.uplynal(S3, 555000)); assert.equal(r3.faza, 'strzal'); assert.equal(r3.strzalOd, 555000);
});

test('impostor: ekran pisz ma zegar, aktywne „Dalej bez brakujących” i ostrzeżenie; strzal ma „Pomiń strzał”', () => {
  const { L, G } = impostor(), S = graImp(L, Date.now()), r = S.runda, a = api();
  let ekran = G.ekran(S, a);
  assert.equal(znajdz(ekran, n => n.attrs.id === 'zegar').length, 1);
  assert.ok(tekst(ekran).includes('brakuje jeszcze 4 skojarzenia'));
  const dalej = przyciski(ekran, 'Dalej bez brakujących'); assert.equal(dalej.length, 1); assert.ok(!dalej[0].attrs.disabled);
  dalej[0].attrs.onclick(); assert.equal(r.faza, 'gadka');
  r.faza = 'strzal'; r.wyrzucony = 'a'; r.out = ['a']; r.strzalOd = Date.now();
  ekran = G.ekran(S, a);
  assert.equal(znajdz(ekran, n => n.attrs.id === 'zegar').length, 1);
  const pomin = przyciski(ekran, 'Pomiń strzał'); assert.equal(pomin.length, 1);
  pomin[0].attrs.onclick(); assert.equal(r.faza, 'koniec'); assert.equal(r.wynik, 'zlapany');
  pomin[0].attrs.onclick(); assert.equal(r.faza, 'koniec');
  // Telefon dostaje odliczanie w fazach pisz i strzal.
  const S2 = graImp(L, Date.now()); assert.ok(L.widok(S2, 'b').zostalo >= 44);
  S2.runda.faza = 'strzal'; S2.runda.wyrzucony = 'a'; S2.runda.strzalOd = Date.now();
  assert.ok(L.widok(S2, 'a').zostalo >= 29);
});

test('pixel: odrzucona próba nie trzyma treści, host nadal może ją zaliczyć', () => {
  const r = P.nowa(ids, [0], 1, 30, 0);
  assert.equal(P.odp(r, 'a', 'sekretna próba', ['choinka'], 1000).ocena, 'zle');
  assert.deepEqual(r.odrzucone, [{ id: 'a', t: 1000 }]);
  assert.ok(P.zalicz(r, 'a')); assert.equal(r.wyn.a.t, 1000);
});

test('pixel: ekran nie pokazuje prób ani ich treści, „Zalicz” zostaje raz na gracza', () => {
  const ctx = { console, GRY: {}, MIN: 3, PIXEL: P, PIXEL_OBRAZY: [{ nazwa: 'choinka', aliasy: ['drzewko'], svg: '<svg/>' }], el, stworek: () => el('span', {}),
    minuty: () => '0:30', los: () => 0, tasuj: t => [...t],
    Image: class { constructor() { this.complete = false; } addEventListener() {} },
    document: { createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {} }) }) } };
  vm.createContext(ctx); vm.runInContext(kod('gry/pixel.js'), ctx);
  const G = ctx.GRY.pixel, teraz = Date.now(), r = P.nowa(ids, [0], 1, 30, teraz); r.ost = {};
  P.odp(r, 'a', 'sekretna próba', ['choinka'], teraz + 1000);
  P.odp(r, 'a', 'inna próba', ['choinka'], teraz + 4000); // po blokadzie, druga próba tego samego gracza
  const S = { nr: 1, uzyte: [], ile: 1, sek: 30, gracze: Object.fromEntries(ids.map(i => [i, { imie: imiona[i], kolor: 0 }])), runda: r };
  const ekran = G.ekran(S, api()), t = tekst(ekran);
  assert.ok(!t.includes('sekretna')); assert.ok(!t.includes('inna próba')); assert.ok(!t.includes('Pokaż próby')); assert.ok(!t.includes('Ukryj próby'));
  assert.equal(G.pokazProby, undefined);
  const zalicz = przyciski(ekran, 'Zalicz: Ala'); assert.equal(zalicz.length, 1);
  zalicz[0].attrs.onclick(); assert.ok(r.wyn.a); assert.equal(r.wyn.a.t, 4000);
});

// Decyzja po dyskusji: głosujemy czy jeszcze jedna kolejka na to samo hasło.
function doDecyzji(L, G) { const S = graImp(L), r = S.runda; for (const id of ids) G.odbierz(S, id, { typ: 'slowo', kol: 1, slowo: 'x' + id }); assert.equal(r.faza, 'gadka'); L.doDecyzji(r, 5000); return { S, r }; }
test('impostor: po dyskusji jest wybór, większość za głosowaniem otwiera głosowanie', () => {
  const { L, G } = impostor(), { S, r } = doDecyzji(L, G); assert.equal(r.faza, 'decyzja');
  assert.ok(G.odbierz(S, 'a', { typ: 'decyzja', kol: 1, co: 'glos' })); assert.ok(G.odbierz(S, 'b', { typ: 'decyzja', kol: 1, co: 'glos' }));
  assert.ok(G.odbierz(S, 'c', { typ: 'decyzja', kol: 1, co: 'kolejka' })); assert.equal(r.faza, 'decyzja');
  assert.equal(L.widok(S, 'a').moj, 'glos'); assert.equal(L.widok(S, 'd').oddane, 3);
  G.odbierz(S, 'd', { typ: 'decyzja', kol: 1, co: 'glos' }); assert.equal(r.faza, 'glos'); assert.equal(r.kol, 1);
});
test('impostor: większość za kolejką i remis dają nową kolejkę z tym samym hasłem', () => {
  const { L, G } = impostor(); let { S, r } = doDecyzji(L, G);
  for (const id of ['a', 'b', 'c']) G.odbierz(S, id, { typ: 'decyzja', kol: 1, co: 'kolejka' }); G.odbierz(S, 'd', { typ: 'decyzja', kol: 1, co: 'glos' });
  assert.equal(r.faza, 'pisz'); assert.equal(r.kol, 2); assert.equal(r.haslo, 'kot'); assert.equal(r.pominiete, 1);
  ({ S, r } = doDecyzji(L, G));
  for (const id of ['a', 'b']) G.odbierz(S, id, { typ: 'decyzja', kol: 1, co: 'glos' }); for (const id of ['c', 'd']) G.odbierz(S, id, { typ: 'decyzja', kol: 1, co: 'kolejka' });
  assert.equal(r.faza, 'pisz'); assert.equal(r.kol, 2); // remis = jeszcze kolejka
});
test('impostor: host przesądza, czas bez wyborów prowadzi do głosowania, limit kolejek omija decyzję', () => {
  const { L, G } = impostor(); let { S, r } = doDecyzji(L, G);
  G.odbierz(S, 'a', { typ: 'decyzja', kol: 1, co: 'glos' }); L.zamknijDecyzje(S, 6000, 'kolejka'); assert.equal(r.faza, 'pisz');
  ({ S, r } = doDecyzji(L, G)); assert.equal(L.uplynal(S, 5000 + 19000), false); assert.ok(L.uplynal(S, 5000 + 20000)); assert.equal(r.faza, 'glos');
  ({ S, r } = doDecyzji(L, G)); L.zamknijDecyzje(S, 6000, 'glos'); assert.equal(r.faza, 'glos');
  const S2 = graImp(L), r2 = S2.runda; for (const id of ids) G.odbierz(S2, id, { typ: 'slowo', kol: 1, slowo: 'y' + id }); r2.pominiete = 3; L.doDecyzji(r2, 1); assert.equal(r2.faza, 'glos');
  const S3 = graImp(L), r3 = S3.runda; for (const id of ids) G.odbierz(S3, id, { typ: 'slowo', kol: 1, slowo: 'z' + id }); L.doDecyzji(r3, 1);
  assert.equal(G.odbierz(S3, 'a', { typ: 'decyzja', kol: 1, co: 'zle' }), false); assert.equal(G.odbierz(S3, 'a', { typ: 'glos', kol: 1, na: 'b' }), false);
});
test('impostor: bot wybiera w fazie decyzji, ekran i telefon mają przyciski wyboru', () => {
  const { L, G } = impostor(), { S, r } = doDecyzji(L, G);
  const m = G.bot(S, 'b'); assert.equal(m.typ, 'decyzja'); assert.ok(['glos', 'kolejka'].includes(m.co));
  const ek = G.ekran(S, api()); assert.ok(przyciski(ek, 'Host: głosujemy').length && przyciski(ek, 'Host: jeszcze kolejka').length);
  const tel = G.telefon(L.widok(S, 'b'), { odpowiedzi: (lista) => el('div', {}, lista.map(([i, n]) => el('button', {}, n))), pewnie() {}, koniecCzasu: 0, szkic: '' });
  assert.ok(przyciski(tel, 'Głosujemy').length && przyciski(tel, 'Jeszcze jedna kolejka').length);
  przyciski(ek, 'Host: jeszcze kolejka')[0].attrs.onclick(); assert.equal(r.faza, 'pisz');
});

test('Impostor: głosowanie ma limit 30 s i zamyka się mimo braku głosów', () => {
  const { L } = impostor(), S = graImp(L, 1000), r = S.runda;
  r.faza = 'gadka'; L.glosowanie(r); assert.equal(r.faza, 'glos'); assert.equal(r.glosOd, 0);
  assert.ok(L.uplynal(S, 5000)); assert.equal(r.glosOd, 5000);
  assert.ok(!L.uplynal(S, 5000 + 29999)); assert.equal(r.faza, 'glos');
  assert.ok(L.uplynal(S, 5000 + 30000)); assert.notEqual(r.faza, 'glos');
});

test('Impostor: ekran głosowania ma zegar i zawsze aktywny przycisk zakończenia', () => {
  const { L, G } = impostor(), S = graImp(L, 1000), r = S.runda;
  r.faza = 'gadka'; L.glosowanie(r); L.uplynal(S, 5000);
  const ek = G.ekran(S, api());
  assert.ok(znajdz(ek, n => n.attrs && n.attrs.id === 'zegar').length, 'zegar na TV');
  const przycisk = przyciski(ek, 'Zakończ głosowanie')[0];
  assert.ok(przycisk); assert.ok(!przycisk.attrs.disabled);
});
