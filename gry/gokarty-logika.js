// Zasady Gokartów bez sieci i ekranu (testy: tests/gokarty.test.js).
// Symulacja idzie na dużym ekranie stałym krokiem; telefon wysyła tylko kierunek (lewo/prawo)
// i „użyj przedmiotu”. Gaz wciska się sam. Plansza ma stały rozmiar logiczny 1000x700.
const GOKARTY = (() => {
  const SZER = 1000, WYS = 700, KROK = 1 / 60, MIN_GRACZY = 3, MAX_GRACZY = 8, START_MS = 3500;
  const PROMIEN = 11, VMAX = 205, PRZYSP = 230, HAMUJ = 330, SKRET = 2.7, TRAWA = 0.5, MARGINES = 34;
  const PUNKTY = [10, 7, 5, 4, 3, 2, 1, 1];
  const DOGONIENIE_S = 25; // po mecie pierwszego reszta ma jeszcze tyle sekund
  const PRZEDMIOTY = {
    turbo: { nazwa: 'Turbo', znak: '»' },
    plama: { nazwa: 'Plama', znak: '●' },
    konfetti: { nazwa: 'Konfetti', znak: '✦' },
    tarcza: { nazwa: 'Tarcza', znak: '◎' },
  };
  // Trasy: zamknięte krzywe (Catmull-Rom) w obrębie planszy, jedziemy zgodnie z kolejnością punktów.
  // Punkt 0 leży na prostej startowej; linia mety jest w nim.
  // Punkty trasy na zdeformowanej elipsie (kąt rośnie zgodnie z ruchem wskazówek na ekranie), start na dole.
  const obrys = (n, f, rx, ry) => Array.from({ length: n }, (_, i) => { const t = Math.PI / 2 + (i / n) * 2 * Math.PI, w = f(t); return [Math.round(500 + Math.cos(t) * rx * w), Math.round(350 + Math.sin(t) * ry * w)]; });
  const TRASY = [
    { id: 'owal', nazwa: 'Owal sąsiadów', szer: 104, pkt: [[500, 580], [330, 566], [190, 510], [140, 400], [160, 280], [260, 180], [420, 140], [600, 140], [760, 180], [850, 270], [860, 400], [800, 510], [670, 570]] },
    { id: 'esy', nazwa: 'Trójlistna', szer: 96, pkt: obrys(14, t => 1 + 0.12 * Math.sin(3 * t + 0.6), 365, 232) },
    { id: 'fasolka', nazwa: 'Fasolka', szer: 100, pkt: obrys(14, t => 1 - 0.3 * Math.exp(-Math.pow(Math.atan2(Math.sin(t - 4.2), Math.cos(t - 4.2)), 2) / 0.5), 370, 240) },
  ];
  const zaokr = n => Math.round(n * 10) / 10;

  // Deterministyczny generator (mulberry32); stan trzymamy w rundzie, żeby odświeżenie hosta nie zmieniało losów.
  function losuj(r) {
    r.losStan = (r.losStan + 0x6D2B79F5) >>> 0;
    let t = r.losStan;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // --- geometria trasy ---
  const bufor = {};
  function budujTrase(nr) {
    if (bufor[nr]) return bufor[nr];
    const def = TRASY[nr], P = def.pkt, n = P.length, gesta = [];
    const cr = (a, b, c, d, t) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
    for (let i = 0; i < n; i++) {
      const p0 = P[(i + n - 1) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
      for (let k = 0; k < 24; k++) { const t = k / 24; gesta.push([cr(p0[0], p1[0], p2[0], p3[0], t), cr(p0[1], p1[1], p2[1], p3[1], t)]); }
    }
    // Równomierne próbkowanie po długości łuku, żeby postęp był liniowy.
    let dl = 0; const cum = [0];
    for (let i = 0; i < gesta.length; i++) { const a = gesta[i], b = gesta[(i + 1) % gesta.length]; dl += Math.hypot(b[0] - a[0], b[1] - a[1]); cum.push(dl); }
    const N = Math.round(dl / 16), krok = dl / N, pts = [];
    let j = 0;
    for (let i = 0; i < N; i++) {
      const s = i * krok; while (cum[j + 1] < s) j++;
      const a = gesta[j], b = gesta[(j + 1) % gesta.length], u = (s - cum[j]) / (cum[j + 1] - cum[j] || 1);
      pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
    }
    return bufor[nr] = { nr, id: def.id, nazwa: def.nazwa, szer: def.szer, pts, n: N, krok, dlugosc: dl };
  }
  const tangens = (T, i) => {
    const a = T.pts[(i + T.n - 1) % T.n], b = T.pts[(i + 1) % T.n], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    return [dx / d, dy / d];
  };
  // Najbliższy punkt na osi trasy w oknie indeksów wokół `blisko` (albo wszędzie, gdy blisko == null).
  // Okno chroni przed „skracaniem” przez środek toru: postęp liczy się tylko po torze.
  function najblizszy(T, x, y, blisko, okno = 12) {
    let naj = null;
    const lo = blisko == null ? 0 : -okno, hi = blisko == null ? T.n - 1 : okno;
    for (let o = lo; o <= hi; o++) {
      const i = blisko == null ? o : (((blisko + o) % T.n) + T.n) % T.n, a = T.pts[i], b = T.pts[(i + 1) % T.n];
      const ex = b[0] - a[0], ey = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / (ex * ex + ey * ey || 1)));
      const cx = a[0] + ex * u, cy = a[1] + ey * u, d = Math.hypot(x - cx, y - cy);
      if (!naj || d < naj.d) naj = { i, u, cx, cy, d, s: (i + u) * T.krok };
    }
    return naj;
  }
  // Pozycja na torze: s (po łuku) i przesunięcie w bok (dodatnie = w prawo od kierunku jazdy).
  function punktNaTorze(T, s, bok = 0) {
    const L = T.dlugosc, ss = (((s % L) + L) % L) / T.krok, i = Math.floor(ss) % T.n, u = ss - Math.floor(ss);
    const a = T.pts[i], b = T.pts[(i + 1) % T.n], x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, t = tangens(T, i);
    return { x: x - t[1] * bok, y: y + t[0] * bok, kat: Math.atan2(t[1], t[0]), i };
  }
  const normKat = k => { while (k > Math.PI) k -= 2 * Math.PI; while (k < -Math.PI) k += 2 * Math.PI; return k; };

  // --- runda ---
  function ustawWyscig(r, teraz) {
    const T = budujTrase(r.trasaNr), L = T.dlugosc;
    r.faza = 'start'; r.start = teraz + START_MS; r.czas = 0; r.krokN = 0; r.podliczone = false; r.wynikOd = 0;
    r.kolejnosc = []; r.koniecDo = 0; r.plamy = []; r.pociski = []; r.pktWyscigu = {};
    r.karty = {};
    const n = r.gracze.length;
    // Siatka startowa: dwie kolumny przed linią mety, najlepsi z tablicy na przodzie (tu: kolejność graczy po losowaniu).
    const kolej = r.gracze.map(id => [losuj(r), id]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    kolej.forEach((id, k) => {
      const rzad = Math.floor(k / 2), s = -(46 + rzad * 46), bok = (k % 2 ? 1 : -1) * 24;
      const p = punktNaTorze(T, L + s, bok);
      r.karty[id] = { x: zaokr(p.x), y: zaokr(p.y), kat: p.kat, v: 0, ster: 0, idx: p.i, total: s, wir: 0,
        przedmiot: null, turboDo: 0, tarczaDo: 0, spinDo: 0, nietykDo: 0, meta: null, wstecz: 0,
        poziom: r.boty.includes(id) ? 0.9 + losuj(r) * 0.08 : 1, bok: (losuj(r) - 0.5) * 36, pktW: 0 };
      r.pktWyscigu[id] = 0;
    });
    // Skrzynki z przedmiotami: trzy rzędy po trzy.
    r.skrzynki = [];
    for (const f of [0.22, 0.5, 0.78]) for (const bok of [-30, 0, 30]) {
      const p = punktNaTorze(T, L * f, bok); r.skrzynki.push({ x: zaokr(p.x), y: zaokr(p.y), wraca: 0 });
    }
  }
  function nowa(ids, opcje = {}, teraz = 0, ziarno = 1) {
    const r = { gracze: ids.slice(0, MAX_GRACZY), kol: 0, ile: opcje.ile || 1, okr: opcje.okr || 3, trasaWybor: opcje.trasa ?? -1, boty: opcje.boty || [],
      pkt: {}, historia: [], losStan: (ziarno >>> 0) || 1 };
    r.gracze.forEach(id => { r.pkt[id] = 0; });
    r.trasaNr = r.trasaWybor >= 0 && r.trasaWybor < TRASY.length ? r.trasaWybor : Math.floor(losuj(r) * TRASY.length);
    ustawWyscig(r, teraz);
    return r;
  }
  const rozpocznij = (r, teraz) => { if (r.faza !== 'start' || teraz < r.start) return false; r.faza = 'gra'; return true; };

  const postep = (r, id) => r.karty[id].total;
  // Kolejność na żywo: najpierw ci na mecie (wg miejsca), potem wg przejechanej drogi.
  function kolejnosc(r) {
    return [...r.gracze].sort((a, b) => {
      const A = r.karty[a], B = r.karty[b];
      if (A.meta && B.meta) return A.meta.miejsce - B.meta.miejsce;
      if (A.meta) return -1; if (B.meta) return 1;
      return B.total - A.total;
    });
  }
  const okrazenie = (r, id) => Math.max(1, Math.min(r.okr, Math.floor(r.karty[id].total / budujTrase(r.trasaNr).dlugosc) + 1));

  // --- przedmioty ---
  function losujPrzedmiot(r, id) {
    const zywi = kolejnosc(r), poz = zywi.indexOf(id), f = zywi.length > 1 ? poz / (zywi.length - 1) : 0.5;
    const wagi = { turbo: 20 + 40 * f, plama: 35 - 25 * f, konfetti: 15 + 25 * f, tarcza: 30 - 10 * f };
    let los = losuj(r) * Object.values(wagi).reduce((a, b) => a + b, 0);
    for (const [typ, w] of Object.entries(wagi)) { if ((los -= w) <= 0) return typ; }
    return 'turbo';
  }
  function trafiony(r, k, zd, id, typ) {
    if (k.meta || r.czas < k.nietykDo) return false;
    if (r.czas < k.tarczaDo) { k.tarczaDo = 0; k.nietykDo = r.czas + 0.6; zd.trafienia.push({ id, typ, tarcza: true }); return true; }
    k.spinDo = r.czas + 1.2; k.nietykDo = r.czas + 2.4; k.v *= 0.2;
    zd.trafienia.push({ id, typ }); return true;
  }
  function uzyj(r, id, zd) {
    const k = r.karty[id]; if (!k.przedmiot || k.meta || r.czas < k.spinDo) return;
    const typ = k.przedmiot; k.przedmiot = null; zd.uzycia.push({ id, typ });
    if (typ === 'turbo') k.turboDo = r.czas + 1.6;
    else if (typ === 'tarcza') k.tarczaDo = r.czas + 8;
    else if (typ === 'plama') r.plamy.push({ x: zaokr(k.x - Math.cos(k.kat) * 30), y: zaokr(k.y - Math.sin(k.kat) * 30), wlasc: id, od: r.czas + 0.8, do: r.czas + 40 });
    else if (typ === 'konfetti') {
      const kol = kolejnosc(r).filter(i => !r.karty[i].meta), poz = kol.indexOf(id);
      const cel = poz > 0 ? kol[poz - 1] : null;
      r.pociski.push({ x: zaokr(k.x + Math.cos(k.kat) * 24), y: zaokr(k.y + Math.sin(k.kat) * 24), kat: k.kat, cel, wlasc: id, do: r.czas + 3.6 });
    }
  }

  // Jeden krok symulacji. ster: { id: -1|0|1 }, uz: { id: true }.
  // Zwraca zdarzenia: { mety: [{id, miejsce}], trafienia, przedmioty, uzycia, koniecWyscigu }.
  function krok(r, dt, ster = {}, uz = {}) {
    const zd = { mety: [], trafienia: [], przedmioty: [], uzycia: [], koniecWyscigu: false };
    if (r.faza !== 'gra') return zd;
    const T = budujTrase(r.trasaNr), L = T.dlugosc, ids = r.gracze;
    r.czas += dt; r.krokN++;
    for (const id of ids) if (uz[id]) uzyj(r, id, zd);
    for (const id of ids) {
      const k = r.karty[id], spin = r.czas < k.spinDo;
      let kier = Math.max(-1, Math.min(1, ster[id] || 0));
      if (k.meta) kier = autopilot(r, id).kier; // po mecie kartę prowadzi autopilot, żeby nie stała na torze
      k.ster += (kier - k.ster) * Math.min(1, dt * 11);
      const pos = najblizszy(T, k.x, k.y, k.idx), naTorze = pos.d <= T.szer / 2;
      let vmax = VMAX * k.poziom;
      if (!naTorze) vmax *= TRAWA;
      if (r.czas < k.turboDo) vmax *= 1.55;
      if (spin) vmax *= 0.08;
      const a = r.czas < k.turboDo ? PRZYSP * 3 : PRZYSP;
      k.v += Math.max(-HAMUJ * dt, Math.min(a * dt, vmax - k.v));
      if (spin) k.wir += 11 * dt; else k.wir = 0;
      if (!spin) k.kat += k.ster * SKRET * dt * Math.max(0.3, Math.min(1, k.v / 120));
      k.x += Math.cos(k.kat) * k.v * dt; k.y += Math.sin(k.kat) * k.v * dt;
      // Bandy: za pasem trawy jest niewidzialna ściana, po której kart się ślizga.
      const p2 = najblizszy(T, k.x, k.y, pos.i), maks = T.szer / 2 + MARGINES;
      if (p2.d > maks) {
        const dx = (k.x - p2.cx) / p2.d, dy = (k.y - p2.cy) / p2.d;
        k.x = p2.cx + dx * maks; k.y = p2.cy + dy * maks; k.v *= 0.97;
      }
      k.x = zaokr(Math.max(PROMIEN, Math.min(SZER - PROMIEN, k.x))); k.y = zaokr(Math.max(PROMIEN, Math.min(WYS - PROMIEN, k.y)));
      // Postęp: różnica pozycji po łuku z poprawką na przejście przez linię mety.
      const p3 = najblizszy(T, k.x, k.y, p2.i);
      let ds = p3.s - (((k.total % L) + L) % L);
      if (ds > L / 2) ds -= L; else if (ds < -L / 2) ds += L;
      k.total += ds; k.idx = p3.i;
      // Jazda pod prąd: licznik rośnie, gdy postęp spada.
      k.wstecz = ds < -0.05 && k.v > 30 ? Math.min(3, k.wstecz + dt) : Math.max(0, k.wstecz - dt * 2);
      if (!k.meta && k.total >= r.okr * L) {
        k.meta = { czas: zaokr(r.czas * 10) / 10, miejsce: ids.filter(i => r.karty[i].meta).length + 1 };
        zd.mety.push({ id, miejsce: k.meta.miejsce });
        if (!r.koniecDo) r.koniecDo = r.czas + DOGONIENIE_S;
      }
    }
    // Kolizje kart: rozsuwamy i lekko hamujemy.
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const A = r.karty[ids[i]], B = r.karty[ids[j]]; if (A.meta || B.meta) continue;
      const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), min = PROMIEN * 2;
      if (d < min && d > 0.001) {
        const p = (min - d) / 2, nx = dx / d, ny = dy / d;
        A.x -= nx * p; A.y -= ny * p; B.x += nx * p; B.y += ny * p; A.v *= 0.985; B.v *= 0.985;
      }
    }
    // Skrzynki.
    for (const s of r.skrzynki) {
      if (s.wraca > r.czas) continue;
      const id = ids.find(i => { const k = r.karty[i]; return !k.meta && !k.przedmiot && Math.hypot(k.x - s.x, k.y - s.y) < PROMIEN + 14; });
      if (id) { r.karty[id].przedmiot = losujPrzedmiot(r, id); s.wraca = r.czas + 6; zd.przedmioty.push({ id, typ: r.karty[id].przedmiot }); }
    }
    // Plamy.
    r.plamy = r.plamy.filter(p => p.do > r.czas);
    for (const p of [...r.plamy]) {
      const id = ids.find(i => { const k = r.karty[i]; return !k.meta && (i !== p.wlasc || r.czas >= p.od) && r.czas >= p.od - 0.79 * (i === p.wlasc ? 0 : 1) && Math.hypot(k.x - p.x, k.y - p.y) < PROMIEN + 12 && r.czas >= k.nietykDo; });
      if (id && trafiony(r, r.karty[id], zd, id, 'plama')) r.plamy = r.plamy.filter(x => x !== p);
    }
    // Pociski z konfetti: lecą na wskazanego rywala.
    r.pociski = r.pociski.filter(p => {
      if (p.do <= r.czas) return false;
      const cel = p.cel && !r.karty[p.cel].meta ? r.karty[p.cel] : null;
      if (cel) p.kat += Math.max(-4.5 * dt, Math.min(4.5 * dt, normKat(Math.atan2(cel.y - p.y, cel.x - p.x) - p.kat)));
      p.x = zaokr(p.x + Math.cos(p.kat) * 380 * dt); p.y = zaokr(p.y + Math.sin(p.kat) * 380 * dt);
      const id = ids.find(i => i !== p.wlasc && !r.karty[i].meta && Math.hypot(r.karty[i].x - p.x, r.karty[i].y - p.y) < PROMIEN + 7);
      if (id) { trafiony(r, r.karty[id], zd, id, 'konfetti'); return false; }
      return p.x > -20 && p.x < SZER + 20 && p.y > -20 && p.y < WYS + 20;
    });
    // Koniec wyścigu: wszyscy na mecie albo minął czas dla maruderów.
    if (ids.every(i => r.karty[i].meta) || (r.koniecDo && r.czas >= r.koniecDo)) { zakoncz(r); zd.koniecWyscigu = true; }
    return zd;
  }
  function zakoncz(r) {
    if (r.faza !== 'gra' && r.faza !== 'start') return false;
    // Niedojechani: wg postępu, po tych na mecie.
    const kol = kolejnosc(r);
    kol.forEach((id, i) => { const k = r.karty[id]; if (!k.meta) k.meta = null; k.miejsceKoncowe = i + 1; });
    r.kolejnosc = kol;
    kol.forEach((id, i) => { const p = PUNKTY[i] || 0; r.pktWyscigu[id] = p; r.pkt[id] += p; });
    r.faza = 'wynik'; r.wynikOd = 0;
    r.historia.push({ kolejnosc: kol, pkt: { ...r.pktWyscigu }, zwyciezca: kol[0] || null });
    return true;
  }
  const przerwij = r => zakoncz(r);
  function nastepna(r, teraz) {
    if (r.faza !== 'wynik') return false;
    if (r.kol + 1 >= r.ile) { r.faza = 'koniec'; return true; }
    r.kol++;
    if (r.trasaWybor < 0) r.trasaNr = (r.trasaNr + 1) % TRASY.length;
    ustawWyscig(r, teraz); return true;
  }
  const ranking = r => [...r.gracze].sort((a, b) => r.pkt[b] - r.pkt[a] || (r.historia.at(-1)?.kolejnosc.indexOf(a) ?? 0) - (r.historia.at(-1)?.kolejnosc.indexOf(b) ?? 0));
  function miejsca(r) {
    const m = {}; let miejsce = 0, poprz = null;
    ranking(r).forEach((id, i) => { if (r.pkt[id] !== poprz) { miejsce = i + 1; poprz = r.pkt[id]; } m[id] = miejsce; });
    return m;
  }
  const zwyciezcy = r => { const max = Math.max(...r.gracze.map(id => r.pkt[id])); return r.gracze.filter(id => r.pkt[id] === max); };
  const miejsceWyscigu = (r, id) => r.kolejnosc.indexOf(id) + 1;

  // --- bot i autopilot: jedzie za punktem przed sobą na osi trasy ---
  function autopilot(r, id) {
    const T = budujTrase(r.trasaNr), k = r.karty[id];
    const naprzod = 60 + Math.min(k.v, 260) * 0.45, cel = punktNaTorze(T, k.idx * T.krok + naprzod, k.bok * 0.6);
    const roznica = normKat(Math.atan2(cel.y - k.y, cel.x - k.x) - k.kat);
    return { kier: Math.max(-1, Math.min(1, roznica * 2.6)) };
  }
  // Bot: kierunek i decyzja o użyciu przedmiotu. Zwraca { kier, uzyj }.
  function bot(r, id) {
    const k = r.karty[id];
    if (r.faza !== 'gra' || !k || k.meta) return { kier: 0, uzyj: false };
    const kier = autopilot(r, id).kier;
    let uz = false;
    if (k.przedmiot && r.czas >= k.spinDo) {
      const ile = (k.botCzekaOd ??= r.czas);
      if (k.przedmiot === 'turbo') uz = Math.abs(kier) < 0.35;
      else if (k.przedmiot === 'konfetti') uz = r.czas - ile > 0.6 && kolejnosc(r).indexOf(id) > 0;
      else uz = r.czas - ile > 1.5 + (id.length % 3) * 0.5;
      if (uz) k.botCzekaOd = undefined;
    } else k.botCzekaOd = undefined;
    return { kier, uzyj: uz };
  }

  return { SZER, WYS, KROK, MIN_GRACZY, MAX_GRACZY, START_MS, PROMIEN, VMAX, PUNKTY, PRZEDMIOTY, TRASY, MARGINES,
    budujTrase, najblizszy, punktNaTorze, nowa, rozpocznij, krok, przerwij, nastepna, ranking, miejsca, zwyciezcy,
    kolejnosc, okrazenie, postep, miejsceWyscigu, bot, autopilot };
})();
if (typeof module !== 'undefined') module.exports = GOKARTY;
