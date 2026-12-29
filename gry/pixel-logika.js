// Zasady Pixel Peek bez sieci i ekranu (testy: tests/pixel.test.js). Wymaga TEKST z js/tekst.js.
const PIXEL = (() => {
  // Pełna grafika odsłaniana etapami: od 3×3 pikseli do ostrego obrazu.
  const ROZ = [3, 4, 5, 7, 9, 12, 16, 22, 30, 42, 60, 90, 140];
  const etap = (t, T) => Math.max(0, Math.min(ROZ.length - 1, Math.floor(t / T * ROZ.length)));
  // Punkty zależą od etapu odsłonięcia: im mniej widać, tym więcej.
  const punktyEtap = e => Math.max(100, Math.round(1000 * (1 - e / ROZ.length)));
  const punkty = (t, T) => punktyEtap(etap(t, T));
  const nowa = (ids, pula, ile, sek, teraz) => ({ gracze: ids, faza: 'obraz', kol: 0, obrazy: pula.slice(0, ile), T: sek * 1000, start: teraz, wyn: {}, proby: {}, blok: {}, odrzucone: [], pierwszy: null, historia: [] });
  // Próba odpowiedzi. Zwraca { ocena, zm }. Bez blokady i bez limitu czasu:
  // można zgadywać do skutku, a ocena wraca od razu w widoku telefonu.
  function odp(r, id, tekst, aliasy, teraz) {
    if (r.faza !== 'obraz' || !r.gracze.includes(id) || r.wyn[id]) return { zm: false };
    const t = teraz - r.start, o = TEKST.ocen(tekst, aliasy);
    r.proby[id] = (r.proby[id] || 0) + 1; r.ost = r.ost || {}; r.ost[id] = o;
    if (o === 'ok') { r.wyn[id] = { t, pkt: punkty(t, r.T) }; if (!r.pierwszy) r.pierwszy = id; return { ocena: o, zm: true }; }
    r.odrzucone.push({ id, t }); // treść próby nie jest nigdzie pokazywana, więc jej nie trzymamy
    return { ocena: o, zm: true };
  }
  // Host: zalicz odpowiedź mimo wszystko (z czasem tej próby).
  function zalicz(r, id) {
    if (r.wyn[id]) return false; const p = [...r.odrzucone].reverse().find(x => x.id === id); if (!p) return false;
    r.wyn[id] = { t: p.t, pkt: punkty(p.t, r.T), hostem: true }; r.odrzucone = r.odrzucone.filter(x => x.id !== id); r.ost[id] = 'ok';
    if (!r.pierwszy || p.t < r.wyn[r.pierwszy].t) r.pierwszy = id; return true;
  }
  const wszyscy = r => r.gracze.every(id => r.wyn[id]);
  // Zgadywanie nie ma limitu czasu: po pełnym wyostrzeniu obraz zostaje,
  // a rundę kończy zgadnięcie wszystkich albo „Pomiń obraz” hosta.
  const koniecCzasu = () => false;
  function zamknij(r) { r.faza = 'wynik'; r.historia.push({ ...r.wyn }); }
  function nastepny(r, teraz) { if (r.kol + 1 >= r.obrazy.length) { r.faza = 'koniec'; return; } r.kol++; r.faza = 'obraz'; r.start = teraz; r.wyn = {}; r.proby = {}; r.blok = {}; r.odrzucone = []; r.ost = {}; r.pierwszy = null; }
  const suma = r => { const s = {}; for (const h of r.historia) for (const [id, w] of Object.entries(h)) s[id] = (s[id] || 0) + w.pkt; return s; };
  return { ROZ, etap, punkty, punktyEtap, nowa, odp, zalicz, wszyscy, koniecCzasu, zamknij, nastepny, suma };
})();
if (typeof module !== 'undefined') module.exports = PIXEL;
