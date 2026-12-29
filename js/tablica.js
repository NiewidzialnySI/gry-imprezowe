// Wspólna tablica wyników całego wieczoru i nagrody. Dane trzyma duży ekran (stan.tab), gry tylko dopisują punkty.
const TABLICA = (() => {
  // klucz → [nazwa nagrody, za co]
  const NAGRODY = { rysownik: ['Najlepszy rysownik', 'głosy na rysunki'], blefiarz: ['Największy blefiarz', 'oszukanych graczy'], pixel: ['Najszybszy w Pixel Peek', 'najszybszych odpowiedzi'], refleks: ['Najszybszy refleks', 'wygranych rund'], tropiciel: ['Najlepszy detektyw', 'trafionych autorów'], quiz: ['Mistrz quizu', 'wygranych quizów'], zyciowy: ['Ostatni z życiami', 'wygranych turniejów'], zepchnij: ['Król areny', 'wygranych gier w Zepchnij'] };
  const nowa = () => ({ pkt: {}, gry: {}, odz: {} });
  const dodaj = (t, id, gra, n) => { if (!n || !id) return; t.pkt[id] = (t.pkt[id] || 0) + n; (t.gry[id] ||= {})[gra] = ((t.gry[id] || {})[gra] || 0) + n; };
  const odznaka = (t, klucz, id, n = 1) => { if (!id || !n) return; const o = (t.odz[klucz] ||= {}); o[id] = (o[id] || 0) + n; };
  const ranking = (t, ids) => [...ids].sort((a, b) => (t.pkt[b] || 0) - (t.pkt[a] || 0));
  // Lista nagród do pokazania. Wygrywa najwyższa wartość, remis: wszyscy z maksimum.
  function nagrody(t, ids) {
    const w = [], r = ranking(t, ids).filter(i => (t.pkt[i] || 0) > 0);
    for (const [k, [nazwa, za]] of Object.entries(NAGRODY)) {
      const o = t.odz[k]; if (!o) continue; const l = ids.filter(i => o[i] > 0); if (!l.length) continue;
      const max = Math.max(...l.map(i => o[i])); w.push({ klucz: k, nazwa, za, ids: l.filter(i => o[i] === max), wartosc: max });
    }
    if (r.length) { const max = t.pkt[r[0]]; w.push({ klucz: 'wieczor', nazwa: 'Zwycięzca wieczoru', za: 'punktów', ids: r.filter(i => t.pkt[i] === max), wartosc: max }); }
    return w;
  }
  const api = { NAGRODY, nowa, dodaj, odznaka, ranking, nagrody };
  return api;
})();
if (typeof module !== 'undefined') module.exports = TABLICA;
