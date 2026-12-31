// Gokarty: wszyscy ścigają się naraz po torze widocznym w całości na dużym ekranie.
// Symulacja idzie na hoście stałym krokiem. Telefon to kierownica: trzymasz lewo albo prawo,
// gaz wciska się sam, a przycisk UŻYJ odpala przedmiot ze skrzynki (turbo, plama, konfetti, tarcza).
// Widok telefonu nie zmienia się w trakcie wyścigu, więc kierownica nie jest przerysowywana pod palcem.
(() => {
  const W = GOKARTY;
  let A = null, raf = 0, generacja = 0, telGen = 0;
  const wejscie = {}; // id -> { kier, czas }
  const kolejkaUzyj = {}; // id -> true, do zużycia w następnym kroku
  const rozliczone = new Set();
  const trasyObraz = {}, sprity = {};
  const jestBot = (S, id) => !!S.gracze[id]?.dev?.startsWith('bot');
  const czasTekst = s => s == null ? '—' : (s).toFixed(1).replace('.', ',') + ' s';
  const pik = (f, dl, g, typ) => { try { DZWIEK.pik(f, dl, g, typ); } catch {} };

  // Sprite stworka do canvasu: SVG z kreatora zamieniony na obraz (cache po postaci).
  function sprite(S, id) {
    const g = S.gracze[id], klucz = JSON.stringify(postacGracza(g || 0));
    if (sprity[klucz]) return sprity[klucz].gotowy ? sprity[klucz].img : null;
    const svg = stworek(g || 0).querySelector('svg'); svg.setAttribute('width', '108'); svg.setAttribute('height', '136');
    const img = new Image(), wpis = sprity[klucz] = { img, gotowy: false };
    img.onload = () => { wpis.gotowy = true; };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    return null;
  }

  // Tor rysowany raz do osobnego canvasu (2x), potem tylko wklejany co klatkę.
  function tor(nr) {
    if (trasyObraz[nr]) return trasyObraz[nr];
    const T = W.budujTrase(nr), c = document.createElement('canvas'), k = 2; c.width = W.SZER * k; c.height = W.WYS * k;
    const x = c.getContext('2d'); x.scale(k, k);
    x.fillStyle = '#cdeab0'; x.fillRect(0, 0, W.SZER, W.WYS);
    x.strokeStyle = 'rgba(23,19,15,.07)'; x.lineWidth = 2; x.beginPath();
    for (let i = 100; i < W.SZER; i += 100) { x.moveTo(i, 0); x.lineTo(i, W.WYS); }
    for (let j = 100; j < W.WYS; j += 100) { x.moveTo(0, j); x.lineTo(W.SZER, j); }
    x.stroke();
    const sciezka = () => { x.beginPath(); T.pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.lineJoin = 'round'; };
    sciezka(); x.lineWidth = T.szer + 32; x.strokeStyle = '#17130f'; x.stroke();
    sciezka(); x.lineWidth = T.szer + 16; x.strokeStyle = '#e8352b'; x.stroke();
    sciezka(); x.lineWidth = T.szer + 16; x.strokeStyle = '#fffdf5'; x.setLineDash([22, 22]); x.stroke(); x.setLineDash([]);
    sciezka(); x.lineWidth = T.szer; x.strokeStyle = '#ddd3b4'; x.stroke();
    sciezka(); x.lineWidth = 4; x.strokeStyle = 'rgba(23,19,15,.35)'; x.setLineDash([20, 24]); x.stroke(); x.setLineDash([]);
    // Meta: szachownica w poprzek toru.
    const p0 = T.pts[0], t = W.punktNaTorze(T, 0).kat, nx = -Math.sin(t), ny = Math.cos(t), tx = Math.cos(t), ty = Math.sin(t), kw = 13;
    const ile = Math.ceil(T.szer / kw);
    for (let a = 0; a < ile; a++) for (let b = 0; b < 2; b++) {
      x.fillStyle = (a + b) % 2 ? '#17130f' : '#fffdf5';
      const o = -T.szer / 2 + a * kw, cx = p0[0] + nx * o + tx * (b - 1) * kw, cy = p0[1] + ny * o + ty * (b - 1) * kw;
      x.save(); x.translate(cx, cy); x.rotate(t); x.fillRect(0, 0, kw, kw); x.restore();
    }
    return trasyObraz[nr] = c;
  }

  function koniecWyscigu(S, a) {
    const r = S.runda;
    if (r.podliczone) return;
    r.podliczone = true; r.wynikOd = Date.now();
    r.gracze.forEach(id => { if (r.pktWyscigu[id] > 0) a?.punkty(id, 'gokarty', r.pktWyscigu[id]); });
    DZWIEK.dobrze();
  }
  function dalej(S, a) {
    const r = S.runda;
    if (!W.nastepna(r, Date.now())) return false;
    r.gracze.forEach(id => { delete wejscie[id]; delete kolejkaUzyj[id]; });
    if (r.faza === 'koniec' && !r.wygZapisane) {
      r.wygZapisane = true;
      W.zwyciezcy(r).forEach(id => { if (S.gracze[id]) S.gracze[id].wyg++; });
      if (W.zwyciezcy(r).length === 1) a?.odznaka('gokarty', W.zwyciezcy(r)[0], 1);
    }
    return true;
  }

  function petla(S, a, canvas, pasek) {
    cancelAnimationFrame(raf);
    const moja = ++generacja, ctx = canvas.getContext('2d');
    let ostatni = performance.now(), akum = 0, zapis = 0, pasekT = 0;
    const pomiar = window.__GOKARTY_POMIAR ||= { klatki: 0, kroki: 0, ster: 0 };
    const klatka = teraz => {
      if (moja !== generacja || !canvas.isConnected) return;
      raf = requestAnimationFrame(klatka);
      pomiar.klatki++;
      const r = S.runda; if (!r) return;
      const dt = Math.min(0.1, (teraz - ostatni) / 1000); ostatni = teraz;
      if (r.faza === 'start' && W.rozpocznij(r, Date.now())) { DZWIEK.pik(1200, .4, .2, 'square'); a.zmiana(); return; }
      if (r.faza === 'gra') {
        akum += dt; let rozeslij = false;
        while (akum >= W.KROK && r.faza === 'gra') {
          akum -= W.KROK; pomiar.kroki++;
          const ster = {}, uz = {};
          for (const id of r.gracze) {
            if (jestBot(S, id)) { const b = W.bot(r, id); ster[id] = b.kier; uz[id] = b.uzyj; }
            else { const w = wejscie[id]; ster[id] = w && Date.now() - w.czas < 2500 && a.zywy(id) ? w.kier : 0; if (kolejkaUzyj[id]) { uz[id] = true; delete kolejkaUzyj[id]; } }
          }
          const zd = W.krok(r, W.KROK, ster, uz);
          if (zd.trafienia.length) pik(zd.trafienia.some(t => !t.tarcza) ? 150 : 500, .25, .2, 'sawtooth');
          if (zd.przedmioty.length) pik(880, .12, .12);
          if (zd.uzycia.length) pik(zd.uzycia[0].typ === 'turbo' ? 300 : 660, .2, .15, 'square');
          if (zd.mety.length) { rozeslij = true; DZWIEK.dobrze(); }
          if (zd.koniecWyscigu) { koniecWyscigu(S, a); a.zmiana(); return; }
        }
        if (rozeslij) a.rozeslij();
        if (teraz - zapis > 3000) { zapis = teraz; a.zapisz(); }
      }
      if (teraz - pasekT > 250) { pasekT = teraz; odswiezPasek(S, a, pasek); }
      rysuj(S, canvas, ctx);
    };
    raf = requestAnimationFrame(klatka);
  }

  function rysuj(S, canvas, ctx) {
    const r = S.runda, dpr = Math.min(2, devicePixelRatio || 1), ram = canvas.parentNode, aw = ram.clientWidth, ah = ram.clientHeight;
    if (!aw || !ah) return;
    // Plansza 10:7 wpisana w wolne miejsce, bez polegania na procentach wysokości w siatce.
    const pw = Math.floor(Math.min(aw, ah * 10 / 7)), ph = Math.floor(pw * 0.7);
    if (canvas.style.width !== pw + 'px') { canvas.style.width = pw + 'px'; canvas.style.height = ph + 'px'; }
    const szer = pw, wys = ph;
    if (canvas.width !== Math.round(szer * dpr)) { canvas.width = Math.round(szer * dpr); canvas.height = Math.round(wys * dpr); }
    const skala = Math.min(szer / W.SZER, wys / W.WYS) * dpr;
    ctx.setTransform(skala, 0, 0, skala, (szer * dpr - W.SZER * skala) / 2, (wys * dpr - W.WYS * skala) / 2);
    ctx.drawImage(tor(r.trasaNr), 0, 0, W.SZER, W.WYS);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // Skrzynki z przedmiotami.
    for (const s of r.skrzynki) {
      if (s.wraca > r.czas) continue;
      ctx.fillStyle = '#ffc700'; ctx.fillRect(s.x - 14, s.y - 14, 28, 28); ctx.lineWidth = 4; ctx.strokeStyle = '#17130f'; ctx.strokeRect(s.x - 14, s.y - 14, 28, 28);
      ctx.fillStyle = '#17130f'; ctx.font = '700 22px Onest, sans-serif'; ctx.fillText('?', s.x, s.y + 1);
    }
    for (const p of r.plamy) {
      ctx.fillStyle = '#17130f'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 20, 14, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fffdf5'; ctx.beginPath(); ctx.ellipse(p.x - 6, p.y - 4, 5, 3, 0.4, 0, Math.PI * 2); ctx.fill();
    }
    for (const p of r.pociski) {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.kat);
      ctx.fillStyle = '#ff2e88'; ctx.strokeStyle = '#17130f'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, 9); ctx.lineTo(-4, 0); ctx.lineTo(-8, -9); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    // Karty od tyłu, żeby prowadzący był na wierzchu.
    const kol = W.kolejnosc(r);
    for (const id of [...kol].reverse()) {
      const k = r.karty[id], g = S.gracze[id], kolor = kolorPostaci(postacGracza(g || 0));
      ctx.save(); ctx.globalAlpha = k.meta ? 0.55 : 1;
      ctx.translate(k.x, k.y); ctx.scale(1.25, 1.25); ctx.fillStyle = 'rgba(23,19,15,.25)'; ctx.beginPath(); ctx.ellipse(2, 5, 17, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.rotate(k.kat + k.wir);
      ctx.fillStyle = '#17130f'; for (const [wx, wy] of [[-10, -11], [8, -11], [-10, 8], [8, 8]]) ctx.fillRect(wx - 4, wy, 10, 4);
      if (r.czas < k.turboDo) { ctx.fillStyle = '#ffc700'; ctx.beginPath(); ctx.moveTo(-14, -5); ctx.lineTo(-34 - Math.random() * 8, 0); ctx.lineTo(-14, 5); ctx.fill(); }
      ctx.fillStyle = kolor; ctx.strokeStyle = '#17130f'; ctx.lineWidth = 4; ctx.fillRect(-15, -9, 30, 18); ctx.strokeRect(-15, -9, 30, 18);
      ctx.fillStyle = '#17130f'; ctx.fillRect(9, -6, 4, 12);
      ctx.restore();
      const img = sprite(S, id);
      ctx.save(); ctx.globalAlpha = k.meta ? 0.55 : 1; ctx.translate(k.x, k.y - 12); ctx.rotate(k.wir * 0.6);
      if (img) ctx.drawImage(img, -16, -21, 32, 41); else { ctx.fillStyle = kolor; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill(); }
      ctx.restore();
      if (r.czas < k.tarczaDo) { ctx.strokeStyle = '#3f8cff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(k.x, k.y - 4, 24, 0, Math.PI * 2); ctx.stroke(); }
      const imie = g?.imie || '?', ly = k.y - 40;
      ctx.font = '400 21px Dela, Onest, sans-serif'; ctx.lineWidth = 6; ctx.strokeStyle = '#fffdf5'; ctx.strokeText(imie, k.x, ly);
      ctx.fillStyle = '#17130f'; ctx.fillText(imie, k.x, ly);
      if (k.przedmiot) { const P = W.PRZEDMIOTY[k.przedmiot]; ctx.font = '700 18px Onest, sans-serif'; const t = P.znak + ' ' + P.nazwa, w = ctx.measureText(t).width + 12;
        ctx.fillStyle = '#ffc700'; ctx.fillRect(k.x - w / 2, ly - 34, w, 22); ctx.strokeStyle = '#17130f'; ctx.lineWidth = 3; ctx.strokeRect(k.x - w / 2, ly - 34, w, 22); ctx.fillStyle = '#17130f'; ctx.fillText(t, k.x, ly - 22); }
      if (k.wstecz > 1.2 && !k.meta) { ctx.font = '400 26px Dela, Onest, sans-serif'; ctx.lineWidth = 6; ctx.strokeStyle = '#fffdf5'; ctx.strokeText('Zawróć!', k.x, k.y + 38); ctx.fillStyle = '#e8352b'; ctx.fillText('Zawróć!', k.x, k.y + 38); }
    }
    ctx.lineWidth = 8; ctx.strokeStyle = '#17130f'; ctx.strokeRect(4, 4, W.SZER - 8, W.WYS - 8);
    if (r.faza === 'start') {
      const zostalo = Math.max(1, Math.ceil((r.start - Date.now()) / 1000));
      ctx.fillStyle = 'rgba(23,19,15,.4)'; ctx.fillRect(0, 0, W.SZER, W.WYS);
      ctx.fillStyle = '#ffc700'; ctx.font = '400 240px Dela, Onest, sans-serif'; ctx.fillText(String(Math.min(3, zostalo)), W.SZER / 2, W.WYS / 2 - 20);
      ctx.fillStyle = '#fffdf5'; ctx.font = '700 34px Onest, sans-serif'; ctx.fillText('Znajdź swój gokart. Trzymaj lewo lub prawo.', W.SZER / 2, W.WYS - 48);
    } else if (r.faza === 'gra' && r.czas < 1) {
      ctx.fillStyle = '#ffc700'; ctx.font = '400 160px Dela, Onest, sans-serif'; ctx.lineWidth = 12; ctx.strokeStyle = '#17130f';
      ctx.strokeText('START!', W.SZER / 2, W.WYS / 2); ctx.fillText('START!', W.SZER / 2, W.WYS / 2);
    }
  }

  // Pasek miejsc: kolejność na żywo, okrążenie i przedmiot (tekst, nie sam kolor).
  function odswiezPasek(S, a, pasek) {
    const r = S.runda; if (!pasek?.isConnected) return;
    pasek.replaceChildren(...W.kolejnosc(r).map((id, i) => { const k = r.karty[id], P = k.przedmiot && W.PRZEDMIOTY[k.przedmiot];
      return el('li', { class: 'gk-chip' }, el('b', {}, (i + 1) + '.'), stworek(S.gracze[id] || 0), el('span', { class: 'im' }, a.im(id)),
        el('small', {}, k.meta ? 'meta! ' + czasTekst(k.meta.czas) : 'okr. ' + W.okrazenie(r, id) + '/' + r.okr), P ? el('em', {}, P.znak + ' ' + P.nazwa) : null); }));
  }

  window.__gokartyRunda = () => A && window.__S_GK ? window.__S_GK.runda : null; // podgląd do testów w przeglądarce
  GRY.gokarty = {
    nazwa: 'Gokarty', opis: 'Wyścig stworków po torze. Zbieraj skrzynki i rzucaj konfetti!', min: W.MIN_GRACZY,
    jak: ['Telefon to kierownica: trzymaj lewo albo prawo, gaz wciska się sam.',
      'Najeżdżaj na żółte skrzynki z „?”. Dostajesz turbo, plamę, konfetti albo tarczę.',
      'Przycisk UŻYJ odpala przedmiot. Konfetti leci w rywala przed Tobą, plama zostaje za Tobą.',
      'Pierwszy na mecie dostaje 10 punktów, kolejni mniej. Poza torem jedziesz wolniej.'],
    rycina: () => [stworek(3), stworek(1), stworek(6)],
    nowy: () => ({ nr: 0, runda: null, ile: 1, okr: 3, trasa: -1 }),
    ustawienia: (S, a) => (A = a, [
      a.wybor(S, 'ile', 'Liczba wyścigów', [[1, '1'], [3, '3'], [5, '5']]),
      a.wybor(S, 'okr', 'Okrążenia', [[2, '2'], [3, '3'], [5, '5'], [8, '8']]),
      a.wybor(S, 'trasa', 'Tor', [[-1, 'Losowy'], [0, 'Owal'], [1, 'Trójlistna'], [2, 'Fasolka']]),
      el('p', { class: 'mini' }, '3–8 graczy. Reszta czeka na następną grę.'),
    ]),
    start(S, ids, a) {
      A = a || A;
      const polaczeni = ids.filter(id => a.zywy(id));
      const sklad = (polaczeni.length >= W.MIN_GRACZY ? polaczeni : ids).slice(0, W.MAX_GRACZY);
      S.nr++;
      S.runda = W.nowa(sklad, { ile: S.ile, okr: S.okr, trasa: S.trasa, boty: sklad.filter(id => jestBot(S, id)) },
        Date.now(), Math.floor(Math.random() * 2 ** 31));
      for (const id of sklad) { delete wejscie[id]; delete kolejkaUzyj[id]; }
      DZWIEK.muzyka(true);
    },
    odbierz(S, id, m, a) {
      A = a || A; const r = S.runda;
      if (!r.gracze.includes(id) || m.kol !== r.kol) return false;
      if (m.typ === 'ster') { wejscie[id] = { kier: [-1, 0, 1].includes(m.kier) ? m.kier : 0, czas: Date.now() }; if (window.__GOKARTY_POMIAR) window.__GOKARTY_POMIAR.ster++; }
      else if (m.typ === 'uzyj' && r.faza === 'gra') kolejkaUzyj[id] = true;
      return false;
    },
    tik(S, a) {
      A = a || A; const r = S.runda; if (!r) return false;
      if (r.faza === 'start') return W.rozpocznij(r, Date.now());
      if (r.faza === 'wynik') {
        if (!r.wynikOd) { r.wynikOd = Date.now(); return false; }
        if (Date.now() - r.wynikOd > 12000) return dalej(S, a);
      }
      return false;
    },
    status(S, id) {
      const r = S.runda;
      if (!r.gracze.includes(id)) return 'od następnej gry';
      if (r.faza === 'koniec' || r.faza === 'wynik') return r.pkt[id] + ' pkt';
      return r.karty[id].meta ? 'na mecie' : 'jedzie';
    },
    naglowek: S => S.runda.faza === 'koniec' ? null
      : el('span', { class: 'bilans' }, 'Wyścig ', el('b', {}, S.runda.kol + 1), ' z ', el('b', {}, S.runda.ile), ' · ', W.TRASY[S.runda.trasaNr].nazwa),
    widok(S, id) {
      const r = S.runda; if (!r) return { faza: 'lobby', nr: S.nr };
      if (!r.gracze.includes(id)) return { faza: 'czekaj', nr: S.nr };
      const b = { nr: S.nr, kol: r.kol, pkt: r.pkt[id], tor: W.TRASY[r.trasaNr].nazwa };
      if (r.faza === 'start') return { ...b, faza: 'start' };
      if (r.faza === 'gra') {
        const k = r.karty[id];
        return k.meta ? { ...b, faza: 'meta', miejsce: k.meta.miejsce, czas: k.meta.czas } : { ...b, faza: 'gra' };
      }
      if (r.faza === 'wynik') return { ...b, faza: 'wynik', miejsce: W.miejsceWyscigu(r, id), pktWyscigu: r.pktWyscigu[id], dojechal: !!r.karty[id].meta };
      return { ...b, faza: 'koniec', miejsce: W.miejsca(r)[id], wygral: W.zwyciezcy(r).includes(id) };
    },
    ekran(S, a) {
      A = a; window.__S_GK = S; const r = S.runda;
      if (r.faza === 'koniec') {
        generacja++; cancelAnimationFrame(raf); DZWIEK.muzyka(false);
        const rank = W.ranking(r), m = W.miejsca(r), zw = W.zwyciezcy(r);
        return [el('div', { class: 'glowa' }, el('h1', {}, zw.length > 1 ? 'Remis na podium!' : `Mistrz gokartów: ${a.im(zw[0])}!`)),
          el('ol', { class: 'ranking maly' }, rank.map(id => el('li', {}, el('b', {}, `${m[id]}. ${a.im(id)}`), el('span', {}, r.pkt[id] + ' pkt'),
            el('small', {}, r.historia.filter(h => h.zwyciezca === id).length + ' wygranych wyścigów')))),
          el('div', { class: 'dol' }, a.duzy('Jeszcze raz', a.start), a.link('Ustawienia', () => { S.runda = null; a.zmiana(); }))];
      }
      if (r.faza === 'wynik') {
        generacja++; cancelAnimationFrame(raf); DZWIEK.muzyka(false);
        const h = r.historia.at(-1);
        return [el('div', { class: 'glowa' }, el('h1', {}, `Wygrywa ${a.im(h.zwyciezca)}!`)),
          el('ol', { class: 'ranking maly' }, r.kolejnosc.map((id, i) => el('li', {}, el('b', {}, `${i + 1}. ${a.im(id)}`),
            el('span', {}, '+' + r.pktWyscigu[id] + ' pkt'), el('small', {}, (r.karty[id].meta ? czasTekst(r.karty[id].meta.czas) : 'nie dojechał') + ' · razem ' + r.pkt[id] + ' pkt')))),
          el('div', { class: 'dol' }, a.duzy(r.kol + 1 >= r.ile ? 'Podium' : 'Następny wyścig', () => { if (dalej(S, a)) a.zmiana(); }))];
      }
      const canvas = el('canvas', { class: 'gk-plansza', 'aria-label': 'Tor gokartów' });
      const pasek = el('ul', { class: 'gk-pasek' });
      const dol = el('div', { class: 'dol' }, el('p', { class: 'lead' }, r.faza === 'start' ? 'Znajdźcie swoje gokarty po ksywce.' : 'Trzymaj lewo albo prawo. UŻYJ odpala przedmiot.'),
        a.link('Zakończ wyścig', () => { if (W.przerwij(r)) { koniecWyscigu(S, a); a.zmiana(); } }));
      DZWIEK.muzyka(true);
      requestAnimationFrame(() => { if (canvas.isConnected) petla(S, a, canvas, pasek); });
      return [pasek, el('div', { class: 'gk-ramka' }, canvas), dol];
    },
    telefon(v, a) {
      const gen = ++telGen;
      const ster = (aktywne) => {
        const trzymane = { '-1': new Set(), '1': new Set() };
        let wyslane = null, odswiez = null;
        const wyslij = () => {
          const kier = (trzymane['1'].size > 0) - (trzymane['-1'].size > 0);
          if (kier === wyslane && !odswiez) return;
          wyslane = kier; a.wyslij({ typ: 'ster', gra: v.gra, nr: v.nr, kol: v.kol, kier });
        };
        const przycisk = (kier, znak, napis) => {
          const b = el('button', { class: 'gk-przycisk', type: 'button', 'aria-label': napis }, el('span', { class: 'gk-strzalka' }, znak), el('small', {}, napis));
          if (!aktywne) { b.disabled = true; return b; }
          const pusc = e => {
            trzymane[kier].delete(e.pointerId); b.classList.toggle('wcisniety', trzymane[kier].size > 0); wyslij();
            if (!trzymane['-1'].size && !trzymane['1'].size && odswiez) { clearInterval(odswiez); odswiez = null; }
          };
          b.addEventListener('pointerdown', e => {
            e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {}
            trzymane[kier].add(e.pointerId); b.classList.add('wcisniety'); wyslij();
            if (!odswiez) odswiez = setInterval(() => { if (!b.isConnected || gen !== telGen) { clearInterval(odswiez); odswiez = null; return; } wyslane = null; wyslij(); }, 1000);
          });
          b.addEventListener('pointerup', pusc); b.addEventListener('pointercancel', pusc);
          b.addEventListener('contextmenu', e => e.preventDefault());
          return b;
        };
        const uzyj = el('button', { class: 'gk-uzyj', type: 'button', disabled: !aktywne }, 'UŻYJ PRZEDMIOTU');
        if (aktywne) {
          uzyj.addEventListener('pointerdown', e => { e.preventDefault(); uzyj.classList.add('wcisniety'); navigator.vibrate?.(25); a.wyslij({ typ: 'uzyj', gra: v.gra, nr: v.nr, kol: v.kol }); });
          const zdejmij = () => uzyj.classList.remove('wcisniety'); uzyj.addEventListener('pointerup', zdejmij); uzyj.addEventListener('pointercancel', zdejmij);
          uzyj.addEventListener('click', e => { if (e.detail === 0) a.wyslij({ typ: 'uzyj', gra: v.gra, nr: v.nr, kol: v.kol }); }); // klawiatura
        }
        return el('div', { class: 'gk-ster' }, uzyj, el('div', { class: 'gk-kierownica' }, przycisk(-1, '◀', 'lewo'), przycisk(1, '▶', 'prawo')));
      };
      const naglowek = el('p', { class: 'weze-twoj' }, `${v.tor} · ${v.pkt} pkt`);
      if (v.faza === 'start') return [naglowek, el('h1', {}, 'Gotowy?'), el('p', {}, 'Znajdź swój gokart na telewizorze. Za chwilę start!'), ster(false)];
      if (v.faza === 'gra') return [naglowek, ster(true), el('p', { class: 'mini' }, 'Trzymaj lewo lub prawo, żeby skręcać. Poza torem jedziesz wolniej.')];
      if (v.faza === 'meta') return [naglowek, el('h1', {}, v.miejsce === 1 ? 'Jesteś pierwszy!' : `Meta! Miejsce ${v.miejsce}`),
        el('p', { class: 'wygr' }, 'Czas: ' + czasTekst(v.czas)), el('p', {}, 'Czekamy na resztę. Kibicuj na telewizorze.')];
      if (v.faza === 'wynik') return [naglowek, el('h1', {}, v.miejsce === 1 ? 'Wygrywasz wyścig!' : `Miejsce ${v.miejsce}`),
        el('p', { class: 'wygr' }, `+${v.pktWyscigu} pkt`), el('p', {}, v.dojechal ? `Razem: ${v.pkt} pkt.` : `Nie dojechałeś do mety. Razem: ${v.pkt} pkt.`)];
      return [naglowek, el('h1', {}, v.wygral ? 'Jesteś mistrzem!' : 'Koniec gry'),
        el('p', { class: 'wygr' }, `Miejsce ${v.miejsce}, ${v.pkt} pkt`), a.nastepna()];
    },
    bot() { return null; }, // boty jeżdżą w pętli symulacji na hoście
  };
})();
