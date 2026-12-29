// Zasady Węży bez sieci i ekranu (testy: tests/weze.test.js).
// Symulacja idzie na dużym ekranie stałym krokiem; telefony wysyłają tylko stan przycisków.
// Plansza ma stały rozmiar logiczny, ekran skaluje ją do telewizora.
const WEZE = (() => {
  const SZER = 1000, WYS = 700, PROMIEN = 4, PREDKOSC = 150, SKRET = 2.7, KROK = 1 / 60;
  const MIN_GRACZY = 3, MAX_GRACZY = 8, START_MS = 3000;
  // Paleta Okabe–Ito (rozróżnialna przy zaburzeniach widzenia barw), czerń zamieniona na biel.
  const KOLORY_WEZY = ['#e69f00', '#56b4e9', '#009e73', '#f0e442', '#0072b2', '#d55e00', '#cc79a7', '#fffdf5'];
  const BONUSY = {
    szybciej: { znak: '»', nazwa: 'Szybciej' },
    wolniej: { znak: '🐌', nazwa: 'Inni wolniej' },
    czysc: { znak: '✦', nazwa: 'Czyszczenie planszy' },
  };
  // Deterministyczny generator (mulberry32); stan trzymamy w rundzie, żeby odświeżenie hosta nie zmieniało losów.
  function losuj(r) {
    r.losStan = (r.losStan + 0x6D2B79F5) >>> 0;
    let t = r.losStan;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const zaokr = n => Math.round(n * 10) / 10;

  function ustawRunde(r, teraz) {
    r.faza = 'start'; r.start = teraz + START_MS; r.czas = 0; r.krokN = 0;
    r.weze = {}; r.slady = {}; r.bonusy = []; r.pktRundy = {}; r.podliczone = false; r.wynikOd = 0;
    r.nastepnyBonus = 5 + losuj(r) * 4;
    const n = r.gracze.length, kat0 = losuj(r) * Math.PI * 2;
    r.gracze.forEach((id, i) => {
      const kat = kat0 + (i / n) * Math.PI * 2;
      const x = SZER / 2 + Math.cos(kat) * 300, y = WYS / 2 + Math.sin(kat) * 210;
      // Start stycznie do okręgu, z losowym odchyleniem, żeby węże nie jechały w siebie.
      const kier = kat + Math.PI / 2 + (losuj(r) - 0.5) * 0.7;
      r.weze[id] = { x: zaokr(x), y: zaokr(y), kat: kier, zyje: true, rysuje: true,
        doPrzerwy: 1.6 + losuj(r) * 1.8, przerwa: 0, szybkiDo: 0, wolnyDo: 0, zginal: 0 };
      r.slady[id] = [[[zaokr(x), zaokr(y), 0]]];
      r.pktRundy[id] = 0;
    });
  }
  function nowa(ids, opcje = {}, teraz = 0, ziarno = 1) {
    const r = { gracze: ids.slice(0, MAX_GRACZY), kol: 0, ile: opcje.ile || 5,
      predkosc: opcje.predkosc || 1, bonusyWl: opcje.bonusy !== false,
      pkt: {}, historia: [], losStan: (ziarno >>> 0) || 1 };
    r.gracze.forEach(id => { r.pkt[id] = 0; });
    ustawRunde(r, teraz);
    return r;
  }
  const rozpocznij = (r, teraz) => {
    if (r.faza !== 'start' || teraz < r.start) return false;
    r.faza = 'gra'; return true;
  };
  const zywych = r => r.gracze.filter(id => r.weze[id].zyje);
  const mnoznik = (r, w) => (r.czas < w.szybkiDo ? 1.5 : 1) * (r.czas < w.wolnyDo ? 0.55 : 1);

  // Siatka przestrzenna śladów, przebudowywana co krok symulacji. Bez niej bot sprawdzający
  // trzy łuki co krok skanowałby dziesiątki tysięcy punktów i gra by przycinała.
  // Siatka nie zapisuje się do localStorage (Map znika w JSON) — po odświeżeniu hosta
  // pierwszy krok buduje ją od nowa, a do tego czasu kolizja skanuje ślady wprost.
  const KOMORKA = 16;
  function zbudujSiatke(r) {
    const s = new Map();
    for (const inny of r.gracze) for (const odcinek of r.slady[inny]) for (const p of odcinek) {
      const k = Math.floor(p[0] / KOMORKA) + Math.floor(p[1] / KOMORKA) * 1000;
      if (!s.has(k)) s.set(k, []);
      s.get(k).push([p[0], p[1], p[2], inny]);
    }
    r._siatka = s; r._siatkaKrok = r.krokN;
  }
  // Czy głowa w (x, y) uderza w ścianę albo ślad. Własny ślad z ostatniej chwili pomijamy,
  // bo głowa zawsze jest tuż przy własnej szyi.
  function kolizja(r, id, x, y) {
    if (x < PROMIEN || x > SZER - PROMIEN || y < PROMIEN || y > WYS - PROMIEN) return true;
    const prog = (2 * PROMIEN - 1) ** 2;
    const sprawdz = (px, py, krokP, inny) => {
      if (inny === id && r.krokN - krokP < 50) return false;
      const dx = px - x, dy = py - y;
      return dx * dx + dy * dy < prog;
    };
    if (r._siatka instanceof Map && r._siatkaKrok === r.krokN) {
      const cx = Math.floor(x / KOMORKA), cy = Math.floor(y / KOMORKA);
      for (let i = cx - 1; i <= cx + 1; i++) for (let j = cy - 1; j <= cy + 1; j++) {
        const kom = r._siatka.get(i + j * 1000);
        if (kom && kom.some(p => sprawdz(p[0], p[1], p[2], p[3]))) return true;
      }
      return false;
    }
    for (const inny of r.gracze)
      for (const odcinek of r.slady[inny])
        for (const p of odcinek) if (sprawdz(p[0], p[1], p[2], inny)) return true;
    return false;
  }

  function dodajBonus(r) {
    const typy = Object.keys(BONUSY);
    for (let proba = 0; proba < 12; proba++) {
      const x = 70 + losuj(r) * (SZER - 140), y = 70 + losuj(r) * (WYS - 140);
      if (r.gracze.some(id => r.weze[id].zyje && Math.hypot(r.weze[id].x - x, r.weze[id].y - y) < 90)) continue;
      if (r.bonusy.some(b => Math.hypot(b.x - x, b.y - y) < 90)) continue;
      r.bonusy.push({ typ: typy[Math.floor(losuj(r) * typy.length)], x: zaokr(x), y: zaokr(y), do: r.czas + 12 });
      return;
    }
  }
  function wezBonus(r, id, b) {
    const w = r.weze[id];
    if (b.typ === 'szybciej') w.szybkiDo = r.czas + 5;
    else if (b.typ === 'wolniej') r.gracze.forEach(i => { if (i !== id && r.weze[i].zyje) r.weze[i].wolnyDo = r.czas + 5; });
    else if (b.typ === 'czysc') r.gracze.forEach(i => { r.slady[i] = r.weze[i].zyje ? [[[r.weze[i].x, r.weze[i].y, r.krokN]]] : []; });
  }

  // Jeden krok symulacji. ster: { id: -1 | 0 | 1 } (lewo / prosto / prawo).
  // Zwraca zdarzenia: { zgony: [id], bonusy: [{id, typ}], koniecRundy: bool }.
  function krok(r, dt, ster = {}) {
    const zd = { zgony: [], bonusy: [], koniecRundy: false };
    if (r.faza !== 'gra') return zd;
    r.czas += dt; r.krokN++;
    zbudujSiatke(r);
    const zywe = zywych(r);
    // Najpierw liczymy nowe pozycje wszystkich, dopiero potem rozstrzygamy zgony,
    // żeby kolejność graczy nie dawała przewagi.
    const nowe = {};
    for (const id of zywe) {
      const w = r.weze[id], kier = Math.max(-1, Math.min(1, ster[id] || 0));
      const kat = w.kat + kier * SKRET * dt;
      const v = PREDKOSC * r.predkosc * mnoznik(r, w);
      nowe[id] = { x: w.x + Math.cos(kat) * v * dt, y: w.y + Math.sin(kat) * v * dt, kat };
    }
    const zgony = zywe.filter(id => kolizja(r, id, nowe[id].x, nowe[id].y) ||
      zywe.some(i => i !== id && Math.hypot(nowe[i].x - nowe[id].x, nowe[i].y - nowe[id].y) < 2 * PROMIEN));
    for (const id of zywe) {
      const w = r.weze[id], n = nowe[id];
      w.x = zaokr(n.x); w.y = zaokr(n.y); w.kat = n.kat;
      if (zgony.includes(id)) { w.zyje = false; w.zginal = r.czas; continue; }
      // Ślad z przerwami: rysujemy kilka sekund, potem krótka luka, w którą da się przejechać.
      if (w.rysuje) {
        w.doPrzerwy -= dt;
        // Punkt co drugi krok wystarcza do kolizji i rysowania, a stan rundy w localStorage jest o połowę mniejszy.
        if (r.krokN % 2 === 0) r.slady[id].at(-1).push([w.x, w.y, r.krokN]);
        if (w.doPrzerwy <= 0) { w.rysuje = false; w.przerwa = 0.32 + losuj(r) * 0.18; }
      } else {
        w.przerwa -= dt;
        if (w.przerwa <= 0) { w.rysuje = true; w.doPrzerwy = 2.2 + losuj(r) * 1.6; r.slady[id].push([[w.x, w.y, r.krokN]]); }
      }
    }
    zd.zgony = zgony;
    // Punkty za przeżycie: każdy zgon daje punkt wszystkim, którzy jeszcze jadą.
    const zostali = zywych(r);
    if (zgony.length && zostali.length) zostali.forEach(id => { r.pktRundy[id] += zgony.length; r.pkt[id] += zgony.length; });
    // Bonusy na planszy.
    if (r.bonusyWl && r.czas >= r.nastepnyBonus && r.bonusy.length < 2) {
      dodajBonus(r); r.nastepnyBonus = r.czas + 6 + losuj(r) * 5;
    }
    r.bonusy = r.bonusy.filter(b => b.do > r.czas);
    for (const b of [...r.bonusy]) {
      const id = zostali.find(i => Math.hypot(r.weze[i].x - b.x, r.weze[i].y - b.y) < 20);
      if (id) { wezBonus(r, id, b); r.bonusy = r.bonusy.filter(x => x !== b); zd.bonusy.push({ id, typ: b.typ }); }
    }
    if (zostali.length <= 1) {
      r.faza = 'wynik'; r.wynikOd = 0; zd.koniecRundy = true;
      r.historia.push({ pkt: { ...r.pktRundy }, zwyciezca: zostali[0] || null });
    }
    return zd;
  }

  // Awaryjne zakończenie rundy przez hosta, np. gdy węże krążą bez końca.
  function przerwij(r) {
    if (r.faza !== 'gra' && r.faza !== 'start') return false;
    const zywe = zywych(r);
    r.faza = 'wynik'; r.wynikOd = 0;
    r.historia.push({ pkt: { ...r.pktRundy }, zwyciezca: zywe.length === 1 ? zywe[0] : null });
    return true;
  }
  function nastepna(r, teraz) {
    if (r.faza !== 'wynik') return false;
    if (r.kol + 1 >= r.ile) { r.faza = 'koniec'; return true; }
    r.kol++; ustawRunde(r, teraz); return true;
  }
  const ranking = r => [...r.gracze].sort((a, b) => r.pkt[b] - r.pkt[a]);
  function miejsca(r) {
    const m = {}; let miejsce = 0, poprz = null;
    ranking(r).forEach((id, i) => { if (r.pkt[id] !== poprz) { miejsce = i + 1; poprz = r.pkt[id]; } m[id] = miejsce; });
    return m;
  }
  const zwyciezcy = r => { const max = Math.max(...r.gracze.map(id => r.pkt[id])); return r.gracze.filter(id => r.pkt[id] === max); };

  // Bot: sprawdza łuki w lewo, prosto i w prawo i wybiera ten z najdłuższą wolną drogą.
  function bot(r, id) {
    const w = r.weze[id];
    if (r.faza !== 'gra' || !w?.zyje) return 0;
    let najlepszy = 0, najlepszyWynik = -1;
    for (const kier of [0, -1, 1]) {
      let x = w.x, y = w.y, kat = w.kat, wynik = 0;
      const v = PREDKOSC * r.predkosc * mnoznik(r, w);
      for (let i = 0; i < 54; i++) {
        kat += kier * SKRET * KROK;
        x += Math.cos(kat) * v * KROK; y += Math.sin(kat) * v * KROK;
        if (kolizja(r, id, x, y)) break;
        wynik = i + 1;
      }
      // Lekka kara za skręt, żeby bot nie wił się bez powodu; mały szum zależny od gracza i czasu.
      const ocena = wynik - (kier ? 3 : 0) + ((r.krokN + id.length * 7) % 5) * 0.1;
      if (ocena > najlepszyWynik) { najlepszyWynik = ocena; najlepszy = kier; }
    }
    return najlepszy;
  }

  return { SZER, WYS, PROMIEN, PREDKOSC, SKRET, KROK, MIN_GRACZY, MAX_GRACZY, START_MS,
    KOLORY_WEZY, BONUSY, nowa, rozpocznij, krok, przerwij, nastepna, ranking, miejsca, zwyciezcy, zywych, kolizja, bot };
})();
if (typeof module !== 'undefined') module.exports = WEZE;
