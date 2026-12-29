// Zepchnij: okrągła arena na telewizorze, telefony są drążkami pod kciuk.
// Symulację trzyma duży ekran (host): pętla requestAnimationFrame krok po kroku woła logikę,
// telefony wysyłają tylko kierunek drążka i szarżę, a widoki wracają przy zdarzeniach rundy.
(() => {
  const Z = ZEPCHNIJ;
  let A = null;
  // Stan modułu hosta: pętla symulacji, komunikat na arenie i rozliczenie punktów wieczoru.
  const stat = { wiadomosci: 0, klatki: 0, fps: 0 };
  let generacja = 0, ostatniKrok = 0, fpsOd = 0, klatkiOd = 0;
  let komunikat = null, wynikOdMod = 0, probaDalej = 0, startOd = 0, startOdKol = -1;
  let migawkaPkt = {}, migawkaKol = -1;
  // Stan modułu telefonu: przerysowanie widoku zeruje wychylony drążek poprzedniego widoku.
  let telGen = 0, telDrazek = null, telWibracja = '';

  const kropki = (n, cel = Z.CEL) => { const k = Math.max(0, Math.min(cel, n || 0)); return '●'.repeat(k) + '○'.repeat(cel - k); };
  const celRundy = r => r?.cel || Z.CEL;
  const imie = (S, id) => S.gracze[id]?.imie || '?';
  const kolor = (S, id) => ((S.gracze[id]?.kolor ?? 0) % 10 + 10) % 10;
  const pokazStat = () => { if (typeof window !== 'undefined') window.__zepchnijStat = stat; };

  // Migawka punktów na starcie rundy: przy wyniku dopisujemy do tablicy wieczoru tylko przyrost
  // z tej rundy, niezależnie od tego, czy logika trzyma pkt narastająco, czy zeruje co rundę.
  function migawka(r) { if (migawkaKol !== r.kol) { migawkaKol = r.kol; migawkaPkt = { ...(r.pkt || {}) }; } }
  function rozlicz(a, r) {
    if (r.rozliczonaKol === r.kol) return; // dokładnie raz na rundę, też po odświeżeniu hosta
    r.rozliczonaKol = r.kol;
    for (const id of r.gracze) { const n = Math.max(0, (r.pkt?.[id] || 0) - (migawkaPkt[id] || 0)); if (n) a?.punkty(id, 'zepchnij', n); }
    migawkaPkt = { ...(r.pkt || {}) };
  }
  function odznakaKoniec(a, r) { if (r.faza === 'koniec' && r.zwyciezca && !r.odznakaZep) { r.odznakaZep = true; a?.odznaka('zepchnij', r.zwyciezca, 1); } }

  // Wynik rundy -> następna runda albo koniec gry. Zwraca true, gdy naprawdę przeszliśmy dalej.
  function przejdzDalej(S, a, teraz) {
    const r = S.runda; if (!r || r.faza !== 'wynik') return false;
    const w = Z.nastepna(r, teraz, Math.random);
    if (!w && r.faza === 'wynik') return false;
    if (Array.isArray(r.zdarzenia)) r.zdarzenia.length = 0;
    wynikOdMod = 0; ostatniKrok = teraz; startOdKol = -1; komunikat = null;
    migawkaKol = -1; migawka(r);
    odznakaKoniec(a, r);
    return true;
  }

  // Zdarzenia logiki opróżniamy po każdym kroku; wypadnięcie, start i wynik rozsyłają widoki
  // (telefony dostają nowy stan, wibrację i mogą kibicować), szarżę widać na arenie bez broadcastu.
  function obsluzZdarzenia(S, a, r, teraz) {
    let zmiana = false; const wypadli = [];
    for (const z of r.zdarzenia?.splice(0) || []) {
      if (z.typ === 'wypadl') { wypadli.push(imie(S, z.id)); zmiana = true; }
      else if (z.typ === 'start') { komunikat = { tekst: 'Zepchnij ich!', doMs: teraz + 1000 }; zmiana = true; }
      else if (z.typ === 'wynik') { wynikOdMod = teraz; rozlicz(a, r); zmiana = true; }
    }
    if (wypadli.length) komunikat = { tekst: wypadli.join(', ') + (wypadli.length > 1 ? ' wypadają!' : ' wypada!'), doMs: teraz + 2200 };
    return zmiana;
  }

  // Boty sterujemy wprost w symulacji co klatkę, bez sieci; szarża bota idzie przez logikę.
  function sterujBotami(S, r, teraz) {
    if (r.faza !== 'gra' && r.faza !== 'start') return;
    for (const id of r.gracze) {
      if (!S.gracze[id]?.dev?.startsWith('bot') || !r.postacie?.[id]?.zyje) continue;
      const ruch = Z.botRuch(r, id, teraz); if (!ruch) continue;
      if (Number.isFinite(ruch.x) && Number.isFinite(ruch.y)) Z.wejscie(r, id, ruch.x, ruch.y, teraz);
      if (ruch.szarza) Z.szarza(r, id, teraz);
    }
  }

  // Jeden krok symulacji hosta, wspólny dla pętli rAF i tik (ukryta karta): wspólny znacznik
  // ostatniego kroku pilnuje, żeby nie symulować dwa razy. Zwraca true, gdy trzeba rozesłać widoki.
  function symuluj(S, a, teraz) {
    const r = S.runda; if (!r || r.faza === 'koniec') return false;
    migawka(r);
    if (!ostatniKrok) { ostatniKrok = teraz; return false; }
    let dt = teraz - ostatniKrok; ostatniKrok = teraz;
    if (dt <= 0) return false;
    if (dt > 1000) dt = 1000; // długa przerwa nie robi spirali śmierci, nadmiar czasu przepada
    sterujBotami(S, r, teraz);
    let zmiana = false, t = teraz - dt, zostalo = dt;
    while (zostalo > 0) { // stały podkrok ok. 16,7 ms, logika dostaje dt najwyżej 50 ms
      const krokMs = Math.min(1000 / 60, zostalo); t += krokMs; zostalo -= krokMs;
      Z.krok(r, t, krokMs);
      if (obsluzZdarzenia(S, a, r, teraz)) zmiana = true;
      if (r.faza === 'koniec') break;
    }
    if (r.faza === 'wynik') { // wynik sam przechodzi dalej po ok. 4,5 s
      const od = r.wynikOd > 1e12 ? r.wynikOd : (wynikOdMod ||= teraz);
      if (teraz - od > 4500 && teraz - probaDalej > 400) { probaDalej = teraz; if (przejdzDalej(S, a, teraz)) zmiana = true; }
    }
    return zmiana;
  }

  // Pętla rysowania areny. Sama się kończy, gdy canvas zniknie z DOM albo zmieni się runda;
  // zmiana() buduje nowy canvas i nową pętlę, stara umiera na liczniku generacji.
  function petla(S, a, canvas) {
    if (typeof requestAnimationFrame !== 'function') return;
    const gen = ++generacja, r = S.runda;
    const klatka = () => {
      if (gen !== generacja || !canvas.isConnected || S.runda !== r) return;
      requestAnimationFrame(klatka);
      const teraz = Date.now();
      if (symuluj(S, a, teraz)) { a.zmiana(); return; } // zdarzenie: telefony dostają nowy widok, TV nowy canvas
      if (gen !== generacja || !canvas.isConnected) return;
      rysujArene(S, canvas, teraz);
      stat.klatki++;
      if (!fpsOd) { fpsOd = teraz; klatkiOd = stat.klatki; }
      else if (teraz - fpsOd >= 1000) { stat.fps = Math.round((stat.klatki - klatkiOd) * 1000 / (teraz - fpsOd)); fpsOd = teraz; klatkiOd = stat.klatki; }
    };
    requestAnimationFrame(klatka);
  }

  // --- rysowanie areny na canvasie, własna grafika w stylu etykiety zapałczanej ---
  const TUSZ = '#17130f', PAPIER = '#fffdf5', CZERW = '#e8352b', ZOLTY = '#ffc700';
  const sciezki = {};
  const sciezka = d => typeof Path2D === 'function' ? (sciezki[d] ||= new Path2D(d)) : null;
  const kolo = (g, x, y, r, wyp) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = wyp; g.fill(); };
  const okrag = (g, x, y, r, kolorLinii, grubosc) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = kolorLinii; g.lineWidth = grubosc; g.stroke(); };
  function napis(g, tekst, x, y, rozmiar, wyp, obwod, pismo = 'Dela') {
    g.font = `${pismo === 'Dela' ? '400' : '700'} ${rozmiar}px ${pismo},Onest,sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.strokeStyle = obwod; g.lineWidth = Math.max(3, rozmiar / 5); g.strokeText(tekst, x, y);
    g.fillStyle = wyp; g.fillText(tekst, x, y);
  }
  // Dokąd arena się skurczy: ostrzezenie może oddać promień wprost albo samo true,
  // wtedy szukamy najbliższego plateau promienia w przyszłości.
  function celKurczenia(czas, promien) {
    const o = Z.ostrzezenie(czas); if (!o) return null;
    if (typeof o === 'number' && o > 0) return o;
    if (typeof o === 'object') { const p = o.promien ?? o.r ?? o.cel; if (typeof p === 'number' && p > 0) return p; }
    for (let dt = 250; dt <= 20000; dt += 250) { const p = Z.promienAreny(czas + dt); if (p < promien - 1 && Math.abs(Z.promienAreny(czas + dt + 1000) - p) < 0.6) return p; }
    return Math.max(Z.MIN_R, Z.promienAreny(czas + 20000));
  }
  function kierunek(p) {
    const norm = (x, y) => { const d = Math.hypot(x, y); return d > 0.01 ? [x / d, y / d] : null; };
    if (Number.isFinite(p.vx) && Number.isFinite(p.vy) && Math.hypot(p.vx, p.vy) > 1) return norm(p.vx, p.vy);
    if (typeof p.kier === 'number' && Number.isFinite(p.kier)) return [Math.cos(p.kier), Math.sin(p.kier)];
    if (p.kier && Number.isFinite(p.kier.x)) return norm(p.kier.x, p.kier.y);
    if (p.wej) return norm(p.wej.x || 0, p.wej.y || 0);
    return null;
  }
  function rysujStworka(S, r, id, p, g, c, skala, teraz, bok) {
    let { x, y } = p; const d = Math.hypot(x, y);
    if (d > 109) { x *= 109 / d; y *= 109 / d; } // wypadnięci leżą tuż za krawędzią, nie poza ekranem
    const px = c + x * skala, py = c + y * skala, pr = Z.GRACZ_R * skala, i = kolor(S, id);
    const szarza = p.zyje && teraz < (p.szarzaDo || 0), kier = kierunek(p);
    if (szarza && kier) { // linie prędkości za szarżującym stworkiem
      g.strokeStyle = TUSZ; g.lineWidth = Math.max(3, bok / 200); g.lineCap = 'round';
      for (const s of [-0.55, 0, 0.55]) {
        const ox = -kier[1] * s * pr, oy = kier[0] * s * pr;
        g.beginPath(); g.moveTo(px + ox - kier[0] * pr * 1.25, py + oy - kier[1] * pr * 1.25);
        g.lineTo(px + ox - kier[0] * pr * (s ? 2 : 2.5), py + oy - kier[1] * pr * (s ? 2 : 2.5)); g.stroke();
      }
    }
    g.save(); g.translate(px, py);
    if (!p.zyje) { g.rotate(1.35); g.globalAlpha = 0.55; } // przewrócony po wypadnięciu
    const k = pr * 2 / 100; g.scale(k, k); g.translate(-50, -56); // kształt z KSZTALTY ma ok. 100x112
    g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = TUSZ; g.lineWidth = szarza ? 12 : 8;
    const ksztalt = typeof KSZTALTY !== 'undefined' ? sciezka(KSZTALTY[i]) : null;
    g.fillStyle = KOLORY[i];
    if (ksztalt) { g.fill(ksztalt); g.stroke(ksztalt); }
    else { g.beginPath(); g.arc(50, 56, 47, 0, 7); g.fill(); g.stroke(); }
    const ey = typeof OCZY_Y !== 'undefined' ? OCZY_Y[i] : 50, lx = kier ? kier[0] * 3 : 0, ly = kier ? kier[1] * 3 : 0;
    g.lineWidth = 5;
    for (const ex of [38, 62]) {
      if (!p.zyje) { g.beginPath(); g.moveTo(ex - 5, ey - 5); g.lineTo(ex + 5, ey + 5); g.moveTo(ex + 5, ey - 5); g.lineTo(ex - 5, ey + 5); g.stroke(); }
      else { g.beginPath(); g.arc(ex, ey, 9, 0, 7); g.fillStyle = '#fff'; g.fill(); g.stroke(); kolo(g, ex + lx, ey + ly, 4, TUSZ); }
    }
    if (typeof MINY !== 'undefined') { const mina = sciezka(MINY[p.zyje ? i % 5 : 3]); if (mina) { g.save(); g.translate(0, ey - 54); g.stroke(mina); g.restore(); } }
    g.restore();
    if (p.zyje && r.faza !== 'wynik') { // łuk naładowania szarży wokół stworka
      const lad = Math.max(0, Math.min(1, Z.ladunek(r, id, teraz)));
      okrag(g, px, py, pr + 6, 'rgba(23,19,15,.22)', 5);
      g.beginPath(); g.arc(px, py, pr + 6, -Math.PI / 2, -Math.PI / 2 + lad * Math.PI * 2);
      g.strokeStyle = lad >= 1 ? ZOLTY : CZERW; g.lineWidth = lad >= 1 ? 7 : 5; g.lineCap = 'round'; g.stroke();
      if (lad >= 1) okrag(g, px, py, pr + 11, TUSZ, 2);
    }
    g.save(); if (!p.zyje) g.globalAlpha = 0.6;
    napis(g, imie(S, id), px, py - pr - Math.max(12, bok * 0.02), Math.max(14, bok * 0.023), TUSZ, PAPIER, 'Onest');
    g.restore();
  }
  function doStartuMs(r, teraz) {
    if (r.doStartu > 1e12) return Math.max(0, r.doStartu - teraz);
    if (Number.isFinite(r.doStartu) && r.doStartu > 0 && r.doStartu <= Z.START_MS + 500) return r.doStartu;
    if (startOdKol !== r.kol) { startOdKol = r.kol; startOd = teraz; }
    return Math.max(0, Z.START_MS - (teraz - startOd));
  }
  function rysujArene(S, canvas, teraz) {
    const r = S.runda; if (!r) return;
    const g = canvas.getContext?.('2d'); if (!g) return;
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
    const bok = Math.max(240, Math.round((canvas.getBoundingClientRect?.().width || 640) * dpr));
    if (canvas.width !== bok || canvas.height !== bok) { canvas.width = bok; canvas.height = bok; }
    const c = bok / 2, skala = c / 116, czas = r.czas || 0, promien = Z.promienAreny(czas);
    g.clearRect(0, 0, bok, bok);
    kolo(g, c, c, Z.ARENA_R * skala, CZERW); // to, co już odpadło z areny
    kolo(g, c, c, promien * skala, PAPIER); // papierowa arena
    g.strokeStyle = TUSZ; g.lineWidth = Math.max(3, bok / 220); g.lineCap = 'round';
    for (let i = 0; i < 24; i++) { // kreski wokół jak na etykiecie zapałczanej
      const kat = i * Math.PI / 12, r1 = (Z.ARENA_R + 2.5) * skala, r2 = (Z.ARENA_R + (i % 6 === 0 ? 7 : 4.5)) * skala;
      g.beginPath(); g.moveTo(c + Math.cos(kat) * r1, c + Math.sin(kat) * r1); g.lineTo(c + Math.cos(kat) * r2, c + Math.sin(kat) * r2); g.stroke();
    }
    okrag(g, c, c, Z.ARENA_R * skala, TUSZ, Math.max(4, bok / 180));
    if (promien < Z.ARENA_R - 0.5) okrag(g, c, c, promien * skala, TUSZ, Math.max(4, bok / 180));
    g.setLineDash([7, 7]); okrag(g, c, c, Math.max(12, promien * 0.34 * skala), 'rgba(23,19,15,.3)', 2); g.setLineDash([]);
    kolo(g, c, c, Math.max(3, bok / 160), TUSZ);
    const cel = r.faza === 'gra' ? celKurczenia(czas, promien) : null;
    if (cel && cel < promien - 1) { g.setLineDash([11, 8]); okrag(g, c, c, cel * skala, CZERW, Math.max(4, bok / 150)); g.setLineDash([]); }
    const ids = [...r.gracze].sort((x, y) => (r.postacie?.[x]?.zyje ? 1 : 0) - (r.postacie?.[y]?.zyje ? 1 : 0));
    for (const id of ids) { const p = r.postacie?.[id]; if (p) rysujStworka(S, r, id, p, g, c, skala, teraz, bok); }
    const kurczy = r.faza === 'gra' && (cel && cel < promien - 1 || promien < Z.promienAreny(Math.max(0, czas - 400)) - 0.3);
    if (kurczy) napis(g, 'Arena się kurczy!', c, bok - Math.max(20, bok * 0.035), Math.max(20, bok * 0.042), ZOLTY, TUSZ);
    if (komunikat && teraz < komunikat.doMs) napis(g, komunikat.tekst, c, Math.max(22, bok * 0.04), Math.max(22, bok * 0.045), PAPIER, TUSZ);
    if (r.faza === 'start') { const n = Math.max(1, Math.min(3, Math.ceil(doStartuMs(r, teraz) / 1000))); napis(g, String(n), c, c, bok * 0.3, CZERW, PAPIER); }
  }

  // Lista graczy obok areny: kolor, wygrane rundy kropkami i stan. Przerysowuje się przy zdarzeniach.
  function listaTV(S, a, r, zPkt) {
    return el('ol', { class: 'zep-lista' + (zPkt ? ' koniec' : '') }, Z.ranking(r).map(id => {
      const p = r.postacie?.[id], zyje = !!p?.zyje, polaczony = a.zywy ? a.zywy(id) : true;
      const stan = !polaczony ? 'bez połączenia' : zyje ? 'na arenie' : 'wypadł';
      return el('li', { class: zyje ? '' : 'out' }, stworek(kolor(S, id), !polaczony && zyje ? 'spi' : zyje ? '' : 'out'),
        el('span', { class: 'zep-kto' }, el('b', { class: 'im' }, imie(S, id)), el('small', {}, stan)),
        el('span', { class: 'zep-kropki', title: `Wygrane rundy: ${r.wygrane?.[id] || 0} z ${celRundy(r)}` }, kropki(r.wygrane?.[id], celRundy(r))),
        zPkt ? el('span', { class: 'zep-pkt' }, (r.pkt?.[id] || 0) + ' pkt') : null);
    }));
  }
  const tabelaTel = v => el('ol', { class: 'zep-lista tel' }, (v.tabela || []).map(t =>
    el('li', { class: t.zyje ? '' : 'out' }, stworek(t.kolor, t.zyje ? '' : 'out'),
      el('span', { class: 'zep-kto' }, el('b', { class: 'im' }, t.imie), el('small', {}, t.zyje ? 'na arenie' : 'wypadł')),
      el('span', { class: 'zep-kropki' }, kropki(t.wygrane, v.cel)))));
  const jaTel = v => el('div', { class: 'zep-ja' }, stworek(v.ja.kolor), el('b', { class: 'im' }, v.ja.imie),
    el('span', { class: 'zep-kropki' }, kropki(v.mojeWygrane, v.cel)), el('small', {}, `${v.mojeWygrane || 0}/${v.cel || Z.CEL} wygranych`));

  GRY.zepchnij = {
    nazwa: 'Zepchnij', opis: 'Zepchnij wszystkich z areny. Ostatni wygrywa rundę', min: MIN,
    jak: ['Wszyscy stoją na okrągłej arenie. Zepchnij innych za krawędź — kto wypadnie, odpada z rundy.',
      'Telefon trzymaj w pionie: drążek pod kciukiem porusza stworkiem, przycisk „Szarża” daje rozpęd i mocniej odpycha.',
      'Szarża po użyciu musi się naładować, a arena co jakiś czas się kurczy. Nie ma gdzie uciekać.',
      'Wygrywa rundę ostatni na arenie. Pierwszy z 2 wygranymi rundami wygrywa grę (host może ustawić 3).'],
    rycina: () => [stworek(0), stworek(4), stworek(1)],
    nowy: () => ({ nr: 0, runda: null, cel: 2 }),
    ustawienia(S, a) {
      A = a;
      return [a.wybor(S, 'cel', 'Wygrane rundy do zwycięstwa', [[2, '2'], [3, '3']]), el('p', { class: 'mini' }, 'Arena się kurczy, przy 6+ graczach szybciej. Kto wypadnie, odpada. Na arenie jest miejsce dla 8, reszta kibicuje.'),
        el('p', { class: 'mini' }, `Telefon w pionie: drążek pod jednym kciukiem, „Szarża” pod drugim. Szarża leci tam, gdzie drążek, mocniej odpycha i ładuje się ${(Z.LADOWANIE / 1000).toLocaleString('pl')} s po użyciu.`),
        el('p', { class: 'mini' }, `Punkty: +1 za eliminację, +3 za wygraną rundę. Gramy do ${S.cel || Z.CEL} wygranych.`)];
    },
    start(S, ids, a) {
      A = a || A; generacja++; ostatniKrok = 0; komunikat = null; wynikOdMod = 0; startOdKol = -1; migawkaKol = -1;
      stat.wiadomosci = 0; stat.klatki = 0; stat.fps = 0; fpsOd = 0; pokazStat();
      S.nr++; S.runda = Z.nowa(ids.slice(0, 8), Date.now(), Math.random, S.cel); migawka(S.runda);
    },
    // Ruch i szarża nie rozsyłają widoków ani nie przerysowują TV: symulacja i tak biegnie na hoście.
    odbierz(S, id, m, a) {
      A = a || A; const r = S.runda; if (!r || m.kol !== r.kol) return false;
      if (m.typ === 'ruch') {
        if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) return false;
        stat.wiadomosci++; pokazStat();
        Z.wejscie(r, id, Math.max(-1, Math.min(1, m.x)), Math.max(-1, Math.min(1, m.y)), Date.now());
      } else if (m.typ === 'szarza') { stat.wiadomosci++; pokazStat(); Z.szarza(r, id, Date.now()); }
      return false;
    },
    // Zabezpieczenie, gdy pętla rAF nie działa (ukryta karta): ten sam krok symulacji, bez podwójnego liczenia.
    tik(S, a) { A = a || A; return S.runda ? symuluj(S, a, Date.now()) : false; },
    status(S, id) {
      const r = S.runda; if (!r.gracze.includes(id)) return 'ogląda';
      if (r.faza === 'koniec') return '';
      if (!r.postacie?.[id]?.zyje && r.faza !== 'start') return 'wypadł';
      const n = r.wygrane?.[id] || 0; return n ? `${n}/${celRundy(r)} wygranych rund` : '';
    },
    naglowek(S) {
      const r = S.runda; if (!r || r.faza === 'koniec') return null;
      const max = Math.max(0, ...r.gracze.map(id => r.wygrane?.[id] || 0));
      const liderzy = r.gracze.filter(id => max > 0 && (r.wygrane?.[id] || 0) === max);
      const dopisek = liderzy.length === 1 ? ` · prowadzi ${imie(S, liderzy[0])} (${max}/${celRundy(r)})`
        : max > 0 ? ` · po ${max}/${celRundy(r)} wygranych` : ` · pierwszy do ${celRundy(r)} wygranych`;
      return el('span', { class: 'bilans' }, 'Runda ', el('b', {}, r.kol + 1), dopisek);
    },
    widok(S, id) {
      const r = S.runda; if (!r) return { faza: 'lobby', nr: S.nr };
      if (!r.gracze.includes(id)) return { faza: 'czekaj', nr: S.nr };
      return { nr: S.nr, kol: r.kol, faza: r.faza, zyje: !!r.postacie?.[id]?.zyje,
        mojeWygrane: r.wygrane?.[id] || 0, cel: celRundy(r), ladunek: Math.round(Z.ladunek(r, id, Date.now()) * 1000) / 1000, ladowanie: Z.LADOWANIE,
        zwyciezca: r.zwyciezca ? imie(S, r.zwyciezca) : null, remis: !!r.remis,
        tabela: Z.ranking(r).map(i => ({ imie: imie(S, i), kolor: kolor(S, i), wygrane: r.wygrane?.[i] || 0, zyje: !!r.postacie?.[i]?.zyje })) };
    },
    ekran(S, a) {
      A = a; generacja++; pokazStat(); const r = S.runda; migawka(r);
      if (r.faza === 'koniec') {
        odznakaKoniec(a, r);
        const zw = r.zwyciezca || Z.ranking(r)[0];
        return [el('div', { class: 'zep-zwyciezca' }, stworek(kolor(S, zw)), el('div', {}, el('h1', {}, `${imie(S, zw)} wygrywa grę!`),
            el('p', { class: 'lead' }, `Król areny: pierwszy z ${celRundy(r)} wygranymi rundami.`))),
          listaTV(S, a, r, true),
          el('div', { class: 'dol' }, a.duzy('Jeszcze raz', a.start), a.link('Ustawienia', () => { S.runda = null; a.zmiana(); }))];
      }
      const canvas = el('canvas', { class: 'zep-canvas', role: 'img', 'aria-label': 'Okrągła arena ze stworkami' });
      const panel = r.faza === 'wynik'
        ? el('div', { class: 'zep-panel' },
            el('p', { class: 'zep-wynik' }, r.remis || !r.zwyciezca ? 'Remis! Wszyscy wypadli naraz.' : `${imie(S, r.zwyciezca)} wygrywa rundę!`),
            listaTV(S, a, r), el('p', { class: 'mini' }, 'Następna runda sama ruszy za chwilę.'),
            a.duzy('Następna runda', () => { if (przejdzDalej(S, a, Date.now())) a.zmiana(); }))
        : el('div', { class: 'zep-panel' },
            el('p', { class: 'zep-lead' }, r.faza === 'start' ? 'Przygotujcie drążki…' : 'Ostatni na arenie wygrywa rundę.'),
            listaTV(S, a, r));
      petla(S, a, canvas);
      return [el('div', { class: 'zep-scena' }, canvas, panel)];
    },
    telefon(v, a) {
      const gen = ++telGen;
      if (telDrazek?.wychylony) telDrazek.zeruj(); // przerysowanie widoku: drążek wraca do neutralnego
      telDrazek = null;
      if (typeof window !== 'undefined' && window.__zepchnijWyslane == null) window.__zepchnijWyslane = 0;
      const wyslij = t => { if (typeof window !== 'undefined') window.__zepchnijWyslane = (window.__zepchnijWyslane || 0) + 1; a.wyslij({ ...t, gra: v.gra, nr: v.nr, kol: v.kol }); };
      if (v.faza === 'wynik') return [jaTel(v),
        el('h1', {}, v.remis || !v.zwyciezca ? 'Remis!' : v.zwyciezca === v.ja.imie ? 'Wygrywasz rundę!' : `${v.zwyciezca} wygrywa rundę`),
        tabelaTel(v), el('p', {}, 'Następna runda za chwilę…')];
      if (v.faza === 'koniec') return [jaTel(v),
        el('h1', {}, v.zwyciezca === v.ja.imie ? 'Wygrywasz grę!' : `${v.zwyciezca || v.tabela?.[0]?.imie || 'Ktoś'} wygrywa grę`),
        tabelaTel(v), a.nastepna()];
      if (!v.zyje) {
        const klucz = `${v.nr}:${v.kol}`;
        if (telWibracja !== klucz) { telWibracja = klucz; if (typeof navigator !== 'undefined') navigator.vibrate?.([90, 50, 90]); }
        return [jaTel(v), el('h1', {}, 'Wypadłeś!'), el('p', {}, 'Kibicuj reszcie.'), tabelaTel(v)];
      }
      // Drążek pod kciuk i szarża pod drugi: pion telefonu, bez przewijania i zaznaczania.
      const galka = el('div', { class: 'zep-galka', style: `background:${KOLORY[((v.ja.kolor % 10) + 10) % 10]}` });
      const drazek = el('div', { class: 'zep-drazek', role: 'application', 'aria-label': 'Drążek ruchu stworka' }, galka);
      const pasekW = el('i', {}), pasek = el('div', { class: 'zep-ladunek', 'aria-hidden': 'true' }, pasekW);
      const przycisk = el('button', { class: 'zep-szarza', type: 'button' }, 'Szarża');
      const ladowanie = v.ladowanie || Z.LADOWANIE;
      let wektor = { x: 0, y: 0 }, wyslany = { x: 0, y: 0 }, ostatniaWysylka = 0, aktywny = null;
      let gotowaOd = Date.now() + Math.max(0, 1 - (v.ladunek ?? 1)) * ladowanie; // start z ładunku od hosta
      const czyGotowa = () => v.faza === 'gra' && Date.now() >= gotowaOd;
      const zaokr = n => Math.round(n * 100) / 100;
      function wyslijRuch(wymus) {
        const teraz = Date.now(), zmieniony = Math.hypot(wektor.x - wyslany.x, wektor.y - wyslany.y) > 0.04;
        if (!wymus && (!zmieniony || teraz - ostatniaWysylka < 70)) return; // najwyżej co 70 ms przy ciągłym ruchu
        wyslany = { ...wektor }; ostatniaWysylka = teraz;
        wyslij({ typ: 'ruch', x: zaokr(wektor.x), y: zaokr(wektor.y) });
      }
      function odswiezLadunek() {
        const lad = v.faza === 'gra' ? Math.max(0, Math.min(1, 1 - (gotowaOd - Date.now()) / ladowanie)) : (v.ladunek ?? 0);
        pasekW.style.width = (lad * 100) + '%';
        pasek.classList.toggle('pelny', lad >= 1);
        przycisk.classList.toggle('laduje', !czyGotowa());
        przycisk.textContent = v.faza === 'start' ? 'Czekaj…' : czyGotowa() ? 'Szarża' : 'Ładuje…';
      }
      const zegar = setInterval(() => { // pasek ładowania animowany lokalnie + ponowienie ruchu co 400 ms
        if (gen !== telGen) return clearInterval(zegar);
        odswiezLadunek();
        if (wektor.x || wektor.y) wyslijRuch(Date.now() - ostatniaWysylka >= 400); // host kasuje wejście po 600 ms ciszy
      }, 50);
      function ustaw(e) {
        const p = drazek.getBoundingClientRect();
        let x = (e.clientX - (p.left + p.width / 2)) / (p.width / 2), y = (e.clientY - (p.top + p.height / 2)) / (p.height / 2);
        const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; }
        if (Math.hypot(x, y) < 0.12) { x = 0; y = 0; } // martwa strefa w środku
        wektor = { x, y };
        const zasieg = p.width * 0.29;
        galka.style.transform = `translate(calc(-50% + ${x * zasieg}px), calc(-50% + ${y * zasieg}px))`;
      }
      drazek.addEventListener('pointerdown', e => { e.preventDefault(); aktywny = e.pointerId; drazek.setPointerCapture?.(e.pointerId); ustaw(e); wyslijRuch(false); });
      drazek.addEventListener('pointermove', e => { if (e.pointerId !== aktywny) return; e.preventDefault(); ustaw(e); wyslijRuch(false); });
      const pusc = e => { if (e.pointerId !== aktywny) return; aktywny = null; wektor = { x: 0, y: 0 }; galka.style.transform = 'translate(-50%,-50%)'; wyslijRuch(true); };
      drazek.addEventListener('pointerup', pusc);
      drazek.addEventListener('pointercancel', pusc);
      telDrazek = { get wychylony() { return !!(wektor.x || wektor.y); }, zeruj() { wektor = { x: 0, y: 0 }; wyslij({ typ: 'ruch', x: 0, y: 0 }); } };
      const szarz = () => { if (!czyGotowa()) return; wyslij({ typ: 'szarza' }); gotowaOd = Date.now() + ladowanie; if (typeof navigator !== 'undefined') navigator.vibrate?.(35); odswiezLadunek(); };
      przycisk.addEventListener('pointerdown', e => { e.preventDefault(); szarz(); });
      przycisk.addEventListener('click', e => { if (e.detail === 0) szarz(); }); // klawiatura: Enter/Spacja
      odswiezLadunek();
      return [el('div', { class: 'zep-tel' }, jaTel(v),
        el('p', { class: 'zep-status' }, v.faza === 'start' ? 'Przygotuj się — zaraz start!' : 'Zepchnij ich z areny!'),
        el('div', { class: 'zep-ster' }, drazek, el('div', { class: 'zep-prawa' }, pasek, przycisk)),
        el('p', { class: 'zep-podpowiedz' }, 'Szarża leci tam, gdzie drążek. Po użyciu musi się naładować.'))];
    },
    // Boty na co dzień steruje pętla symulacji; ta wiadomość co 900 ms to zapasowa droga przez odbierz.
    bot(S, id) {
      const r = S.runda; if (!r || r.faza !== 'gra' || !r.gracze.includes(id) || !r.postacie?.[id]?.zyje) return null;
      const ruch = Z.botRuch(r, id, Date.now()); if (!ruch) return null;
      return ruch.szarza ? { typ: 'szarza', kol: r.kol } : { typ: 'ruch', kol: r.kol, x: ruch.x, y: ruch.y };
    },
  };
})();
