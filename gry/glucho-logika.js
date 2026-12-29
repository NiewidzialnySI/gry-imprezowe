// Zasady Rysunkowego głuchego telefonu bez sieci i ekranu, żeby dało się je testować (tests/glucho.test.js).
// Łańcuch c zaczyna się od hasła. Etap k (1, 2, …) wykonuje gracz o numerze (c + k) mod n.
const GLUCHO = (() => {
  const MIN = 4, MAX = 6, BOK = 1000, MAX_PKT = 1500, MAX_KRESEK = 120, MAX_TEKST = 60;
  const CZAS = { h: 45, r: 60, p: 30 }, ZWLOKA = 4000, OFFLINE = 15000;
  // Od 6 graczy rysowanie trwa 45 s zamiast 60 s, żeby wieczór nie rozciągał się w nieskończoność.
  const czasEtapu = (r, rodz) => (rodz === 'r' && r.n >= 6 ? 45 : CZAS[rodz]) * 1000;
  // 'r' = rysunek, 'p' = podpis. Dla 4 osób jest dodatkowy rysunek na końcu, żeby hasło zdążyło się zmienić.
  const uklad = n => n >= 6 ? ['r', 'p', 'r', 'p', 'r', 'p'] : ['r', 'p', 'r', 'p', 'r'];
  const kto = (n, c, k) => (c + k) % n;                      // kto wykonuje etap k w łańcuchu c
  const lancuch = (n, i, k) => (((i - k) % n) + n) % n;       // który łańcuch ma w etapie k gracz o numerze i
  const tekst = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEKST);
  const wstaw = (t, imiona, los) => t.replace(/\{gracz\}/g, () => imiona.length ? imiona[los(imiona.length)] : 'ktoś');

  // Rysunek to lista kresek [kolor, x1, y1, x2, y2, …]. Kolor 0–2 to pisaki, 3 to gumka. Współrzędne całkowite 0–1000.
  const odl2 = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], d = dx * dx + dy * dy; if (!d) return Math.hypot(p[0] - a[0], p[1] - a[1]); const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / d)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
  function uprosc(pkt, eps) {
    if (pkt.length < 3) return pkt;
    let maks = 0, gdzie = 0;
    for (let i = 1; i < pkt.length - 1; i++) { const d = odl2(pkt[i], pkt[0], pkt[pkt.length - 1]); if (d > maks) { maks = d; gdzie = i; } }
    if (maks <= eps) return [pkt[0], pkt[pkt.length - 1]];
    return [...uprosc(pkt.slice(0, gdzie + 1), eps).slice(0, -1), ...uprosc(pkt.slice(gdzie), eps)];
  }
  const pary = k => { const p = []; for (let i = 1; i + 1 < k.length; i += 2) p.push([k[i], k[i + 1]]); return p; };
  // Z telefonu: kreski z pól dziesiętnych → uproszczone, całkowite, w limicie punktów.
  function kodujRys(kreski) {
    const wej = kreski.slice(0, MAX_KRESEK).map(k => [k[0], pary(k)]);
    for (let eps = 2.5; ; eps *= 1.6) {
      const w = wej.map(([c, p]) => { const u = uprosc(p, eps); return [c, ...(u.length === 1 ? [u[0], u[0]] : u).flatMap(([x, y]) => [Math.round(x), Math.round(y)])]; });
      if (w.reduce((s, k) => s + (k.length - 1) / 2, 0) <= MAX_PKT || eps > 200) return w;
    }
  }
  // Na ekranie: nie ufamy temu, co przyszło z sieci.
  function czystyRys(k) {
    if (!Array.isArray(k)) return [];
    const w = []; let pkt = 0;
    for (const s of k.slice(0, MAX_KRESEK)) {
      if (!Array.isArray(s) || s.length < 3 || !(s[0] >= 0 && s[0] <= 3)) continue;
      const l = Math.min(s.length - 1, 2 * (MAX_PKT - pkt)), liczby = s.slice(1, 1 + (l - l % 2));
      if (liczby.length < 2 || liczby.some(x => typeof x !== 'number' || !isFinite(x))) continue;
      pkt += liczby.length / 2; w.push([s[0] | 0, ...liczby.map(x => Math.max(0, Math.min(BOK, Math.round(x))))]);
      if (pkt >= MAX_PKT) break;
    }
    return w;
  }

  // Start rundy. ids: gracze w kolejności losowej. slowa: gotowe hasła (albo null, gdy wpisują gracze).
  function nowa(ids, imiona, slowa, zrodlo, teraz, los = () => 0) {
    const n = ids.length, u = uklad(n);
    const r = { gracze: ids, n, uklad: u, zrodlo, faza: 'haslo', kol: 0, zrobione: {}, pominieci: [], start: teraz, koniecCzasu: teraz + CZAS.h * 1000, lancuchy: ids.map(w => ({ wlasc: w, etapy: [] })), glosy: {}, pc: 0, ps: 0, auto: false, nast: 0 };
    if (slowa) { slowa.forEach((t, c) => r.lancuchy[c].etapy.push({ a: null, t: 'h', d: wstaw(t, imiona, los) })); poHaslach(r, teraz); }
    return r;
  }
  function poHaslach(r, teraz) { r.faza = 'etap'; r.kol = 1; r.zrobione = {}; r.start = teraz; r.koniecCzasu = teraz + czasEtapu(r, r.uklad[0]); }
  const rodzaj = r => r.faza === 'haslo' ? 'h' : r.uklad[r.kol - 1];
  const zrobiony = (r, id) => !!r.zrobione[id];
  // Nikt nie czeka na kogoś, kto zniknął: po OFFLINE ms etapu (albo od razu, gdy już raz go pominięto) idziemy dalej.
  const czeka = (r, id, zywy, teraz) => !zrobiony(r, id) && (zywy(id) || (!r.pominieci.includes(id) && teraz - r.start < OFFLINE));
  const gotowe = (r, zywy, teraz) => r.gracze.every(id => !czeka(r, id, zywy, teraz));
  const doKonca = (r, teraz) => teraz >= r.koniecCzasu + ZWLOKA;

  // Przyjmuje wynik od gracza. Zwraca true, gdy coś się zmieniło.
  function wyslij(r, id, d, teraz) {
    if (!['haslo', 'etap'].includes(r.faza) || !r.gracze.includes(id) || r.zrobione[id]) return false;
    const rz = rodzaj(r);
    if (rz === 'r') { const k = czystyRys(d); r.zrobione[id] = { d: k, puste: !k.length }; }
    else { const t = tekst(d); r.zrobione[id] = { d: t, puste: !t }; }
    r.pominieci = r.pominieci.filter(x => x !== id);
    return true;
  }
  function pomin(r, id) { if (['haslo', 'etap'].includes(r.faza) && !r.zrobione[id]) { r.zrobione[id] = { d: rodzaj(r) === 'r' ? [] : '', puste: true }; return true; } return false; }

  // Zamyka bieżący etap: brakujące wyniki zostają puste i gra idzie dalej.
  function zamknijEtap(r, zywy, teraz, imiona, zapas, los = () => 0) {
    const rz = rodzaj(r), n = r.n;
    for (const id of r.gracze) if (!r.zrobione[id]) { r.zrobione[id] = { d: rz === 'r' ? [] : '', puste: true }; if (!zywy(id) && !r.pominieci.includes(id)) r.pominieci.push(id); }
    if (r.faza === 'haslo') {
      r.lancuchy.forEach((l, c) => { const z = r.zrobione[l.wlasc]; l.etapy.push(z.puste ? { a: null, t: 'h', d: wstaw(zapas(), imiona, los), zapas: true } : { a: l.wlasc, t: 'h', d: wstaw(z.d, imiona, los) }); });
      return poHaslach(r, teraz);
    }
    r.lancuchy.forEach((l, c) => { const a = r.gracze[kto(n, c, r.kol)], z = r.zrobione[a]; l.etapy.push({ a, t: rz, d: z.d, ...(z.puste ? { puste: true } : {}) }); });
    if (r.kol >= r.uklad.length) { r.faza = 'pokaz'; r.pc = 0; r.ps = 0; r.auto = false; r.zrobione = {}; return; }
    r.kol++; r.zrobione = {}; r.start = teraz; r.koniecCzasu = teraz + czasEtapu(r, r.uklad[r.kol - 1]);
  }

  // Prezentacja: krok o d etapów, z przejściem do sąsiedniego łańcucha na końcu / początku.
  function krok(r, d) {
    const P = r.uklad.length;
    if (d > 0) { if (r.ps < P) r.ps++; else if (r.pc < r.n - 1) { r.pc++; r.ps = 0; } else return false; }
    else { if (r.ps > 0) r.ps--; else if (r.pc > 0) { r.pc--; r.ps = P; } else return false; }
    return true;
  }
  function lancuchNastepny(r) { if (r.pc >= r.n - 1) return false; r.pc++; r.ps = 0; return true; }
  const koniecPokazu = r => r.pc >= r.n - 1 && r.ps >= r.uklad.length;

  // Głosowanie: 3 kategorie, głos na łańcuch (nie na własny).
  const KATEGORIE = ['Największa katastrofa', 'Najlepszy rysunek', 'Najbardziej niezrozumiała interpretacja'];
  function glosuj(r, id, g) {
    const i = r.gracze.indexOf(id); if (r.faza !== 'glos' || i < 0 || !Array.isArray(g)) return false;
    const mam = r.glosy[id] || (r.glosy[id] = [null, null, null]); let zm = false;
    KATEGORIE.forEach((_, k) => { const c = g[k]; if (Number.isInteger(c) && c >= 0 && c < r.n && c !== i && mam[k] !== c) { mam[k] = c; zm = true; } });
    return zm;
  }
  const wszyscyGlosowali = r => r.gracze.every(id => (r.glosy[id] || []).filter(x => x != null).length === KATEGORIE.length);
  function wyniki(r) { return KATEGORIE.map((nazwa, k) => { const ile = r.gracze.map(() => 0); for (const g of Object.values(r.glosy)) if (g[k] != null) ile[g[k]]++; const max = Math.max(0, ...ile); return { nazwa, ile, max, top: max ? ile.map((x, c) => x === max ? c : -1).filter(c => c >= 0) : [] }; }); }

  // Co widzi gracz: tylko poprzedni etap swojego łańcucha.
  function widokEtapu(r, id) {
    const i = r.gracze.indexOf(id), k = r.kol, rz = rodzaj(r), c = lancuch(r.n, i, k);
    if (r.faza === 'haslo') return { rodzaj: 'h' };
    const poprz = r.lancuchy[c].etapy[k - 1];
    return { rodzaj: rz, ...(rz === 'r' ? { tekst: poprz.d } : { rys: poprz.d }), ...(poprz.puste ? { puste: true } : {}), z: k, ile: r.uklad.length };
  }
  const api = { pary, MIN, MAX, BOK, CZAS, czasEtapu, ZWLOKA, OFFLINE, KATEGORIE, uklad, kto, lancuch, tekst, wstaw, uprosc, kodujRys, czystyRys, nowa, poHaslach, rodzaj, czeka, gotowe, doKonca, wyslij, pomin, zamknijEtap, krok, lancuchNastepny, koniecPokazu, glosuj, wszyscyGlosowali, wyniki, widokEtapu };
  return api;
})();
if (typeof module !== 'undefined') module.exports = GLUCHO;
