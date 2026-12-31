// Państwa-miasta: losowa litera, kategorie, wszyscy piszą naraz. Bez sieci i ekranu (testy: tests/panstwa.test.js).
const PANSTWA = (() => {
  const LITERY = 'ABCDEFGHIJKLMNOPRSTUWZ'.split('');
  // Kolejność ma znaczenie: ustawienie „Kategorie” bierze pierwsze 5, 7 albo 10.
  const KATEGORIE = ['Państwo', 'Miasto', 'Zwierzę', 'Imię', 'Rzecz', 'Roślina', 'Zawód', 'Jedzenie', 'Rzeka', 'Marka'];
  const PKT = { sam: 15, unikat: 10, powtorka: 5 }, DOGRYWKA = 10000;
  const tasuj = (t, los) => { const o = t.slice(); for (let i = o.length - 1; i > 0; i--) { const j = los(i + 1); [o[i], o[j]] = [o[j], o[i]]; } return o; };
  const litera = s => TEKST.czysty(s).charAt(0);
  const klucz = (id, k) => id + ':' + k;
  function runda(r, teraz) { r.litera = r.litery[r.kol]; r.odp = {}; r.odrzut = {}; r.stop = null; r.start = teraz; r.koniecCzasu = teraz + r.T; r.pkt = null; r.faza = 'pisz'; }
  function nowa(ids, ile, ileKat, sek, teraz, los = n => Math.floor(Math.random() * n)) {
    const r = { gracze: ids, ile: Math.min(ile, LITERY.length), kat: KATEGORIE.slice(0, ileKat), T: sek * 1000, kol: 0, hist: [], miejsca: [] };
    r.litery = tasuj(LITERY, los).slice(0, r.ile); runda(r, teraz); return r;
  }
  // Odpowiedź ma dokładnie jedno pole na kategorię. Przyjmujemy tylko raz od gracza.
  function odp(r, id, tab, teraz) {
    if (r.faza !== 'pisz' || !r.gracze.includes(id) || r.odp[id] || !Array.isArray(tab)) return false;
    r.odp[id] = r.kat.map((_, i) => String(tab[i] ?? '').trim().slice(0, 40));
    if (r.odp[id].every(Boolean) && !r.stop) { r.stop = id; r.koniecCzasu = Math.min(r.koniecCzasu, teraz + DOGRYWKA); }
    return true;
  }
  const gotowa = (r, zywy = () => true) => r.gracze.filter(zywy).every(i => r.odp[i]);
  const wazna = (r, id, k) => { const o = r.odp[id]?.[k]; return !!o && litera(o) === litera(r.litera) && !r.odrzut[klucz(id, k)]; };
  // Punkty tej rundy: { id: { pkt: [..], razem } }. 15 gdy tylko Ty masz poprawną, 10 unikat, 5 gdy ktoś ma to samo.
  function policz(r) {
    const w = Object.fromEntries(r.gracze.map(i => [i, { pkt: r.kat.map(() => 0), razem: 0 }]));
    r.kat.forEach((_, k) => {
      const ok = r.gracze.filter(i => wazna(r, i, k));
      ok.forEach(i => { const same = ok.filter(j => TEKST.rowne(r.odp[j][k], r.odp[i][k])).length; w[i].pkt[k] = ok.length === 1 ? PKT.sam : same > 1 ? PKT.powtorka : PKT.unikat; });
    });
    r.gracze.forEach(i => { w[i].razem = w[i].pkt.reduce((a, b) => a + b, 0); });
    return w;
  }
  function zamknij(r) { if (r.faza !== 'pisz') return false; r.odp = Object.fromEntries(r.gracze.map(i => [i, r.odp[i] || r.kat.map(() => '')])); r.faza = 'wynik'; r.pkt = policz(r); return true; }
  // Host: odrzuć (albo przywróć) odpowiedź, np. gdy to nie jest państwo.
  function odrzuc(r, id, k) { if (r.faza !== 'wynik' || !r.odp[id]?.[k]) return false; const c = klucz(id, k); if (r.odrzut[c]) delete r.odrzut[c]; else r.odrzut[c] = true; r.pkt = policz(r); return true; }
  const suma = (r, id) => r.hist.reduce((a, h) => a + (h[id]?.razem || 0), 0) + (r.faza === 'wynik' && r.pkt ? r.pkt[id].razem : 0);
  function dalej(r, teraz) {
    if (r.faza !== 'wynik') return false; r.hist.push(r.pkt); r.kol++;
    if (r.kol >= r.ile) { r.faza = 'koniec'; r.pkt = null; r.miejsca = r.gracze.slice().sort((a, b) => suma(r, b) - suma(r, a)); return true; }
    runda(r, teraz); return true;
  }
  return { LITERY, KATEGORIE, PKT, DOGRYWKA, nowa, odp, gotowa, zamknij, odrzuc, policz, suma, dalej, wazna, litera };
})();
if (typeof module !== 'undefined') module.exports = PANSTWA;
