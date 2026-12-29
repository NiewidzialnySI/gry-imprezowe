// Zasady Blefu bez sieci i ekranu (testy: tests/blef.test.js). Wymaga TEKST.
const BLEF = (() => {
  const CZAS = { pisz: 45, glos: 30 }, PKT = { prawda: 1000, oszukany: 500, trafil: 500 };
  const wyglad = t => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, 50).toLocaleUpperCase('pl');
  const nowa = (ids, fakty, teraz) => ({ gracze: ids, fakty, kol: 0, faza: 'pisz', start: teraz, falsze: {}, trafili: [], opcje: [], glosy: {}, pkt: {}, historia: [] });
  // Wysłanie fałszywki. Gdy ktoś przypadkiem wpisze prawdę, nie mówimy mu tego: dostanie premię jak za znalezienie prawdy.
  function pisz(r, id, tekst, fakt) {
    if (r.faza !== 'pisz' || !r.gracze.includes(id) || r.falsze[id] || r.trafili.includes(id)) return false;
    const w = wyglad(tekst); if (!w) return false;
    if (TEKST.ocen(w, [fakt[1], ...fakt[2]]) === 'ok') { r.trafili.push(id); return true; }
    r.falsze[id] = w; return true;
  }
  const wszyscyPisali = r => r.gracze.every(id => r.falsze[id] || r.trafili.includes(id));
  // Opcje do głosowania: prawda + unikalne fałszywki (takie same łączą autorów), w losowej kolejności.
  function doGlosowania(r, fakt, los) {
    const mapa = new Map();
    for (const [id, t] of Object.entries(r.falsze)) { const k = TEKST.czysty(t); if (!mapa.has(k)) mapa.set(k, { t, autorzy: [] }); mapa.get(k).autorzy.push(id); }
    const op = [{ t: wyglad(fakt[1]), prawda: true, autorzy: [] }, ...[...mapa.values()].map(x => ({ ...x, prawda: false }))];
    for (let i = op.length - 1; i > 0; i--) { const j = los(i + 1); [op[i], op[j]] = [op[j], op[i]]; }
    r.opcje = op; r.faza = 'glos'; r.start = 0; r.glosy = {};
  }
  const mojeOpcje = (r, id) => r.opcje.map((o, i) => [i, o]).filter(([, o]) => !o.autorzy.includes(id));
  function glosuj(r, id, i) {
    if (r.faza !== 'glos' || !r.gracze.includes(id) || !Number.isInteger(i) || !r.opcje[i] || r.opcje[i].autorzy.includes(id)) return false;
    if (r.glosy[id] === i) return false; r.glosy[id] = i; return true;
  }
  const wszyscyGlosowali = r => r.gracze.every(id => r.glosy[id] != null);
  // Punkty: 1000 za prawdę, 500 za każdego oszukanego, 500 za przypadkowe trafienie prawdy w fałszywce.
  function podlicz(r) {
    const p = {}, dod = (id, n) => { p[id] = (p[id] || 0) + n; }, oszukani = {};
    for (const [id, i] of Object.entries(r.glosy)) { const o = r.opcje[i]; if (o.prawda) dod(id, PKT.prawda); else o.autorzy.forEach(a => { dod(a, PKT.oszukany); oszukani[a] = (oszukani[a] || 0) + 1; }); }
    r.trafili.forEach(id => dod(id, PKT.trafil));
    r.pkt = p; r.oszukani = oszukani; r.faza = 'wynik'; r.historia.push(p); return p;
  }
  const suma = r => { const s = {}; for (const h of r.historia) for (const [id, n] of Object.entries(h)) s[id] = (s[id] || 0) + n; return s; };
  const nastepna = (r, teraz) => { if (r.kol + 1 >= r.fakty.length) { r.faza = 'koniec'; return; } r.kol++; r.faza = 'pisz'; r.start = teraz; r.falsze = {}; r.trafili = []; r.opcje = []; r.glosy = {}; r.pkt = {}; r.oszukani = {}; };
  return { CZAS, PKT, wyglad, nowa, pisz, wszyscyPisali, doGlosowania, mojeOpcje, glosuj, wszyscyGlosowali, podlicz, suma, nastepna };
})();
if (typeof module !== 'undefined') module.exports = BLEF;
