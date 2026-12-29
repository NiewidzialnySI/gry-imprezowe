// Bijatyka: turniej 1 na 1 stworków z kreatora na neonowej arenie telewizora.
// Symulację trzyma host (pętla rAF woła logikę), telefony walczących są padami (drążek +
// Cios/Kopniak/Blok), czekający obstawiają zwycięzcę. Sterowanie idzie kanałem szybkim
// WebRTC (typ 'ruch'), obstawianie kanałem pewnym. Widok walczącego nie zmienia się w trakcie
// walki, więc telefon nie przerysowuje pada i dotyk nie jest przerywany.
(() => {
  const B = BIJATYKA;
  let A = null, generacja = 0, ostatniKrok = 0, telGen = 0;
  let komunikat = null, blyski = [], rozliczone = new Set(), odznaka = false;
  const imie = (S, id) => S.gracze[id]?.imie || '?';
  const postac = (S, id) => S.gracze[id] || { kolor: 0 };

  // Punkty wieczoru dopisujemy przyrostami po każdej walce i na końcu turnieju, dokładnie raz.
  function rozlicz(S, a, r, klucz) {
    if (rozliczone.has(klucz)) return;
    rozliczone.add(klucz);
    for (const id of r.gracze) {
      const n = (r.pkt[id] || 0) - (r.rozliczonePkt?.[id] || 0);
      if (n > 0) a?.punkty(id, 'bijatyka', n);
    }
    r.rozliczonePkt = { ...r.pkt };
    if (r.faza === 'koniec' && r.mistrz && !odznaka) { odznaka = true; a?.odznaka('bijatyka', r.mistrz, 1); }
  }
  function dzwiek(nazwa) { try { DZWIEK.efekt(nazwa); } catch {} }
  function pik(f, dl, g, typ) { try { DZWIEK.pik(f, dl, g, typ); } catch {} }

  function obsluzZdarzenia(S, a, r, teraz) {
    let zmiana = false;
    for (const z of r.zdarzenia.splice(0)) {
      if (z.typ === 'para') zmiana = true;
      else if (z.typ === 'start') { komunikat = { tekst: 'WALCZ!', doMs: teraz + 900 }; dzwiek('start'); zmiana = true; }
      else if (z.typ === 'atak') pik(z.rodzaj === 'kopniak' ? 300 : 420, .07, .05, 'square');
      else if (z.typ === 'trafienie') { blyski.push({ id: z.id, doMs: teraz + 200 }); pik(140, .12, .22, 'sawtooth'); }
      else if (z.typ === 'blok') pik(900, .06, .1, 'triangle');
      else if (z.typ === 'kombos') { komunikat = { tekst: 'Kombos: ' + z.nazwa + '!', doMs: teraz + 1300 }; dzwiek('fala'); }
      else if (z.typ === 'ko') { komunikat = { tekst: 'KO!', doMs: teraz + 2400 }; dzwiek('spadek'); rozlicz(S, a, r, 'walka' + r.historia.length); zmiana = true; }
      else if (z.typ === 'wynik') { komunikat = { tekst: 'Koniec czasu!', doMs: teraz + 1800 }; rozlicz(S, a, r, 'walka' + r.historia.length); zmiana = true; }
      else if (z.typ === 'mistrz') { dzwiek('wygrana'); rozlicz(S, a, r, 'mistrz'); zmiana = true; }
    }
    return zmiana;
  }
  function sterujBotami(S, r, teraz) {
    for (const id of r.gracze) {
      if (!S.gracze[id]?.dev?.startsWith('bot')) continue;
      const ruch = B.botRuch(r, id, teraz); if (!ruch) continue;
      if (ruch.obstaw) B.obstaw(r, id, ruch.obstaw, teraz);
      else { B.wejscie(r, id, ruch.x, ruch.y, ruch.blok, teraz); if (ruch.akcja) B.atak(r, id, ruch.akcja, teraz); }
    }
  }
  function symuluj(S, a, teraz) {
    const r = S.runda; if (!r || r.faza === 'koniec') return false;
    if (!ostatniKrok) { ostatniKrok = teraz; return false; }
    let dt = teraz - ostatniKrok; ostatniKrok = teraz;
    if (dt <= 0) return false;
    if (dt > 1000) dt = 1000;
    sterujBotami(S, r, teraz);
    let zmiana = false, t = teraz - dt, zostalo = dt;
    while (zostalo > 0) {
      const krokMs = Math.min(1000 / 60, zostalo); t += krokMs; zostalo -= krokMs;
      B.krok(r, t, krokMs);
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
      if (symuluj(S, a, teraz)) { a.zmiana(); return; }
      if (gen !== generacja || !canvas.isConnected) return;
      rysuj(S, canvas, teraz);
    };
    requestAnimationFrame(klatka);
  }

  // --- arena na canvasie: neonowa etykieta, duże stworki z kreatora, kończyny animowane ---
  const TUSZ = '#17130f', PAPIER = '#fffdf5', NEON = '#00e5ff', ROZ = '#ff2e88', ZOLTY = '#ffc700';
  const sciezki = {};
  const sciezka = d => typeof Path2D === 'function' ? (sciezki[d] ||= new Path2D(d)) : null;
  function napis(g, tekst, x, y, rozmiar, wyp, obwod) {
    g.font = `400 ${rozmiar}px Dela,Onest,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.strokeStyle = obwod; g.lineWidth = Math.max(3, rozmiar / 5); g.strokeText(tekst, x, y);
    g.fillStyle = wyp; g.fillText(tekst, x, y);
  }
  function rysujWojownika(S, r, id, g, szer, wys, teraz) {
    const w = r.woj[id]; if (!w) return;
    const p = postacGracza(postac(S, id)), ks = POSTAC.ksztalty.find(k => k.id === p.ksztalt) || POSTAC.ksztalty[0];
    const podloga = wys * 0.86, skala = Math.min(szer / 230, wys / 150);
    const x = szer / 2 + w.x * skala, y = podloga - w.y * skala;
    const h = 62 * skala * (w.kuc ? 0.72 : 1), szerW = h * 0.82;
    const przegrana = r.faza === 'wynik' && r.zwyciezcaWalki && r.zwyciezcaWalki !== id;
    const blysk = teraz < w.blyskDo || blyski.some(b => b.id === id && teraz < b.doMs);
    g.save(); g.translate(x, y);
    if (przegrana) { g.rotate(w.kier * -1.25); g.globalAlpha = 0.75; }
    // cień na podłodze
    g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.ellipse(0, podloga - y + 4, szerW * 0.55, 7 * skala, 0, 0, 7); g.fill();
    const krokAnim = Math.sin(teraz / 90) * (Math.abs(w.vx) > 4 && w.y === 0 ? 1 : 0);
    g.lineCap = 'round'; g.lineJoin = 'round';
    // nogi: kopniak wysuwa jedną daleko w przód
    const kop = w.atak === 'kopniak';
    g.strokeStyle = TUSZ; g.lineWidth = Math.max(5, h * 0.11);
    for (const s of [-1, 1]) {
      const stopaX = kop && s === 1 ? w.kier * h * 0.85 : s * szerW * 0.26 + krokAnim * s * h * 0.08;
      const stopaY = kop && s === 1 ? -h * 0.42 : 0;
      g.beginPath(); g.moveTo(s * szerW * 0.18, -h * 0.34); g.lineTo(stopaX, stopaY); g.stroke();
    }
    // tułów: kształt postaci z kreatora
    g.save(); g.translate(-szerW / 2, -h); g.scale(szerW / 100, h * 0.78 / 112);
    const ksztalt = sciezka(ks.d);
    g.fillStyle = blysk ? PAPIER : kolorPostaci(p); g.strokeStyle = TUSZ; g.lineWidth = 7;
    if (ksztalt) { g.fill(ksztalt); g.stroke(ksztalt); }
    g.restore();
    // oczy patrzą na przeciwnika; po KO krzyżyki
    const ey = -h + ks.y / 112 * h * 0.78;
    for (const s of [-1, 1]) {
      const ex = s * szerW * 0.16 + w.kier * szerW * 0.07;
      if (przegrana && r.ko) {
        g.strokeStyle = TUSZ; g.lineWidth = Math.max(3, h * 0.05);
        g.beginPath(); g.moveTo(ex - 6, ey - 6); g.lineTo(ex + 6, ey + 6); g.moveTo(ex + 6, ey - 6); g.lineTo(ex - 6, ey + 6); g.stroke();
      } else {
        g.beginPath(); g.arc(ex, ey, h * 0.085, 0, 7); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = TUSZ; g.lineWidth = 3; g.stroke();
        g.beginPath(); g.arc(ex + w.kier * h * 0.03, ey, h * 0.04, 0, 7); g.fillStyle = TUSZ; g.fill();
      }
    }
    // ręce: cios wysuwa pięść, blok zasłania twarz
    const cios = w.atak === 'cios', blok = w.wej.blok && w.y === 0;
    g.strokeStyle = TUSZ; g.lineWidth = Math.max(5, h * 0.1);
    for (const s of [-1, 1]) {
      let hx = w.kier * szerW * 0.58, hy = -h * 0.5 + s * h * 0.12;
      if (cios && s === 1) { hx = w.kier * h * 0.95; hy = -h * 0.72; }
      if (blok) { hx = w.kier * szerW * 0.3; hy = -h * 0.82 + s * h * 0.16; }
      g.beginPath(); g.moveTo(w.kier * szerW * 0.34, -h * 0.58); g.lineTo(hx, hy); g.stroke();
      g.beginPath(); g.arc(hx, hy, h * 0.07, 0, 7); g.fillStyle = blysk && cios ? ZOLTY : PAPIER; g.fill(); g.lineWidth = Math.max(3, h * 0.03); g.stroke(); g.lineWidth = Math.max(5, h * 0.1);
    }
    if (blok) { // neonowa tarcza bloku
      g.strokeStyle = NEON; g.lineWidth = Math.max(3, h * 0.05);
      g.beginPath(); g.arc(w.kier * szerW * 0.55, -h * 0.55, h * 0.42, w.kier > 0 ? -1.2 : Math.PI - 1.2, w.kier > 0 ? 1.2 : Math.PI + 1.2); g.stroke();
    }
    g.restore();
    napis(g, imie(S, id), x, y - h - 14 * skala, Math.min(30, Math.max(16, 6 * skala)), PAPIER, TUSZ);
  }
  function pasekZycia(g, x, y, szer, hp, kolor, odPrawej) {
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x, y, szer, 20);
    g.fillStyle = hp > 30 ? kolor : '#e8352b';
    const w = szer * Math.max(0, hp) / B.HP;
    g.fillRect(odPrawej ? x + szer - w : x, y, w, 20);
    g.strokeStyle = PAPIER; g.lineWidth = 3; g.strokeRect(x, y, szer, 20);
  }
  function rysuj(S, canvas, teraz) {
    const r = S.runda; if (!r) return;
    const g = canvas.getContext?.('2d'); if (!g) return;
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const prost = canvas.getBoundingClientRect?.() || { width: 960, height: 540 };
    const szer = Math.max(320, Math.round(prost.width * dpr)), wys = Math.max(220, Math.round(prost.height * dpr));
    if (canvas.width !== szer || canvas.height !== wys) { canvas.width = szer; canvas.height = wys; }
    g.fillStyle = '#12082e'; g.fillRect(0, 0, szer, wys);
    // neonowa siatka i podłoga
    g.strokeStyle = 'rgba(0,229,255,.28)'; g.lineWidth = 2;
    for (let i = 0; i <= 12; i++) { g.beginPath(); g.moveTo(szer * i / 12, wys * 0.86); g.lineTo(szer / 2 + (i - 6) * szer * 0.16, wys); g.stroke(); }
    for (let i = 0; i < 4; i++) { const y = wys * (0.86 + i * 0.045); g.beginPath(); g.moveTo(0, y); g.lineTo(szer, y); g.stroke(); }
    g.strokeStyle = ROZ; g.lineWidth = 5; g.beginPath(); g.moveTo(0, wys * 0.86); g.lineTo(szer, wys * 0.86); g.stroke();
    g.strokeStyle = 'rgba(255,46,136,.35)';
    for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(szer * i / 5, 0); g.lineTo(szer * i / 5, wys * 0.86); g.stroke(); }
    napis(g, 'BIJATYKA', szer / 2, wys * 0.13, Math.min(64, szer * 0.055), NEON, TUSZ);
    const [ia, ib] = r.walczacy;
    if (ia && ib) {
      const szerPaska = szer * 0.36;
      pasekZycia(g, szer * 0.04, wys * 0.045, szerPaska, r.woj[ia]?.hp ?? B.HP, NEON, false);
      pasekZycia(g, szer * 0.96 - szerPaska, wys * 0.045, szerPaska, r.woj[ib]?.hp ?? B.HP, ROZ, true);
      napis(g, imie(S, ia), szer * 0.04 + szerPaska / 2, wys * 0.045 + 38, Math.max(16, szer * 0.02), PAPIER, TUSZ);
      napis(g, imie(S, ib), szer * 0.96 - szerPaska / 2, wys * 0.045 + 38, Math.max(16, szer * 0.02), PAPIER, TUSZ);
      const zostalo = Math.max(0, Math.ceil((r.doFazy - teraz) / 1000));
      napis(g, r.faza === 'obstawianie' ? 'Obstawiajcie! ' + zostalo : r.faza === 'walka' ? String(zostalo) : '',
        szer / 2, wys * 0.045 + 14, Math.max(20, szer * 0.032), ZOLTY, TUSZ);
      rysujWojownika(S, r, ia, g, szer, wys, teraz);
      rysujWojownika(S, r, ib, g, szer, wys, teraz);
    }
    if (komunikat && teraz < komunikat.doMs)
      napis(g, komunikat.tekst, szer / 2, wys * 0.42, komunikat.tekst === 'KO!' ? Math.min(150, szer * 0.14) : Math.min(56, szer * 0.05),
        komunikat.tekst === 'KO!' ? ROZ : ZOLTY, TUSZ);
    blyski = blyski.filter(b => teraz < b.doMs);
  }

  const tabela = (S, r) => el('ol', { class: 'bij-lista' }, B.ranking(r).map(id =>
    el('li', {}, stworek(postac(S, id), r.mistrz === id ? '' : ''),
      el('span', { class: 'bij-kto' }, el('b', { class: 'im' }, imie(S, id)),
        el('small', {}, `${r.wygrane[id] || 0} wygranych walk · ${r.obstawioneTrafne[id] || 0} trafnych obstawień`)),
      el('span', { class: 'bij-pkt' }, (r.pkt[id] || 0) + ' pkt'))));
  const drabinkaDom = (S, r) => el('div', { class: 'bij-drabinka' }, r.drab.rundy.map((pary, nr) =>
    el('div', { class: 'bij-runda' }, el('h3', {}, B.nazwaRundy(r.drab.rozmiar, nr)),
      pary.map((p, i) => el('p', { class: 'bij-para' + (nr === r.rundaNr && i === r.paraNr && r.faza !== 'koniec' ? ' teraz' : '') },
        `${p.a ? imie(S, p.a) : '—'} vs ${p.b ? imie(S, p.b) : 'wolny los'}${p.zwyciezca ? ' → ' + imie(S, p.zwyciezca) : ''}`)))));
  const sciaga = () => el('div', { class: 'bij-sciaga' },
    el('b', {}, 'Kombosy: '), 'Cios+Cios+Kopniak = Seria · Blok+Cios+Kopniak = Kontra · Skok+Kopniak = Z powietrza');

  GRY.bijatyka = {
    nazwa: 'Bijatyka', opis: 'Turniej 1 na 1 stworków. Czekający obstawiają zwycięzcę', min: MIN,
    jak: ['Losowana drabinka: walki 1 na 1 po 45 s. Wygrywa ten, kto zbije życie przeciwnika do zera albo ma go więcej po czasie.',
      'Telefon to pad: drążek porusza, skacze i kuca, przyciski to Cios, Kopniak i Blok. Kombosy dają premię do obrażeń.',
      'Czekający na swoją walkę obstawiają na telefonie, kto wygra — trafne obstawienie to +2 pkt.',
      'Punkty: +3 za wygraną walkę, +1 za KO, +3 dla mistrza turnieju.'],
    rycina: () => [stworek(0), stworek(5), stworek(1)],
    nowy: () => ({ nr: 0, runda: null }),
    ustawienia(S, a) {
      A = a;
      return [el('p', { class: 'mini' }, 'Drabinka losowana, przy niepełnej obsadzie pierwsze miejsca mają wolny los. Przed każdą walką 10 s na obstawianie.'),
        el('p', { class: 'mini' }, 'Telefon trzymaj jak pad, w pionie albo poziomie: drążek pod jednym kciukiem, Cios/Kopniak/Blok pod drugim.'),
        el('p', { class: 'mini' }, 'Punkty: wygrana walka +3, KO +1, trafne obstawienie +2, mistrz +3.')];
    },
    start(S, ids, a) {
      A = a || A; generacja++; ostatniKrok = 0; komunikat = null; blyski = []; rozliczone = new Set(); odznaka = false;
      S.nr++; S.runda = B.nowa(ids.slice(0, 8), Date.now(), Math.random);
      S.runda.rozliczonePkt = {};
    },
    odbierz(S, id, m, a) {
      A = a || A; const r = S.runda; if (!r || m.kol !== r.kol) return false;
      const teraz = Date.now();
      if (m.typ === 'ruch') {
        if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) return false;
        B.wejscie(r, id, m.x, m.y, m.blok, teraz);
        if (m.akcja === 'cios' || m.akcja === 'kopniak') B.atak(r, id, m.akcja, teraz);
        return false; // sterowanie nie rozsyła widoków: pad zostaje stabilny
      }
      if (m.typ === 'obstaw') return B.obstaw(r, id, m.naKogo, teraz);
      return false;
    },
    tik(S, a) { A = a || A; return S.runda ? symuluj(S, a, Date.now()) : false; },
    status(S, id) {
      const r = S.runda; if (!r.gracze.includes(id)) return 'ogląda';
      if (r.faza === 'koniec') return r.mistrz === id ? 'mistrz' : '';
      return B.walczy(r, id) ? 'walczy' : (r.pkt[id] || 0) + ' pkt';
    },
    naglowek(S) {
      const r = S.runda; if (!r || r.faza === 'koniec') return null;
      return el('span', { class: 'bilans' }, B.nazwaRundy(r.drab.rozmiar, r.rundaNr),
        ' · ', el('b', {}, imie(S, r.walczacy[0])), ' vs ', el('b', {}, imie(S, r.walczacy[1])));
    },
    widok(S, id) {
      const r = S.runda; if (!r) return { faza: 'lobby', nr: S.nr };
      if (!r.gracze.includes(id)) return { faza: 'czekaj', nr: S.nr };
      const [ia, ib] = r.walczacy;
      return { nr: S.nr, kol: r.kol, faza: r.faza, walcze: B.walczy(r, id),
        przeciwnik: B.walczy(r, id) ? imie(S, ia === id ? ib : ia) : null,
        para: [ia, ib].map(x => ({ id: x, imie: imie(S, x), postac: postac(S, x).postac || null, kolor: postac(S, x).kolor ?? 0 })),
        mojeObstawienie: r.obstawienia[id] || null,
        zwyciezca: r.zwyciezcaWalki ? imie(S, r.zwyciezcaWalki) : null, ko: !!r.ko,
        mistrz: r.mistrz ? imie(S, r.mistrz) : null, mojePkt: r.pkt[id] || 0,
        tabela: B.ranking(r).map(i => ({ imie: imie(S, i), postac: postac(S, i).postac || null, kolor: postac(S, i).kolor ?? 0, pkt: r.pkt[i] || 0, wygrane: r.wygrane[i] || 0 })) };
    },
    ekran(S, a) {
      A = a; generacja++; const r = S.runda;
      if (r.faza === 'koniec') {
        rozlicz(S, a, r, 'mistrz');
        return [el('div', { class: 'bij-mistrz' }, stworek(postac(S, r.mistrz)),
            el('div', {}, el('h1', {}, `${imie(S, r.mistrz)} mistrzem Bijatyki!`),
              el('p', { class: 'lead' }, 'Ostatni na neonowej arenie. Reszta: obstawienia też się liczyły.'))),
          el('div', { class: 'bij-koniec' }, tabela(S, r), drabinkaDom(S, r)),
          el('div', { class: 'dol' }, a.duzy('Jeszcze raz', a.start), a.link('Ustawienia', () => { S.runda = null; a.zmiana(); }))];
      }
      const canvas = el('canvas', { class: 'bij-canvas', role: 'img', 'aria-label': 'Neonowa arena Bijatyki' });
      const obstawienia = Object.entries(r.obstawienia);
      const panel = el('div', { class: 'bij-panel' },
        el('p', { class: 'bij-lead' }, r.faza === 'obstawianie' ? 'Obstawiajcie na telefonach!' :
          r.faza === 'wynik' ? (r.ko ? 'KO! ' : '') + `${imie(S, r.zwyciezcaWalki)} wygrywa walkę!` : 'Walka trwa!'),
        obstawienia.length ? el('p', { class: 'mini' }, 'Obstawili: ' +
          obstawienia.map(([kto, na]) => `${imie(S, kto)} → ${imie(S, na)}`).join(', ')) : null,
        drabinkaDom(S, r), tabela(S, r));
      petla(S, a, canvas);
      return [el('div', { class: 'bij-scena' }, canvas, panel)];
    },
    telefon(v, a) {
      const gen = ++telGen;
      const wyslij = t => a.wyslij({ ...t, gra: v.gra, nr: v.nr, kol: v.kol });
      const ja = el('div', { class: 'bij-ja' }, stworek(v.ja), el('b', { class: 'im' }, v.ja.imie),
        el('span', { class: 'bij-pkt' }, (v.mojePkt || 0) + ' pkt'));
      const tabelaTel = el('ol', { class: 'bij-lista tel' }, (v.tabela || []).map(t =>
        el('li', {}, stworek(t.postac || t.kolor), el('span', { class: 'bij-kto' }, el('b', { class: 'im' }, t.imie),
          el('small', {}, t.wygrane + ' wygranych walk')), el('span', { class: 'bij-pkt' }, t.pkt + ' pkt'))));
      if (v.faza === 'koniec') return [ja,
        el('h1', {}, v.mistrz === v.ja.imie ? 'Jesteś mistrzem!' : `${v.mistrz} mistrzem Bijatyki`),
        tabelaTel, a.nastepna()];
      if (v.faza === 'wynik') return [ja,
        el('h1', {}, (v.ko ? 'KO! ' : '') + (v.zwyciezca === v.ja.imie ? 'Wygrywasz walkę!' : `${v.zwyciezca} wygrywa walkę`)),
        tabelaTel, el('p', {}, 'Następna walka za chwilę…')];
      if (!v.walcze) {
        // Czekający obstawia; po obstawieniu widok zmienia się raz i zostaje do końca walki.
        const przyciski = v.para.map(p => el('button', {
          class: 'bij-obstaw', type: 'button', 'aria-pressed': String(v.mojeObstawienie === p.id),
          disabled: v.faza !== 'obstawianie',
          onclick: () => wyslij({ typ: 'obstaw', naKogo: p.id }),
        }, stworek(p.postac || p.kolor), el('b', { class: 'im' }, p.imie)));
        return [ja, el('h1', {}, `${v.para[0].imie} vs ${v.para[1].imie}`),
          el('p', {}, v.faza === 'obstawianie' ? 'Kto wygra? Trafne obstawienie to +2 pkt.' :
            v.mojeObstawienie ? 'Obstawiłeś. Kibicuj!' : 'Walka trwa, obstawianie zamknięte.'),
          el('div', { class: 'bij-obstawianie' }, przyciski), sciaga(), tabelaTel];
      }
      // Pad walczącego: elementy budowane raz na widok walki, przerysowanie ich nie rusza,
      // bo widok w trakcie walki się nie zmienia. Drążek + przyciski pod dwa kciuki.
      const galka = el('div', { class: 'bij-galka', style: `background:${KOLORY[((v.ja.kolor % 10) + 10) % 10]}` });
      const drazek = el('div', { class: 'bij-drazek', role: 'application', 'aria-label': 'Drążek: ruch, skok w górę, kucnięcie w dół' }, galka);
      let wektor = { x: 0, y: 0 }, blok = false, aktywny = null, ostatnia = 0, wyslany = '';
      const wyslijRuch = (akcja, wymus) => {
        const teraz = Date.now();
        const klucz = [Math.round(wektor.x * 20), Math.round(wektor.y * 20), blok].join();
        if (!akcja && !wymus && (klucz === wyslany || teraz - ostatnia < 50)) return;
        wyslany = klucz; ostatnia = teraz;
        wyslij({ typ: 'ruch', x: Math.round(wektor.x * 100) / 100, y: Math.round(wektor.y * 100) / 100, blok, ...(akcja ? { akcja } : {}) });
      };
      const zegar = setInterval(() => { // ponowienie stanu co 400 ms: host kasuje wejście po 700 ms ciszy
        if (gen !== telGen) return clearInterval(zegar);
        if (wektor.x || wektor.y || blok) wyslijRuch(null, Date.now() - ostatnia >= 400);
      }, 60);
      function ustaw(e) {
        const p = drazek.getBoundingClientRect();
        let x = (e.clientX - (p.left + p.width / 2)) / (p.width / 2), y = (e.clientY - (p.top + p.height / 2)) / (p.height / 2);
        const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
        if (Math.abs(x) < 0.14) x = 0;
        if (Math.abs(y) < 0.3) y = 0;
        wektor = { x, y };
        const zasieg = p.width * 0.29;
        galka.style.transform = `translate(calc(-50% + ${x * zasieg}px), calc(-50% + ${y * zasieg}px))`;
      }
      drazek.addEventListener('pointerdown', e => { e.preventDefault(); aktywny = e.pointerId; drazek.setPointerCapture?.(e.pointerId); ustaw(e); wyslijRuch(null, true); });
      drazek.addEventListener('pointermove', e => { if (e.pointerId !== aktywny) return; e.preventDefault(); ustaw(e); wyslijRuch(null, false); });
      const pusc = e => { if (e.pointerId !== aktywny) return; aktywny = null; wektor = { x: 0, y: 0 }; galka.style.transform = 'translate(-50%,-50%)'; wyslijRuch(null, true); };
      drazek.addEventListener('pointerup', pusc);
      drazek.addEventListener('pointercancel', pusc);
      const przycisk = (tekst, klasa, naDol, naGore) => {
        const b = el('button', { class: 'bij-przycisk ' + klasa, type: 'button' }, tekst);
        b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); b.classList.add('wcisniety'); naDol(); });
        const koniec = e => { b.classList.remove('wcisniety'); naGore?.(); };
        b.addEventListener('pointerup', koniec); b.addEventListener('pointercancel', koniec);
        b.addEventListener('click', e => { if (e.detail === 0) { naDol(); naGore?.(); } }); // klawiatura
        return b;
      };
      const cios = przycisk('Cios', 'cios', () => { wyslijRuch('cios', true); navigator.vibrate?.(25); });
      const kopniak = przycisk('Kopniak', 'kopniak', () => { wyslijRuch('kopniak', true); navigator.vibrate?.(35); });
      const blokBtn = przycisk('Blok', 'blok', () => { blok = true; wyslijRuch(null, true); },
        () => { blok = false; wyslijRuch(null, true); });
      return [el('div', { class: 'bij-pad' }, ja,
        el('p', { class: 'bij-status' }, v.faza === 'obstawianie' ? `Walczysz z: ${v.przeciwnik}. Przygotuj kciuki!` : `Walczysz z: ${v.przeciwnik}`),
        el('div', { class: 'bij-ster' }, drazek,
          el('div', { class: 'bij-przyciski' }, cios, kopniak, blokBtn)),
        sciaga())];
    },
    // Boty na co dzień steruje pętla symulacji; ta wiadomość to zapasowa droga przez odbierz.
    bot(S, id) {
      const r = S.runda; if (!r) return null;
      const ruch = B.botRuch(r, id, Date.now()); if (!ruch) return null;
      if (ruch.obstaw) return { typ: 'obstaw', kol: r.kol, naKogo: ruch.obstaw };
      return { typ: 'ruch', kol: r.kol, x: ruch.x, y: ruch.y, blok: ruch.blok, ...(ruch.akcja ? { akcja: ruch.akcja } : {}) };
    },
  };
})();
