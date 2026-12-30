// Sylwestrowe odliczanie. Host jest źródłem prawdy: telefony dostają „ile zostało” i liczą same.
// Część czysta (czas, fazy, program) jest testowana w tests/odliczanie.test.js.
const ODL = (() => {
  const OKNO = 60000, START = 300000, PL = 3600000; // PL: 1 stycznia Polska ma czas środkowoeuropejski (UTC+1)
  const nastepnaPolnoc = t => { const d = new Date(t); d.setHours(24, 0, 0, 0); return d.getTime(); };
  // Moment północy 31.12→1.01 czasu polskiego w roku y (niezależny od strefy urządzenia).
  const nowyRokPL = y => Date.UTC(y, 0, 1) - PL;
  // Najbliższy Nowy Rok, który jeszcze trwa (razem z oknem fajerwerków i zapasem) albo dopiero nadejdzie.
  const nastepnyNowyRok = t => { const y = new Date(t + PL).getUTCFullYear(); for (let i = -1; i <= 2; i++) { const c = nowyRokPL(y + i); if (c + OKNO + 120000 > t) return c; } };
  const cel = (tryb, t) => tryb === 'test' ? t + 30000 : tryb === 'proba' ? t + START + 3000 : tryb === 'sylwester' ? nastepnyNowyRok(t) : nastepnaPolnoc(t);
  const nowe = (tryb, t, stare) => ({ tryb, cel: cel(tryb, t), korekta: 0, dzwiek: stare ? !!stare.dzwiek : true });
  const koniec = o => o.cel + o.korekta * 1000;
  const ms = (o, t) => koniec(o) - t;
  const faza = m => m > 60000 ? 'licz' : m > 10000 ? 'min' : m > 0 ? 'fin' : m > -OKNO ? 'polnoc' : 'po';
  const cyfra = m => Math.max(0, Math.ceil(m / 1000));
  const dwa = n => String(n).padStart(2, '0');
  const format = m => { const s = cyfra(m), g = Math.floor(s / 3600), min = Math.floor(s % 3600 / 60); return g ? `${g}:${dwa(min)}:${dwa(s % 60)}` : `${min}:${dwa(s % 60)}`; };
  // Czy cel to prawdziwa północ Nowego Roku (czas polski), i który to rok. Próby pokazują „najbliższy nowy rok”.
  const prawdziwy = c => { const d = new Date(c + PL); return d.getUTCMonth() === 0 && d.getUTCDate() === 1 && d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0; };
  const rok = c => { const y = new Date(c + PL).getUTCFullYear(); return prawdziwy(c) ? y : y + 1; };
  // Ogranicznik fajerwerków od jednego gracza.
  const wolno = (ostatni, t, przerwa = 350) => t - (ostatni || 0) >= przerwa;
  const widok = (o, t) => ({ faza: 'odl', tryb: o.tryb, rok: rok(o.cel), nowy: prawdziwy(o.cel), zostalo: ms(o, t) / 1000 });
  // Program ostatnich 5 minut: [ile ms przed północą, nagłówek, podpis]. Obowiązuje od tego momentu do następnego.
  const PROGRAM = [
    [300000, 'Za 5 minut Nowy Rok!', 'Napełnijcie kieliszki. Zaczynamy odliczanie.'],
    [240000, 'Jeszcze 4 minuty', 'Szampan do ręki, ale jeszcze go nie otwierajcie.'],
    [180000, '3 minuty do północy', 'Zbierzcie się przy ekranie. Nikt nie wychodzi po lód.'],
    [120000, '2 minuty!', 'Ostatnie noworoczne postanowienia. Powiedzcie je na głos.'],
    [60000, 'Ostatnia minuta', 'Światła w dół, telefony w górę.'],
    [30000, '30 sekund', 'Kto kogo całuje o północy?'],
    [10000, '10 sekund!', 'Liczymy razem, na głos!'],
  ];
  const komunikat = m => { let r = null; for (const c of PROGRAM) if (m <= c[0]) r = c; return r; };
  const postep = m => Math.max(0, Math.min(1, m / START));
  // Czy host ma sam wejść w odliczanie: od 5 minut przed północą polską do końca okna po niej, chyba że host je zamknął.
  const czyAutoStart = (t, o, wylaczony) => { const c = nastepnyNowyRok(t); if (o && o.tryb === 'sylwester') return null; return t >= c - START && t < c + OKNO + 120000 && wylaczony !== c ? c : null; };
  const czyKoniecAuto = (o, t) => o.tryb === 'sylwester' && ms(o, t) < -(OKNO + 120000);
  // Co dzieje się o północy, w ms od północy: salwa, rok, potem ksywki co 3,2 s.
  const scenariusz = (ile, ksywki = 0) => { const z = [{ t: 0, co: 'salwa' }, { t: 1200, co: 'rok' }]; for (let i = 0; i < ksywki; i++) z.push({ t: 6800 + i * 3200, co: 'ksywka', i }); for (let t = 2500; t < OKNO; t += 2200) z.push({ t, co: 'salwa' }); return z.sort((a, b) => a.t - b.t); };
  const ORD = ['', 'licz', 'min', 'fin', 'polnoc', 'po'];
  const czysta = { OKNO, START, PROGRAM, nastepnaPolnoc, nowyRokPL, nastepnyNowyRok, nowe, koniec, ms, faza, cyfra, format, rok, prawdziwy, wolno, widok, komunikat, postep, czyAutoStart, czyKoniecAuto, scenariusz };

  // ---- przeglądarka ----
  const zmniejszony = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Punkty tworzące napis (do układania go z iskier).
  function probki(tekst, wys, maxPkt) {
    const w = Math.ceil(wys * (tekst.length * .8 + .6)), c = document.createElement('canvas'); c.width = w; c.height = Math.ceil(wys * 1.3);
    const g = c.getContext('2d'); g.font = `400 ${wys}px Dela, Onest, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(tekst, w / 2, c.height / 2);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    for (let krok = Math.max(3, Math.round(wys / 40)); ; krok += 1) {
      const p = []; for (let y = 0; y < c.height; y += krok) for (let x = 0; x < w; x += krok) if (d[(y * w + x) * 4 + 3] > 128) p.push([x - w / 2, y - c.height / 2]);
      if (p.length <= maxPkt) return p;
    }
  }
  // Dźwięk (Web Audio, bez plików). Przeglądarka odblokowuje go dopiero po geście, więc pierwsze kliknięcie
  // na stronie odblokowuje kontekst, a ekran odliczania pokazuje baner, dopóki dźwięk jest zablokowany.
  const DZ = (() => {
    let c = null, mix = null, ostPyk = 0; const lic = { pik: 0, dzwonek: 0, gwizd: 0, pyk: 0, fanfara: 0 }; try { window.__odlDz = lic; } catch {}
    const utworz = () => { if (c) return c; try { c = new (window.AudioContext || window.webkitAudioContext)(); mix = c.createDynamicsCompressor(); const g = c.createGain(); g.gain.value = .9; mix.connect(g); g.connect(c.destination); } catch { c = null; } return c; };
    const odblokuj = () => { const x = utworz(); try { x?.resume?.(); } catch {} return x; };
    const gotowy = () => !!c && c.state === 'running';
    const ton = (f, dl = .1, gl = .15, typ = 'sine', od = 0, f2 = null) => { if (!gotowy()) return false; try { const t0 = c.currentTime + od, o = c.createOscillator(), g = c.createGain(); o.type = typ; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dl); g.gain.setValueAtTime(gl, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + dl); o.connect(g); g.connect(mix); o.start(t0); o.stop(t0 + dl + .02); return true; } catch { return false; } };
    const szum = (dl, gl, lp) => { if (!gotowy()) return false; try { const n = Math.floor(c.sampleRate * dl), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; g.gain.value = gl; s.buffer = b; s.connect(f); f.connect(g); g.connect(mix); s.start(); return true; } catch { return false; } };
    return { odblokuj, gotowy, licznik: lic,
      pik: wysoki => { if (ton(wysoki ? 1320 : 880, .13, .2)) lic.pik++; },
      dzwonek: () => { if (ton(660, .5, .12)) { ton(990, .7, .1, 'sine', .12); lic.dzwonek++; } },
      gwizd: () => { if (ton(500, .5, .035, 'sine', 0, 1900)) lic.gwizd++; },
      pyk: () => { const t = Date.now(); if (t - ostPyk < 70) return; ostPyk = t; if (szum(.4, .25, 1800)) { ton(75, .35, .3, 'sine', 0, 38); lic.pyk++; } },
      fanfara: () => { if (ton(523, .6, .14, 'triangle')) { [659, 784, 1047, 1319].forEach((f, i) => ton(f, .7, .13, 'triangle', .14 * (i + 1))); szum(.9, .3, 900); lic.fanfara++; } } };
  })();
  const odblokujPrzyGescie = () => { const f = () => { DZ.odblokuj(); }; ['pointerdown', 'keydown', 'touchend'].forEach(z => addEventListener(z, f, { capture: true })); document.addEventListener('visibilitychange', () => { if (!document.hidden && DZ.gotowy() === false) { try { DZ.odblokuj(); } catch {} } }); };

  // Duży ekran. Zwraca { dom, stop, fw } (fw: gracz dotknął telefonu po północy).
  function ekran(stan, api, opcje) {
    const o = stan.odl, T = opcje.teraz || Date.now, ruch = !zmniejszony(), cv = el('canvas', { class: 'odl-fw', 'aria-hidden': 'true' }), g = cv.getContext('2d'), cv2 = el('canvas', { class: 'odl-fw', 'aria-hidden': 'true' }), g2 = cv2.getContext('2d');
    let W = 0, H = 0; const rozmiar = () => { W = cv.width = cv2.width = innerWidth; H = cv.height = cv2.height = innerHeight; }; rozmiar(); addEventListener('resize', rozmiar);
    const nad = el('p', { class: 'odl-nad' }), czas = el('div', { class: 'odl-czas', id: 'odl-czas', 'aria-live': 'off' }), hasl = el('p', { class: 'odl-hasl', id: 'odl-hasl' }), pod = el('p', { class: 'odl-pod', id: 'odl-pod' }), pasek = el('div', { class: 'odl-pasek', 'aria-hidden': 'true' }, el('i'));
    const nowyRok = el('div', { class: 'odl-nowy' }, el('p', { class: 'odl-nr' }), el('ul', { class: 'odl-imiona' }));
    const blysk = el('div', { class: 'odl-blysk', 'aria-hidden': 'true' }), ekipaUl = el('ul', { class: 'odl-ekipa', 'aria-hidden': 'true' });
    const banerDz = el('button', { class: 'odl-dz', type: 'button', hidden: true, onclick: () => DZ.odblokuj() }, 'Dźwięk jest zablokowany przez przeglądarkę. Kliknij tutaj, żeby go włączyć.');
    const nag = el('div', { class: 'odl-nagrody', hidden: true });
    const przyc = (t, f, kl = '') => el('button', { class: 'odl-b ' + kl, type: 'button', onclick: f }, t);
    const korekta = el('span', { class: 'odl-kor' }), stanZ = el('span', { class: 'odl-zegar', id: 'odl-zegar' }), bDzwiek = przyc('', () => { o.dzwiek = !o.dzwiek; stan.dzwiekOdl = o.dzwiek; if (o.dzwiek) DZ.odblokuj(); api.zapisz(); napisy(); });
    const zmien = d => { o.korekta += d; api.zapisz(); api.rozeslij(); napisy(); };
    const nagrodyPokaz = z => { const n = opcje.nagrody(); if (z && n) nag.replaceChildren(n); nag.hidden = !z || !n; };
    const ster = el('nav', { class: 'odl-ster', 'aria-label': 'Sterowanie odliczaniem' }, przyc('−1 s', () => zmien(-1)), przyc('+1 s', () => zmien(1)), korekta,
      przyc('Test 30 s', () => { stan.odl = nowe('test', T(), o); api.zmiana(); }), przyc('Próba 5 min', () => { stan.odl = nowe('proba', T(), o); api.zmiana(); }), przyc('Nowy Rok (czas polski)', () => { stan.odl = nowe('sylwester', T(), o); api.zmiana(); }),
      przyc('Nagrody', () => nagrodyPokaz(nag.hidden)), bDzwiek, przyc('Zakończ odliczanie', () => opcje.wyjdz()));
    function napisy() {
      nad.textContent = prawdziwy(o.cel) ? `Odliczanie do Nowego Roku ${rok(o.cel)}` : o.tryb === 'test' || o.tryb === 'proba' ? 'Próba generalna odliczania' : 'Odliczanie do północy';
      korekta.textContent = o.korekta ? `korekta ${o.korekta > 0 ? '+' : ''}${o.korekta} s` : '';
      bDzwiek.textContent = 'Dźwięk: ' + (o.dzwiek ? 'wł.' : 'wył.'); bDzwiek.setAttribute('aria-pressed', String(!!o.dzwiek));
      nowyRok.querySelector('.odl-nr').textContent = prawdziwy(o.cel) ? `Szczęśliwego Nowego Roku ${rok(o.cel)}!` : 'Północ! (próba)';
    }
    napisy();
    const dom = el('div', { class: 'odl', 'data-f': 'licz' }, cv, cv2, blysk, el('div', { class: 'odl-srodek' }, nad, czas, hasl, pod, pasek), ekipaUl, nowyRok, banerDz, stanZ, nag, ster);

    // iskry, rakiety, napisy z iskier, konfetti i gwiazdy
    const iskry = [], rakiety = [], ksztalty = [], napisyFw = [], konfetti = [], gwiazdy = Array.from({ length: 110 }, () => ({ x: Math.random(), y: Math.random() * .85, f: Math.random() * 6.28, r: Math.random() < .12 ? 2.4 : 1.4 }));
    let stop = false, raf = 0, ost = 0, faza0 = '', cyfra0 = -1, cue0 = -2, kolejka = [], nastRakieta = 0, ekipaKlucz = '', pierwszy = true, konfettiDo = 0, wl0 = 0;
    const KOL = ['#ffc700', '#ff5b45', '#3f8cff', '#19b36b', '#ff9ccf', '#fffdf5', '#9b6bff', '#ff9a1f', '#7fe0ea'];
    const losowy = () => KOL[Math.floor(Math.random() * KOL.length)];
    const wybuch = (x, y, kol, typ = 'kula') => {
      const n = ruch ? 70 : 16, a0 = Math.random() * 6.28;
      for (let i = 0; i < n; i++) {
        let a = Math.random() * 6.283, v = (.05 + Math.random() * .22) * (H / 800), dl = 900 + Math.random() * 700, c = kol;
        if (typ === 'pierscien') { a = a0 + i / n * 6.283; v = .2 * (H / 800); dl = 1300; }
        else if (typ === 'wierzba') { v = (.03 + Math.random() * .12) * (H / 800); dl = 2300 + Math.random() * 900; c = '#ffc700'; }
        else if (typ === 'dwukolor') c = i % 2 ? kol : '#fffdf5';
        iskry.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, dl, kol: c, gr: typ === 'wierzba' ? 2.2 : 1 });
      }
      if (typ === 'kula' && ruch && Math.random() < .35) setTimeout(() => !stop && wybuch(x, y, losowy(), 'pierscien'), 260);
      if (o.dzwiek) DZ.pyk();
    };
    const TYPY = ['kula', 'kula', 'pierscien', 'wierzba', 'dwukolor'];
    const rakieta = (x, y, kol, napis, typ) => { if (rakiety.length > 30) return; rakiety.push({ x, y0: H + 10, y, kol, napis, typ: typ || TYPY[Math.floor(Math.random() * TYPY.length)], t: 0, dl: ruch ? 650 : 1 }); if (o.dzwiek) DZ.gwizd(); };
    const salwa = (ile = ruch ? 6 : 2) => { for (let i = 0; i < ile; i++) setTimeout(() => !stop && rakieta(W * (.1 + Math.random() * .8), H * (.12 + Math.random() * .4), losowy()), i * 140); };
    const flash = (kl = 'odl-blysk-on') => { blysk.classList.remove('odl-blysk-on', 'odl-blysk-bialy'); void blysk.offsetWidth; blysk.classList.add(kl); };
    const konfettiRzuc = n => { for (let i = 0; i < n; i++) konfetti.push({ x: Math.random() * W, y: -20 - Math.random() * 60, vx: (Math.random() - .5) * .06, vy: .06 + Math.random() * .12, a: Math.random() * 6.28, va: (Math.random() - .5) * .01, w: 6 + Math.random() * 8, h: 10 + Math.random() * 10, kol: losowy() }); };
    function uloz(tekst, cy, wys, kol, hold = 1000) {
      const p = probki(tekst, wys, ruch ? 700 : 260), t0 = performance.now();
      for (const [dx, dy] of p) ksztalty.push({ sx: Math.random() * W, sy: H + 20, tx: W / 2 + dx, ty: cy + dy, t0, dl: ruch ? 700 + Math.random() * 500 : 1, hold, kol: Array.isArray(kol) ? kol[Math.floor(Math.random() * kol.length)] : kol, r: Math.max(2, wys / 70) });
    }
    const ksywki = () => Object.values(stan.gracze).map(x => ({ imie: x.imie, kol: kolorPostaci(x.postac) }));
    const ekipaOdswiez = () => { const k = Object.entries(stan.gracze).map(([i, x]) => i + x.imie + JSON.stringify(x.postac || '')).join('|'); if (k === ekipaKlucz) return; ekipaKlucz = k; ekipaUl.replaceChildren(...Object.values(stan.gracze).slice(0, 12).map((x, i) => el('li', { style: `--d:${(i * .13).toFixed(2)}s` }, stworek(x), el('small', {}, x.imie)))); };
    function krok(teraz) {
      if (stop) return; raf = requestAnimationFrame(krok); const dt = Math.min(50, teraz - (ost || teraz)); ost = teraz;
      const t = T(), m = ms(o, t); let f = faza(m); if (ORD.indexOf(f) < ORD.indexOf(faza0)) f = faza0; // fazy tylko do przodu, nawet gdy korekta zegara cofnie czas o ułamek sekundy
      ekipaOdswiez();
      if (f !== faza0) {
        faza0 = f; dom.dataset.f = f; document.body.dataset.fz = f === 'min' || f === 'fin' ? 'min' : 'noc';
        if (f === 'polnoc') {
          nowyRok.querySelector('.odl-imiona').replaceChildren(...ksywki().map(k => el('li', { style: `--k:${k.kol}` }, el('b', { class: 'im' }, k.imie)))); const el_ = -m; kolejka = scenariusz(el_, ksywki().length).filter(z => z.t > el_ - 2000);
          if (!pierwszy || el_ < 4000) { flash('odl-blysk-bialy'); if (o.dzwiek) DZ.fanfara(); if (ruch) { konfettiRzuc(180); konfettiDo = performance.now() + 7000; } }
        }
        if (f === 'po') nad.textContent = 'Do siego roku!';
      }
      // program ostatnich 5 minut
      const k = f === 'licz' || f === 'min' || (f === 'fin' && m > 10000) ? komunikat(m) : null, ik = k ? PROGRAM.indexOf(k) : -1;
      if (ik !== cue0) { const bylo = cue0; cue0 = ik; hasl.textContent = k ? k[1] : ''; pod.textContent = k ? k[2] : ''; pasek.hidden = !k; if (k && !pierwszy) { flash(); if (o.dzwiek) DZ.dzwonek(); if (ruch) salwa(ik >= 4 ? 3 : 2); } else if (k && bylo === -2) { /* wejście w trakcie: bez fajerwerków */ } }
      pasek.firstChild.style.width = (postep(m) * 100).toFixed(2) + '%';
      pierwszy = false;
      if (f === 'licz') { czas.textContent = format(m); }
      if (f === 'min') { czas.textContent = cyfra(m); cyfra0 = -1; }
      if (f === 'fin') {
        const c = cyfra0 === -1 ? cyfra(m) : Math.min(cyfra0, cyfra(m)); czas.textContent = c;
        if (cyfra0 === -1 || c < cyfra0) { cyfra0 = c; if (c > 0) { uloz(String(c), H / 2, H * .55, losowy(), 800); flash(); if (o.dzwiek) DZ.pik(c <= 3); } }
      }
      if (f === 'polnoc') {
        const el_ = -m; while (kolejka.length && kolejka[0].t <= el_) {
          const z = kolejka.shift();
          if (z.co === 'salwa') salwa();
          else if (z.co === 'rok') { uloz(String(rok(o.cel)), H * .42, H * .42, ['#ffc700', '#fffdf5'], 4200); salwa(8); }
          else if (z.co === 'ksywka') { const kk = ksywki()[z.i]; if (kk) uloz(kk.imie, H * .45, Math.min(H * .22, W / (kk.imie.length * .8 + 1)), kk.kol, 2000); }
        }
        czas.textContent = 'Nowy Rok';
      }
      // dodatkowe rakiety w tle: im bliżej północy, tym częściej
      if (ruch && (f === 'licz' || f === 'min') && m < 180000 && performance.now() > nastRakieta) { nastRakieta = performance.now() + (m < 60000 ? 1800 : m < 120000 ? 3200 : 6000) * (.7 + Math.random() * .6); rakieta(W * (.08 + Math.random() * .84), H * (.1 + Math.random() * .35), losowy(), null, Math.random() < .5 ? 'kula' : 'pierscien'); }
      // baner zablokowanego dźwięku
      const dzBrak = o.dzwiek && !DZ.gotowy(); if (banerDz.hidden !== !dzBrak) banerDz.hidden = !dzBrak;
      if (performance.now() - wl0 > 2000) { wl0 = performance.now(); stanZ.textContent = (opcje.zegarOpis?.() || '') + (opcje.ekranNieGasnie ? (opcje.ekranNieGasnie() ? ' · ekran nie zgaśnie' : ' · uwaga: ekran może zgasnąć (wyłącz wygaszanie)') : ''); }
      // rysowanie
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = ruch ? 'rgba(0,0,0,.28)' : 'rgba(0,0,0,1)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
      for (let i = rakiety.length - 1; i >= 0; i--) { const r = rakiety[i]; r.t += dt; const p = Math.min(1, r.t / r.dl), y = r.y0 + (r.y - r.y0) * (1 - (1 - p) ** 2); g.fillStyle = r.kol; g.fillRect(r.x - 2, y - 2, 4, 10); if (p >= 1) { wybuch(r.x, r.y, r.kol, r.typ); if (r.napis) napisyFw.push({ x: r.x, y: r.y - 30, t: 0, napis: r.napis, kol: r.kol }); rakiety.splice(i, 1); } }
      for (let i = iskry.length - 1; i >= 0; i--) { const s = iskry[i]; s.t += dt; if (s.t > s.dl) { iskry.splice(i, 1); continue; } s.x += s.vx * dt; s.y += s.vy * dt; s.vy += .0002 * s.gr * dt * (H / 800); g.globalAlpha = 1 - s.t / s.dl; g.fillStyle = s.kol; g.fillRect(s.x - 2, s.y - 2, 4, 4); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g2.clearRect(0, 0, W, H); const now = performance.now();
      if (f !== 'po') { g2.fillStyle = '#fffdf5'; for (const s of gwiazdy) { g2.globalAlpha = ruch ? .35 + .35 * Math.sin(now / 700 + s.f) : .5; g2.fillRect(s.x * W, s.y * H, s.r, s.r); } g2.globalAlpha = 1; }
      for (let i = ksztalty.length - 1; i >= 0; i--) { const kk = ksztalty[i], e = now - kk.t0, p = Math.min(1, e / kk.dl), q = 1 - (1 - p) ** 3; if (e > kk.dl + kk.hold + 500) { ksztalty.splice(i, 1); continue; } const a = e < kk.dl + kk.hold ? 1 : 1 - (e - kk.dl - kk.hold) / 500; const tw = ruch && p >= 1 ? .75 + Math.random() * .25 : 1; g2.globalAlpha = a * tw; g2.fillStyle = kk.kol; g2.fillRect(kk.sx + (kk.tx - kk.sx) * q - kk.r, kk.sy + (kk.ty - kk.sy) * q - kk.r, 2 * kk.r, 2 * kk.r); }
      if (konfetti.length) { if (now < konfettiDo && konfetti.length < 260) konfettiRzuc(3); for (let i = konfetti.length - 1; i >= 0; i--) { const c = konfetti[i]; c.x += c.vx * dt + Math.sin(c.a * 2) * .3; c.y += c.vy * dt; c.a += c.va * dt; if (c.y > H + 30) { konfetti.splice(i, 1); continue; } g2.save(); g2.translate(c.x, c.y); g2.rotate(c.a); g2.fillStyle = c.kol; g2.fillRect(-c.w / 2, -c.h / 2, c.w, c.h); g2.restore(); } }
      g2.globalAlpha = 1; g2.font = `400 ${Math.round(H / 26)}px Dela, Onest, sans-serif`; g2.textAlign = 'center'; g2.lineWidth = 6; g2.strokeStyle = '#17130f';
      for (let i = napisyFw.length - 1; i >= 0; i--) { const n = napisyFw[i]; n.t += dt; if (n.t > 2600) { napisyFw.splice(i, 1); continue; } g2.globalAlpha = Math.min(1, (2600 - n.t) / 600); g2.strokeText(n.napis, n.x, n.y - n.t * .01); g2.fillStyle = n.kol; g2.fillText(n.napis, n.x, n.y - n.t * .01); }
      g2.globalAlpha = 1;
      // nagrody pokazują się same na 2,5 minuty przed północą
      if (f === 'min' || (f === 'licz' && m <= 150000)) { if (m <= 150000 && !o.nagPokazane && opcje.nagrody()) { o.nagPokazane = true; nagrodyPokaz(true); } if (f === 'min' && !nag.hidden) nagrodyPokaz(false); }
    }
    document.fonts?.load('400 100px Dela').finally(() => { if (!stop) raf = requestAnimationFrame(krok); });
    setTimeout(() => { nieGas(); if (o.dzwiek) DZ.odblokuj(); }, 0);
    const zapis = setInterval(() => api.zapisz(), 30000);
    return { dom, o,
      stop() { stop = true; cancelAnimationFrame(raf); clearInterval(zapis); removeEventListener('resize', rozmiar); delete document.body.dataset.fz; },
      fw(id, m) {
        const gr = stan.gracze[id]; if (!gr || faza(ms(o, T())) !== 'polnoc') return;
        const x = Number(m.x), y = Number(m.y); if (!isFinite(x) || !isFinite(y)) return;
        rakieta(W * (.06 + .88 * Math.max(0, Math.min(100, x)) / 100), H * (.12 + .42 * Math.max(0, Math.min(100, y)) / 100), kolorPostaci(gr.postac), gr.imie);
      } };
  }

  // Telefon: licznik, program ostatnich 5 minut, wibracja w ostatnich 10 s, a po północy panel do wystrzeliwania fajerwerków.
  // Czas liczy z „ile zostało” od hosta (zegar telefonu nie ma znaczenia) i poprawia go przy każdej wiadomości.
  function telefon(v, a) {
    const czas = el('div', { class: 'odlt-czas', id: 'odl-czas' }), nad = el('p', { class: 'odlt-nad' }, v.nowy ? `Odliczanie do Nowego Roku ${v.rok}` : v.tryb === 'test' || v.tryb === 'proba' ? 'Odliczanie próbne' : 'Odliczanie do północy');
    const hasl = el('p', { class: 'odlt-hasl' }), pod = el('p', { class: 'odlt-info' }), pasek = el('div', { class: 'odl-pasek', 'aria-hidden': 'true' }, el('i'));
    const brak = el('p', { class: 'odlt-brak', hidden: true }, 'Brak kontaktu z ekranem. Odliczam sam, czas może się rozjechać o ułamek sekundy.');
    const info = el('p', { class: 'odlt-info' }, 'Ekran zostaje włączony. W ostatnich 10 sekundach telefon zawibruje.');
    const pad = el('button', { type: 'button', class: 'odlt-pad', 'aria-label': 'Dotknij, żeby wystrzelić fajerwerk' }, el('b', {}, 'BUM!'), el('span', {}, 'Dotknij, żeby wystrzelić fajerwerk'), el('small', { id: 'odl-ile' }));
    let ost = 0; const strzal = e => { e.preventDefault(); const t = Date.now(); if (!wolno(ost, t, 450)) return; ost = t; const r = pad.getBoundingClientRect(); a.wyslij({ typ: 'fw', x: Math.round((e.clientX - r.left) / r.width * 100), y: Math.round((e.clientY - r.top) / r.height * 100) }); try { navigator.vibrate?.(25); } catch {} pad.classList.add('bum'); setTimeout(() => pad.classList.remove('bum'), 200); };
    pad.addEventListener('pointerdown', strzal);
    const w = el('div', { class: 'odlt', 'data-f': 'licz' }, nad, czas, hasl, pod, pasek, info, brak, pad), P = { f: '', c: -1, k: -2 };
    nieGas();
    const t = setInterval(() => {
      if (!document.body.contains(w)) { clearInterval(t); delete document.body.dataset.fz; return; }
      const m = a.koniecCzasu - Date.now(); let f = faza(m); if (ORD.indexOf(f) < ORD.indexOf(P.f)) f = P.f;
      brak.hidden = !(a.ostatniWidok && Date.now() - a.ostatniWidok > 15000);
      if (f !== P.f) { P.f = f; w.dataset.f = f; document.body.dataset.fz = f === 'min' || f === 'fin' ? 'min' : 'noc'; nad.textContent = f === 'polnoc' ? (v.nowy ? 'NOWY ROK ' + v.rok : 'Północ!') : f === 'po' ? 'Do siego roku!' : nad.textContent; if (f === 'po') info.textContent = 'Dziękujemy, to koniec fajerwerków.'; if (f === 'polnoc') { info.textContent = ''; try { navigator.vibrate?.([200, 100, 200, 100, 500]); } catch {} } }
      const k = f === 'licz' || f === 'min' || f === 'fin' ? komunikat(m) : null, ik = k ? PROGRAM.indexOf(k) : -1; if (ik !== P.k) { P.k = ik; hasl.textContent = k ? k[1] : ''; pod.textContent = k ? k[2] : ''; pasek.hidden = !k; }
      pasek.firstChild.style.width = (postep(m) * 100).toFixed(2) + '%';
      if (f === 'licz') czas.textContent = format(m); else if (f === 'min' || f === 'fin') { const c = cyfra(m); czas.textContent = c; if (f === 'fin' && c !== P.c && c > 0) { try { navigator.vibrate?.(120); } catch {} } P.c = c; }
      else if (f === 'polnoc') { czas.textContent = ''; const il = document.getElementById('odl-ile'); if (il) il.textContent = 'jeszcze ' + Math.max(0, Math.ceil((m + OKNO) / 1000)) + ' s'; }
      else czas.textContent = '';
    }, 100);
    return [w];
  }
  return { ...czysta, ekran, telefon, DZ, odblokujPrzyGescie };
})();
if (typeof module !== 'undefined') module.exports = ODL;
