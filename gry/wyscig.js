// Wyścig stworków: wszyscy naraz biegną po sylwestrowym torze przeszkód na dachach.
// Grafika to osobne, prerenderowane sprite'y z gry/wyscig-grafika.js (paralaksa, platformy,
// przeszkody, stworki z kreatora w pozach) — tu tylko je wklejamy, więc jest płynnie.
// Symulację trzyma host (pętla rAF woła logikę), telefony to pady: SKOK (podwójny),
// ŚLIZG i PCHNIJ kanałem szybkim WebRTC (typ 'ruch'). Widok telefonu nie zmienia się
// w trakcie biegu, więc pad nie jest przerysowywany i dotyk nie jest przerywany.
(() => {
  const W = WYSCIG, G = WYSCIG_GRAFIKA;
  let A = null, generacja = 0, ostatniKrok = 0, telGen = 0;
  let kameraX = -8, komunikat = null, czastki = [], rozliczone = new Set(), odznaka = false;
  let ostatniPikOdl = 0, ostatniDzwiekUpadku = 0, ostatniPanel = 0;
  const imie = (S, id) => S.gracze[id]?.imie || '?';
  const postac = (S, id) => S.gracze[id] || { kolor: 0 };
  const czasTekst = ms => ms == null ? '—' : (ms / 1000).toFixed(1).replace('.', ',') + ' s';

  function rozlicz(S, a, r, klucz) {
    if (rozliczone.has(klucz)) return;
    rozliczone.add(klucz);
    for (const id of r.gracze) {
      const n = (r.pkt[id] || 0) - (r.rozliczonePkt?.[id] || 0);
      if (n > 0) a?.punkty(id, 'wyscig', n);
    }
    r.rozliczonePkt = { ...r.pkt };
    if (r.faza === 'koniec' && r.mistrz && !odznaka) { odznaka = true; a?.odznaka('wyscig', r.mistrz, 1); }
  }
  function pik(f, dl, g, typ) { try { DZWIEK.pik(f, dl, g, typ); } catch {} }
  function efekt(nazwa) { try { DZWIEK.efekt(nazwa); } catch {} }
  function czastka(typ, x, y, n = 1, teraz = Date.now()) {
    for (let i = 0; i < n; i++)
      czastki.push({ typ, x: x + (Math.random() - 0.5) * 0.7, y: y + Math.random() * 0.4,
        vx: (Math.random() - 0.7) * 2.4, vy: Math.random() * 2.6, od: teraz, doMs: teraz + 650 + Math.random() * 500,
        rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 9, nr: Math.floor(Math.random() * 6) });
  }
  function obsluzZdarzenia(S, a, r, teraz) {
    let zmiana = false;
    for (const z of r.zdarzenia.splice(0)) {
      if (z.typ === 'bieg') { kameraX = -8; czastki = []; zmiana = true; }
      else if (z.typ === 'start') { komunikat = { tekst: 'START!', doMs: teraz + 800 }; efekt('start'); zmiana = true; }
      else if (z.typ === 'skok') pik(520, .07, .04, 'square');
      else if (z.typ === 'podwojny') { pik(760, .09, .06, 'square'); czastka('kurz', z.x, z.y, 2, teraz); }
      else if (z.typ === 'ladowanie') czastka('kurz', z.x, z.y, 2, teraz);
      else if (z.typ === 'boost') { efekt('fala'); czastka('blysk', z.x, z.y + 0.6, 1, teraz); }
      else if (z.typ === 'trampolina') { pik(300, .18, .12, 'sine'); setTimeout(() => pik(900, .14, .1, 'sine'), 70); czastka('kurz', z.x, z.y, 3, teraz); }
      else if (z.typ === 'potkniecie' || z.typ === 'mlot') { pik(150, .14, .16, 'sawtooth'); czastka('blysk', z.x, z.y + 1, 1, teraz); }
      else if (z.typ === 'pchnij') { pik(240, .1, .12, 'square'); czastka('blysk', z.x, z.y + 0.8, 1, teraz); }
      else if (z.typ === 'upadek') {
        if (teraz - ostatniDzwiekUpadku > 900) { ostatniDzwiekUpadku = teraz; efekt('spadek'); }
        czastka('kurz', z.x, z.y, 3, teraz);
      }
      else if (z.typ === 'meta') {
        czastka('konfetti', r.tor.meta, 2.6, z.miejsce === 1 ? 42 : 14, teraz);
        if (z.miejsce === 1) efekt('wygrana'); else pik(880, .12, .1, 'triangle');
        zmiana = true;
      }
      else if (z.typ === 'wynik') { rozlicz(S, a, r, 'bieg' + r.historia.length); zmiana = true; }
      else if (z.typ === 'mistrz') { efekt('wygrana'); rozlicz(S, a, r, 'mistrz'); zmiana = true; }
    }
    return zmiana;
  }
  function sterujBotami(S, r, teraz) {
    for (const id of r.gracze) {
      if (!S.gracze[id]?.dev?.startsWith('bot')) continue;
      const ruch = W.botRuch(r, id, teraz); if (!ruch) continue;
      W.wejscie(r, id, ruch.slizg, teraz);
      if (ruch.akcja === 'skok') W.skok(r, id, teraz);
      else if (ruch.akcja === 'pchnij') W.pchnij(r, id, teraz);
    }
  }
  function symuluj(S, a, teraz) {
    const r = S.runda; if (!r || r.faza === 'koniec') return false;
    if (r.faza === 'odliczanie') { // piknięcia odliczania 3-2-1
      const sek = Math.ceil((r.doFazy - teraz) / 1000);
      if (sek >= 1 && sek <= 3 && sek !== ostatniPikOdl) { ostatniPikOdl = sek; pik(440, .12, .12, 'square'); }
    }
    if (!ostatniKrok) { ostatniKrok = teraz; return false; }
    let dt = teraz - ostatniKrok; ostatniKrok = teraz;
    if (dt <= 0) return false;
    if (dt > 1000) dt = 1000;
    sterujBotami(S, r, teraz);
    let zmiana = false, t = teraz - dt, zostalo = dt;
    while (zostalo > 0) {
      const krokMs = Math.min(1000 / 60, zostalo); t += krokMs; zostalo -= krokMs;
      W.krok(r, t, krokMs);
      if (obsluzZdarzenia(S, a, r, teraz)) zmiana = true;
      if (r.faza === 'koniec') break;
    }
    return zmiana;
  }
  function petla(S, a, canvas) {
    if (typeof requestAnimationFrame !== 'function') return;
    const gen = ++generacja, r = S.runda;
    const klatka = () => {
      if (gen !== generacja || !canvas.isConnected || S.runda !== r) return;
      requestAnimationFrame(klatka);
      const teraz = Date.now();
      if (symuluj(S, a, teraz)) { ostatniPanel = teraz; a.zmiana(); return; }
      if (r.faza === 'bieg' && teraz - ostatniPanel > 3000) { ostatniPanel = teraz; a.zmiana(); return; } // ranking w panelu na żywo
      if (gen !== generacja || !canvas.isConnected) return;
      rysuj(S, canvas, teraz);
    };
    requestAnimationFrame(klatka);
  }

  // --- scena na canvasie: sprite'y z wyscig-grafika.js, kamera za czołówką ---
  const TUSZ = '#17130f', PAPIER = '#fffdf5', ZOLTY = '#ffc700';
  function napis(g, tekst, x, y, rozmiar, wyp, obwod = TUSZ) {
    g.font = `400 ${rozmiar}px Dela,Onest,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.strokeStyle = obwod; g.lineWidth = Math.max(3, rozmiar / 5); g.strokeText(tekst, x, y);
    g.fillStyle = wyp; g.fillText(tekst, x, y);
  }
  function rysuj(S, canvas, teraz) {
    const r = S.runda; if (!r || !r.tor) return;
    const g = canvas.getContext?.('2d'); if (!g) return;
    G.przygotuj();
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const prost = canvas.getBoundingClientRect?.() || { width: 960, height: 540 };
    const szer = Math.max(320, Math.round(prost.width * dpr)), wys = Math.max(220, Math.round(prost.height * dpr));
    if (canvas.width !== szer || canvas.height !== wys) { canvas.width = szer; canvas.height = wys; }
    const u = Math.min(szer / 35, wys / 12.5); // pikseli na jednostkę toru
    const gruntY = wys * 0.82;
    // Kamera: za czołówką, ale tak, by grupa była w kadrze; na mecie stoi przy bramie.
    const pozycje = W.pozycje(r);
    const lider = r.bieg[pozycje[0]]?.x ?? 0;
    const ostatni = r.bieg[pozycje[pozycje.length - 1]]?.x ?? 0;
    const celKamery = Math.max(-8.5, Math.min(lider - 13, Math.max(-8.5, ostatni - 4)));
    kameraX += (celKamery - kameraX) * 0.06;
    if (Math.abs(celKamery - kameraX) < 0.02) kameraX = celKamery;
    const X = x => (x - kameraX) * u, Y = y => gruntY - y * u;
    const widokOd = kameraX - 2, widokDo = kameraX + szer / u + 2;
    // Niebo i fajerwerki (paralaksa najwolniejsza).
    const nieboImg = G.niebo(), skalaNieba = Math.max(szer / nieboImg.width, wys / nieboImg.height);
    g.drawImage(nieboImg, (szer - nieboImg.width * skalaNieba) / 2, (wys - nieboImg.height * skalaNieba) / 2,
      nieboImg.width * skalaNieba, nieboImg.height * skalaNieba);
    for (let i = 0; i < 5; i++) {
      const fx = ((i * 613 - kameraX * u * 0.08) % (szer + 340) + szer + 340) % (szer + 340) - 170;
      const fy = wys * (0.08 + (i % 3) * 0.09), rozmiar = u * (4.6 + (i % 2) * 1.6);
      g.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(teraz / 1400 + i * 1.7));
      g.drawImage(G.fajerwerk(i), fx - rozmiar / 2, fy - rozmiar / 2, rozmiar, rozmiar);
    }
    g.globalAlpha = 1;
    // Budynki w dwóch warstwach, kafelkowane z przesunięciem paralaksy.
    const warstwa = (img, wsp, wysokosc, dol) => {
      const szerKaf = wysokosc * img.width / img.height;
      let x = -((kameraX * u * wsp) % szerKaf);
      if (x > 0) x -= szerKaf;
      for (; x < szer; x += szerKaf) g.drawImage(img, x, dol - wysokosc, szerKaf, wysokosc);
    };
    warstwa(G.budynkiDal(), 0.18, wys * 0.52, gruntY + u * 0.4);
    warstwa(G.dachyBlisko(), 0.42, wys * 0.4, gruntY + u * 0.55);
    // Lampki nad torem.
    const szerLamp = u * 13;
    let lx = -((kameraX * u * 0.7) % szerLamp); if (lx > 0) lx -= szerLamp;
    for (; lx < szer; lx += szerLamp) g.drawImage(G.lampki(), lx, wys * 0.045, szerLamp, szerLamp * 110 / 512);
    // Platformy: sprite kafelkowany w prostokącie platformy.
    for (const p of r.tor.platformy) {
      const px = W.platX(p, teraz);
      if (px + p.w < widokOd || px > widokDo) continue;
      const img = G.platforma(p.typ);
      const cienka = p.typ === 'deski' || p.typ === 'ruchoma';
      const gora = Y(p.y), dol = cienka ? gora + u * 0.85 : wys + 4;
      g.save(); g.beginPath(); g.rect(X(px), gora, p.w * u, dol - gora); g.clip();
      const kw = u * 4, kh = kw * img.height / img.width;
      for (let x = X(px); x < X(px + p.w); x += kw) {
        g.drawImage(img, x, gora, kw, kh);
        // Pod pierwszą warstwą kafelkujemy tylko ścianę sprite'a, bez powtarzania dachu.
        if (!cienka) for (let y = gora + kh; y < dol; y += kh * 0.72)
          g.drawImage(img, 0, img.height * 0.28, img.width, img.height * 0.72, x, y, kw, kh * 0.72);
      }
      g.restore();
      g.strokeStyle = TUSZ; g.lineWidth = Math.max(3, u * 0.07);
      g.strokeRect(X(px), gora, p.w * u, Math.min(dol - gora, u * 0.85));
    }
    // Dodatki: boosty pulsują, trampoliny czekają na skok.
    for (const d of r.tor.dodatki) {
      if (d.x < widokOd || d.x > widokDo) continue;
      if (d.typ === 'boost') {
        const s = 1 + Math.sin(teraz / 160 + d.x) * 0.07;
        g.drawImage(G.boost(), X(d.x - 0.95 * s), Y(d.y) - u * 0.42 * s, u * 1.9 * s, u * 0.85 * s);
      } else g.drawImage(G.trampolina(), X(d.x - 0.95), Y(d.y) - u * 0.52, u * 1.9, u * 1.05);
    }
    // Przeszkody.
    for (const o of r.tor.przeszkody) {
      if (o.x + o.w < widokOd || o.x > widokDo) continue;
      if (o.typ === 'skrzynka') g.drawImage(G.skrzynka(), X(o.x), Y(o.y + o.h), o.w * u, o.h * u);
      else if (o.typ === 'beczka') g.drawImage(G.beczka(), X(o.x - 0.08), Y(o.y + o.h), (o.w + 0.16) * u, o.h * u);
      else if (o.typ === 'bariera') g.drawImage(G.bariera(), X(o.x - 0.36), Y(o.y + o.h), u * 1.12, (o.y + o.h) * u);
    }
    // Młoty: łańcuch od mocowania do kuli.
    for (const m of r.tor.mloty) {
      if (m.x < widokOd - 3 || m.x > widokDo + 3) continue;
      const glowa = W.mlotGlowa(m, teraz);
      g.strokeStyle = TUSZ; g.lineWidth = Math.max(4, u * 0.1); g.setLineDash([u * 0.22, u * 0.16]);
      g.beginPath(); g.moveTo(X(m.x), 0); g.lineTo(X(m.x), Y(m.y)); g.stroke(); g.setLineDash([]);
      g.lineWidth = Math.max(5, u * 0.13);
      g.beginPath(); g.moveTo(X(m.x), Y(m.y)); g.lineTo(X(glowa.x), Y(glowa.y)); g.stroke();
      g.beginPath(); g.arc(X(m.x), Y(m.y), u * 0.24, 0, 7); g.fillStyle = ZOLTY; g.fill(); g.stroke();
      g.drawImage(G.mlotGlowa(), X(glowa.x - 0.72), Y(glowa.y + 0.72), u * 1.44, u * 1.44);
    }
    // Start i meta.
    if (0 > widokOd && 0 < widokDo + 4) {
      g.strokeStyle = PAPIER; g.lineWidth = Math.max(4, u * 0.1); g.setLineDash([u * 0.3, u * 0.22]);
      g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(0), Y(3.4)); g.stroke(); g.setLineDash([]);
      napis(g, 'START', X(0), Y(3.85), Math.max(18, u * 0.62), PAPIER);
    }
    if (r.tor.meta > widokOd - 4 && r.tor.meta < widokDo + 4)
      g.drawImage(G.brama(), X(r.tor.meta - 1.7), Y(4.3), u * 3.4, u * 4.3);
    // Biegacze: cień, sprite pozy, imię i miejsce. Dalsi (wyższy nr) rysowani pierwsi.
    const doRysowania = [...r.gracze].sort((a, b) => r.bieg[b].nr - r.bieg[a].nr);
    for (const id of doRysowania) {
      const b = r.bieg[id];
      if (b.x < widokOd - 2 || b.x > widokDo + 2) continue;
      const miejsce = pozycje.indexOf(id) + 1;
      // Cień na najwyższym gruncie pod biegaczem.
      let cienY = null;
      for (const p of r.tor.platformy) {
        const px = W.platX(p, teraz);
        if (b.x > px && b.x < px + p.w && p.y <= b.y + 0.05) cienY = Math.max(cienY ?? -99, p.y);
      }
      if (cienY != null && cienY > -50) {
        const skalaCienia = Math.max(0.45, 1 - (b.y - cienY) * 0.13);
        g.drawImage(G.cien(), X(b.x - 0.62 * skalaCienia), Y(cienY) - u * 0.14, u * 1.24 * skalaCienia, u * 0.34 * skalaCienia);
      }
      let poza, klatka = 0;
      if (b.metaCzas != null) poza = 'meta';
      else if (teraz < b.potknietyDo && b.naZiemi) poza = 'potkniety';
      else if (!b.naZiemi) poza = b.vy > 1 ? 'skok' : 'spadanie';
      else if (teraz < b.slizgDo) poza = 'slizg';
      else if (r.faza === 'odliczanie') poza = 'stoi';
      else { poza = 'bieg'; klatka = Math.floor((teraz / 110 + b.nr * 1.3) % 4); }
      const rozmiar = u * 2.28;
      const lane = (b.nr % 4) * u * 0.045; // lekki rozstaw w głąb, żeby się nie zlewali
      g.drawImage(G.stworek(postac(S, id), poza, klatka),
        X(b.x) - rozmiar / 2, Y(b.y) - rozmiar + u * 0.16 + lane, rozmiar, rozmiar);
      if (teraz < b.boostDo) { // smugi boosta
        g.strokeStyle = 'rgba(0,229,255,.8)'; g.lineWidth = Math.max(3, u * 0.09); g.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const yy = Y(b.y + 0.35 + i * 0.34);
          g.beginPath(); g.moveTo(X(b.x - 0.7), yy); g.lineTo(X(b.x - 1.7 - Math.random() * 0.5), yy); g.stroke();
        }
      }
      napis(g, `${miejsce}. ${imie(S, id)}`, X(b.x), Y(b.y) - rozmiar + u * 0.02 + lane,
        Math.max(15, u * 0.44), miejsce === 1 ? ZOLTY : PAPIER);
    }
    // Cząstki: kurz, błyski, konfetti.
    czastki = czastki.filter(c => teraz < c.doMs);
    for (const c of czastki) {
      const dt = (teraz - c.od) / 1000;
      const x = c.x + c.vx * dt, y = c.y + c.vy * dt - (c.typ === 'konfetti' ? 2.2 : 0.7) * dt * dt;
      const alfa = Math.max(0, (c.doMs - teraz) / 700);
      g.save(); g.globalAlpha = Math.min(1, alfa);
      if (c.typ === 'kurz') g.drawImage(G.kurz(), X(x - 0.55), Y(y + 0.35), u * 1.1, u * 0.7);
      else if (c.typ === 'blysk') g.drawImage(G.blysk(), X(x - 0.5), Y(y + 0.5), u, u);
      else {
        g.translate(X(x), Y(y)); g.rotate(c.rot + c.vr * dt);
        g.drawImage(G.konfetti(c.nr), -u * 0.22, -u * 0.13, u * 0.44, u * 0.27);
      }
      g.restore();
    }
    // Pasek postępu u góry: głowy stworków na trasie do mety.
    const pasekY = wys * 0.012, pasekOd = szer * 0.06, pasekDo = szer * 0.94;
    g.fillStyle = 'rgba(13,6,48,.55)'; g.fillRect(0, 0, szer, u * 1.5);
    g.strokeStyle = 'rgba(255,253,245,.75)'; g.lineWidth = Math.max(3, u * 0.08); g.lineCap = 'round';
    g.beginPath(); g.moveTo(pasekOd, pasekY + u * 0.55); g.lineTo(pasekDo, pasekY + u * 0.55); g.stroke();
    napis(g, '🏁', pasekDo + u * 0.4, pasekY + u * 0.55, Math.max(16, u * 0.55), PAPIER);
    for (const id of [...pozycje].reverse()) {
      const b = r.bieg[id];
      const px = pasekOd + (pasekDo - pasekOd) * Math.max(0, Math.min(1, b.x / r.tor.meta));
      const glowa = u * 1.15;
      g.drawImage(G.stworek(postac(S, id), 'stoi', 0), 52, 26, 120, 120, px - glowa / 2, pasekY - glowa * 0.18, glowa, glowa);
    }
    // Napisy fazy.
    if (r.faza === 'odliczanie') {
      const sek = Math.ceil((r.doFazy - teraz) / 1000);
      napis(g, sek > 0 ? String(sek) : 'START!', szer / 2, wys * 0.34, Math.min(170, szer * 0.16), ZOLTY);
      napis(g, `Bieg ${r.biegNr + 1} z ${r.biegi} — przygotujcie kciuki!`, szer / 2, wys * 0.52, Math.max(20, szer * 0.028), PAPIER);
    } else if (komunikat && teraz < komunikat.doMs)
      napis(g, komunikat.tekst, szer / 2, wys * 0.3, Math.min(130, szer * 0.12), ZOLTY);
    if (r.faza === 'wynik' && r.kolejnosc[0])
      napis(g, `${imie(S, r.kolejnosc[0])} wygrywa bieg!`, szer / 2, wys * 0.2, Math.min(64, szer * 0.055), ZOLTY);
  }

  const tabela = (S, r, kolejnoscBiegu) => el('ol', { class: 'wys-lista' },
    (kolejnoscBiegu ? r.kolejnosc : W.ranking(r)).map((id, i) =>
      el('li', {}, el('span', { class: 'wys-miejsce' }, (i + 1) + '.'),
        stworek(postac(S, id)),
        el('span', { class: 'wys-kto' }, el('b', { class: 'im' }, imie(S, id)),
          el('small', {}, kolejnoscBiegu
            ? (r.bieg[id].metaCzas != null ? 'czas ' + czasTekst(r.bieg[id].metaCzas) : 'nie dobiegł')
            : `${r.wygrane[id] || 0} wygranych biegów`)),
        el('span', { class: 'wys-pkt' }, (r.pkt[id] || 0) + ' pkt'))));

  GRY.wyscig = {
    nazwa: 'Wyścig stworków', opis: 'Wyścig po dachach: skoki, ślizgi, trampoliny i młoty', min: MIN,
    jak: ['Wszyscy biegną naraz po torze przeszkód na dachach. Bieg jest automatyczny — liczy się timing.',
      'Telefon to pad: duży SKOK (w powietrzu drugi raz = podwójny skok), ŚLIZG pod barierami i PCHNIJ na rywala obok.',
      'Boosty i trampoliny przyspieszają, skrzynki, beczki, młoty i dziury spowalniają. Po upadku wracasz na dach.',
      'Punkty za miejsca w każdym biegu: 8, 6, 5, 4, 3, 2, 1. Wygrywa najlepszy po wszystkich biegach.'],
    rycina: () => [stworek(2), stworek(7), stworek(4)],
    nowy: () => ({ nr: 0, runda: null, dlugosc: 'sredni', biegi: 2 }),
    ustawienia(S, a) {
      A = a;
      return [a.wybor(S, 'dlugosc', 'Długość toru', [['krotki', 'krótki'], ['sredni', 'średni'], ['dlugi', 'długi']]),
        a.wybor(S, 'biegi', 'Liczba biegów', [[1, '1'], [2, '2'], [3, '3']]),
        el('p', { class: 'mini' }, 'Tor losuje się z segmentów: dziury, bariery, schody, młoty, taśmy i trampoliny. Każdy bieg inny.'),
        el('p', { class: 'mini' }, 'Telefon trzymaj jak pad: SKOK pod jednym kciukiem, ŚLIZG i PCHNIJ pod drugim.')];
    },
    start(S, ids, a) {
      A = a || A; generacja++; ostatniKrok = 0; kameraX = -8; komunikat = null; czastki = [];
      rozliczone = new Set(); odznaka = false; ostatniPikOdl = 0;
      S.nr++; S.runda = W.nowa(ids.slice(0, 8), Date.now(),
        { dlugosc: S.dlugosc || 'sredni', biegi: S.biegi || 2 }, Math.random);
      S.runda.rozliczonePkt = {};
    },
    odbierz(S, id, m, a) {
      A = a || A; const r = S.runda; if (!r || m.kol !== r.kol) return false;
      if (m.typ !== 'ruch') return false;
      const teraz = Date.now();
      W.wejscie(r, id, !!m.slizg, teraz);
      if (m.akcja === 'skok') W.skok(r, id, teraz);
      else if (m.akcja === 'pchnij') W.pchnij(r, id, teraz);
      return false; // sterowanie nie rozsyła widoków: pad zostaje stabilny
    },
    tik(S, a) { A = a || A; return S.runda ? symuluj(S, a, Date.now()) : false; },
    status(S, id) {
      const r = S.runda; if (!r.gracze.includes(id)) return 'ogląda';
      if (r.faza === 'koniec') return r.mistrz === id ? 'mistrz' : '';
      const miejsce = W.pozycje(r).indexOf(id) + 1;
      return r.faza === 'bieg' ? miejsce + '. miejsce' : (r.pkt[id] || 0) + ' pkt';
    },
    naglowek(S) {
      const r = S.runda; if (!r || r.faza === 'koniec') return null;
      const lider = W.pozycje(r)[0];
      return el('span', { class: 'bilans' }, `Bieg ${r.biegNr + 1}/${r.biegi} · prowadzi `,
        el('b', {}, imie(S, lider)));
    },
    widok(S, id) {
      const r = S.runda; if (!r) return { faza: 'lobby', nr: S.nr };
      if (!r.gracze.includes(id)) return { faza: 'czekaj', nr: S.nr };
      return { nr: S.nr, kol: r.kol, faza: r.faza, biegNr: r.biegNr, biegi: r.biegi,
        mojePkt: r.pkt[id] || 0, mojeMiejsce: r.bieg[id]?.miejsce || null,
        mojCzas: r.bieg[id]?.metaCzas ?? null,
        mistrz: r.mistrz ? imie(S, r.mistrz) : null,
        kolejnosc: r.kolejnosc.map(i => ({ imie: imie(S, i), postac: postac(S, i).postac || null,
          kolor: postac(S, i).kolor ?? 0, czas: r.bieg[i].metaCzas, pkt: r.pkt[i] || 0 })),
        tabela: W.ranking(r).map(i => ({ imie: imie(S, i), postac: postac(S, i).postac || null,
          kolor: postac(S, i).kolor ?? 0, pkt: r.pkt[i] || 0, wygrane: r.wygrane[i] || 0 })) };
    },
    ekran(S, a) {
      A = a; generacja++; const r = S.runda;
      if (r.faza === 'koniec') {
        rozlicz(S, a, r, 'mistrz');
        const podium = W.ranking(r).slice(0, 3);
        return [el('div', { class: 'wys-mistrz' }, stworek(postac(S, r.mistrz)),
            el('div', {}, el('h1', {}, `${imie(S, r.mistrz)} wygrywa Wyścig stworków!`),
              el('p', { class: 'lead' }, podium.map((id, i) => `${i + 1}. ${imie(S, id)}`).join(' · ')))),
          tabela(S, r, false),
          el('div', { class: 'dol' }, a.duzy('Jeszcze raz', a.start),
            a.link('Ustawienia', () => { S.runda = null; a.zmiana(); }))];
      }
      const canvas = el('canvas', { class: 'wys-canvas', role: 'img', 'aria-label': 'Tor Wyścigu stworków na dachach' });
      const panel = el('div', { class: 'wys-panel' },
        el('p', { class: 'wys-lead' },
          r.faza === 'odliczanie' ? `Bieg ${r.biegNr + 1} z ${r.biegi} — na miejsca!` :
          r.faza === 'wynik' ? `Koniec biegu ${r.biegNr + 1}!` : 'Biegną!'),
        r.faza === 'wynik' ? tabela(S, r, true) : tabela(S, r, false),
        r.faza === 'wynik' ? a.duzy(r.biegNr + 1 >= r.biegi ? 'Zobacz mistrza' : 'Następny bieg',
          () => { if (W.dalej(r, Date.now())) a.zmiana(); }) : null);
      petla(S, a, canvas);
      return [el('div', { class: 'wys-scena' }, canvas, panel)];
    },
    telefon(v, a) {
      const gen = ++telGen;
      const wyslij = t => a.wyslij({ ...t, gra: v.gra, nr: v.nr, kol: v.kol });
      const ja = el('div', { class: 'wys-ja' }, stworek(v.ja), el('b', { class: 'im' }, v.ja.imie),
        el('span', { class: 'wys-pkt' }, (v.mojePkt || 0) + ' pkt'));
      const listaTel = lista => el('ol', { class: 'wys-lista tel' }, (lista || []).map((t, i) =>
        el('li', {}, el('span', { class: 'wys-miejsce' }, (i + 1) + '.'),
          stworek(t.postac || t.kolor),
          el('span', { class: 'wys-kto' }, el('b', { class: 'im' }, t.imie),
            el('small', {}, t.czas != null ? 'czas ' + czasTekst(t.czas) : (t.wygrane || 0) + ' wygranych biegów')),
          el('span', { class: 'wys-pkt' }, t.pkt + ' pkt'))));
      if (v.faza === 'koniec') return [ja,
        el('h1', {}, v.mistrz === v.ja.imie ? 'Wygrywasz wyścig!' : `${v.mistrz} wygrywa wyścig`),
        listaTel(v.tabela), a.nastepna()];
      if (v.faza === 'wynik') return [ja,
        el('h1', {}, v.mojeMiejsce === 1 ? 'Wygrywasz bieg!' : `Miejsce ${v.mojeMiejsce} w biegu`),
        el('p', {}, v.mojCzas != null ? 'Twój czas: ' + czasTekst(v.mojCzas) : 'Nie dobiegłeś do mety — następny bieg Twój.'),
        listaTel(v.kolejnosc), el('p', {}, 'Następny bieg za chwilę…')];
      // Pad: elementy budowane raz na bieg, widok w trakcie biegu się nie zmienia.
      let slizg = false, ostatnia = 0;
      const wyslijRuch = akcja => {
        ostatnia = Date.now();
        wyslij({ typ: 'ruch', slizg, ...(akcja ? { akcja } : {}) });
      };
      const zegar = setInterval(() => { // ponowienie ślizgu: host kasuje wejście po 700 ms ciszy
        if (gen !== telGen) return clearInterval(zegar);
        if (slizg && Date.now() - ostatnia >= 350) wyslijRuch(null);
      }, 80);
      const przycisk = (tekst, klasa, naDol, naGore) => {
        const b = el('button', { class: 'wys-przycisk ' + klasa, type: 'button' }, tekst);
        b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); b.classList.add('wcisniety'); naDol(); });
        const koniec = () => { b.classList.remove('wcisniety'); naGore?.(); };
        b.addEventListener('pointerup', koniec); b.addEventListener('pointercancel', koniec);
        b.addEventListener('click', e => { if (e.detail === 0) { naDol(); naGore?.(); } }); // klawiatura
        return b;
      };
      const skokBtn = przycisk('SKOK', 'skok', () => { wyslijRuch('skok'); navigator.vibrate?.(20); });
      const slizgBtn = przycisk('ŚLIZG', 'slizg',
        () => { slizg = true; wyslijRuch(null); navigator.vibrate?.(15); },
        () => { slizg = false; wyslijRuch(null); });
      const pchnijBtn = przycisk('PCHNIJ', 'pchnij', () => { wyslijRuch('pchnij'); navigator.vibrate?.(35); });
      return [el('div', { class: 'wys-pad' }, ja,
        el('p', { class: 'wys-status' },
          v.faza === 'odliczanie' ? `Bieg ${v.biegNr + 1} z ${v.biegi} — przygotuj kciuki!` : 'Biegniesz! Skacz, ślizgaj się, pchaj!'),
        el('div', { class: 'wys-ster' },
          el('div', { class: 'wys-lewa' }, slizgBtn, pchnijBtn), skokBtn),
        el('p', { class: 'wys-sciaga' }, 'SKOK w powietrzu = podwójny skok · ŚLIZG pod barierą · PCHNIJ na rywala obok'))];
    },
    // Boty na co dzień steruje pętla symulacji; ta wiadomość to zapasowa droga przez odbierz.
    bot(S, id) {
      const r = S.runda; if (!r) return null;
      const ruch = W.botRuch(r, id, Date.now()); if (!ruch) return null;
      return { typ: 'ruch', kol: r.kol, slizg: ruch.slizg, ...(ruch.akcja ? { akcja: ruch.akcja } : {}) };
    },
  };
})();
