// Podłoga: plansza 4×4 z kategoriami, dwie drużyny (albo dwóch graczy), wygrywa linia czterech pól albo więcej pól. Bez sieci i ekranu (tests/podloga.test.js).
const PODLOGA = (() => {
  const T = 15, N = 4, MAX = 30, PKT = [10, 3];
  const LINIE = [...Array.from({ length: N }, (_, i) => Array.from({ length: N }, (_, j) => i * N + j)), ...Array.from({ length: N }, (_, j) => Array.from({ length: N }, (_, i) => i * N + j)), [0, 5, 10, 15], [3, 6, 9, 12]];
  const nowa = (druz, kat, pyt, teraz, max = MAX) => ({ druz, kat, pyt, u: kat.map(() => 0), pl: kat.map(() => null), na: 0, kap: [0, 0], faza: 'wybor', cel: null, final: null, porady: {}, start: teraz, T: T * 1000, ruchy: 0, max, wygrany: null, linia: [], wynik: null });
  const kapitan = (r, t, zywy = () => true) => { const d = r.druz[t]; for (let i = 0; i < d.length; i++) { const k = d[(r.kap[t] + i) % d.length]; if (zywy(k)) return k; } return d[r.kap[t] % d.length]; };
  const gracze = r => r.druz.flat();
  const druzyna = (r, id) => r.druz.findIndex(d => d.includes(id));
  const aktualne = r => r.pyt[r.cel][r.u[r.cel] % r.pyt[r.cel].length];
  function wybierz(r, id, cel, zywy) { if (r.faza !== 'wybor' || id !== kapitan(r, r.na, zywy) || !Number.isInteger(cel) || r.pl[cel] !== null || cel < 0 || cel >= r.kat.length) return false; r.cel = cel; r.faza = 'pyt'; r.start = Date.now(); r.final = null; r.porady = {}; return true; }
  function odp(r, id, i, zywy) { const p = r.faza === 'pyt' && aktualne(r); if (!p || druzyna(r, id) !== r.na || !Number.isInteger(i) || i < 0 || i >= p.opcje.length) return false; if (id === kapitan(r, r.na, zywy)) { if (r.final) return false; r.final = i; } else r.porady[id] = i; return true; }
  const wybrane = r => { if (r.final != null) return r.final; const c = {}; Object.values(r.porady).forEach(i => c[i] = (c[i] || 0) + 1); const m = Math.max(0, ...Object.values(c)); const t = Object.keys(c).filter(i => c[i] === m); return t.length === 1 ? Number(t[0]) : null; };
  function szukaj(r, t) { return LINIE.find(l => l.every(i => r.pl[i] === t)) || null; }
  const wynikKoncowy = r => { const c = [0, 1].map(t => r.pl.filter(x => x === t).length); r.wygrany = c[0] === c[1] ? 'remis' : c[0] > c[1] ? 0 : 1; };
  function zamknij(r, zal = false) {
    if (r.faza !== 'pyt') return false; const p = aktualne(r), w = wybrane(r), ok = zal || w === p.k, t = r.na; r.wynik = { ok, wybrane: w, host: !!zal && w !== p.k, cel: r.cel };
    if (ok) { r.pl[r.cel] = t; const l = szukaj(r, t); if (l) { r.wygrany = t; r.linia = l; } } else r.u[r.cel]++;
    r.faza = 'wynik'; return true;
  }
  function dalej(r, teraz) {
    if (r.faza !== 'wynik') return false; r.ruchy++; r.kap[r.na]++;
    if (r.wygrany === null && (r.ruchy >= r.max || r.pl.every(x => x !== null))) wynikKoncowy(r);
    if (r.wygrany !== null) { r.faza = 'koniec'; return true; }
    r.na = 1 - r.na; r.faza = 'wybor'; r.cel = null; r.start = teraz; return true;
  }
  const koniec = r => { if (r.wygrany === null) wynikKoncowy(r); r.faza = 'koniec'; };
  const punktyKoncowe = r => Object.fromEntries(gracze(r).map(id => [id, r.wygrany === 'remis' ? 5 : PKT[druzyna(r, id) === r.wygrany ? 0 : 1]]));
  return { T, N, MAX, LINIE, nowa, kapitan, gracze, druzyna, aktualne, wybierz, odp, wybrane, zamknij, dalej, koniec, punktyKoncowe, szukaj };
})();
if (typeof module !== 'undefined') module.exports = PODLOGA;
