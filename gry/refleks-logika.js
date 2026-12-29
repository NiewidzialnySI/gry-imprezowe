// Zasady Refleksu bez sieci i ekranu (testy: tests/refleks.test.js).
// Czas reakcji mierzy telefon (od chwili pokazania sygnału do dotknięcia), a ekran go ogranicza: nie może być dłuższy niż to, ile od sygnału minęło u hosta.
const REFLEKS = (() => {
  const MIN_MS = 90, LIMIT = 3500, PUNKTY = [4, 3, 2], POZOSTALI = 1;
  const nowa = (ids, ile, teraz, los = Math.random) => ({ gracze: ids, kol: 0, ile, faza: 'stoj', czasy: {}, fals: {}, sygnal: teraz + 2000 + Math.floor(los() * 4000), tSyg: 0, historia: [], wygrani: [] });
  function falstart(r, id) { if (r.faza !== 'stoj' || !r.gracze.includes(id) || r.fals[id]) return false; r.fals[id] = true; return true; }
  // Zwraca true, gdy zapisano. ms z telefonu, teraz = zegar hosta.
  function klik(r, id, ms, teraz) {
    if (r.faza !== 'teraz' || !r.gracze.includes(id) || r.fals[id] || r.czasy[id] != null || !isFinite(ms)) return false;
    const gora = teraz - r.tSyg; if (ms > gora) ms = gora; if (ms < MIN_MS) { r.fals[id] = true; return true; }
    r.czasy[id] = Math.round(ms); return true;
  }
  const gotowa = (r, teraz) => r.faza === 'teraz' && (r.gracze.every(i => r.czasy[i] != null || r.fals[i]) || teraz - r.tSyg > LIMIT);
  const sygnal = (r, teraz) => { if (r.faza !== 'stoj' || teraz < r.sygnal) return false; r.faza = 'teraz'; r.tSyg = teraz; return true; };
  function podlicz(r) {
    const k = Object.entries(r.czasy).sort((a, b) => a[1] - b[1]), p = {};
    k.forEach(([id], i) => { p[id] = PUNKTY[i] ?? POZOSTALI; }); r.pkt = p; r.faza = 'wynik'; r.historia.push({ czasy: { ...r.czasy }, fals: { ...r.fals }, pkt: p });
    r.wygrany = k[0]?.[0] || null; if (r.wygrany) r.wygrani.push(r.wygrany); return p;
  }
  function nastepna(r, teraz, los = Math.random) { if (r.kol + 1 >= r.ile) { r.faza = 'koniec'; return; } r.kol++; r.faza = 'stoj'; r.czasy = {}; r.fals = {}; r.pkt = {}; r.wygrany = null; r.sygnal = teraz + 2000 + Math.floor(los() * 4000); r.tSyg = 0; }
  const suma = r => { const s = {}; for (const h of r.historia) for (const [id, n] of Object.entries(h.pkt)) s[id] = (s[id] || 0) + n; return s; };
  const srednie = r => { const o = {}; for (const h of r.historia) for (const [id, ms] of Object.entries(h.czasy)) (o[id] ||= []).push(ms); return Object.fromEntries(Object.entries(o).map(([id, l]) => [id, Math.round(l.reduce((a, b) => a + b, 0) / l.length)])); };
  return { MIN_MS, LIMIT, nowa, falstart, klik, gotowa, sygnal, podlicz, nastepna, suma, srednie };
})();
if (typeof module !== 'undefined') module.exports = REFLEKS;
