// Zegar wzorcowy dla odliczania. Zły zegar laptopa nie może zepsuć północy, więc host porównuje czas
// z nagłówkiem Date serwera strony (GitHub Pages). Każda odpowiedź daje przedział: prawdziwy czas serwera
// to Date + ułamek sekundy, a odpowiedź była przetwarzana między wysłaniem i odebraniem. Część wspólna
// wielu takich przedziałów zawęża błąd do kilkudziesięciu ms (testy: tests/zegar.test.js).
const ZEGAR = (() => {
  // próbki: [{ d: Date z nagłówka w ms (zaokrąglone w dół do sekundy), wys: lokalny czas wysłania, odb: lokalny czas odebrania }]
  function przeciecie(pr) {
    if (!pr.length) return null;
    let lo = -Infinity, hi = Infinity; for (const p of pr) { lo = Math.max(lo, p.d - p.odb); hi = Math.min(hi, p.d + 1000 - p.wys); }
    if (lo <= hi) return { offset: (lo + hi) / 2, blad: (hi - lo) / 2, spojne: true };
    const s = pr.map(p => ((p.d - p.odb) + (p.d + 1000 - p.wys)) / 2).sort((a, b) => a - b); // niespójne (skok zegara): mediana
    return { offset: s[s.length >> 1], blad: 1000, spojne: false };
  }
  const MAX = 12 * 3600e3; // różnica większa niż pół doby oznacza błąd nagłówka, nie zegara
  const wyn = { offset: 0, blad: null, probek: 0, ostatnia: 0, zrodlo: 'urzadzenie' };
  let pr = [], tm = 0, dziala = false;
  const teraz = () => Date.now() + wyn.offset;
  async function probka() {
    const wys = Date.now();
    try {
      const r = await fetch(location.pathname + '?z=' + wys, { method: 'HEAD', cache: 'no-store' }), odb = Date.now(), d = Date.parse(r.headers.get('date') || '');
      if (!isFinite(d)) return false;
      pr.push({ d: Math.floor(d / 1000) * 1000, wys, odb }); pr = pr.filter(p => odb - p.odb < 15 * 60e3).slice(-14);
      const w = przeciecie(pr); if (!w || Math.abs(w.offset) > MAX) return false;
      Object.assign(wyn, { offset: w.offset, blad: w.blad, probek: pr.length, ostatnia: odb, zrodlo: 'serwer' });
      try { localStorage.setItem('gry-zegar', JSON.stringify({ offset: w.offset, zapisano: odb })); } catch {}
      return true;
    } catch { return false; }
  }
  // Seria próbek w różnych ułamkach sekundy (to je zawęża), potem co 30 s (blisko północy) albo co 3 min.
  function start(blisko = () => false) {
    if (dziala) return; dziala = true;
    try { const z = JSON.parse(localStorage.getItem('gry-zegar') || 'null'); if (z && isFinite(z.offset) && Math.abs(z.offset) < MAX && Date.now() - z.zapisano >= 0 && Date.now() - z.zapisano < 3600e3) Object.assign(wyn, { offset: z.offset, zrodlo: 'zapamietany' }); } catch {}
    (async () => { for (let i = 0; i < 7; i++) { await probka(); await new Promise(r => setTimeout(r, 650 + i * 137)); } })();
    const kolo = () => { tm = setTimeout(async () => { await probka(); kolo(); }, blisko() ? 30e3 : 180e3); }; kolo();
    addEventListener('online', probka);
  }
  const opis = () => wyn.zrodlo === 'serwer' ? `zegar zgrany z serwerem (±${Math.max(0.05, (wyn.blad || 0) / 1000).toFixed(2)} s, różnica ${(wyn.offset / 1000).toFixed(1)} s)` : wyn.zrodlo === 'zapamietany' ? `zegar z zapamiętanej korekty (${(wyn.offset / 1000).toFixed(1)} s), brak sieci` : 'zegar urządzenia (nie udało się zgrać z serwerem)';
  return { przeciecie, teraz, start, probka, info: () => ({ ...wyn }), opis };
})();
if (typeof module !== 'undefined') module.exports = ZEGAR;
