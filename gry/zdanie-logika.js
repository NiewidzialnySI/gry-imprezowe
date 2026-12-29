// Zasady „Czyje to zdanie?” bez sieci i ekranu (testy: tests/zdanie.test.js).
const ZDANIE = (() => {
  const CZAS = { pisz: 60, zgaduj: 60 };
  const nowa = (ids, pytania, teraz) => ({ gracze: ids, pytania, kol: 0, faza: 'pisz', start: teraz, odp: [], wpisane: {}, tipy: {}, historia: [], pominiete: false });
  const tekst = t => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  function pisz(r, id, t) { const x = tekst(t); if (r.faza !== 'pisz' || !r.gracze.includes(id) || r.wpisane[id] || !x) return false; r.wpisane[id] = x; return true; }
  const wszyscyPisali = r => r.gracze.every(id => r.wpisane[id]);
  // Odpowiedzi w losowej kolejności. Mniej niż 3 odpowiedzi: pytanie pomijamy bez ujawniania odpowiedzi ani autorów.
  function doZgadywania(r, los, teraz) {
    const o = Object.entries(r.wpisane).map(([a, t]) => ({ a, t }));
    for (let i = o.length - 1; i > 0; i--) { const j = los(i + 1); [o[i], o[j]] = [o[j], o[i]]; }
    r.tipy = {}; r.start = teraz;
    if (o.length < 3) { r.odp = []; r.pominiete = true; podlicz(r); return; }
    r.odp = o; r.pominiete = false; r.faza = 'zgaduj';
  }
  // mapa: { indeksOdpowiedzi: idAutora }. Własnych odpowiedzi i samego siebie jako autora nie przyjmujemy.
  function zgaduj(r, id, mapa) {
    if (r.faza !== 'zgaduj' || !r.gracze.includes(id) || !mapa || typeof mapa !== 'object' || r.tipy[id]) return false;
    const czysta = {}; for (const [i, a] of Object.entries(mapa)) { const o = r.odp[+i]; if (o && o.a !== id && r.gracze.includes(a) && a !== id) czysta[i] = a; }
    r.tipy[id] = czysta; return true;
  }
  const wszyscyZgadli = r => r.gracze.filter(id => r.wpisane[id]).concat(r.gracze.filter(id => !r.wpisane[id])).every(id => r.tipy[id]);
  function podlicz(r) {
    const trafione = {}, zmylone = {};
    for (const [id, m] of Object.entries(r.tipy)) for (const [i, a] of Object.entries(m)) { if (r.odp[+i].a === a) trafione[id] = (trafione[id] || 0) + 1; else zmylone[r.odp[+i].a] = (zmylone[r.odp[+i].a] || 0) + 1; }
    r.trafione = trafione; r.zmylone = zmylone; r.faza = 'wynik'; r.historia.push(trafione); return trafione;
  }
  const suma = r => { const s = {}; for (const h of r.historia) for (const [id, n] of Object.entries(h)) s[id] = (s[id] || 0) + n; return s; };
  const nastepna = (r, teraz) => { if (r.kol + 1 >= r.pytania.length) { r.faza = 'koniec'; return; } r.kol++; r.faza = 'pisz'; r.start = teraz; r.odp = []; r.wpisane = {}; r.tipy = {}; r.trafione = {}; r.zmylone = {}; r.pominiete = false; };
  const ktoTrafil = (r, i) => Object.entries(r.tipy).filter(([, m]) => m[i] === r.odp[i].a).map(([id]) => id);
  return { CZAS, nowa, pisz, wszyscyPisali, doZgadywania, zgaduj, wszyscyZgadli, podlicz, suma, nastepna, ktoTrafil };
})();
if (typeof module !== 'undefined') module.exports = ZDANIE;
