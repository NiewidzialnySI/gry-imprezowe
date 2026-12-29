// Zasady gry „Wyścig stworków” bez sieci i ekranu (testy: tests/wyscig.test.js).
// Wszyscy biegną naraz po sylwestrowym torze przeszkód na dachach. Bieg jest automatyczny,
// telefon daje SKOK (podwójny), ŚLIZG i PCHNIJ. Symulację prowadzi host: czas wchodzi
// argumentem teraz (ms), losowość argumentem los. Jednostki: x w prawo, y w górę (stopy).
// Tor składa się z gotowych segmentów losowanych z ziarnem — każda runda inna, ale uczciwa,
// bo wszyscy biegną po tym samym torze.
const WYSCIG = (() => {
  const ODLICZ_MS = 3200, WYNIK_MS = 6000, LIMIT_MS = 150000, PO_PIERWSZYM_MS = 25000;
  const PREDKOSC = 7, GRAWITACJA = 28, SKOK = 11.6, SKOK2 = 10.2;
  const SZER = 0.72, WYS = 1.18, WYS_SLIZG = 0.55;
  const PKT_MIEJSC = [8, 6, 5, 4, 3, 2, 1, 1];
  const DLUGOSCI = { krotki: 9, sredni: 14, dlugi: 20 }; // liczba segmentów
  const ogranicz = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  // Deterministyczny generator z ziarna: ten sam tor da się odtworzyć w testach.
  const rngZiarno = ziarno => { let a = ziarno >>> 0 || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

  // Segment ma 13 jednostek. Platforma: {x,w,y,typ} (y = wierzch). Przeszkoda: {x,y,w,h,typ}
  // (y = dół). Dodatki: boost/trampolina {x,y}, taśma {x,w,y}, młot {x,y,dl,okres,faza}.
  const SEG = 13;
  function budujTor(ileSegmentow, los) {
    const platformy = [], przeszkody = [], dodatki = [], tasmy = [], mloty = [];
    const plat = (x, w, y, typ = 'dach') => platformy.push({ x, w, y, typ });
    const prz = (x, y, w, h, typ) => przeszkody.push({ x, y, w, h, typ });
    plat(-8, 19, 0, 'start'); // start i rozbieg
    const wzory = ['skrzynki', 'dziura', 'bariera', 'schody', 'mlot', 'tasma', 'trampolina', 'beczki'];
    const kolej = [];
    while (kolej.length < ileSegmentow) {
      const paczka = [...wzory];
      for (let i = paczka.length - 1; i > 0; i--) { const j = Math.floor(los() * (i + 1)); [paczka[i], paczka[j]] = [paczka[j], paczka[i]]; }
      kolej.push(...paczka);
    }
    kolej.slice(0, ileSegmentow).forEach((wzor, i) => {
      const x = 11 + i * SEG, r = los();
      if (wzor === 'skrzynki') {
        plat(x, SEG, 0);
        prz(x + 4 + r * 2, 0, 1.05, 1.05, 'skrzynka');
        prz(x + 4 + r * 2, 1.05, 1.05, 1.05, 'skrzynka');
        prz(x + 8.5, 0, 0.85, 1.15, 'beczka');
        plat(x + 3.2, 5.5, 2.55, 'deski'); dodatki.push({ x: x + 6.4, y: 2.55, typ: 'boost' });
      } else if (wzor === 'dziura') {
        plat(x, 5, 0); plat(x + 8.4, SEG - 8.4, 0);
        platformy.push({ x: x + 5.1, w: 3.1, y: 1.15, typ: 'ruchoma', amp: 1.15, okres: 2600 + r * 900, faza: r * 6.28, os: 'x' });
        dodatki.push({ x: x + 9.6, y: 0, typ: 'boost' });
      } else if (wzor === 'bariera') {
        plat(x, SEG, 0);
        prz(x + 4.5, 0.78, 0.4, 1.7, 'bariera'); // pod nią tylko ślizg
        prz(x + 9.5, 0, 0.85, 1.15, 'beczka');
        dodatki.push({ x: x + 6.2, y: 0, typ: 'boost' });
      } else if (wzor === 'schody') {
        plat(x, SEG, 0);
        plat(x + 2.5, 3.4, 1.15, 'deski'); plat(x + 5.4, 3.4, 2.3, 'deski'); plat(x + 8.3, 4.2, 3.45, 'deski');
        dodatki.push({ x: x + 10.6, y: 3.45, typ: 'boost' });
        prz(x + 6.8, 0, 1.05, 1.05, 'skrzynka');
      } else if (wzor === 'mlot') {
        plat(x, SEG, 0);
        mloty.push({ x: x + 6.5, y: 3.1, dl: 2.15, okres: 2400 + r * 700, faza: r * 6.28 });
        prz(x + 10.2, 0, 1.05, 1.05, 'skrzynka');
      } else if (wzor === 'tasma') {
        plat(x, SEG, 0, 'tasma'); tasmy.push({ x: x + 1, w: 8.5, y: 0, moc: 3 });
        prz(x + 10.6, 0.78, 0.4, 1.7, 'bariera');
        plat(x + 2, 6, 2.4, 'deski'); dodatki.push({ x: x + 5.4, y: 2.4, typ: 'boost' });
      } else if (wzor === 'trampolina') {
        plat(x, 5.2, 0); plat(x + 10.4, SEG - 10.4, 0);
        dodatki.push({ x: x + 4.1, y: 0, typ: 'trampolina' });
        plat(x + 7.2, 3.4, 2.5, 'deski'); dodatki.push({ x: x + 8.8, y: 2.5, typ: 'boost' });
      } else { // beczki
        plat(x, 6, 0); plat(x + 8.8, SEG - 8.8, 0);
        prz(x + 2.6, 0, 0.85, 1.15, 'beczka'); prz(x + 4.4, 0, 0.85, 1.15, 'beczka');
        dodatki.push({ x: x + 10.2, y: 0, typ: 'boost' });
      }
    });
    const koniec = 11 + ileSegmentow * SEG;
    plat(koniec, 16, 0, 'meta');
    return { platformy, przeszkody, dodatki, tasmy, mloty, meta: koniec + 6, dlugosc: koniec + 6 };
  }
  // Pozycja ruchomej platformy i głowy młota w chwili teraz.
  const platX = (p, teraz) => p.typ === 'ruchoma' ? p.x + Math.sin(teraz / p.okres * 6.283 + p.faza) * p.amp : p.x;
  const mlotGlowa = (m, teraz) => {
    const kat = Math.sin(teraz / m.okres * 6.283 + m.faza) * 1.05;
    return { x: m.x + Math.sin(kat) * m.dl, y: m.y - Math.cos(kat) * m.dl, kat };
  };

  function biegacz(id, nr) {
    return { id, nr, x: -nr * 0.55, y: 0, vx: 0, vy: 0, naZiemi: true, skoki: 0, slizgDo: 0,
      boostDo: 0, potknietyDo: 0, pchnijOd: 0, metaCzas: null, miejsce: null, respawnX: 0, respawnY: 0,
      wej: { slizg: false, czas: 0 }, umiejetnosc: 0.55 + (nr % 5) * 0.1 };
  }
  function ustawBieg(r, teraz) {
    r.tor = budujTor(DLUGOSCI[r.dlugosc] || DLUGOSCI.sredni, rngZiarno(r.ziarno + r.biegNr * 7919));
    r.bieg = {}; r.gracze.forEach((id, i) => { r.bieg[id] = biegacz(id, i); });
    r.faza = 'odliczanie'; r.doFazy = teraz + ODLICZ_MS; r.startBiegu = null; r.pierwszaMeta = null;
    r.kolejnosc = []; r.zdarzenia.push({ typ: 'bieg', nr: r.biegNr });
  }
  function nowa(ids, teraz, opcje = {}, los = Math.random) {
    const gracze = ids.slice(0, 8);
    const r = { gracze, kol: 0, faza: 'odliczanie', biegNr: 0, biegi: ogranicz(opcje.biegi || 1, 1, 3),
      dlugosc: DLUGOSCI[opcje.dlugosc] ? opcje.dlugosc : 'sredni',
      ziarno: Math.floor(los() * 1e9), pkt: {}, wygrane: {}, historia: [], zdarzenia: [], mistrz: null,
      tor: null, bieg: {}, kolejnosc: [], doFazy: teraz + ODLICZ_MS, startBiegu: null, pierwszaMeta: null };
    gracze.forEach(id => { r.pkt[id] = 0; r.wygrane[id] = 0; });
    ustawBieg(r, teraz);
    return r;
  }

  function skok(r, id, teraz) {
    const b = r.bieg[id]; if (!b || r.faza !== 'bieg' || b.metaCzas != null) return false;
    if (teraz < b.potknietyDo && b.naZiemi) return false;
    if (b.naZiemi || b.skoki === 0) { b.vy = SKOK; b.skoki = 1; b.naZiemi = false; b.slizgDo = 0; }
    else if (b.skoki === 1) { b.vy = SKOK2; b.skoki = 2; r.zdarzenia.push({ typ: 'podwojny', id, x: b.x, y: b.y }); return true; }
    else return false;
    r.zdarzenia.push({ typ: 'skok', id, x: b.x, y: b.y });
    return true;
  }
  function wejscie(r, id, slizg, teraz) {
    const b = r.bieg[id]; if (!b) return;
    b.wej = { slizg: !!slizg, czas: teraz };
    if (slizg && b.naZiemi && r.faza === 'bieg') b.slizgDo = Math.max(b.slizgDo, teraz + 620);
  }
  function pchnij(r, id, teraz) {
    const b = r.bieg[id]; if (!b || r.faza !== 'bieg' || teraz < b.pchnijOd || b.metaCzas != null) return false;
    b.pchnijOd = teraz + 900;
    const cel = Object.values(r.bieg).filter(o => o !== b && o.metaCzas == null &&
      o.x > b.x - 0.2 && o.x < b.x + 1.5 && Math.abs(o.y - b.y) < 1.3)
      .sort((a, c) => a.x - c.x)[0];
    if (!cel) return false;
    cel.vx += 3.6; cel.potknietyDo = Math.max(cel.potknietyDo, teraz + 420);
    b.vx = Math.max(2.2, b.vx - 1.1);
    r.zdarzenia.push({ typ: 'pchnij', id, cel: cel.id, x: cel.x, y: cel.y });
    return true;
  }
  const wysokosc = (b, teraz) => teraz < b.slizgDo && b.naZiemi ? WYS_SLIZG : WYS;

  function krokBiegacza(r, b, teraz, dt) {
    if (b.metaCzas != null) { // po mecie dobiega i hamuje
      b.vx = Math.max(0, b.vx - dt * 6); b.x += b.vx * dt; return;
    }
    if (teraz - b.wej.czas > 700) b.wej.slizg = false;
    if (b.wej.slizg && b.naZiemi) b.slizgDo = Math.max(b.slizgDo, teraz + 200);
    let cel = PREDKOSC;
    if (teraz < b.boostDo) cel += 4.6;
    if (teraz < b.potknietyDo) cel = Math.min(cel, 2.4);
    if (b.naZiemi) for (const t of r.tor.tasmy)
      if (b.x > t.x && b.x < t.x + t.w && Math.abs(b.y - t.y) < 0.2) cel += t.moc;
    const przysp = b.naZiemi ? 14 : 5;
    b.vx += ogranicz(cel - b.vx, -przysp * dt, przysp * dt);
    const poprzY = b.y;
    b.x += b.vx * dt;
    b.vy -= GRAWITACJA * dt;
    b.y += b.vy * dt;
    const bylaZiemia = b.naZiemi;
    b.naZiemi = false;
    // Lądowanie na wierzchu platform i skrzynek/beczek (jednokierunkowo z góry).
    const wierzchy = [];
    for (const p of r.tor.platformy) {
      const px = platX(p, teraz);
      if (b.x + SZER / 2 > px && b.x - SZER / 2 < px + p.w) wierzchy.push(p.y);
    }
    for (const o of r.tor.przeszkody) if (o.typ !== 'bariera' &&
      b.x + SZER / 2 > o.x && b.x - SZER / 2 < o.x + o.w) wierzchy.push(o.y + o.h);
    if (b.vy <= 0) for (const y of wierzchy)
      if (poprzY >= y - 0.02 && b.y <= y) {
        if (!bylaZiemia && b.vy < -7) r.zdarzenia.push({ typ: 'ladowanie', id: b.id, x: b.x, y });
        b.y = y; b.vy = 0; b.naZiemi = true; b.skoki = 0;
        if (b.x > b.respawnX + 2) { b.respawnX = b.x - 1.2; b.respawnY = y; }
        break;
      }
    // Zderzenie boczne z przeszkodą: potknięcie i zwolnienie (bariera tylko bez ślizgu).
    const h = wysokosc(b, teraz);
    for (const o of r.tor.przeszkody) {
      if (b.x + SZER / 2 <= o.x || b.x - SZER / 2 >= o.x + o.w) continue;
      if (b.y + h <= o.y + 0.05 || b.y >= o.y + o.h - 0.05) continue;
      if (o.typ === 'bariera' && h <= WYS_SLIZG + 0.01) continue;
      if (teraz >= b.potknietyDo) {
        b.potknietyDo = teraz + 650; b.vx = Math.min(b.vx, 2.2);
        r.zdarzenia.push({ typ: 'potkniecie', id: b.id, x: b.x, y: b.y, przeszkoda: o.typ });
      }
      b.x = Math.min(b.x, o.x - SZER / 2 - 0.01);
    }
    // Młot: głowa w zasięgu tułowia spycha i potyka.
    for (const m of r.tor.mloty) {
      const g = mlotGlowa(m, teraz);
      if (Math.abs(g.x - b.x) < 0.85 && g.y > b.y + 0.15 && g.y < b.y + h + 0.5 && teraz >= b.potknietyDo) {
        b.potknietyDo = teraz + 800; b.vx = Math.min(b.vx, 1.6); b.vy = Math.max(b.vy, 3.5); b.naZiemi = false;
        r.zdarzenia.push({ typ: 'mlot', id: b.id, x: b.x, y: b.y });
      }
    }
    // Dodatki pod stopami.
    for (const d of r.tor.dodatki) {
      if (Math.abs(b.x - d.x) > 0.75 || Math.abs(b.y - d.y) > 0.45) continue;
      if (d.typ === 'boost' && teraz >= b.boostDo) {
        b.boostDo = teraz + 1600; r.zdarzenia.push({ typ: 'boost', id: b.id, x: b.x, y: b.y });
      } else if (d.typ === 'trampolina' && b.vy <= 1) {
        b.vy = 15.5; b.naZiemi = false; b.skoki = 1;
        r.zdarzenia.push({ typ: 'trampolina', id: b.id, x: b.x, y: b.y });
      }
    }
    // Upadek w dziurę: powrót na ostatni bezpieczny grunt.
    if (b.y < -5.5) {
      b.x = Math.max(0, b.respawnX); b.y = b.respawnY + 0.1; b.vx = 3; b.vy = 0;
      b.potknietyDo = teraz + 500; b.skoki = 0;
      r.zdarzenia.push({ typ: 'upadek', id: b.id, x: b.x, y: b.y });
    }
    if (b.x >= r.tor.meta && b.metaCzas == null) {
      b.metaCzas = teraz - r.startBiegu; b.miejsce = r.kolejnosc.length + 1;
      r.kolejnosc.push(b.id);
      if (r.pierwszaMeta == null) r.pierwszaMeta = teraz;
      r.zdarzenia.push({ typ: 'meta', id: b.id, miejsce: b.miejsce, czas: b.metaCzas });
    }
  }
  function zakonczBieg(r, teraz) {
    // Niedobiegli dostają miejsca za metą, w kolejności pozycji na torze.
    const reszta = Object.values(r.bieg).filter(b => b.metaCzas == null).sort((a, b) => b.x - a.x);
    for (const b of reszta) { b.miejsce = r.kolejnosc.length + 1; r.kolejnosc.push(b.id); }
    r.kolejnosc.forEach((id, i) => { r.pkt[id] += PKT_MIEJSC[i] ?? 1; });
    if (r.kolejnosc[0]) r.wygrane[r.kolejnosc[0]]++;
    r.historia.push({ bieg: r.biegNr, kolejnosc: [...r.kolejnosc] });
    r.faza = 'wynik'; r.doFazy = teraz + WYNIK_MS;
    r.zdarzenia.push({ typ: 'wynik', kolejnosc: [...r.kolejnosc] });
  }
  function dalej(r, teraz) {
    if (r.faza !== 'wynik') return false;
    if (r.biegNr + 1 >= r.biegi) {
      r.mistrz = ranking(r)[0]; r.faza = 'koniec';
      r.zdarzenia.push({ typ: 'mistrz', zwyciezca: r.mistrz });
      return true;
    }
    r.biegNr++; r.kol++; ustawBieg(r, teraz); return true;
  }
  function krok(r, teraz, dtMs) {
    if (r.faza === 'odliczanie') {
      if (teraz >= r.doFazy) {
        r.faza = 'bieg'; r.startBiegu = teraz; r.doFazy = teraz + LIMIT_MS;
        r.zdarzenia.push({ typ: 'start' });
      }
      return r;
    }
    if (r.faza === 'wynik') { if (teraz >= r.doFazy) dalej(r, teraz); return r; }
    if (r.faza !== 'bieg') return r;
    const dt = Math.min(dtMs, 50) / 1000;
    for (const id of r.gracze) krokBiegacza(r, r.bieg[id], teraz, dt);
    const wszyscy = r.gracze.every(id => r.bieg[id].metaCzas != null);
    if (wszyscy || teraz >= r.doFazy ||
        (r.pierwszaMeta != null && teraz - r.pierwszaMeta >= PO_PIERWSZYM_MS)) zakonczBieg(r, teraz);
    return r;
  }
  const pozycje = r => [...r.gracze].sort((a, b) => {
    const A = r.bieg[a], B = r.bieg[b];
    if (A.miejsce && B.miejsce) return A.miejsce - B.miejsce;
    if (A.miejsce) return -1; if (B.miejsce) return 1;
    return B.x - A.x;
  });
  const ranking = r => [...r.gracze].sort((a, b) =>
    (r.pkt[b] - r.pkt[a]) || (r.wygrane[b] - r.wygrane[a]) || r.gracze.indexOf(a) - r.gracze.indexOf(b));

  // Bot: patrzy przed siebie — skacze nad dziurami i skrzynkami, ślizga się pod barierami.
  // Umiejętność zmienia zasięg reakcji; czasem się myli, żeby nie był idealny.
  function botRuch(r, id, teraz, los = Math.random) {
    const b = r.bieg[id]; if (!b || r.faza !== 'bieg' || b.metaCzas != null) return null;
    const zasieg = 1.5 + b.umiejetnosc * 1.6;
    const ruch = { slizg: false, akcja: null };
    for (const o of r.tor.przeszkody) {
      const dx = o.x - (b.x + SZER / 2);
      if (dx < -0.4 || dx > zasieg + 1.2) continue;
      if (o.typ === 'bariera' && o.y < WYS && dx < zasieg + 0.9) ruch.slizg = true;
      else if (o.typ !== 'bariera' && b.y < o.y + o.h - 0.1 && dx > -0.6 && dx < zasieg && b.naZiemi)
        ruch.akcja = 'skok';
    }
    if (b.naZiemi && !ruch.akcja) {
      // Dziura przed stopami: brak wierzchu platformy na wysokości biegu.
      const przed = b.x + zasieg * 0.9;
      const grunt = r.tor.platformy.some(p => { const px = platX(p, teraz);
        return przed > px && przed < px + p.w && p.y <= b.y + 0.15 && p.y > b.y - 2.6; }) ||
        r.tor.przeszkody.some(o => o.typ !== 'bariera' && przed > o.x && przed < o.x + o.w && o.y + o.h <= b.y + 1.3);
      const trampolina = r.tor.dodatki.some(d => d.typ === 'trampolina' && Math.abs(d.x - b.x) < 2.4);
      if (!grunt && !trampolina) ruch.akcja = 'skok';
    }
    if (!b.naZiemi && b.skoki === 1 && b.vy < -2 && los() < 0.35) {
      const grunt = r.tor.platformy.some(p => { const px = platX(p, teraz);
        return b.x + 2.2 > px && b.x + 2.2 < px + p.w && p.y <= b.y + 0.4; });
      if (!grunt) ruch.akcja = 'skok'; // podwójny nad dziurą
    }
    if (ruch.akcja && los() > 0.72 + b.umiejetnosc * 0.26) ruch.akcja = null; // czasem spóźni się z reakcją
    if (!ruch.akcja && los() < 0.012) ruch.akcja = 'pchnij';
    return ruch;
  }
  return { ODLICZ_MS, WYNIK_MS, LIMIT_MS, PREDKOSC, PKT_MIEJSC, DLUGOSCI, SEG,
    budujTor, platX, mlotGlowa, nowa, skok, wejscie, pchnij, krok, dalej, pozycje, ranking, botRuch };
})();
if (typeof module !== 'undefined') module.exports = WYSCIG;
