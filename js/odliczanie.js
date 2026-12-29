// Sylwestrowe odliczanie. Host jest źródłem prawdy: telefony dostają „ile zostało” i liczą same.
// Część czysta (czas, fazy) jest testowana w tests/odliczanie.test.js.
const ODL = (() => {
  const OKNO = 60000;
  const nastepnaPolnoc = t => { const d = new Date(t); d.setHours(24, 0, 0, 0); return d.getTime(); };
  const nowe = (tryb, t, stare) => ({ tryb, cel: tryb === 'test' ? t + 30000 : nastepnaPolnoc(t), korekta: 0, dzwiek: !!stare?.dzwiek });
  const koniec = o => o.cel + o.korekta * 1000;
  const ms = (o, t) => koniec(o) - t;
  const faza = m => m > 60000 ? 'licz' : m > 10000 ? 'min' : m > 0 ? 'fin' : m > -OKNO ? 'polnoc' : 'po';
  const cyfra = m => Math.max(0, Math.ceil(m / 1000));
  const dwa = n => String(n).padStart(2, '0');
  const format = m => { const s = cyfra(m), g = Math.floor(s / 3600), min = Math.floor(s % 3600 / 60); return g ? `${g}:${dwa(min)}:${dwa(s % 60)}` : `${min}:${dwa(s % 60)}`; };
  // Rok, który ma się pokazać o północy (przy próbie: najbliższy nowy rok).
  const rok = cel => { const d = new Date(cel); return d.getMonth() === 0 && d.getDate() === 1 ? d.getFullYear() : d.getFullYear() + 1; };
  const prawdziwy = cel => { const d = new Date(cel); return d.getMonth() === 0 && d.getDate() === 1; };
  // Ogranicznik fajerwerków od jednego gracza.
  const wolno = (ostatni, t, przerwa = 350) => t - (ostatni || 0) >= przerwa;
  const widok = (o, t) => ({ faza: 'odl', tryb: o.tryb, rok: rok(koniec(o)), nowy: prawdziwy(koniec(o)), zostalo: ms(o, t) / 1000 });
  // Co dzieje się o północy, w ms od północy: salwa, rok, potem ksywki co 3,2 s.
  const scenariusz = (ile, ksywki = 0) => { const z = [{ t: 0, co: 'salwa' }, { t: 1200, co: 'rok' }]; for (let i = 0; i < ksywki; i++) z.push({ t: 6800 + i * 3200, co: 'ksywka', i }); for (let t = 2500; t < OKNO; t += 2200) z.push({ t, co: 'salwa' }); return z.sort((a, b) => a.t - b.t); };
  const czysta = { OKNO, nastepnaPolnoc, nowe, koniec, ms, faza, cyfra, format, rok, prawdziwy, wolno, widok, scenariusz };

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
  let ctxAudio = null;
  function pik(f = 880, dl = .09, glosnosc = .15, typ = 'sine') { try { if (!ctxAudio) return; const o = ctxAudio.createOscillator(), g = ctxAudio.createGain(); o.type = typ; o.frequency.value = f; g.gain.value = glosnosc; g.gain.exponentialRampToValueAtTime(.001, ctxAudio.currentTime + dl); o.connect(g).connect(ctxAudio.destination); o.start(); o.stop(ctxAudio.currentTime + dl); } catch {} }
  function pyk() { try { if (!ctxAudio) return; const n = ctxAudio.sampleRate * .25, b = ctxAudio.createBuffer(1, n, ctxAudio.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2; const s = ctxAudio.createBufferSource(), g = ctxAudio.createGain(); g.gain.value = .25; s.buffer = b; s.connect(g).connect(ctxAudio.destination); s.start(); } catch {} }
  const wlaczDzwiek = () => { try { ctxAudio ||= new (window.AudioContext || window.webkitAudioContext)(); ctxAudio.resume?.(); } catch { ctxAudio = null; } };

  // Duży ekran. Zwraca { dom, stop, fw } (fw: gracz dotknął telefonu po północy).
  function ekran(stan, api, opcje) {
    const o = stan.odl, ruch = !zmniejszony(), cv = el('canvas', { class: 'odl-fw', 'aria-hidden': 'true' }), g = cv.getContext('2d'), cv2 = el('canvas', { class: 'odl-fw', 'aria-hidden': 'true' }), g2 = cv2.getContext('2d');
    let W = 0, H = 0; const rozmiar = () => { W = cv.width = cv2.width = innerWidth; H = cv.height = cv2.height = innerHeight; }; rozmiar(); addEventListener('resize', rozmiar);
    const nad = el('p', { class: 'odl-nad' }), czas = el('div', { class: 'odl-czas', id: 'odl-czas', 'aria-live': 'off' }), pod = el('p', { class: 'odl-pod' });
    const nowyRok = el('div', { class: 'odl-nowy' }, el('p', { class: 'odl-nr' }), el('ul', { class: 'odl-imiona' }));
    const nag = el('div', { class: 'odl-nagrody', hidden: true });
    const przyc = (t, f, kl = '') => el('button', { class: 'odl-b ' + kl, type: 'button', onclick: f }, t);
    const korekta = el('span', { class: 'odl-kor' }), bDzwiek = przyc('', () => { o.dzwiek = !o.dzwiek; if (o.dzwiek) wlaczDzwiek(); api.zapisz(); napisy(); });
    const zmien = d => { o.korekta += d; api.zapisz(); api.rozeslij(); napisy(); };
    const nagrodyPokaz = z => { const n = opcje.nagrody(); if (z && n) nag.replaceChildren(n); nag.hidden = !z || !n; };
    const ster = el('nav', { class: 'odl-ster', 'aria-label': 'Sterowanie odliczaniem' }, przyc('−1 s', () => zmien(-1)), przyc('+1 s', () => zmien(1)), korekta,
      przyc('Test 30 s', () => { stan.odl = nowe('test', Date.now(), o); api.zmiana(); }), przyc('Do północy', () => { stan.odl = nowe('polnoc', Date.now(), o); api.zmiana(); }),
      przyc('Nagrody', () => nagrodyPokaz(nag.hidden)), bDzwiek, przyc('Zakończ odliczanie', () => opcje.wyjdz()));
    function napisy() {
      nad.textContent = o.tryb === 'test' ? 'Odliczanie próbne' : 'Odliczanie do północy';
      korekta.textContent = o.korekta ? `korekta ${o.korekta > 0 ? '+' : ''}${o.korekta} s` : '';
      bDzwiek.textContent = 'Dźwięk: ' + (o.dzwiek ? 'wł.' : 'wył.'); bDzwiek.setAttribute('aria-pressed', String(!!o.dzwiek));
      nowyRok.querySelector('.odl-nr').textContent = prawdziwy(koniec(o)) ? 'Szczęśliwego Nowego Roku!' : 'Północ! (próba)';
    }
    napisy();
    const dom = el('div', { class: 'odl', 'data-f': 'licz' }, cv, cv2, el('div', { class: 'odl-srodek' }, nad, czas, pod), nowyRok, nag, ster);

    // iskry, rakiety i napisy z iskier
    const iskry = [], rakiety = [], ksztalty = [], napisyFw = []; let stop = false, raf = 0, ost = 0, faza0 = '', cyfra0 = -1, nr = 0;
    const KOL = ['#ffc700', '#ff5b45', '#3f8cff', '#19b36b', '#ff9ccf', '#fffdf5', '#9b6bff', '#ff9a1f', '#7fe0ea'];
    const losowy = () => KOL[Math.floor(Math.random() * KOL.length)];
    const wybuch = (x, y, kol, n = ruch ? 70 : 16) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (.05 + Math.random() * .22) * (H / 800); iskry.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, dl: 900 + Math.random() * 700, kol }); } if (o.dzwiek) pyk(); };
    const rakieta = (x, y, kol, napis) => { if (rakiety.length > 30) return; rakiety.push({ x, y0: H + 10, y, kol, napis, t: 0, dl: ruch ? 650 : 1 }); };
    const salwa = () => { for (let i = 0; i < (ruch ? 6 : 2); i++) setTimeout(() => !stop && rakieta(W * (.1 + Math.random() * .8), H * (.12 + Math.random() * .4), losowy()), i * 140); };
    function uloz(tekst, cy, wys, kol, hold = 1000) {
      const p = probki(tekst, wys, ruch ? 700 : 260), t0 = performance.now();
      for (const [dx, dy] of p) ksztalty.push({ sx: Math.random() * W, sy: H + 20, tx: W / 2 + dx, ty: cy + dy, t0, dl: ruch ? 700 + Math.random() * 500 : 1, hold, kol: Array.isArray(kol) ? kol[Math.floor(Math.random() * kol.length)] : kol, r: Math.max(2, wys / 70) });
    }
    const ksywki = () => Object.values(stan.gracze).map(x => ({ imie: x.imie, kol: KOLORY[x.kolor] || '#fff' }));
    let kolejka = [], start0 = 0;
    function krok(teraz) {
      if (stop) return; raf = requestAnimationFrame(krok); const dt = Math.min(50, teraz - (ost || teraz)); ost = teraz;
      const t = Date.now(), m = ms(o, t), f = faza(m);
      if (f !== faza0) {
        faza0 = f; dom.dataset.f = f; document.body.dataset.fz = f === 'min' || f === 'fin' ? 'min' : f === 'licz' ? '' : 'noc';
        if (f === 'polnoc') { nowyRok.querySelector('.odl-imiona').replaceChildren(...ksywki().map((k, i) => el('li', { style: `--k:${k.kol}` }, el('b', { class: 'im' }, k.imie)))); const el_ = -m; kolejka = scenariusz(el_, ksywki().length).filter(z => z.t > el_ - 2000); start0 = t - 0; if (o.dzwiek) { pik(523, .5, .2); pik(784, .8, .2); } }
        if (f === 'po') nad.textContent = 'Do siego roku!';
      }
      if (f === 'licz') { czas.textContent = format(m); pod.textContent = ''; }
      if (f === 'min') { const c = cyfra(m); czas.textContent = c; cyfra0 = -1; pod.textContent = ''; }
      if (f === 'fin') {
        const c = cyfra(m); czas.textContent = c;
        if (c !== cyfra0) { cyfra0 = c; if (c > 0) { uloz(String(c), H / 2, H * .55, losowy(), 800); if (o.dzwiek) pik(c <= 3 ? 1200 : 880, .12); } }
      }
      if (f === 'polnoc') {
        const el_ = t - (koniec(o)); while (kolejka.length && kolejka[0].t <= el_) {
          const z = kolejka.shift();
          if (z.co === 'salwa') salwa();
          else if (z.co === 'rok') { uloz(String(rok(koniec(o))), H * .42, H * .42, ['#ffc700', '#fffdf5'], 4200); salwa(); }
          else if (z.co === 'ksywka') { const k = ksywki()[z.i]; if (k) uloz(k.imie, H * .45, Math.min(H * .22, W / (k.imie.length * .8 + 1)), k.kol, 2000); }
        }
        czas.textContent = 'Nowy Rok';
      }
      // rysowanie
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = ruch ? 'rgba(0,0,0,.28)' : 'rgba(0,0,0,1)'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
      for (let i = rakiety.length - 1; i >= 0; i--) { const r = rakiety[i]; r.t += dt; const p = Math.min(1, r.t / r.dl), y = r.y0 + (r.y - r.y0) * (1 - (1 - p) ** 2); g.fillStyle = r.kol; g.fillRect(r.x - 2, y - 2, 4, 10); if (p >= 1) { wybuch(r.x, r.y, r.kol); if (r.napis) napisyFw.push({ x: r.x, y: r.y - 30, t: 0, napis: r.napis, kol: r.kol }); rakiety.splice(i, 1); } }
      for (let i = iskry.length - 1; i >= 0; i--) { const s = iskry[i]; s.t += dt; if (s.t > s.dl) { iskry.splice(i, 1); continue; } s.x += s.vx * dt; s.y += s.vy * dt; s.vy += .0002 * dt * (H / 800); g.globalAlpha = 1 - s.t / s.dl; g.fillStyle = s.kol; g.fillRect(s.x - 2, s.y - 2, 4, 4); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g2.clearRect(0, 0, W, H); const now = performance.now();
      for (let i = ksztalty.length - 1; i >= 0; i--) { const k = ksztalty[i], e = now - k.t0, p = Math.min(1, e / k.dl), q = 1 - (1 - p) ** 3; if (e > k.dl + k.hold + 500) { ksztalty.splice(i, 1); continue; } const a = e < k.dl + k.hold ? 1 : 1 - (e - k.dl - k.hold) / 500; const tw = ruch && p >= 1 ? .75 + Math.random() * .25 : 1; g2.globalAlpha = a * tw; g2.fillStyle = k.kol; g2.fillRect(k.sx + (k.tx - k.sx) * q - k.r, k.sy + (k.ty - k.sy) * q - k.r, 2 * k.r, 2 * k.r); }
      g2.globalAlpha = 1; g2.font = `400 ${Math.round(H / 26)}px Dela, Onest, sans-serif`; g2.textAlign = 'center'; g2.lineWidth = 6; g2.strokeStyle = '#17130f';
      for (let i = napisyFw.length - 1; i >= 0; i--) { const n = napisyFw[i]; n.t += dt; if (n.t > 2600) { napisyFw.splice(i, 1); continue; } g2.globalAlpha = Math.min(1, (2600 - n.t) / 600); g2.strokeText(n.napis, n.x, n.y - n.t * .01); g2.fillStyle = n.kol; g2.fillText(n.napis, n.x, n.y - n.t * .01); }
      g2.globalAlpha = 1;
      // nagrody pokazują się same na 2,5 minuty przed północą
      if (f === 'min' || (f === 'licz' && m <= 150000)) { if (m <= 150000 && !o.nagPokazane && opcje.nagrody()) { o.nagPokazane = true; nagrodyPokaz(true); } if (f === 'min' && !nag.hidden) nagrodyPokaz(false); }
    }
    document.fonts?.load('400 100px Dela').finally(() => { if (!stop) raf = requestAnimationFrame(krok); });
    const odpal = () => { if (o.dzwiek) wlaczDzwiek(); };
    setTimeout(() => { nieGas(); odpal(); }, 0);
    const zapis = setInterval(() => api.zapisz(), 30000);
    return { dom,
      stop() { stop = true; cancelAnimationFrame(raf); clearInterval(zapis); removeEventListener('resize', rozmiar); delete document.body.dataset.fz; },
      fw(id, m) {
        const gr = stan.gracze[id]; if (!gr || faza(ms(o, Date.now())) !== 'polnoc') return;
        const x = Number(m.x), y = Number(m.y); if (!isFinite(x) || !isFinite(y)) return;
        rakieta(W * (.06 + .88 * Math.max(0, Math.min(100, x)) / 100), H * (.12 + .42 * Math.max(0, Math.min(100, y)) / 100), KOLORY[gr.kolor] || '#fff', gr.imie);
      } };
  }

  // Telefon: licznik z wibracją w ostatnich 10 s, a po północy panel do wystrzeliwania fajerwerków.
  function telefon(v, a) {
    const czas = el('div', { class: 'odlt-czas', id: 'odl-czas' }), nad = el('p', { class: 'odlt-nad' }, v.tryb === 'test' ? 'Odliczanie próbne' : 'Odliczanie do północy');
    const info = el('p', { class: 'odlt-info' }, 'Ekran zostaje włączony. W ostatnich 10 sekundach telefon zawibruje.');
    const pad = el('button', { type: 'button', class: 'odlt-pad', 'aria-label': 'Dotknij, żeby wystrzelić fajerwerk' }, el('b', {}, 'BUM!'), el('span', {}, 'Dotknij, żeby wystrzelić fajerwerk'), el('small', { id: 'odl-ile' }));
    let ost = 0; const strzal = e => { e.preventDefault(); const t = Date.now(); if (!wolno(ost, t, 450)) return; ost = t; const r = pad.getBoundingClientRect(); a.wyslij({ typ: 'fw', x: Math.round((e.clientX - r.left) / r.width * 100), y: Math.round((e.clientY - r.top) / r.height * 100) }); try { navigator.vibrate?.(25); } catch {} pad.classList.add('bum'); setTimeout(() => pad.classList.remove('bum'), 200); };
    pad.addEventListener('pointerdown', strzal);
    const w = el('div', { class: 'odlt', 'data-f': 'licz' }, nad, czas, info, pad), P = { f: '', c: -1 };
    nieGas();
    const t = setInterval(() => {
      if (!document.body.contains(w)) { clearInterval(t); delete document.body.dataset.fz; return; }
      const m = a.koniecCzasu - Date.now(), f = faza(m);
      if (f !== P.f) { P.f = f; w.dataset.f = f; document.body.dataset.fz = f === 'min' || f === 'fin' ? 'min' : f === 'licz' ? '' : 'noc'; nad.textContent = f === 'polnoc' ? (v.nowy ? 'NOWY ROK ' + v.rok : 'Północ!') : f === 'po' ? 'Do siego roku!' : nad.textContent; if (f === 'po') info.textContent = 'Dziękujemy, to koniec fajerwerków.'; if (f === 'polnoc') info.textContent = ''; }
      if (f === 'licz') czas.textContent = format(m); else if (f === 'min' || f === 'fin') { const c = cyfra(m); czas.textContent = c; if (f === 'fin' && c !== P.c && c > 0) { try { navigator.vibrate?.(120); } catch {} } P.c = c; }
      else if (f === 'polnoc') { czas.textContent = ''; const il = document.getElementById('odl-ile'); if (il) il.textContent = 'jeszcze ' + Math.max(0, Math.ceil((m + OKNO) / 1000)) + ' s'; }
      else czas.textContent = '';
    }, 100);
    return [w];
  }
  return { ...czysta, ekran, telefon };
})();
if (typeof module !== 'undefined') module.exports = ODL;
