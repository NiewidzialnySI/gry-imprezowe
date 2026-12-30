// Duży ekran: pokój, gracze, menu gier. Samą grę rysuje moduł z katalogu gry/.
const wygrane = n => n === 1 ? '1 wygrana' : (n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? n + ' wygrane' : n + ' wygranych');
async function ekran() {
  document.body.className = 'ekran';
  const app = document.getElementById('app');
  let stan = pamiec.get('gry-ekran');
  if (!stan || Date.now() - stan.czas > 12 * 3600e3) stan = { pokoj: losId(16), gracze: {}, licznik: 0, wer: 1, ktora: null, gry: {} };
  for (const [id, g] of Object.entries(GRY)) { stan.gry[id] = Object.assign(g.nowy(), stan.gry[id]); Object.defineProperty(stan.gry[id], 'gracze', { get: () => stan.gracze }); }
  if (!GRY[stan.ktora]) stan.ktora = null;
  stan.tab ||= TABLICA.nowa();
  for (const g of Object.values(stan.gracze)) { if (g.dev && !g.popDev) g.popDev = g.dev; g.postac = walidujPostac(g.postac, domyslnaPostac(g.kolor ?? 0)); } // stary zapis bez postaci dostaje domyślną
  const slad = {}, werTelefonu = {}, prosby = {}, odrzucone = {}, link = location.origin + location.pathname + '#p=' + stan.pokoj;
  const zywy = d => Date.now() - (slad[d] || 0) < 10000, jest = id => zywy(stan.gracze[id]?.dev);
  const G = () => GRY[stan.ktora], S = () => stan.gry[stan.ktora];
  const zapisz = () => { stan.czas = Date.now(); pamiec.set('gry-ekran', stan); };
  let transport = null;
  const siec = await polacz(stan.pokoj, 'ekran', odbierz);
  // WebRTC do każdego telefonu (sygnalizacja i zapas przez MQTT). Akcje z kanału dostają dev
  // z połączenia, widoki idą tylko do właściciela kanału, ping i droga pokazują się przy graczu.
  transport = TRANSPORT.ekran({
    sygnal: (dev, m) => siec.wyslij('t/' + dev, { typ: 'rtc', ...m }),
    wyslijMqtt: (dev, m) => siec.wyslij('t/' + dev, m),
    naAkcje: (dev, m, zRtc) => odbierz({ ...m, dev }, zRtc),
    naZywy: dev => { slad[dev] = Date.now(); },
    naStan: () => odswiezPing(),
  });
  window.__rtc = transport;
  const pingEl = g => !g?.dev || g.dev.startsWith('bot') ? null
    : el('small', { class: 'ping', 'data-ping': g.dev }, transport.etykieta(g.dev));
  function odswiezPing() { document.querySelectorAll('[data-ping]').forEach(e => { e.textContent = transport.etykieta(e.dataset.ping); }); }
  // Telefon odrzuca skoki wersji o ponad 1000, więc telefonowi daleko w tyle wysyłamy wersję
  // tylko o jeden wyższą od ostatniej znanej — treść widoku i tak jest bieżąca.
  const wyslij = id => { const g = stan.gracze[id]; if (!g?.dev) return; const wer = Math.min(stan.wer, (werTelefonu[g.dev] ?? stan.wer - 1) + 1); werTelefonu[g.dev] = wer;
    const widok = { wer, gra: stan.ktora, ja: { imie: g.imie, wyg: g.wyg, kolor: g.kolor, postac: g.postac }, nr: 0, kol: 0, ...(stan.odl ? ODL.widok(stan.odl, teraz()) : S() ? G().widok(S(), id) : { faza: 'menu' }) };
    if (!transport.wyslijWidok(g.dev, widok)) siec.wyslij('t/' + g.dev, widok); };
  // Czas dla odliczania: zegar urządzenia poprawiony o różnicę względem serwera (js/zegar.js).
  const teraz = () => ZEGAR.teraz();
  const rozeslij = () => { stan.wer++; zapisz(); Object.keys(stan.gracze).forEach(wyslij); };
  const zmiana = () => { rozeslij(); rysuj(); };
  // Kafle menu: zmniejszaj treść, aż mieści się w kaflu; w ostateczności schowaj opis.
  const dopasujKafle = () => document.querySelectorAll('.kafel').forEach(k => { k.style.removeProperty('--s'); k.classList.remove('bezopisu'); let s = 1; while (k.scrollHeight > k.clientHeight + 1 && s > .7) { s -= .05; k.style.setProperty('--s', s.toFixed(2)); } if (k.scrollHeight > k.clientHeight + 1) k.classList.add('bezopisu'); });
  const ro = new ResizeObserver(() => dop()); const obs = () => { ro.disconnect(); const f = document.querySelector('.kafle'); f && ro.observe(f); };
  let dopT = 0; const dop = () => { clearTimeout(dopT); dopT = setTimeout(() => { dopasujKafle(); obs(); }, 30); };
  new MutationObserver(dop).observe(document.getElementById('app'), { childList: true }); addEventListener('resize', dop); document.fonts?.ready.then(dop);
  const api = { zmiana, zapisz, rysuj: () => rysuj(), im: i => stan.gracze[i]?.imie || '?', start, zywy: id => jest(id), rozeslij,
    // Wspólna tablica wieczoru: gry dopisują punkty i odznaki do nagród.
    punkty: (id, gra, n) => { TABLICA.dodaj(stan.tab, id, gra, n); zapisz(); }, odznaka: (k, id, n) => { TABLICA.odznaka(stan.tab, k, id, n); zapisz(); },
    // Gracze jako stworki. opis(id) zwraca { stan, slowa, dopisek, znak }.
    ekipa: (ids, opis = () => ({})) => el('ul', { class: 'ekipa' + (ids.length > 8 ? ' tlum' : '') }, ids.map(i => { const g = stan.gracze[i], o = opis(i) || {}; return el('li', { class: o.stan || '' },
      o.slowa?.length ? el('div', { class: 'dymek' }, o.slowa.map(s => el('span', {}, s))) : null,
      stworek(g, o.stan || (jest(i) ? '' : 'spi')), el('b', { class: 'im' }, g?.imie || '?'), el('small', {}, jest(i) || o.stan === 'out' ? o.dopisek || '' : 'bez połączenia'), pingEl(g)); })),
    duzy: (t, f, a = {}) => el('button', { class: 'duzy', onclick: f, ...a }, t), link: (t, f, a = {}) => el('button', { class: 'link', onclick: f, ...a }, t),
    wybor: (o, k, t, l) => el('div', { class: 'ust' }, el('span', {}, t), el('div', { class: 'seg', role: 'group', 'aria-label': t }, l.map(([v, n]) => el('button', { 'aria-pressed': String(o[k] === v), onclick: e => { o[k] = v; zapisz(); e.currentTarget.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, n)))) };

  // Własne okno potwierdzenia w stylu etykiety zamiast natywnego confirm.
  function potwierdz(tytul, tekst, przycisk, akcja) {
    const d = el('dialog', { 'aria-label': tytul, onclose: () => d.remove() }, el('h2', {}, tytul), tekst && el('p', {}, tekst));
    const rzad = el('div', {}, el('button', { class: 'duzy drugi', onclick: () => d.close() }, 'Anuluj'),
      el('button', { class: 'duzy', onclick: () => { d.close(); akcja(); } }, przycisk));
    rzad.style.cssText = 'display:flex;gap:16px;justify-content:center;flex-wrap:wrap;margin-top:20px';
    d.append(rzad); document.body.append(d); d.showModal(); rzad.firstChild.focus();
  }
  // Prośby o przejęcie gracza innym telefonem: host widzi je nad grą i klika „Zezwól” albo „Odrzuć”.
  function pokazProsby() {
    document.getElementById('prosby')?.remove();
    const listaP = Object.entries(prosby).filter(([, p]) => Date.now() - p.czas < 60000);
    if (!listaP.length) return;
    const pudelko = el('div', { id: 'prosby', role: 'alertdialog', 'aria-label': 'Prośba o przejęcie gracza' });
    pudelko.style.cssText = 'position:fixed;z-index:10;left:50%;bottom:14px;transform:translateX(-50%);background:var(--papier);color:var(--tusz);border:4px solid var(--tusz);padding:16px 20px;max-width:min(92vw,640px);text-align:center;font-weight:700';
    for (const [dev, p] of listaP) {
      const rzad = el('div', {}, el('button', { class: 'duzy', onclick: () => { delete prosby[dev];
          const w = zaloguj(stan, dev, p.imie, zywy, true); if (w.id) { if (p.nowaPostac && p.postac) stan.gracze[w.id].postac = p.postac; slad[dev] = Date.now(); rozeslij(); gracze(); } else odrzucone[dev] = Date.now(); pokazProsby(); } }, 'Zezwól'),
        el('button', { class: 'link', onclick: () => { delete prosby[dev]; odrzucone[dev] = Date.now(); pokazProsby(); } }, 'Odrzuć'));
      rzad.style.cssText = 'display:flex;gap:20px;justify-content:center;align-items:center;margin-top:10px';
      pudelko.append(el('p', {}, `Inny telefon chce przejąć gracza „${p.imie}” (z wynikiem i rolą w rundzie).`), rzad);
    }
    document.body.append(pudelko);
  }
  // Reset pokoju: ten sam kod QR, ale gracze, rundy i tablica wieczoru od zera, powrót do menu.
  function resetPokoju() {
    potwierdz('Reset pokoju / nowa gra', 'Usunąć graczy, przerwać rundę i wyzerować wyniki? Kod QR zostaje ten sam, telefony będą musiały wejść od nowa.', 'Resetuj pokój', () => {
      for (const g of Object.values(stan.gracze)) if (g.dev) siec.wyslij('t/' + g.dev, { faza: 'brak', wer: (werTelefonu[g.dev] ?? stan.wer) + 1 });
      transport.zamknijWszystkie();
      stan.gracze = {}; stan.ktora = null; stan.odl = null; stan.tab = TABLICA.nowa();
      if (stan.odlWylaczony && teraz() < stan.odlWylaczony) stan.odlWylaczony = null; // przed północą reset przywraca auto-start (po północy zostaje wyłączony)
      for (const [id, g] of Object.entries(GRY)) { stan.gry[id] = g.nowy(); Object.defineProperty(stan.gry[id], 'gracze', { get: () => stan.gracze }); }
      for (const k of Object.keys(slad)) delete slad[k];
      for (const k of Object.keys(prosby)) delete prosby[k];
      pokazProsby(); zmiana();
    });
  }

  function odbierz(m, zRtc) {
    if (typeof m.dev !== 'string' || !/^[\w-]{12}$/.test(m.dev)) return;
    if (m.typ === 'rtc') return transport?.sygnalizacja(m);
    if (m.typ === 'pong') return transport?.pongMqtt(m);
    if (m.typ === 'pa') { transport.zamknij(m.dev); delete slad[m.dev]; const g = Object.values(stan.gracze).find(g => g.dev === m.dev); if (g) { g.popDev = g.popDev ?? m.dev; g.dev = null; gracze(); zapisz(); } return; }
    if (m.typ === 'hej') {
      const imie = String(m.imie || '').trim().replace(/\s+/g, ' ').slice(0, 14); if (!imie) return;
      if (Number.isInteger(m.wer) && m.wer >= 0 && m.wer <= 1000000) werTelefonu[m.dev] = m.wer;
      const postac = m.postac ? walidujPostac(m.postac) : undefined;
      const przed = Object.values(stan.gracze).find(g => norm(g.imie) === norm(imie));
      const tenSam = przed && (przed.popDev ?? przed.dev) === m.dev;
      let w = zaloguj(stan, m.dev, imie, zywy, undefined, postac);
      // Stary ślad jeszcze „żyje” (karta dopiero co zamknięta): zamiast „poczekaj” od razu baner zgody dla hosta.
      if (w.zajete && przed && !tenSam && przed.dev !== m.dev) w = { przejecie: true, id: Object.keys(stan.gracze).find(i => stan.gracze[i] === przed) };
      // W trakcie odliczania nikt nie podejdzie do laptopa: powrót tą samą nazwą z innej karty przechodzi bez „Zezwól”.
      if (stan.odl && (w.przejecie || w.zajete) && przed) w = zaloguj(stan, m.dev, imie, zywy, true, postac);
      // Powiadomienia też z wersją o jeden wyższą od znanej telefonowi, żeby przeszły regułę wersji.
      const powiadom = faza => siec.wyslij('t/' + m.dev, { faza, wer: (werTelefonu[m.dev] ?? 0) + 1 });
      if (w.przejecie) {
        if (Date.now() - (odrzucone[m.dev] || 0) < 120000) return powiadom('zajete');
        if (!prosby[m.dev] && Object.keys(prosby).length >= 5) return powiadom('zajete');
        const nowa = !prosby[m.dev] || prosby[m.dev].imie !== imie; prosby[m.dev] = { imie, czas: Date.now(), postac, nowaPostac: !!m.nowaPostac }; if (nowa) pokazProsby();
        return powiadom('prosba');
      }
      if (!w.id) return powiadom(w.zajete ? 'zajete' : 'pelno');
      if (prosby[m.dev]) { delete prosby[m.dev]; pokazProsby(); }
      const swiezy = !zywy(m.dev); slad[m.dev] = Date.now(); transport.polacz(m.dev);
      // Ten sam telefon: postać z jego kreatora. Przejęcie innym telefonem bez świadomej
      // zmiany w kreatorze zostawia postać zapisaną przy graczu (patrz prosby).
      const gracz = stan.gracze[w.id], staraPostac = JSON.stringify(gracz.postac);
      if (postac && w.zmiana && (tenSam || !przed || m.nowaPostac)) gracz.postac = postac;
      if (w.zmiana || JSON.stringify(gracz.postac) !== staraPostac) { rozeslij(); return gracze(); }
      if (m.wer !== stan.wer) wyslij(w.id);
      if (swiezy) gracze();
      return;
    }
    const id = Object.keys(stan.gracze).find(i => stan.gracze[i].dev === m.dev);
    if (id && m.typ === 'postac') { if (!transport.przyjmij(m.dev, m)) return; slad[m.dev] = Date.now();
      if (!stan.ktora || !S()?.runda) { stan.gracze[id].postac = walidujPostac(m.postac, stan.gracze[id].postac); rozeslij(); gracze(); }
      return; }
    if (id && m.typ === 'fw') { if (!transport.przyjmij(m.dev, m)) return; slad[m.dev] = Date.now(); if (stan.odl) odlK?.fw(id, m); return; }
    if (!id || !S()?.runda || m.gra !== stan.ktora || m.nr !== S().nr) return;
    if (!(zRtc && transport.szybka(m.typ)) && !transport.przyjmij(m.dev, m)) return;
    slad[m.dev] = Date.now();
    if (m.typ === 'nastepna') { if (S().runda.faza === 'koniec') start(); }
    else if (G().odbierz(S(), id, m, api)) zmiana();
  }
  function start() { const ids = Object.keys(stan.gracze); if (ids.length < G().min) return; G().start(S(), ids, api); zmiana(); }
  // Tryb testowy: boty to gracze z dev „bot…”, które same odpowiadają (G().bot zwraca wiadomość albo null).
  const jestBot = g => g?.dev?.startsWith('bot');
  function boty(n) { let i = 0; while (Object.keys(stan.gracze).length < n && i < 20) { i++; const dev = 'bot' + String(i).padStart(9, '0'); if (Object.values(stan.gracze).some(g => g.dev === dev)) continue; zaloguj(stan, dev, 'Bot ' + i, zywy, undefined, domyslnaPostac(i + 2)); slad[dev] = Date.now(); } rozeslij(); gracze(); }
  setInterval(() => { for (const g of Object.values(stan.gracze)) if (jestBot(g)) slad[g.dev] = Date.now(); const s = S(); if (stan.odl || !s?.runda || !G().bot) return;
    for (const [id, g] of Object.entries(stan.gracze)) { if (!jestBot(g)) continue; const m = G().bot(s, id, api); if (m && G().odbierz(s, id, { ...m, gra: stan.ktora, nr: s.nr }, api)) zmiana(); } }, 900);
  function usun(id) {
    const r = S()?.runda, wGrze = r && r.faza !== 'koniec' && r.gracze.includes(id);
    potwierdz(`Usunąć gracza ${stan.gracze[id].imie}?`, wGrze ? 'Ta runda zostanie przerwana.' : '', 'Usuń gracza', () => {
      const d = stan.gracze[id].dev; delete stan.gracze[id]; if (d) transport.zamknij(d);
      if (d) siec.wyslij('t/' + d, { faza: 'brak', wer: (werTelefonu[d] ?? stan.wer) + 1 });
      // Skończone rundy trzymają identyfikatory graczy, więc też je czyścimy.
      for (const s of Object.values(stan.gry)) if (s.runda?.gracze.includes(id)) s.runda = null;
      zmiana();
    });
  }
  function qr(kl) { const q = qrcode(0, 'M'); q.addData(link); q.make(); const d = el('div', { class: 'qr ' + kl }); d.innerHTML = q.createSvgTag({ cellSize: 4, margin: 3, scalable: true }); d.dataset.link = link; return d; }
  // Podłoga ze stworkami w menu i w ustawieniach.
  const lista = () => el('ul', { class: 'gracze' }, Object.entries(stan.gracze).sort((a, b) => b[1].wyg - a[1].wyg).map(([id, g]) => { const st = !jest(id) ? 'bez połączenia' : S()?.runda ? G().status(S(), id) : '';
    return el('li', {}, stworek(g, jest(id) ? '' : 'spi'), el('b', { class: 'im' }, g.imie), el('small', {}, st || (stan.tab.pkt[id] ? stan.tab.pkt[id] + ' pkt' : g.wyg ? wygrane(g.wyg) : '')), pingEl(g), el('button', { class: 'x', 'aria-label': 'Usuń: ' + g.imie, title: 'Usuń gracza', onclick: () => usun(id) }, '×')); }));
  // Dołączający gracz nie przerysowuje ustawień, które ktoś właśnie zmienia.
  function gracze() {
    if (S()?.runda) return rysuj();
    app.querySelector('.gracze')?.replaceWith(lista());
    const b = app.querySelector('#start'); if (b) napisStart(b);
    const n = app.querySelector('#ilu'); if (n) n.textContent = ilu();
  }
  const ilu = () => { const n = Object.keys(stan.gracze).length; return n ? '' : 'Tu staną gracze. Zeskanujcie kod i wpiszcie nazwy.'; };
  const napisStart = b => { const n = Object.keys(stan.gracze).length, z = G().min - n; b.disabled = z > 0; b.textContent = z > 0 ? `Czekamy na graczy (${n} z ${G().min})` : 'Zaczynamy'; };
  const wejscie = () => el('div', { class: 'wejscie' }, qr('duzyqr'), el('p', {}, el('b', {}, 'Zeskanuj telefonem'), ' i wpisz swoją nazwę. Zerwało Cię? Zrób to samo jeszcze raz.'));
  const podloga = () => el('div', { class: 'podloga' }, el('p', { id: 'ilu' }, ilu()), lista());
  const pelny = () => document.fullscreenEnabled ? api.link('Pełny ekran', () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()) : null;
  const doMenu = () => { const r = S()?.runda, wyjdz = () => { if (S()) S().runda = null; stan.ktora = null; zmiana(); };
    if (r && r.faza !== 'koniec') potwierdz('Przerwać rundę?', 'Wrócisz do menu gier, a bieżąca runda przepadnie.', 'Przerwij i wróć do menu', wyjdz); else wyjdz(); };

  let odlK = null;
  const ids = () => Object.keys(stan.gracze);
  // Ranking wieczoru i nagrody (okno z menu, a przed północą także na ekranie odliczania).
  const tablicaDom = () => { const r = TABLICA.ranking(stan.tab, ids()), n = TABLICA.nagrody(stan.tab, ids()); if (!r.length) return null;
    return el('div', { class: 'tablica' }, el('h2', {}, 'Tablica wieczoru'), el('ol', { class: 'rank' }, r.map(i => el('li', {}, stworek(stan.gracze[i]), el('b', { class: 'im' }, stan.gracze[i].imie), el('span', {}, (stan.tab.pkt[i] || 0) + ' pkt')))),
      n.length ? el('div', { class: 'nagrody' }, n.map(x => el('p', {}, el('b', {}, x.nazwa + ': '), x.ids.map(api.im).join(', '), el('small', {}, ` (${x.wartosc} ${x.za})`)))) : null); };
  function rysuj() {
    // Ten sam ekran odliczania zostaje (przerysowanie przez grę w tle powtarzałoby dźwięki i fajerwerki).
    if (stan.odl && odlK && odlK.o === stan.odl && odlK.dom.isConnected) return;
    odlK?.stop(); odlK = null;
    if (stan.odl) { document.body.dataset.gra = 'odl'; odlK = ODL.ekran(stan, api, { teraz, wyjdz: () => { const zakoncz = () => { if (stan.odl?.tryb === 'sylwester') stan.odlWylaczony = stan.odl.cel; stan.odl = null; zmiana(); }; if (stan.odl?.tryb === 'sylwester') potwierdz('Zakończyć odliczanie?', 'Odliczanie nie włączy się już samo tej nocy.', 'Zakończ odliczanie', zakoncz); else zakoncz(); }, nagrody: () => tablicaDom(), zegarOpis: ZEGAR.opis, ekranNieGasnie }); return app.replaceChildren(odlK.dom); }
    document.body.dataset.gra = stan.ktora || '';
    if (!stan.ktora) return app.replaceChildren(el('div', { class: 'hol' }, el('section', { class: 'lewa' }, el('h1', {}, 'W co gramy?'),
      el('div', { class: 'kafle' }, Object.entries(GRY).map(([id, g]) => { const k = el('button', { class: 'kafel', 'data-gra': id, onclick: () => { stan.ktora = id; S().runda = null; zmiana(); } }, el('span', { class: 'ryc', 'aria-hidden': 'true' }), el('b', {}, g.nazwa), el('span', {}, g.opis)); k.querySelector('.ryc').append(...g.rycina()); return k; })),
      el('nav', { class: 'stopka' }, api.duzy('Odliczanie do Nowego Roku', () => { stan.odl = ODL.nowe('sylwester', teraz(), { dzwiek: stan.dzwiekOdl !== false }); zmiana(); }, { class: 'duzy drugi sredni' }), api.link('Próba generalna 5 min', () => { stan.odl = ODL.nowe('proba', teraz(), { dzwiek: stan.dzwiekOdl !== false }); zmiana(); }), api.link('Dźwięk północy: ' + (ODL.DZ.gotowy() ? 'gotowy' : 'kliknij, żeby odblokować'), e => { ODL.DZ.odblokuj(); setTimeout(() => { e.target.textContent = 'Dźwięk północy: ' + (ODL.DZ.gotowy() ? 'gotowy' : 'zablokowany'); }, 300); }), tablicaDom() && api.link('Tablica wieczoru', () => { const d = el('dialog', { class: 'szeroki', onclick: () => d.close(), onclose: () => d.remove() }, tablicaDom(), el('p', {}, 'Dotknij, żeby zamknąć.')); document.body.append(d); d.showModal(); }), el('span', { class: 'testowy' }, 'Tryb testowy z botami: ', [4, 5, 6].map(n => api.link('do ' + n, () => boty(n)))), pelny(), przyciskInstaluj(), api.link('Reset pokoju / nowa gra', resetPokoju))), wejscie(), podloga()));
    if (!S().runda) { const b = el('button', { class: 'duzy', id: 'start', onclick: start }); napisStart(b);
      return app.replaceChildren(el('div', { class: 'hol' }, el('section', { class: 'lewa' }, el('nav', { class: 'stopka' }, api.link('Menu gier', doMenu), api.link('Reset pokoju / nowa gra', resetPokoju)), el('h1', {}, G().nazwa), el('ol', { class: 'jak' }, G().jak.map(x => el('li', {}, x))), b, el('div', { class: 'ustawienia' }, G().ustawienia(S(), api))), wejscie(), podloga())); }
    app.replaceChildren(el('div', { class: 'gra' }, el('header', {}, api.link('Menu gier', doMenu), api.link('Reset pokoju', resetPokoju), el('b', {}, G().nazwa), G().naglowek?.(S()),
      api.link('Pokaż kod QR', () => { const d = el('dialog', { onclick: () => d.close(), onclose: () => d.remove() }, qr(''), el('p', {}, 'Zeskanuj i wpisz swoją nazwę. Dotknij, żeby zamknąć.')); document.body.append(d); d.showModal(); }), pelny()),
      el('section', { class: 'scena ' + S().runda.faza }, G().ekran(S(), api).flat().filter(Boolean))));
  }
  // Odliczanie startuje samo od 23:55 czasu polskiego (też w trakcie gry i po odświeżeniu) i kończy się samo po północy.
  // Tyka w Web Workerze, bo zegary w uśpionej karcie są spowalniane, a worker nie.
  const autoOdl = () => { const t = teraz(); try {
    if (czyAuto(t)) { stan.odl = ODL.nowe('sylwester', t, { dzwiek: stan.dzwiekOdl !== false }); zmiana(); }
    else if (stan.odl && ODL.czyKoniecAuto(stan.odl, t)) { stan.odlWylaczony = stan.odl.cel; stan.odl = null; zmiana(); } } catch (e) { console.error(e); } };
  const czyAuto = t => !!ODL.czyAutoStart(t, stan.odl, stan.odlWylaczony);
  let ostRozeslane = 0;
  const tykniecie = () => { autoOdl(); if (stan.odl && Date.now() - ostRozeslane >= 5000) { ostRozeslane = Date.now(); rozeslij(); } };
  try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(1),1000)']))); w.onmessage = tykniecie; } catch { setInterval(tykniecie, 1000); }
  setInterval(tykniecie, 5000); // zapas, gdyby worker nie działał
  ODL.odblokujPrzyGescie(); ZEGAR.start(() => { const t = Date.now(), c = ODL.nastepnyNowyRok(t); return Math.abs(c - t) < 900000; });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { autoOdl(); nieGas(); } }); addEventListener('pageshow', autoOdl);
  zapisz(); autoOdl(); siec.start = () => Object.keys(stan.gracze).forEach(wyslij); siec.start(); rysuj(); nieGas();
  setInterval(() => { if (!stan.odl && S()?.runda && G().tik?.(S(), api)) zmiana(); }, 250);
  setInterval(odswiezPing, 1000);
  let bylo = ''; setInterval(() => { const t = Object.keys(stan.gracze).map(jest).join(); if (t !== bylo) { bylo = t; gracze(); }
    if (Object.values(prosby).some(p => Date.now() - p.czas >= 60000)) { for (const [d, p] of Object.entries(prosby)) if (Date.now() - p.czas >= 60000) delete prosby[d]; pokazProsby(); } }, 2000);
  document.addEventListener('visibilitychange', () => document.hidden || nieGas());
}
