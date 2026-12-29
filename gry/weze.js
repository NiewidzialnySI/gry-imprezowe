// Węże: wszyscy jadą naraz po dużym ekranie, telefon ma tylko przyciski lewo i prawo.
// Symulacja idzie na hoście stałym krokiem; telefon wysyła wyłącznie zmiany stanu przycisków
// (i odświeżenie co sekundę podczas trzymania, na wypadek zgubionej wiadomości o puszczeniu).
(() => {
  const W = WEZE;
  let A = null, raf = 0, generacja = 0;
  const wejscie = {}; // id -> { kier, czas } ostatni stan przycisków z telefonu
  const barwa = (r, id) => W.KOLORY_WEZY[r.gracze.indexOf(id) % W.KOLORY_WEZY.length];
  const jestBot = (S, id) => !!S.gracze[id]?.dev?.startsWith('bot');

  function koniecRundy(S, a) {
    const r = S.runda;
    if (r.podliczone) return;
    r.podliczone = true; r.wynikOd = Date.now();
    Object.entries(r.pktRundy).forEach(([id, n]) => a?.punkty(id, 'weze', n));
    DZWIEK.dobrze();
  }
  function dalej(S, a) {
    const r = S.runda;
    if (!W.nastepna(r, Date.now())) return false;
    if (r.faza === 'koniec' && !r.wygZapisane) {
      r.wygZapisane = true;
      W.zwyciezcy(r).forEach(id => { if (S.gracze[id]) S.gracze[id].wyg++; });
    }
    return true;
  }

  // Pętla hosta: rysowanie co klatkę, symulacja stałym krokiem niezależnie od odświeżania ekranu.
  function petla(S, a, canvas) {
    cancelAnimationFrame(raf);
    const moja = ++generacja, ctx = canvas.getContext('2d');
    let ostatni = performance.now(), akum = 0, zapis = 0;
    const pomiar = window.__WEZE_POMIAR ||= { klatki: 0, kroki: 0, ster: 0, od: performance.now() };
    const klatka = teraz => {
      if (moja !== generacja || !canvas.isConnected) return;
      raf = requestAnimationFrame(klatka);
      pomiar.klatki++;
      const r = S.runda;
      if (!r) return;
      const dt = Math.min(0.1, (teraz - ostatni) / 1000); ostatni = teraz;
      if (r.faza === 'start' && W.rozpocznij(r, Date.now())) { a.zmiana(); return; }
      if (r.faza === 'gra') {
        akum += dt;
        let zdarzenie = false;
        while (akum >= W.KROK && r.faza === 'gra') {
          akum -= W.KROK; pomiar.kroki++;
          const ster = {};
          for (const id of r.gracze) {
            if (jestBot(S, id)) ster[id] = W.bot(r, id);
            else {
              const w = wejscie[id];
              // Stan przycisków starszy niż 2,5 s uznajemy za zgubione puszczenie: wąż jedzie prosto.
              ster[id] = w && Date.now() - w.czas < 2500 && a.zywy(id) ? w.kier : 0;
            }
          }
          const zd = W.krok(r, W.KROK, ster);
          if (zd.zgony.length) {
            zdarzenie = true; DZWIEK.pik(160, .25, .2, 'sawtooth');
            zd.zgony.forEach(id => document.querySelector(`.weze-chip[data-id="${id}"]`)?.classList.add('out'));
          }
          if (zd.bonusy.length) { zdarzenie = true; DZWIEK.pik(990, .15, .15); }
          if (zd.koniecRundy) { koniecRundy(S, a); a.zmiana(); return; }
        }
        if (zdarzenie) a.rozeslij(); // telefony dowiadują się o eliminacji i bonusie, planszy nie wysyłamy
        if (teraz - zapis > 3000) { zapis = teraz; a.zapisz(); } // odświeżenie hosta nie przerywa rundy
      }
      rysuj(S, canvas, ctx);
    };
    raf = requestAnimationFrame(klatka);
  }

  function rysuj(S, canvas, ctx) {
    const r = S.runda, dpr = Math.min(2, devicePixelRatio || 1);
    const szer = canvas.clientWidth, wys = canvas.clientHeight;
    if (!szer || !wys) return;
    if (canvas.width !== Math.round(szer * dpr)) { canvas.width = Math.round(szer * dpr); canvas.height = Math.round(wys * dpr); }
    const skala = Math.min(szer / W.SZER, wys / W.WYS) * dpr;
    ctx.setTransform(skala, 0, 0, skala, (szer * dpr - W.SZER * skala) / 2, (wys * dpr - W.WYS * skala) / 2);
    // Papierowa plansza z siatką jak na etykiecie.
    ctx.fillStyle = '#fffdf5'; ctx.fillRect(0, 0, W.SZER, W.WYS);
    ctx.strokeStyle = 'rgba(232,53,43,.16)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 100; x < W.SZER; x += 100) { ctx.moveTo(x, 0); ctx.lineTo(x, W.WYS); }
    for (let y = 100; y < W.WYS; y += 100) { ctx.moveTo(0, y); ctx.lineTo(W.SZER, y); }
    ctx.stroke();
    // Bonusy.
    for (const b of r.bonusy) {
      ctx.beginPath(); ctx.arc(b.x, b.y, 24, 0, Math.PI * 2);
      ctx.fillStyle = '#ffc700'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#17130f'; ctx.stroke();
      ctx.fillStyle = '#17130f'; ctx.font = '30px Onest, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(W.BONUSY[b.typ].znak, b.x, b.y + 1);
      ctx.font = '700 17px Onest, sans-serif';
      ctx.fillText(W.BONUSY[b.typ].nazwa, b.x, b.y + 42);
    }
    // Ślady: czarna kreska pod spodem, kolor węża na wierzchu — widać je też przy zaburzeniach widzenia barw.
    for (const id of r.gracze) {
      const zyje = r.weze[id].zyje;
      ctx.globalAlpha = zyje ? 1 : 0.32; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const [grubosc, kolor] of [[12, '#17130f'], [7.5, barwa(r, id)]]) {
        ctx.strokeStyle = kolor; ctx.lineWidth = grubosc; ctx.beginPath();
        for (const odcinek of r.slady[id]) {
          if (!odcinek.length) continue;
          ctx.moveTo(odcinek[0][0], odcinek[0][1]);
          for (const p of odcinek) ctx.lineTo(p[0], p[1]);
          if (odcinek.length === 1) ctx.lineTo(odcinek[0][0] + 0.1, odcinek[0][1]);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    // Głowy stworków z ksywkami.
    for (const id of r.gracze) {
      const w = r.weze[id];
      ctx.beginPath(); ctx.arc(w.x, w.y, 11, 0, Math.PI * 2);
      ctx.fillStyle = barwa(r, id); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#17130f'; ctx.stroke();
      if (w.zyje) {
        ctx.beginPath();
        ctx.arc(w.x + Math.cos(w.kat) * 4, w.y + Math.sin(w.kat) * 4, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = '#17130f'; ctx.fill();
      } else {
        ctx.strokeStyle = '#17130f'; ctx.lineWidth = 4; ctx.beginPath();
        ctx.moveTo(w.x - 6, w.y - 6); ctx.lineTo(w.x + 6, w.y + 6);
        ctx.moveTo(w.x + 6, w.y - 6); ctx.lineTo(w.x - 6, w.y + 6); ctx.stroke();
      }
      ctx.font = '400 25px Dela, Onest, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.lineWidth = 6; ctx.strokeStyle = '#fffdf5';
      const imie = S.gracze[id]?.imie || '?';
      const lx = Math.max(70, Math.min(W.SZER - 70, w.x)), ly = Math.max(34, w.y - 16);
      ctx.strokeText(imie, lx, ly);
      ctx.fillStyle = '#17130f'; ctx.fillText(imie, lx, ly);
      if (w.zyje && (r.czas < w.szybkiDo || r.czas < w.wolnyDo)) {
        ctx.font = '24px Onest, sans-serif'; ctx.textBaseline = 'top';
        ctx.fillText(r.czas < w.szybkiDo ? '»' : '🐌', w.x, w.y + 15);
      }
    }
    ctx.lineWidth = 8; ctx.strokeStyle = '#17130f'; ctx.strokeRect(4, 4, W.SZER - 8, W.WYS - 8);
    if (r.faza === 'start') {
      const zostalo = Math.max(1, Math.ceil((r.start - Date.now()) / 1000));
      ctx.fillStyle = 'rgba(23,19,15,.45)'; ctx.fillRect(0, 0, W.SZER, W.WYS);
      ctx.fillStyle = '#ffc700'; ctx.font = '400 240px Dela, Onest, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(zostalo), W.SZER / 2, W.WYS / 2);
      ctx.fillStyle = '#fffdf5'; ctx.font = '700 34px Onest, sans-serif';
      ctx.fillText('Znajdź swojego węża. Trzymaj lewo albo prawo, żeby skręcać.', W.SZER / 2, W.WYS - 52);
    }
  }

  const pasek = (S, a) => el('ul', { class: 'weze-pasek' }, S.runda.gracze.map(id => {
    const r = S.runda, w = r.weze[id];
    return el('li', { class: 'weze-chip' + (w.zyje ? '' : ' out'), 'data-id': id },
      el('span', { class: 'weze-kropka', style: `background:${barwa(r, id)}` }),
      el('b', {}, a.im(id)), el('span', {}, r.pkt[id] + ' pkt'),
      !a.zywy(id) && !jestBot(S, id) ? el('small', {}, 'bez połączenia') : null);
  }));

  let wibrowano = '';
  GRY.weze = {
    nazwa: 'Węże', opis: 'Wszyscy jadą naraz. Nie uderz w ślad ani ścianę!', min: W.MIN_GRACZY,
    jak: ['Twój wąż jedzie sam po dużym ekranie i zostawia ślad z przerwami.',
      'Na telefonie trzymaj lewy albo prawy przycisk, żeby skręcać.',
      'Uderzenie w ślad (też własny) albo ścianę eliminuje. Za każdego, kto odpadnie przed Tobą, dostajesz punkt.',
      'Zbieraj bonusy: szybciej, inni wolniej i czyszczenie planszy.'],
    rycina: () => [stworek(2), stworek(5), stworek(0)],
    nowy: () => ({ nr: 0, runda: null, ile: 5, predkosc: 1, bonusy: 1 }),
    ustawienia: (S, a) => (A = a, [
      a.wybor(S, 'ile', 'Liczba rund', [[3, '3'], [5, '5'], [8, '8']]),
      a.wybor(S, 'predkosc', 'Prędkość', [[0.8, 'Spokojna'], [1, 'Normalna'], [1.25, 'Szybka']]),
      a.wybor(S, 'bonusy', 'Bonusy', [[1, 'Tak'], [0, 'Nie']]),
      el('p', { class: 'mini' }, 'Gra dla 3–8 graczy. Przy więcej niż ośmiu osobach gra pierwszych ośmioro połączonych, reszta czeka na następną grę.'),
    ]),
    start(S, ids, a) {
      A = a || A;
      const polaczeni = ids.filter(id => a.zywy(id));
      const sklad = (polaczeni.length >= W.MIN_GRACZY ? polaczeni : ids).slice(0, W.MAX_GRACZY);
      S.nr++;
      S.runda = W.nowa(sklad, { ile: S.ile, predkosc: S.predkosc, bonusy: !!S.bonusy },
        Date.now(), Math.floor(Math.random() * 2 ** 31));
      for (const id of sklad) delete wejscie[id];
    },
    odbierz(S, id, m, a) {
      A = a || A;
      if (m.typ !== 'ster' || !S.runda.gracze.includes(id)) return false;
      // Tylko zapis stanu przycisków, bez rozsyłania widoków — inaczej broker zalałaby fala wiadomości.
      wejscie[id] = { kier: [-1, 0, 1].includes(m.kier) ? m.kier : 0, czas: Date.now() };
      if (window.__WEZE_POMIAR) window.__WEZE_POMIAR.ster++;
      return false;
    },
    tik(S, a) {
      A = a || A; const r = S.runda; if (!r) return false;
      if (r.faza === 'start') return W.rozpocznij(r, Date.now());
      if (r.faza === 'wynik') {
        if (!r.wynikOd) { r.wynikOd = Date.now(); return false; }
        if (Date.now() - r.wynikOd > 7000) return dalej(S, a);
      }
      return false;
    },
    status(S, id) {
      const r = S.runda;
      if (!r.gracze.includes(id)) return 'od następnej gry';
      if (r.faza === 'koniec' || r.faza === 'wynik') return r.pkt[id] + ' pkt';
      return r.weze[id].zyje ? 'jedzie' : 'odpadł';
    },
    naglowek: S => S.runda.faza === 'koniec' ? null
      : el('span', { class: 'bilans' }, 'Runda ', el('b', {}, S.runda.kol + 1), ' z ', el('b', {}, S.runda.ile)),
    widok(S, id) {
      const r = S.runda; if (!r) return { faza: 'lobby', nr: S.nr };
      if (!r.gracze.includes(id)) return { faza: 'czekaj', nr: S.nr };
      const b = { nr: S.nr, kol: r.kol, barwa: barwa(r, id), pkt: r.pkt[id], pktRundy: r.pktRundy[id] };
      if (r.faza === 'start') return { ...b, faza: 'start', zostalo: Math.max(0, (r.start - Date.now()) / 1000) };
      if (r.faza === 'gra') return { ...b, faza: 'gra', zyje: r.weze[id].zyje, zywych: W.zywych(r).length };
      if (r.faza === 'wynik') return { ...b, faza: 'wynik', zyje: r.weze[id].zyje, miejsce: W.miejsca(r)[id] };
      return { ...b, faza: 'koniec', miejsce: W.miejsca(r)[id], wygral: W.zwyciezcy(r).includes(id) };
    },
    ekran(S, a) {
      A = a; const r = S.runda;
      if (r.faza === 'koniec') {
        generacja++; cancelAnimationFrame(raf);
        const rank = W.ranking(r), m = W.miejsca(r), zw = W.zwyciezcy(r);
        return [el('div', { class: 'glowa' }, el('h1', {}, zw.length > 1 ? 'Remis na podium!' : `Wygrywa ${a.im(zw[0])}!`)),
          el('ol', { class: 'ranking' }, rank.map(id => el('li', {},
            el('b', {}, `${m[id]}. ${a.im(id)}`), el('span', {}, r.pkt[id] + ' pkt'),
            el('small', {}, r.historia.filter(h => h.zwyciezca === id).length + ' wygranych rund')))),
          a.ekipa(r.gracze, id => ({ stan: zw.includes(id) ? 'imp' : '', dopisek: r.pkt[id] + ' pkt' })),
          el('div', { class: 'dol' }, a.duzy('Jeszcze raz', a.start),
            a.link('Ustawienia', () => { S.runda = null; a.zmiana(); }))];
      }
      const canvas = el('canvas', { class: 'weze-plansza', 'aria-label': 'Plansza węży' });
      const dol = r.faza === 'wynik'
        ? el('div', { class: 'dol' },
            el('p', { class: 'lead' }, r.historia.at(-1)?.zwyciezca
              ? `Rundę wygrywa ${a.im(r.historia.at(-1).zwyciezca)}!` : 'Wszyscy odpadli naraz!'),
            a.duzy(r.kol + 1 >= r.ile ? 'Podium' : 'Następna runda', () => { if (dalej(S, a)) a.zmiana(); }))
        : el('div', { class: 'dol' }, el('p', { class: 'lead' },
            r.faza === 'start' ? 'Znajdźcie swoje węże po kolorze i ksywce.' : 'Trzymaj lewo albo prawo, żeby skręcać. Nie uderz w ślad!'),
            a.link('Zakończ rundę', () => { if (W.przerwij(r)) { koniecRundy(S, a); a.zmiana(); } }));
      // Pętla rusza po wstawieniu canvasu do dokumentu.
      requestAnimationFrame(() => { if (canvas.isConnected) petla(S, a, canvas); });
      return [pasek(S, a), el('div', { class: 'weze-ramka' }, canvas), dol];
    },
    telefon(v, a) {
      const ster = (aktywne) => {
        const trzymane = { '-1': new Set(), '1': new Set() };
        let wyslane = null, odswiez = null;
        const wyslij = () => {
          const kier = (trzymane['1'].size > 0) - (trzymane['-1'].size > 0);
          if (kier === wyslane && !odswiez) return;
          wyslane = kier;
          a.wyslij({ typ: 'ster', gra: v.gra, nr: v.nr, kol: v.kol, kier });
        };
        const przycisk = (kier, znak, napis) => {
          const b = el('button', { class: 'weze-przycisk', type: 'button', 'aria-label': napis },
            el('span', { class: 'weze-strzalka' }, znak), el('small', {}, napis));
          if (!aktywne) { b.disabled = true; return b; }
          const pusc = e => {
            trzymane[kier].delete(e.pointerId);
            b.classList.toggle('wcisniety', trzymane[kier].size > 0);
            wyslij();
            if (!trzymane['-1'].size && !trzymane['1'].size && odswiez) { clearInterval(odswiez); odswiez = null; }
          };
          b.addEventListener('pointerdown', e => {
            e.preventDefault();
            try { b.setPointerCapture(e.pointerId); } catch {}
            trzymane[kier].add(e.pointerId);
            b.classList.add('wcisniety');
            wyslij();
            // Odświeżenie stanu co sekundę podczas trzymania: zgubione „puszczenie” nie skręca w nieskończoność,
            // bo host ignoruje stan starszy niż 2,5 s.
            if (!odswiez) odswiez = setInterval(() => {
              if (!b.isConnected) { clearInterval(odswiez); odswiez = null; return; }
              wyslane = null; wyslij();
            }, 1000);
          });
          b.addEventListener('pointerup', pusc);
          b.addEventListener('pointercancel', pusc);
          b.addEventListener('contextmenu', e => e.preventDefault());
          return b;
        };
        return el('div', { class: 'weze-ster' }, przycisk(-1, '◀', 'lewo'), przycisk(1, '▶', 'prawo'));
      };
      const naglowek = el('p', { class: 'weze-twoj' },
        el('span', { class: 'weze-kropka', style: `background:${v.barwa}` }),
        `Twój wąż: ${v.ja.imie} · ${v.pkt} pkt`);
      if (v.faza === 'start') return [naglowek, el('h1', {}, 'Gotowy?'),
        el('p', {}, 'Znajdź swojego węża na telewizorze. Za chwilę ruszycie wszyscy naraz.'),
        el('p', { class: 'zegar', id: 'zegar' }, ''), ster(false)];
      if (v.faza === 'gra') {
        if (!v.zyje) {
          const klucz = v.nr + '/' + v.kol;
          if (wibrowano !== klucz) { wibrowano = klucz; navigator.vibrate?.(200); }
          return [naglowek, el('h1', {}, 'Odpadłeś!'),
            el('p', {}, `Jeszcze jedzie: ${v.zywych}.`),
            el('p', {}, `Punkty w tej rundzie: +${v.pktRundy}. Patrz na telewizor i kibicuj.`), ster(false)];
        }
        return [naglowek, ster(true),
          el('p', { class: 'mini' }, 'Trzymaj przycisk, żeby skręcać. Puść, żeby jechać prosto.')];
      }
      if (v.faza === 'wynik') return [naglowek,
        el('h1', {}, v.zyje ? 'Przeżyłeś rundę!' : 'Koniec rundy'),
        el('p', { class: 'wygr' }, `+${v.pktRundy} pkt w rundzie`),
        el('p', {}, `Razem: ${v.pkt} pkt, miejsce ${v.miejsce}.`), ster(false)];
      return [naglowek, el('h1', {}, v.wygral ? 'Wygrywasz!' : 'Koniec gry'),
        el('p', { class: 'wygr' }, `Miejsce ${v.miejsce}, ${v.pkt} pkt`), a.nastepna()];
    },
    bot(S, id) {
      const r = S.runda;
      if (!r.gracze.includes(id) || r.faza !== 'gra') return null;
      return { typ: 'ster', kol: r.kol, kier: W.bot(r, id) };
    },
  };
})();
