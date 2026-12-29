// Kolory: podłoga z kafli, próbka koloru i znikające kafle. Czysta logika bez sieci i ekranu
// (testy: tests/kolory.test.js). Symulację prowadzi host stałym krokiem, telefony wysyłają
// tylko kierunek drążka oraz zdarzenia „Pchnij” i zamrożenia. Czas zawsze podaje wywołujący.
const KOLORY_GRA = (() => {
  const PROMIEN = 0.32, PRZYSPIESZENIE = 15, TARCIE = 3.4, VMAX = 4.4;
  const PCHNIECIE = 3.4, ZASIEG_PCHNIECIA = 1.7, LADOWANIE_PCHNIECIA = 4000;
  const MROZ_MS = 1200, SPAD_MS = 1300, WEJSCIE_SWIEZE = 450;
  // Rodziny odcieni. Na niskich poziomach kafle mają kolory z różnych rodzin,
  // na wyższych tylko odcienie jednej rodziny, coraz bliższe docelowemu.
  const PALETY = [
    [['koralowy', '#ff7a59'], ['czerwony', '#e8352b'], ['malinowy', '#d81b60'], ['wiśniowy', '#9b1b30'], ['bordowy', '#6e0f1f']],
    [['błękitny', '#57b6ff'], ['niebieski', '#2446d0'], ['turkusowy', '#12b5a5'], ['morski', '#0e7c86'], ['granatowy', '#16235e']],
    [['limonkowy', '#b9e34b'], ['zielony', '#19b36b'], ['szmaragdowy', '#0e8f55'], ['oliwkowy', '#7a8c1f'], ['butelkowy', '#0b5d3b']],
    [['liliowy', '#c39bff'], ['fioletowy', '#7b2ff7'], ['lawendowy', '#9b8cf2'], ['purpurowy', '#a4136e'], ['śliwkowy', '#5e1b4d']],
    [['żółty', '#ffc700'], ['bursztynowy', '#f59e0b'], ['pomarańczowy', '#ff7a1a'], ['miodowy', '#c47b12'], ['brązowy', '#8a5a2b']],
    [['pudrowy', '#f4c2c2'], ['różowy', '#ff9ccf'], ['fuksja', '#e0218a'], ['magenta', '#c2189e'], ['wrzosowy', '#9c5b8f']],
  ];
  // Deterministyczny generator (mulberry32), stan trzymamy w rundzie, żeby odświeżenie hosta nic nie psuło.
  const los = r => { r.rng = (r.rng + 0x6D2B79F5) >>> 0; let t = r.rng; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const losCalk = (r, n) => Math.floor(los(r) * n);
  const tasuj = (r, t) => { t = [...t]; for (let i = t.length - 1; i > 0; i--) { const j = losCalk(r, i + 1); [t[i], t[j]] = [t[j], t[i]]; } return t; };
  const ogranicz = (x, a, b) => Math.max(a, Math.min(b, x));

  // Przesunięcie jasności i odcienia koloru hex — z tego robimy bardzo bliskie podróbki na wysokich poziomach.
  function przesun(hex, dJasnosc, dOdcien = 0) {
    const n = parseInt(hex.slice(1), 16); let r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    let h = 0, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    if (d) h = 60 * (max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
    h = (h + dOdcien + 360) % 360;
    const l2 = ogranicz(l + dJasnosc, 0.08, 0.92), c = (1 - Math.abs(2 * l2 - 1)) * s, x = c * (1 - Math.abs(h / 60 % 2 - 1)), m = l2 - c / 2;
    const rgb = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return '#' + rgb.map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
  }

  const czasFali = poziom => Math.max(1500, 5000 - 500 * poziom);
  const udzialDobrych = poziom => Math.max(0.12, 0.4 - 0.035 * poziom);
  const nazwaWidoczna = poziom => poziom <= 3;

  function nowa(ids, teraz, opcje = {}) {
    const gracze = ids.slice(0, 8);
    const r = {
      gracze, faza: 'start', runda: 0, fala: 0, poziom: 0, doWygranych: opcje.doWygranych || 3,
      przeszkadzanie: opcje.przeszkadzanie !== false, rng: (opcje.ziarno ?? 123456789) >>> 0,
      kolumny: gracze.length > 4 ? 8 : 6, wiersze: gracze.length > 4 ? 5 : 4,
      kafle: [], cel: null, czasMs: 5000, koniecFali: 0, spadDo: 0,
      wygrane: {}, stan: {}, zwyciezcaRundy: null, mistrz: null, remis: false, historia: [],
    };
    for (const id of gracze) { r.wygrane[id] = 0; r.stan[id] = swiezy(); }
    rozpocznijRunde(r, teraz);
    return r;
  }
  const swiezy = () => ({ x: 0, y: 0, vx: 0, vy: 0, zywy: true, spada: 0, mrozDo: 0, pchnijGotowe: 0, wej: { x: 0, y: 0, czas: -1e9 }, mrozUzyte: false, botFala: -1, botCel: null });
  const zywi = r => r.gracze.filter(id => r.stan[id].zywy);

  function rozpocznijRunde(r, teraz) {
    r.runda++; r.fala = 0; r.zwyciezcaRundy = null; r.remis = false;
    const cx = r.kolumny / 2, cy = r.wiersze / 2, prom = Math.min(cx, cy) * 0.62;
    r.gracze.forEach((id, i) => {
      const s = r.stan[id], kat = i / r.gracze.length * Math.PI * 2 - Math.PI / 2;
      Object.assign(s, swiezy(), { x: cx + Math.cos(kat) * prom, y: cy + Math.sin(kat) * prom });
    });
    nowaFala(r, teraz);
  }

  // Nowa fala: tasowanie kafli, wybór koloru docelowego i podróbek zależnych od poziomu.
  function nowaFala(r, teraz) {
    r.poziom = Math.min(9, r.fala);
    r.czasMs = czasFali(r.poziom);
    const rodzina = losCalk(r, PALETY.length), paleta = PALETY[rodzina];
    const [nazwa, hex] = paleta[losCalk(r, paleta.length)];
    r.cel = { nazwa, hex, pokazNazwe: nazwaWidoczna(r.poziom) };
    const inne = PALETY.filter((_, i) => i !== rodzina).flat();
    const taSama = paleta.filter(([, h]) => h !== hex);
    let puli;
    if (r.poziom <= 1) puli = inne.map(([, h]) => h);
    else if (r.poziom <= 3) puli = [...taSama.map(([, h]) => h), ...inne.map(([, h]) => h)];
    else if (r.poziom <= 5) puli = taSama.map(([, h]) => h);
    else {
      // Bardzo bliskie odcienie: im wyższy poziom, tym mniejsze przesunięcie jasności i barwy.
      const krok = Math.max(0.035, 0.11 - 0.012 * (r.poziom - 6));
      puli = [];
      for (const znak of [1, -1]) for (const m of [1, 2, 3]) puli.push(przesun(hex, znak * krok * m, znak * (r.poziom >= 8 ? 4 : 8) * (m - 1)));
      puli = [...new Set(puli)].filter(h => h !== hex);
    }
    const razem = r.kolumny * r.wiersze;
    const dobre = ogranicz(Math.round(razem * udzialDobrych(r.poziom)), Math.min(razem, 3), razem - 1);
    const kafle = [];
    for (let i = 0; i < dobre; i++) kafle.push(hex);
    for (let i = dobre; i < razem; i++) kafle.push(puli[losCalk(r, puli.length)]);
    r.kafle = tasuj(r, kafle);
    r.faza = 'fala'; r.koniecFali = teraz + r.czasMs; r.spadDo = 0;
    for (const id of r.gracze) { r.stan[id].botFala = -1; r.stan[id].botCel = null; }
  }

  const kafelPod = (r, x, y) => {
    const k = ogranicz(Math.floor(x), 0, r.kolumny - 1), w = ogranicz(Math.floor(y), 0, r.wiersze - 1);
    return w * r.kolumny + k;
  };
  const naDobrym = (r, id) => { const s = r.stan[id]; return r.kafle[kafelPod(r, s.x, s.y)] === r.cel.hex; };

  function wejscie(r, id, x, y, teraz) {
    const s = r.stan[id]; if (!s || !isFinite(x) || !isFinite(y)) return false;
    const d = Math.hypot(x, y), m = d > 1 ? 1 / d : 1;
    s.wej = { x: x * m, y: y * m, czas: teraz };
    return true;
  }

  // Pchnij: impuls odpychający pobliskich żywych przeciwników. Zwraca listę trafionych albo null (ładowanie / martwy).
  function pchnij(r, id, teraz) {
    const s = r.stan[id];
    if (!s?.zywy || r.faza !== 'fala' || teraz < s.pchnijGotowe || teraz < s.mrozDo) return null;
    s.pchnijGotowe = teraz + LADOWANIE_PCHNIECIA;
    const trafieni = [];
    for (const inny of zywi(r)) {
      if (inny === id) continue;
      const o = r.stan[inny], dx = o.x - s.x, dy = o.y - s.y, d = Math.hypot(dx, dy);
      if (d < ZASIEG_PCHNIECIA) {
        const sila = PCHNIECIE * (1.15 - d / ZASIEG_PCHNIECIA), ux = d > 0.01 ? dx / d : 1, uy = d > 0.01 ? dy / d : 0;
        o.vx += ux * sila; o.vy += uy * sila; trafieni.push(inny);
      }
    }
    return trafieni;
  }

  // Przeszkadzanie po odpadnięciu: raz na rundę, nie w ostatniej sekundzie fali, żeby ofiara miała szansę.
  function zamroz(r, id, celId, teraz) {
    const s = r.stan[id];
    if (!r.przeszkadzanie || !s || s.zywy || s.mrozUzyte || r.faza !== 'fala') return null;
    if (r.koniecFali - teraz < 1000) return null;
    const kandydaci = zywi(r).filter(i => r.stan[i].mrozDo <= teraz);
    const cel = celId && kandydaci.includes(celId) ? celId : kandydaci[losCalk(r, kandydaci.length)];
    if (!cel) return null;
    s.mrozUzyte = true; r.stan[cel].mrozDo = teraz + MROZ_MS;
    return cel;
  }

  function fizyka(r, dt, teraz) {
    for (const id of zywi(r)) {
      const s = r.stan[id], wej = teraz - s.wej.czas <= WEJSCIE_SWIEZE && teraz >= s.mrozDo ? s.wej : { x: 0, y: 0 };
      s.vx += wej.x * PRZYSPIESZENIE * dt; s.vy += wej.y * PRZYSPIESZENIE * dt;
      const tlum = Math.exp(-TARCIE * dt); s.vx *= tlum; s.vy *= tlum;
      const v = Math.hypot(s.vx, s.vy); if (v > VMAX) { s.vx *= VMAX / v; s.vy *= VMAX / v; }
      s.x = ogranicz(s.x + s.vx * dt, PROMIEN, r.kolumny - PROMIEN);
      s.y = ogranicz(s.y + s.vy * dt, PROMIEN, r.wiersze - PROMIEN);
    }
    // Zderzenia stworków: rozsunięcie i sprężyste odbicie składowej prędkości wzdłuż osi zderzenia.
    const lista = zywi(r);
    for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) {
      const a = r.stan[lista[i]], b = r.stan[lista[j]];
      let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d >= PROMIEN * 2) continue;
      if (d < 0.001) { dx = 1; dy = 0; d = 1; }
      const ux = dx / d, uy = dy / d, przes = (PROMIEN * 2 - d) / 2;
      a.x -= ux * przes; a.y -= uy * przes; b.x += ux * przes; b.y += uy * przes;
      const wzg = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      if (wzg < 0) { a.vx += wzg * ux; a.vy += wzg * uy; b.vx -= wzg * ux; b.vy -= wzg * uy; }
    }
  }

  // Jeden krok symulacji. Zwraca zdarzenia dla hosta: spad, fala, runda, koniec, odmroz.
  function krok(r, dtMs, teraz) {
    const zdarzenia = [];
    if (r.faza === 'fala') {
      fizyka(r, dtMs / 1000, teraz);
      for (const id of zywi(r)) if (r.stan[id].mrozDo && r.stan[id].mrozDo <= teraz) { r.stan[id].mrozDo = 0; zdarzenia.push({ typ: 'odmroz', id }); }
      if (teraz >= r.koniecFali) {
        const spadajacy = zywi(r).filter(id => !naDobrym(r, id));
        for (const id of spadajacy) { r.stan[id].zywy = false; r.stan[id].spada = 0.0001; }
        r.faza = 'spad'; r.spadDo = teraz + SPAD_MS;
        zdarzenia.push({ typ: 'spad', ids: spadajacy });
      }
    } else if (r.faza === 'spad') {
      for (const id of r.gracze) if (r.stan[id].spada) r.stan[id].spada = Math.min(1, r.stan[id].spada + dtMs / SPAD_MS);
      if (teraz >= r.spadDo) {
        const zostali = zywi(r);
        if (zostali.length <= 1) {
          r.zwyciezcaRundy = zostali[0] || null; r.remis = !zostali.length;
          if (r.zwyciezcaRundy) r.wygrane[r.zwyciezcaRundy]++;
          r.historia.push({ runda: r.runda, zwyciezca: r.zwyciezcaRundy });
          if (r.zwyciezcaRundy && r.wygrane[r.zwyciezcaRundy] >= r.doWygranych) {
            r.mistrz = r.zwyciezcaRundy; r.faza = 'koniec';
            zdarzenia.push({ typ: 'koniec', id: r.mistrz });
          } else {
            r.faza = 'runda';
            zdarzenia.push({ typ: 'runda', id: r.zwyciezcaRundy, remis: r.remis });
          }
        } else {
          r.fala++; nowaFala(r, teraz);
          zdarzenia.push({ typ: 'fala', fala: r.fala, poziom: r.poziom });
        }
      }
    }
    return zdarzenia;
  }

  // Bot: biegnie na najbliższy dobry kafel, przy podobnych odcieniach czasem wybiera zły.
  function botWejscie(r, id, teraz) {
    const s = r.stan[id];
    if (!s?.zywy || r.faza !== 'fala') return { x: 0, y: 0 };
    if (s.botFala !== r.fala || s.botCel == null) {
      s.botFala = r.fala;
      const dobre = [], zle = [];
      r.kafle.forEach((h, i) => (h === r.cel.hex ? dobre : zle).push(i));
      const pomylka = r.poziom >= 4 ? 0.16 + 0.04 * (r.poziom - 4) : 0.04;
      const puli = los(r) < pomylka && zle.length ? zle : dobre;
      s.botCel = puli.sort((a, b) => odlegloscKaf(r, s, a) - odlegloscKaf(r, s, b))[0];
    }
    const cx = s.botCel % r.kolumny + 0.5, cy = Math.floor(s.botCel / r.kolumny) + 0.5;
    const dx = cx - s.x, dy = cy - s.y, d = Math.hypot(dx, dy);
    if (d < 0.12) return { x: 0, y: 0 };
    return { x: dx / d, y: dy / d };
  }
  const odlegloscKaf = (r, s, i) => Math.hypot(i % r.kolumny + 0.5 - s.x, Math.floor(i / r.kolumny) + 0.5 - s.y);
  // Bot czasem pcha sąsiada, gdy stoi blisko dobrego kafala i sąsiad też.
  function botPchnij(r, id, teraz) {
    const s = r.stan[id];
    if (!s?.zywy || teraz < s.pchnijGotowe) return false;
    return zywi(r).some(i => i !== id && Math.hypot(r.stan[i].x - s.x, r.stan[i].y - s.y) < 1.1) && los(r) < 0.3;
  }

  const ranking = r => [...r.gracze].sort((a, b) => r.wygrane[b] - r.wygrane[a]);
  return { PALETY, PROMIEN, LADOWANIE_PCHNIECIA, MROZ_MS, SPAD_MS, nowa, rozpocznijRunde, nowaFala, krok, wejscie, pchnij, zamroz, zywi, naDobrym, kafelPod, czasFali, udzialDobrych, nazwaWidoczna, przesun, botWejscie, botPchnij, ranking };
})();
if (typeof module !== 'undefined') module.exports = KOLORY_GRA;
