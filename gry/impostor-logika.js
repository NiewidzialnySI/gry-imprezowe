// Zasady Impostora bez sieci i ekranu, żeby dało się je testować.
const MAX_POMIN = 3, DALEJ = 'dalej';
const maxImp = n => Math.max(1, Math.floor((n - 1) / 2));
const baza = gra => { const b = gra.wlasne?.length ? { ...HASLA, 'Własne': gra.wlasne } : HASLA, w = Object.entries(b).filter(([k]) => !gra.bez?.includes(k)); return w.length ? w : Object.entries(HASLA); };
// Własne hasła: jedno w linii, „hasło | podpowiedź” (podpowiedź nieobowiązkowa).
const czytajWlasne = t => { const byl = new Set(); return String(t).split('\n').map(l => l.split(/[|;]/).map(x => x.trim().slice(0, 40))).filter(([h]) => h && !byl.has(norm(h)) && byl.add(norm(h))).slice(0, 500).map(([h, p]) => [h, p || '']); };

function nowaRunda(gra, ids) {
  if (ids.length < MIN) throw Error('Za mało osób');
  const wszystkie = baza(gra).flatMap(([k, l]) => l.map(([h, p]) => ({ kat: k, haslo: h, podp: p })));
  let wolne = wszystkie.filter(x => !gra.uzyte.includes(x.haslo));
  if (!wolne.length) { gra.uzyte = []; wolne = wszystkie; }
  const x = wolne[los(wolne.length)], max = maxImp(ids.length), ile = gra.ileImp === 'los' ? 1 + los(max) : Math.min(gra.ileImp, max);
  let inne = baza(gra).find(([k]) => k === x.kat)[1].map(i => i[0]).filter(h => h !== x.haslo);
  if (inne.length < 5) inne = [...new Set([...inne, ...Object.values(HASLA).flat().map(i => i[0])])].filter(h => h !== x.haslo);
  gra.uzyte.push(x.haslo); gra.nr++;
  gra.runda = { ...x, opcje: tasuj([x.haslo, ...tasuj(inne).slice(0, 11)]), imp: tasuj(ids).slice(0, ile), tajne: gra.ileImp === 'los' && max > 1, gracze: tasuj(ids), out: [], kol: 1, pominiete: 0, slowa: [{}], glosy: {}, faza: 'pisz', koniecCzasu: 0, strzal: null, wynik: null, info: '' };
}
const zywi = r => r.gracze.filter(i => !r.out.includes(i));
function wpisz(r, kto, slowo) {
  slowo = String(slowo || '').trim().replace(/\s+/g, ' ').slice(0, 24);
  if (r.faza !== 'pisz' || !zywi(r).includes(kto) || !slowo || r.slowa[r.kol - 1][kto]) return false;
  r.slowa[r.kol - 1][kto] = slowo; return true;
}
const dyskusja = (r, sek) => { if (r.faza === 'pisz') { r.faza = 'gadka'; r.koniecCzasu = Date.now() + sek * 1000; } };
const glosowanie = r => { if (r.faza === 'gadka') { r.faza = 'glos'; r.glosy = {}; } };
const moznaDalej = r => r.pominiete < MAX_POMIN;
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
const kolejka = (r, info) => { r.kol++; r.slowa.push({}); r.glosy = {}; r.faza = 'pisz'; r.info = info; };
// Remis albo „jeszcze kolejka”: gracie dalej tym samym hasłem. Trzy razy na rundę, potem impostor ucieka.
function zamknijGlosy(gra) {
  const r = gra.runda; if (r.faza !== 'glos') return;
  const { wybor } = zlicz(r), im = i => gra.gracze[i]?.imie || '?';
  if (!wybor || wybor === DALEJ) {
    if (!moznaDalej(r)) return koniec(gra, 'uciekl');
    r.pominiete++; return kolejka(r, wybor ? 'Nikt nie wypada. Gracie dalej.' : 'Remis. Nikt nie wypada.');
  }
  r.out.push(wybor); r.wyrzucony = wybor;
  if (r.imp.includes(wybor) && gra.szansa) { r.faza = 'strzal'; return; }
  poWyrzuceniu(gra, im(wybor));
}
// Ekipa wygrywa, gdy wypadli wszyscy impostorzy. Impostorzy, gdy jest ich tylu co reszty.
function poWyrzuceniu(gra, imie) {
  const r = gra.runda, z = zywi(r), imp = z.filter(i => r.imp.includes(i)).length;
  if (!imp) return koniec(gra, 'zlapany');
  if (imp * 2 >= z.length) return koniec(gra, 'pomylka');
  kolejka(r, r.imp.includes(r.wyrzucony) ? `${imie} wypada. To był impostor, ale nie ostatni!` : `${imie} wypada. To nie był impostor!`);
}
function strzal(gra, kto, haslo) {
  const r = gra.runda; if (r.faza !== 'strzal' || kto !== r.wyrzucony || !r.opcje.includes(haslo)) return false;
  r.strzal = haslo; haslo === r.haslo ? koniec(gra, 'zgadl') : poWyrzuceniu(gra, gra.gracze[kto]?.imie || '?'); return true;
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
  if (r.faza === 'pisz') w.moje = r.slowa[r.kol - 1][id] || null;
  if (r.faza === 'gadka') w.zostalo = Math.max(0, Math.ceil((r.koniecCzasu - Date.now()) / 1000));
  if (r.faza === 'glos') Object.assign(w, { moj: r.glosy[id] || null, dalej: moznaDalej(r), kto: zywi(r).filter(i => i !== id).map(i => [i, im(i), gra.gracze[i]?.kolor]) });
  if (r.faza === 'strzal') { w.kto = im(r.wyrzucony); if (id === r.wyrzucony) w.opcje = r.opcje; }
  if (r.faza === 'koniec') Object.assign(w, { haslo: r.haslo, kat: r.kat, kto: r.imp.map(im).join(', '), ilu: r.imp.length, wynik: r.wynik, wygrana: imp === (r.wynik !== 'zlapany') });
  return w;
}
const NAPIS = { uciekl: 'Impostor uciekł!', pomylka: 'Impostor was przechytrzył!', zgadl: 'Impostor odgadł hasło!', zlapany: 'Ekipa wygrywa!' };
