// Kolory: podłoga z kolorowych kafli, próbka koloru na TV i telefonie, złe kafle znikają.
// Symulacja tylko na hoście (stały krok 60/s, canvas). Telefon wysyła kierunek drążka
// przy zmianie i co 200 ms podczas trzymania oraz zdarzenia „Pchnij” i zamrożenia;
// host wysyła widoki tylko przy zmianie fali, spadnięciu, zamrożeniu i końcu rundy.
(() => {
  const K = KOLORY_GRA;
  let A = null, raf = 0, ostatni = 0, akumulator = 0, biezacy = null, ladowaniePchniecia = 0;
  const botAkcja = {}; // id -> czas ostatniej próby pchnięcia/zamrożenia bota

  function zdarzenia(S, lista) {
    const r = S.runda;
    for (const z of lista) {
      if (z.typ === 'runda') { r.rundaOd = Date.now(); if (z.id) A?.punkty(z.id, 'kolory', 5); }
      if (z.typ === 'koniec') { A?.punkty(z.id, 'kolory', 10); }
    }
    if (lista.length) A?.zmiana();
  }

  // Pętla hosta: fizyka stałym krokiem, rysowanie co klatkę, widoki do telefonów tylko na zdarzeniach.
  function petla(teraz) {
    raf = requestAnimationFrame(petla);
    const S = biezacy, r = S?.runda;
    if (!r || (r.faza !== 'fala' && r.faza !== 'spad')) { ostatni = teraz; return; }
    akumulator += Math.min(100, teraz - (ostatni || teraz)); ostatni = teraz;
    const krokMs = 1000 / 60;
    while (akumulator >= krokMs) {
      akumulator -= krokMs;
      const t = Date.now();
      for (const id of r.gracze) {
        if (!S.gracze[id]?.dev?.startsWith('bot')) continue;
        const w = K.botWejscie(r, id, t); K.wejscie(r, id, w.x, w.y, t);
        if (t - (botAkcja[id] || 0) > 700) {
          botAkcja[id] = t;
          if (K.botPchnij(r, id, t)) K.pchnij(r, id, t);
          if (!r.stan[id].zywy && !r.stan[id].mrozUzyte) { const cel = K.zamroz(r, id, null, t); if (cel) A?.zmiana(); }
        }
      }
      zdarzenia(S, K.krok(r, krokMs, t));
      if (r.faza !== 'fala' && r.faza !== 'spad') break;
    }
    rysujPlansze(S);
    const pasek = document.getElementById('kol-pasek');
    if (pasek && r.faza === 'fala') pasek.style.width = Math.max(0, Math.min(100, (r.koniecFali - Date.now()) / r.czasMs * 100)) + '%';
  }
  const startPetli = S => { biezacy = S; if (!raf) { ostatni = 0; raf = requestAnimationFrame(petla); } };

  function rysujPlansze(S) {
    const cv = document.getElementById('kol-plansza'); if (!cv) return;
    const r = S.runda, g = cv.getContext('2d'), W = cv.width, H = cv.height;
    const kw = W / r.kolumny, kh = H / r.wiersze;
    g.fillStyle = '#17130f'; g.fillRect(0, 0, W, H);
    r.kafle.forEach((hex, i) => {
      const x = i % r.kolumny * kw, y = Math.floor(i / r.kolumny) * kh, dobry = hex === r.cel.hex;
      if (r.faza === 'spad' && !dobry) { // zły kafel znika: ciemna dziura z kreską
        g.fillStyle = '#241d16'; g.fillRect(x + 3, y + 3, kw - 6, kh - 6);
        g.strokeStyle = '#17130f'; g.lineWidth = 4; g.strokeRect(x + 3, y + 3, kw - 6, kh - 6);
        return;
      }
      g.fillStyle = hex; g.fillRect(x + 3, y + 3, kw - 6, kh - 6);
      g.strokeStyle = '#17130f'; g.lineWidth = 4; g.strokeRect(x + 3, y + 3, kw - 6, kh - 6);
      if (r.faza === 'spad' && dobry) { g.strokeStyle = '#fffdf5'; g.lineWidth = 6; g.strokeRect(x + 8, y + 8, kw - 16, kh - 16); }
    });
    for (const id of r.gracze) {
      const s = r.stan[id];
      if (!s.zywy && s.spada >= 1) continue;
      const x = s.x * kw, y = s.y * kh, skala = s.zywy ? 1 : Math.max(0.05, 1 - s.spada);
      const prom = K.PROMIEN * Math.min(kw, kh) * skala;
      g.save(); g.globalAlpha = s.zywy ? 1 : 1 - s.spada * 0.7;
      g.beginPath(); g.arc(x, y, prom, 0, Math.PI * 2);
      g.fillStyle = KOLORY[S.gracze[id]?.kolor ?? 0]; g.fill();
      g.lineWidth = 5; g.strokeStyle = '#17130f'; g.stroke();
      // Oczy stworka.
      for (const dx of [-0.35, 0.35]) {
        g.beginPath(); g.arc(x + dx * prom, y - prom * 0.15, prom * 0.24, 0, Math.PI * 2);
        g.fillStyle = '#fffdf5'; g.fill(); g.lineWidth = 3; g.stroke();
        g.beginPath(); g.arc(x + dx * prom, y - prom * 0.12, prom * 0.11, 0, Math.PI * 2);
        g.fillStyle = '#17130f'; g.fill();
      }
      g.beginPath(); g.arc(x, y + prom * 0.35, prom * 0.3, 0.15 * Math.PI, 0.85 * Math.PI);
      g.lineWidth = 4; g.strokeStyle = '#17130f'; g.stroke();
      if (s.mrozDo > Date.now()) {
        g.fillStyle = 'rgba(160,225,255,.55)'; g.fillRect(x - prom - 4, y - prom - 4, prom * 2 + 8, prom * 2 + 8);
        g.strokeStyle = '#dff6ff'; g.lineWidth = 4; g.strokeRect(x - prom - 4, y - prom - 4, prom * 2 + 8, prom * 2 + 8);
      }
      // Ksywka na papierowej etykiecie.
      const imie = A?.im(id) || '?';
      g.font = `700 ${Math.max(15, prom * 0.62)}px Onest, sans-serif`; g.textAlign = 'center';
      const szer = g.measureText(imie).width + 14;
      g.fillStyle = '#fffdf5'; g.fillRect(x - szer / 2, y - prom - 30, szer, 24);
      g.strokeStyle = '#17130f'; g.lineWidth = 3; g.strokeRect(x - szer / 2, y - prom - 30, szer, 24);
      g.fillStyle = '#17130f'; g.fillText(imie, x, y - prom - 12);
      g.restore();
    }
  }

  const probka = (hex, nazwa, duza) => el('div', { class: 'kol-probka' + (duza ? ' duza' : ''), role: 'img', 'aria-label': 'Kolor docelowy' + (nazwa ? ': ' + nazwa : '') },
    el('span', { class: 'kol-kwadrat', style: `background:${hex}` }), el('b', {}, nazwa || 'Ten kolor!'));

  GRY.kolory = {
    nazwa: 'Kolory', opis: 'Stań na dobrym kaflu, zanim reszta zniknie!', min: MIN,
    jak: ['Na telewizorze i telefonie pojawia się próbka koloru. Biegnij drążkiem na kafel w tym kolorze.',
      'Po odliczaniu inne kafle znikają. Kto nie stoi na dobrym, spada. Przycisk „Pchnij” odpycha sąsiadów.',
      'Fale są coraz szybsze, dobrych kafli coraz mniej, a odcienie coraz bardziej podobne. Bez nazwy koloru na wyższych poziomach.',
      'Ostatni na podłodze wygrywa rundę. Gramy do 3 wygranych rund. Po odpadnięciu możesz raz na rundę kogoś zamrozić.'],
    rycina: () => [el('span', { class: 'kol-ryc', style: 'background:#e8352b' }), stworek(1), el('span', { class: 'kol-ryc', style: 'background:#d81b60' }), stworek(3), el('span', { class: 'kol-ryc', style: 'background:#7a1020' })],
    nowy: () => ({ nr: 0, runda: null, doWygranych: 3, przeszkadzanie: true }),
    ustawienia: (S, a) => (A = a, [
      a.wybor(S, 'doWygranych', 'Wygrane rundy do zwycięstwa', [[2, '2'], [3, '3'], [5, '5']]),
      a.wybor(S, 'przeszkadzanie', 'Zamrażanie po odpadnięciu', [[true, 'Tak'], [false, 'Nie']]),
      el('p', { class: 'mini' }, 'Gra dla 3–8 graczy. Przy większej ekipie gra pierwszych 8 połączonych, reszta kibicuje i wchodzi w następnej grze.'),
    ]),
    start(S, ids, a) {
      A = a || A;
      const wybrani = [...ids].sort((x, y) => (a.zywy(y) ? 1 : 0) - (a.zywy(x) ? 1 : 0)).slice(0, 8);
      S.nr++;
      S.runda = K.nowa(wybrani, Date.now(), { doWygranych: S.doWygranych, przeszkadzanie: S.przeszkadzanie, ziarno: (Math.random() * 2 ** 32) >>> 0 });
    },
    odbierz(S, id, m, a) {
      A = a || A; const r = S.runda, t = Date.now();
      if (!r.gracze.includes(id)) return false;
      // Ruch i pchnięcie nie zmieniają widoków, więc nie wywołują rozsyłania do telefonów.
      if (m.typ === 'ruch') { K.wejscie(r, id, Number(m.x) || 0, Number(m.y) || 0, t); return false; }
      if (m.typ === 'pchnij') { K.pchnij(r, id, t); return false; }
      if (m.typ === 'mroz') return !!K.zamroz(r, id, null, t);
      return false;
    },
    tik(S, a) {
      A = a || A; const r = S.runda;
      if (r.faza === 'runda' && Date.now() - (r.rundaOd || 0) > 6000) { K.rozpocznijRunde(r, Date.now()); return true; }
      return false;
    },
    status(S, id) {
      const r = S.runda; if (!r.gracze.includes(id)) return 'kibicuje';
      const w = r.wygrane[id] ? `wygrane: ${r.wygrane[id]}` : '';
      if (r.faza === 'koniec') return w;
      return r.stan[id].zywy ? w : 'spadł' + (w ? ' · ' + w : '');
    },
    naglowek: S => el('span', { class: 'bilans' }, 'Runda ', el('b', {}, S.runda.runda), ' · do ', el('b', {}, S.runda.doWygranych), ' wygranych'),
    widok(S, id) {
      const r = S.runda; if (!r) return { faza: 'lobby', nr: S.nr };
      if (!r.gracze.includes(id)) return { faza: 'czekaj', nr: S.nr };
      const s = r.stan[id], t = Date.now();
      return {
        nr: S.nr, kol: r.runda, faza: r.faza, fala: r.fala, poziom: r.poziom,
        cel: r.cel.hex, nazwa: r.cel.pokazNazwe ? r.cel.nazwa : null, czasMs: r.czasMs,
        zostalo: r.faza === 'fala' ? Math.max(0, (r.koniecFali - t) / 1000) : 0,
        zywy: s.zywy, wygrane: r.wygrane[id], doWygranych: r.doWygranych,
        mroz: r.przeszkadzanie && !s.zywy && !s.mrozUzyte, zamrozony: s.mrozDo > t,
        zwyciezca: r.zwyciezcaRundy === id, remis: r.remis, mistrz: r.mistrz === id,
      };
    },
    ekran(S, a) {
      A = a; const r = S.runda, im = a.im;
      if (r.faza === 'koniec' || r.faza === 'runda') {
        const rank = K.ranking(r);
        const tytul = r.faza === 'koniec' ? `Mistrz kolorów: ${im(r.mistrz)}`
          : r.remis ? 'Remis! Wszyscy spadli naraz' : `Rundę wygrywa ${im(r.zwyciezcaRundy)}`;
        return [el('div', { class: 'glowa' }, el('h1', {}, tytul),
          el('p', { class: 'lead' }, r.faza === 'koniec' ? 'Podium gry Kolory.' : `Wygrane rundy: ${rank.map(i => `${im(i)} ${r.wygrane[i]}`).join(' · ')}. Następna runda za chwilę.`)),
          el('ol', { class: 'ranking' }, rank.map((i, j) => el('li', {}, el('b', {}, `${j + 1}. ${im(i)}`), el('span', {}, wygrane(r.wygrane[i]))))),
          el('div', { class: 'dol' }, r.faza === 'koniec'
            ? [a.duzy('Jeszcze raz', a.start), a.link('Ustawienia', () => { S.runda = null; a.zmiana(); })]
            : a.duzy('Następna runda', () => { K.rozpocznijRunde(r, Date.now()); a.zmiana(); }))];
      }
      startPetli(S);
      const cv = el('canvas', { id: 'kol-plansza', class: 'kol-plansza', width: 960, height: 600, role: 'img', 'aria-label': 'Podłoga z kolorowych kafli' });
      requestAnimationFrame(() => rysujPlansze(S));
      const zywi = K.zywi(r);
      return [el('div', { class: 'kol-uklad' }, cv,
        el('aside', { class: 'kol-bok' },
          probka(r.cel.hex, r.cel.pokazNazwe ? r.cel.nazwa : null, true),
          el('div', { class: 'kol-pasek-tlo' }, el('div', { id: 'kol-pasek', class: 'kol-pasek' })),
          el('p', { class: 'kol-info' }, `Poziom ${r.poziom + 1} · fala ${r.fala + 1} · na podłodze: ${zywi.length}`),
          el('ul', { class: 'kol-wyniki' }, K.ranking(r).map(i => el('li', { class: r.stan[i].zywy ? '' : 'out' },
            stworek(S.gracze[i]?.kolor, r.stan[i].zywy ? '' : 'out'), el('b', {}, im(i)), el('span', {}, '★'.repeat(r.wygrane[i]) || '—')))),
          el('p', { class: 'mini' }, 'Stań na kaflu w kolorze próbki. Inne kafle znikną!')))];
    },
    telefon(v, a) {
      if (v.faza === 'koniec') return [el('h1', {}, v.mistrz ? 'Wygrywasz grę!' : 'Koniec gry'), el('p', {}, `Twoje wygrane rundy: ${v.wygrane} z ${v.doWygranych}.`), a.nastepna()];
      if (v.faza === 'runda') return [el('h1', {}, v.remis ? 'Remis!' : v.zwyciezca ? 'Wygrywasz rundę!' : 'Runda skończona'),
        el('p', {}, `Twoje wygrane rundy: ${v.wygrane} z ${v.doWygranych}. Następna runda za chwilę.`)];
      const pasek = el('div', { class: 'kol-pasek-tlo' }, el('div', { class: 'kol-pasek' }));
      const wypelnienie = pasek.firstChild;
      const animuj = () => {
        if (!wypelnienie.isConnected) return;
        const zostalo = Math.max(0, a.koniecCzasu - Date.now());
        wypelnienie.style.width = (v.czasMs ? Math.min(100, zostalo / v.czasMs * 100) : 0) + '%';
        if (zostalo > 0) requestAnimationFrame(animuj);
      };
      requestAnimationFrame(animuj);
      const naglowek = [probka(v.cel, v.nazwa), pasek,
        el('p', { class: 'kol-info' }, `Poziom ${v.poziom + 1} · wygrane rundy: ${v.wygrane}/${v.doWygranych}` + (v.zamrozony ? ' · ZAMROŻONY!' : ''))];
      if (!v.zywy) {
        const b = el('button', { class: 'duzy kol-mroz', type: 'button', disabled: !v.mroz },
          v.mroz ? 'Zamroź kogoś!' : 'Zamrożenie wykorzystane');
        b.addEventListener('pointerdown', e => {
          e.preventDefault(); if (b.disabled) return;
          b.disabled = true; b.textContent = 'Zamrożone!';
          navigator.vibrate?.(80);
          a.pewnie({ typ: 'mroz' }, x => !x.mroz || x.faza !== v.faza || x.fala !== v.fala);
        });
        return [...naglowek, el('h1', { class: 'mniejszy' }, 'Spadłeś!'), el('p', {}, 'Kibicuj i przeszkadzaj: raz na rundę możesz zamrozić losowego gracza na chwilę. Nie działa w ostatniej sekundzie fali.'), b];
      }
      // Drążek: wysyłka przy zmianie (ograniczona do co 70 ms) i podtrzymanie co 200 ms podczas trzymania,
      // żeby host wiedział, że kierunek jest aktualny, a zgubione puszczenie nie zostawiło ruchu na zawsze.
      const pad = el('div', { class: 'kol-pad', role: 'application', 'aria-label': 'Drążek ruchu' }, el('div', { class: 'kol-galka' }));
      const galka = pad.firstChild;
      let wektor = { x: 0, y: 0 }, aktywny = null, ostatniaWysylka = 0, podtrzymanie = 0;
      const wyslij = sila => {
        const t = Date.now();
        if (!sila && t - ostatniaWysylka < 70) return;
        ostatniaWysylka = t;
        a.wyslij({ typ: 'ruch', x: +wektor.x.toFixed(2), y: +wektor.y.toFixed(2), gra: v.gra, nr: v.nr, kol: v.kol });
      };
      const ustaw = e => {
        const prost = pad.getBoundingClientRect(), cx = prost.left + prost.width / 2, cy = prost.top + prost.height / 2;
        let dx = (e.clientX - cx) / (prost.width / 2), dy = (e.clientY - cy) / (prost.height / 2);
        const d = Math.hypot(dx, dy); if (d > 1) { dx /= d; dy /= d; }
        if (d < 0.12) { dx = 0; dy = 0; }
        wektor = { x: dx, y: dy };
        galka.style.transform = `translate(calc(-50% + ${dx * prost.width * 0.32}px), calc(-50% + ${dy * prost.height * 0.32}px))`;
        wyslij(false);
      };
      const pusc = () => {
        aktywny = null; wektor = { x: 0, y: 0 };
        galka.style.transform = 'translate(-50%,-50%)';
        clearInterval(podtrzymanie); wyslij(true);
      };
      pad.addEventListener('pointerdown', e => {
        e.preventDefault(); aktywny = e.pointerId;
        try { pad.setPointerCapture(e.pointerId); } catch {}
        ustaw(e); wyslij(true);
        clearInterval(podtrzymanie); podtrzymanie = setInterval(() => { if (aktywny != null && pad.isConnected) wyslij(true); else clearInterval(podtrzymanie); }, 200);
      });
      pad.addEventListener('pointermove', e => {
        // Telefon przerysowuje się co falę i gubi przechwycenie wskaźnika; palec trzymany dalej
        // na nowym drążku przejmujemy bez ponownego dotknięcia, inaczej ruch by się urywał.
        if (aktywny == null && e.buttons > 0) { aktywny = e.pointerId; try { pad.setPointerCapture(e.pointerId); } catch {}
          clearInterval(podtrzymanie); podtrzymanie = setInterval(() => { if (aktywny != null && pad.isConnected) wyslij(true); else clearInterval(podtrzymanie); }, 200); }
        if (e.pointerId === aktywny) { e.preventDefault(); ustaw(e); }
      });
      pad.addEventListener('pointerup', pusc); pad.addEventListener('pointercancel', pusc);
      const pchnij = el('button', { class: 'kol-pchnij', type: 'button' }, 'Pchnij');
      let ladowanieDo = ladowaniePchniecia;
      pchnij.addEventListener('pointerdown', e => {
        e.preventDefault();
        const t = Date.now(); if (t < ladowanieDo) return;
        ladowanieDo = ladowaniePchniecia = t + K.LADOWANIE_PCHNIECIA;
        navigator.vibrate?.(40);
        a.wyslij({ typ: 'pchnij', gra: v.gra, nr: v.nr, kol: v.kol });
        pchnij.disabled = true;
        const odlicz = () => {
          const zostalo = Math.ceil((ladowanieDo - Date.now()) / 1000);
          if (!pchnij.isConnected) return;
          if (zostalo <= 0) { pchnij.disabled = false; pchnij.textContent = 'Pchnij'; return; }
          pchnij.textContent = 'Pchnij ' + zostalo; setTimeout(odlicz, 200);
        };
        odlicz();
      });
      return [...naglowek, el('div', { class: 'kol-ster' }, pad, pchnij),
        el('p', { class: 'mini' }, 'Drążek porusza stworkiem. „Pchnij” odpycha sąsiadów, ładuje się 4 s.')];
    },
    bot(S, id) {
      const r = S.runda;
      if (!r.gracze.includes(id) || r.stan[id].zywy || r.stan[id].mrozUzyte || r.faza !== 'fala') return null;
      if (r.koniecFali - Date.now() < 1500) return null;
      return { typ: 'mroz', kol: r.runda };
    },
  };
})();
