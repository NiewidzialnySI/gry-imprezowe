// Zasady „Teleturnieju żyć” (silnik pytań z quiz-logika.js) bez sieci i ekranu (testy: tests/teleturniej.test.js).
const TELE = (() => {
  const T = { wsz: 15, jeden: 15, final: 10 }, PKT = [10, 6, 4, 3, 2, 1];
  const nowa = (ids, zycia, pyt, spec, teraz, dolosuj = null) => ({ gracze: ids, zycia: Object.fromEntries(ids.map(i => [i, zycia])), odpadl: [], pyt, spec, dolosuj, kol: 0, licznik: 0, faza: 'pyt', tryb: 'wsz', kto: ids, ofiara: null, chooser: null, odp: {}, start: teraz, T: T.wsz * 1000, wynik: null, miejsca: [], special: false, specKol: -1, ostatni: null });
  const zywi = r => r.gracze.filter(i => r.zycia[i] > 0);
  const aktualne = r => r.special ? r.spec[r.specKol] : r.pyt[r.kol];
  // Kolejne pytanie z puli; po wyczerpaniu dolosuj kolejną paczkę (r.dolosuj), a bez niej przetasuj pulę od nowa.
  // Pierwsze pytanie nowej puli nie może być tym samym co ostatnie zadane (jeśli pula ma coś innego).
  function nastepne(r) {
    if (r.kol + 1 < r.pyt.length) { r.kol++; return; }
    const poprz = r.pyt[r.kol], niePoprz = l => { if (l[0]?.q !== poprz?.q) return; const j = l.findIndex(p => p.q !== poprz.q); if (j > 0) [l[0], l[j]] = [l[j], l[0]]; };
    const nowe = r.dolosuj ? r.dolosuj() : null;
    if (nowe?.length) { niePoprz(nowe); r.kol = r.pyt.length; r.pyt.push(...nowe); return; }
    for (let i = r.pyt.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r.pyt[i], r.pyt[j]] = [r.pyt[j], r.pyt[i]]; }
    niePoprz(r.pyt);
    r.kol = 0;
  }
  function pytanie(r, kto, tryb, teraz, ofiara = null) {
    r.faza = 'pyt'; r.tryb = tryb; r.kto = kto; r.ofiara = ofiara; r.odp = {}; r.start = teraz; r.wynik = null; r.chooser = null; r.licznik++;
    const spec = tryb === 'wsz' && zywi(r).length >= 3 && r.licznik % 5 === 0 && r.specKol + 1 < r.spec.length;
    r.special = spec; if (spec) { r.specKol++; r.kto = r.gracze.slice(); } else if (r.licznik > 1) nastepne(r);
    r.T = (tryb === 'final' ? T.final : tryb === 'wsz' ? T.wsz : T.jeden) * 1000;
  }
  const odp = (r, id, i, teraz) => { const p = aktualne(r); if (r.faza !== 'pyt' || !r.kto.includes(id) || r.odp[id] || !Number.isInteger(i) || i < 0 || i >= p.opcje.length) return false; r.odp[id] = { i, t: teraz - r.start }; return true; };
  const gotowe = r => r.kto.every(i => r.odp[i]);
  function strata(r, id) { if (!(r.zycia[id] > 0)) return; r.zycia[id]--; if (r.zycia[id] === 0) r.odpadl.push(id); }
  // Pytanie specjalne: poprawna jest osoba z największą liczbą głosów (remis: wymaga hosta, k = null).
  function specjalne(r) { const p = aktualne(r), c = p.opcje.map(() => 0); Object.values(r.odp).forEach(o => c[o.i]++); const max = Math.max(...c), top = c.map((x, i) => x === max ? i : -1).filter(i => i >= 0); p.k = top.length === 1 && max > 0 ? top[0] : null; return p.k; }
  function zamknij(r, zal = []) {
    const p = aktualne(r), poprawni = r.kto.filter(i => (r.odp[i] && r.odp[i].i === p.k) || zal.includes(i)), bledni = r.kto.filter(i => !poprawni.includes(i)), zdarz = [];
    const przed = zywi(r);
    if (r.tryb === 'wsz') { const nowi = przed.filter(i => bledni.includes(i)); if (nowi.length === przed.length) zdarz.push('anulowane'); else nowi.forEach(i => { strata(r, i); zdarz.push(['traci', i]); }); }
    else if (r.tryb === 'wskaz' || r.tryb === 'final') { bledni.forEach(i => { strata(r, i); zdarz.push(['traci', i]); }); }
    else if (r.tryb === 'wezme') { if (poprawni.length) { strata(r, r.ofiara); zdarz.push(['traci', r.ofiara]); } else { strata(r, r.kto[0]); zdarz.push(['traci', r.kto[0]]); } }
    const rank = poprawni.filter(i => r.odp[i]).sort((a, b) => r.odp[a].t - r.odp[b].t);
    r.ostatni = r.tryb === 'wsz' && !r.special ? rank[0] || (poprawni[0] ?? null) : null; r.wynik = { poprawni, bledni, zdarz }; r.faza = 'wynik';
    if (zywi(r).length <= 1) { r.faza = 'koniec'; r.miejsca = [...zywi(r), ...[...r.odpadl].reverse()]; }
  }
  // Po wyniku: kto wybiera, finał, czy kolejne pytanie dla wszystkich.
  function dalej(r, teraz) {
    if (r.faza !== 'wynik') return false; const z = zywi(r);
    if (z.length === 2) { const nast = r.tryb === 'final' ? z[(z.indexOf(r.kto[0]) + 1) % 2] : z[0]; pytanie(r, [nast], 'final', teraz); return true; }
    if (r.tryb === 'wsz' && r.ostatni && z.includes(r.ostatni) && !r.special) { r.faza = 'wybor'; r.chooser = r.ostatni; r.start = teraz; return true; }
    pytanie(r, z, 'wsz', teraz); return true;
  }
  // Host: zalicz mimo wszystko, czyli oddaj życie straconemu w tym pytaniu.
  function cofnij(r, id) { const z = r.wynik?.zdarz.findIndex(e => Array.isArray(e) && e[1] === id); if (z == null || z < 0) return false; r.zycia[id]++; r.odpadl = r.odpadl.filter(x => x !== id); r.wynik.zdarz.splice(z, 1); if (r.faza === 'koniec') { r.faza = 'wynik'; r.miejsca = []; } return true; }
  const kandydaci = r => zywi(r).filter(i => i !== r.chooser);
  function wybor(r, id, tryb, cel, teraz) {
    if (r.faza !== 'wybor' || id !== r.chooser || !kandydaci(r).includes(cel)) return false;
    if (tryb === 'wskaz') pytanie(r, [cel], 'wskaz', teraz); else if (tryb === 'wezme') pytanie(r, [id], 'wezme', teraz, cel); else return false; return true;
  }
  return { T, PKT, nowa, zywi, aktualne, pytanie, odp, gotowe, specjalne, zamknij, cofnij, dalej, kandydaci, wybor };
})();
if (typeof module !== 'undefined') module.exports = TELE;
