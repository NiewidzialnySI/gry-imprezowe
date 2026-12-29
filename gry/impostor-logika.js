// Zasady Impostora bez sieci i ekranu, żeby dało się je testować.
const MAX_POMIN = 3, DALEJ = 'dalej', PISZ_SEK = 45, STRZAL_SEK = 30, DECYZJA_SEK = 20, GLOS_SEK = 30, ZA_GLOSEM = 'glos', ZA_KOLEJKA = 'kolejka';
const maxImp = n => Math.max(1, Math.floor((n - 1) / 2));
const baza = gra => { const b = gra.wlasne?.length ? { ...HASLA, 'Własne': gra.wlasne } : HASLA, w = Object.entries(b).filter(([k]) => !gra.bez?.includes(k)); return w.length ? w : Object.entries(HASLA); };
// Własne hasła: jedno w linii, „hasło | podpowiedź” (podpowiedź nieobowiązkowa).
const czytajWlasne = t => { const byl = new Set(); return String(t).split('\n').map(l => l.split(/[|;]/).map(x => x.trim().slice(0, 40))).filter(([h]) => h && !byl.has(norm(h)) && byl.add(norm(h))).slice(0, 500).map(([h, p]) => [h, p || '']); };

function nowaRunda(gra, ids, teraz = Date.now()) {
  if (ids.length < MIN) throw Error('Za mało osób');
  const wszystkie = baza(gra).flatMap(([k, l]) => l.map(([h, p]) => ({ kat: k, haslo: h, podp: p })));
  let wolne = wszystkie.filter(x => !gra.uzyte.includes(x.haslo));
  if (!wolne.length) { gra.uzyte = []; wolne = wszystkie; }
  const x = wolne[los(wolne.length)], max = maxImp(ids.length), ile = gra.ileImp === 'los' ? 1 + los(max) : Math.min(gra.ileImp, max);
  let inne = baza(gra).find(([k]) => k === x.kat)[1].map(i => i[0]).filter(h => h !== x.haslo);
  if (inne.length < 5) inne = [...new Set([...inne, ...Object.values(HASLA).flat().map(i => i[0])])].filter(h => h !== x.haslo);
  gra.uzyte.push(x.haslo); gra.nr++;
  gra.runda = { ...x, opcje: tasuj([x.haslo, ...tasuj(inne).slice(0, 11)]), imp: tasuj(ids).slice(0, ile), tajne: gra.ileImp === 'los' && max > 1, gracze: tasuj(ids), out: [], kol: 1, pominiete: 0, slowa: [{}], glosy: {}, faza: 'pisz', piszOd: teraz, strzalOd: 0, koniecCzasu: 0, strzal: null, wynik: null, info: '' };
}
const zywi = r => r.gracze.filter(i => !r.out.includes(i));
function wpisz(r, kto, slowo) {
  slowo = String(slowo || '').trim().replace(/\s+/g, ' ').slice(0, 24);
  if (r.faza !== 'pisz' || !zywi(r).includes(kto) || !slowo || r.slowa[r.kol - 1][kto]) return false;
  r.slowa[r.kol - 1][kto] = slowo; return true;
}
const dyskusja = (r, sek, teraz = Date.now()) => { if (r.faza === 'pisz') { r.faza = 'gadka'; r.koniecCzasu = teraz + sek * 1000; } };
// Limity czasu pisania i strzału. Stara zapisana runda bez znacznika dostaje go przy pierwszym sprawdzeniu, zamiast od razu tracić czas.
const terminPisz = r => r.piszOd ? r.piszOd + PISZ_SEK * 1000 : 0;
const terminGlosu = r => r.glosOd ? r.glosOd + GLOS_SEK * 1000 : 0;
const terminStrzal = r => r.strzalOd ? r.strzalOd + STRZAL_SEK * 1000 : 0;
function uplynal(gra, teraz = Date.now()) {
  const r = gra.runda; if (!r) return false;
  if (r.faza === 'pisz') { if (!r.piszOd) { r.piszOd = teraz; return true; } if (teraz >= terminPisz(r)) { dyskusja(r, gra.sek, teraz); return true; } }
  if (r.faza === 'decyzja') { if (!r.decyzjaOd) { r.decyzjaOd = teraz; return true; } if (teraz >= terminDecyzji(r)) { zamknijDecyzje(gra, teraz); return true; } }
  if (r.faza === 'glos') { if (!r.glosOd) { r.glosOd = teraz; return true; } if (teraz >= terminGlosu(r)) { zamknijGlosy(gra, teraz); return true; } }
  if (r.faza === 'strzal') { if (!r.strzalOd) { r.strzalOd = teraz; return true; } if (teraz >= terminStrzal(r)) { poWyrzuceniu(gra, gra.gracze[r.wyrzucony]?.imie || '?', teraz); return true; } }
  return false;
}
const glosowanie = r => { if (r.faza === 'gadka') { r.faza = 'glos'; r.glosy = {}; r.glosOd = 0; } };
const moznaDalej = r => r.pominiete < MAX_POMIN;
// Po dyskusji każdy żywy gracz wybiera na telefonie: głosujemy albo jeszcze jedna kolejka na to samo hasło.
// Gdy limit kolejek (MAX_POMIN) jest wyczerpany, wyboru nie ma i od razu jest głosowanie.
function doDecyzji(r, teraz = Date.now()) {
  if (r.faza !== 'gadka') return;
  if (!moznaDalej(r)) return glosowanie(r);
  r.faza = 'decyzja'; r.decyzje = {}; r.decyzjaOd = teraz;
}
function decyduj(r, kto, co) {
  if (r.faza !== 'decyzja' || !zywi(r).includes(kto) || ![ZA_GLOSEM, ZA_KOLEJKA].includes(co)) return false;
  r.decyzje[kto] = co; return true;
}
const terminDecyzji = r => r.decyzjaOd ? r.decyzjaOd + DECYZJA_SEK * 1000 : 0;
// Większość decyduje, remis to jeszcze jedna kolejka. Bez żadnego wyboru (upływ czasu) idziemy do głosowania.
// `wymus` ('glos' albo 'kolejka') to decyzja hosta, która przesądza.
function zamknijDecyzje(gra, teraz = Date.now(), wymus = null) {
  const r = gra.runda; if (!r || r.faza !== 'decyzja') return;
  const z = zywi(r), za = z.filter(i => r.decyzje[i] === ZA_GLOSEM).length, kol = z.filter(i => r.decyzje[i] === ZA_KOLEJKA).length;
  const kolejkaTak = wymus ? wymus === ZA_KOLEJKA : kol > 0 && kol >= za;
  if (kolejkaTak && moznaDalej(r)) { r.pominiete++; return kolejka(r, 'Ekipa chce jeszcze jedną kolejkę na to samo hasło.', teraz); }
  r.faza = 'glos'; r.glosy = {}; r.glosOd = 0;
}
function glosuj(r, kto, na) {
  if (r.faza !== 'glos' || kto === na || !zywi(r).includes(kto) || !(na === DALEJ ? moznaDalej(r) : zywi(r).includes(na))) return false;
  r.glosy[kto] = na; return true;
}
function zlicz(r) {
  const ile = {}; for (const na of Object.values(r.glosy)) ile[na] = (ile[na] || 0) + 1;
  const max = Math.max(0, ...Object.values(ile)), top = Object.keys(ile).filter(k => ile[k] === max);
  return { ile, wybor: top.length === 1 ? top[0] : null };
}
function koniec(gra, wynik) {
  const r = gra.runda, imp = wynik !== 'zlapany'; r.faza = 'koniec'; r.wynik = wynik;
  gra.bilans[imp ? 'imp' : 'ekipa']++;
  r.gracze.filter(i => r.imp.includes(i) === imp).forEach(i => gra.gracze[i] && gra.gracze[i].wyg++);
}
const kolejka = (r, info, teraz = Date.now()) => { r.kol++; r.slowa.push({}); r.glosy = {}; r.faza = 'pisz'; r.piszOd = teraz; r.info = info; };
// Remis albo „jeszcze kolejka”: gracie dalej tym samym hasłem. Trzy razy na rundę, potem impostor ucieka.
function zamknijGlosy(gra, teraz = Date.now()) {
  const r = gra.runda; if (r.faza !== 'glos') return;
  const { wybor } = zlicz(r), im = i => gra.gracze[i]?.imie || '?';
  if (!wybor || wybor === DALEJ) {
    if (!moznaDalej(r)) return koniec(gra, 'uciekl');
    r.pominiete++; return kolejka(r, wybor ? 'Nikt nie wypada. Gracie dalej.' : 'Remis. Nikt nie wypada.', teraz);
  }
  r.out.push(wybor); r.wyrzucony = wybor;
  if (r.imp.includes(wybor) && gra.szansa) { r.faza = 'strzal'; r.strzalOd = teraz; return; }
  poWyrzuceniu(gra, im(wybor), teraz);
}
// Ekipa wygrywa, gdy wypadli wszyscy impostorzy. Impostorzy, gdy jest ich tylu co reszty.
function poWyrzuceniu(gra, imie, teraz = Date.now()) {
  const r = gra.runda; if (!['glos', 'strzal'].includes(r.faza)) return;
  const z = zywi(r), imp = z.filter(i => r.imp.includes(i)).length;
  if (!imp) return koniec(gra, 'zlapany');
  if (imp * 2 >= z.length) return koniec(gra, 'pomylka');
  kolejka(r, r.imp.includes(r.wyrzucony) ? `${imie} wypada. To był impostor, ale nie ostatni!` : `${imie} wypada. To nie był impostor!`, teraz);
}
function strzal(gra, kto, haslo, teraz = Date.now()) {
  const r = gra.runda; if (r.faza !== 'strzal' || kto !== r.wyrzucony || !r.opcje.includes(haslo)) return false;
  r.strzal = haslo; haslo === r.haslo ? koniec(gra, 'zgadl') : poWyrzuceniu(gra, gra.gracze[kto]?.imie || '?', teraz); return true;
}
// To, co wolno wiedzieć danemu telefonowi. Impostor nie dostaje hasła przed końcem.
function widok(gra, id) {
  const g = gra.gracze[id], r = gra.runda, w = { faza: 'lobby', nr: gra.nr, wyg: g.wyg, imie: g.imie };
  if (!r) return w;
  if (!r.gracze.includes(id)) return { ...w, faza: 'czekaj' };
  const imp = r.imp.includes(id), im = i => gra.gracze[i]?.imie || '?', out = r.out.includes(id);
  Object.assign(w, { faza: r.faza, kol: r.kol, info: r.info, imp, out, haslo: imp ? null : r.haslo, kat: !imp ? r.kat : null });
  if (imp) { w.podp = gra.podp === 'slowo' ? r.podp || r.kat : gra.podp === 'kat' ? r.kat : null; w.inni = gra.znaja ? r.imp.filter(i => i !== id).map(im) : []; }
  // Słowa bieżącej kolejki są jawne dopiero, gdy wszyscy skończą pisać.
  w.slowa = r.gracze.map(i => [im(i), r.slowa.slice(0, r.faza === 'pisz' ? r.kol - 1 : r.kol).map(s => s[i] || '–')]);
  if (r.faza === 'pisz') { w.moje = r.slowa[r.kol - 1][id] || null; w.zostalo = terminPisz(r) ? Math.max(0, Math.ceil((terminPisz(r) - Date.now()) / 1000)) : PISZ_SEK; }
  if (r.faza === 'gadka') w.zostalo = Math.max(0, Math.ceil((r.koniecCzasu - Date.now()) / 1000));
  if (r.faza === 'strzal') w.zostalo = terminStrzal(r) ? Math.max(0, Math.ceil((terminStrzal(r) - Date.now()) / 1000)) : STRZAL_SEK;
  if (r.faza === 'decyzja') Object.assign(w, { moj: r.decyzje[id] || null, zostalo: terminDecyzji(r) ? Math.max(0, Math.ceil((terminDecyzji(r) - Date.now()) / 1000)) : DECYZJA_SEK, oddane: Object.keys(r.decyzje).length, uprawnieni: zywi(r).length });
  if (r.faza === 'glos') Object.assign(w, { moj: r.glosy[id] || null, zostalo: terminGlosu(r) ? Math.max(0, Math.ceil((terminGlosu(r) - Date.now()) / 1000)) : GLOS_SEK, dalej: moznaDalej(r), kto: zywi(r).filter(i => i !== id).map(i => [i, im(i), gra.gracze[i]?.postac]) });
  if (r.faza === 'strzal') { w.kto = im(r.wyrzucony); if (id === r.wyrzucony) w.opcje = r.opcje; }
  if (r.faza === 'koniec') Object.assign(w, { haslo: r.haslo, kat: r.kat, kto: r.imp.map(im).join(', '), ilu: r.imp.length, wynik: r.wynik, wygrana: imp === (r.wynik !== 'zlapany') });
  return w;
}
const NAPIS = { uciekl: 'Impostor uciekł!', pomylka: 'Impostor was przechytrzył!', zgadl: 'Impostor odgadł hasło!', zlapany: 'Ekipa wygrywa!' };
