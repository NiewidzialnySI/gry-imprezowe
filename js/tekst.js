// Wspólna normalizacja i porównywanie tekstów (Pixel Peek, Zgodność par, Blef…). Bez sieci i ekranu, testy: tests/tekst.test.js.
const TEKST = (() => {
  const PL = { ł: 'l', Ł: 'l', ß: 'ss' };
  // małe litery, bez polskich znaków i interpunkcji, pojedyncze spacje
  const czysty = s => String(s ?? '').replace(/[łŁß]/g, c => PL[c]).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  function odl(a, b) {
    const p = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) { let prev = p[0]; p[0] = i; for (let j = 1; j <= b.length; j++) { const t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; } }
    return p[b.length];
  }
  // Ile literówek wolno: do 4 liter żadnej, od 5 jedna, od 9 dwie.
  const tolerancja = n => n <= 4 ? 0 : n < 9 ? 1 : 2;
  // 'ok' (zgadnięte), 'blisko' albo 'zle'. aliasy: lista poprawnych odpowiedzi.
  function ocen(odp, aliasy) {
    const o = czysty(odp); if (!o) return 'zle'; let blisko = false;
    for (const a of aliasy.map(czysty)) {
      if (!a) continue; const d = Math.min(odl(o, a), odl(o.replace(/ /g, ''), a.replace(/ /g, '')));
      if (d <= tolerancja(a.length)) return 'ok';
      if (d <= tolerancja(a.length) + 1 && a.length >= 4) blisko = true;
      if (a.length >= 4 && o.length >= 4 && (a.includes(o) || o.includes(a))) blisko = true;
      if (a.includes(' ') && a.split(' ').some(w => w.length >= 4 && o.split(' ').includes(w))) blisko = true;
    }
    return blisko ? 'blisko' : 'zle';
  }
  const rowne = (a, b) => { const x = czysty(a), y = czysty(b); return !!x && x === y; };
  const api = { czysty, odl, tolerancja, ocen, rowne };
  return api;
})();
if (typeof module !== 'undefined') module.exports = TEKST;
