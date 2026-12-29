// Zgodność par: ta sama odpowiedź w parze daje punkt. Bez sieci i ekranu (testy: tests/para.test.js).
const PARA = (() => {
  const T = 40, PKT = 100;
  const tasuj = (t, los) => { const o = t.slice(); for (let i = o.length - 1; i > 0; i--) { const j = los(i + 1); [o[i], o[j]] = [o[j], o[i]]; } return o; };
  const klucz = (a, b) => [a, b].sort().join('|');
  // Układa pary, których jeszcze nie było (jeśli się da). Przy nieparzystej liczbie jeden gracz jest sędzią, w kolejności.
  function uloz(ids, hist, los) {
    let wolny = null, gra = ids; if (ids.length % 2) { const ile = Object.fromEntries(ids.map(i => [i, hist.filter(h => h.wolny === i).length])); const min = Math.min(...Object.values(ile)); const k = ids.filter(i => ile[i] === min); wolny = k[los(k.length)]; gra = ids.filter(i => i !== wolny); }
    const bylo = new Set(hist.flatMap(h => h.pary.map(p => klucz(...p)))); let naj = null, bl = 1e9;
    for (let n = 0; n < 40; n++) { const t = tasuj(gra, los), pary = []; for (let i = 0; i < t.length; i += 2) pary.push([t[i], t[i + 1]]); const powt = pary.filter(p => bylo.has(klucz(...p))).length; if (powt < bl) { bl = powt; naj = pary; } if (!powt) break; }
    return { pary: naj, wolny };
  }
  function runda(r, teraz, los) { const u = uloz(r.gracze, r.hist, los); r.hist.push(u); r.pary = u.pary; r.wolny = u.wolny; r.odp = {}; r.start = teraz; r.faza = 'pisz'; r.wynik = null; }
  function nowa(ids, ile, pyt, teraz, los = n => Math.floor(Math.random() * n)) { const r = { gracze: ids, ile: Math.min(ile, pyt.length), pyt, kol: 0, hist: [], suma: Object.fromEntries(ids.map(i => [i, 0])), T: T * 1000, miejsca: [] }; runda(r, teraz, los); return r; }
  const graja = r => r.pary.flat();
  function odp(r, id, tekst) { if (r.faza !== 'pisz' || !graja(r).includes(id) || r.odp[id] != null) return false; const t = String(tekst ?? '').trim().slice(0, 60); if (!t) return false; r.odp[id] = t; return true; }
  const gotowa = (r, zywy = () => true) => graja(r).filter(zywy).every(i => r.odp[i] != null);
  function zamknij(r) {
    r.wynik = r.pary.map(([a, b]) => { const ok = TEKST.rowne(r.odp[a], r.odp[b]); if (ok) { r.suma[a] += PKT; r.suma[b] += PKT; } return { a, b, ta: r.odp[a] ?? null, tb: r.odp[b] ?? null, ok, host: false }; });
    if (r.wolny) r.suma[r.wolny] += PKT / 2; r.faza = 'wynik';
  }
  // Host: zalicz parę mimo różnic (albo cofnij).
  function zalicz(r, i) { const w = r.wynik?.[i]; if (!w) return false; const d = w.ok ? -PKT : PKT; w.ok = !w.ok; w.host = !w.host; r.suma[w.a] += d; r.suma[w.b] += d; return true; }
  function dalej(r, teraz, los) { if (r.faza !== 'wynik') return false; r.kol++; if (r.kol >= r.ile) { r.faza = 'koniec'; r.miejsca = r.gracze.slice().sort((x, y) => r.suma[y] - r.suma[x]); return true; } runda(r, teraz, los || (n => Math.floor(Math.random() * n))); return true; }
  const losuj = (baza, ile, uzyte, los) => { let w = baza.map((_, i) => i).filter(i => !uzyte.includes(i)); if (w.length < ile) { uzyte.length = 0; w = baza.map((_, i) => i); } const t = tasuj(w, los).slice(0, ile); uzyte.push(...t); return t; };
  return { T, PKT, uloz, nowa, odp, gotowa, zamknij, zalicz, dalej, losuj, graja };
})();
if (typeof module !== 'undefined') module.exports = PARA;
