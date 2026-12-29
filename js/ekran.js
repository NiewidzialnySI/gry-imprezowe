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
  const slad = {}, link = location.origin + location.pathname + '#p=' + stan.pokoj;
  const zywy = d => Date.now() - (slad[d] || 0) < 10000, jest = id => zywy(stan.gracze[id]?.dev);
  const G = () => GRY[stan.ktora], S = () => stan.gry[stan.ktora];
  const zapisz = () => { stan.czas = Date.now(); pamiec.set('gry-ekran', stan); };
  const siec = await polacz(stan.pokoj, 'ekran', odbierz);
  const wyslij = id => { const g = stan.gracze[id]; if (g?.dev) siec.wyslij('t/' + g.dev, { wer: stan.wer, gra: stan.ktora, ja: { imie: g.imie, wyg: g.wyg, kolor: g.kolor }, nr: 0, kol: 0, ...(stan.odl ? ODL.widok(stan.odl, Date.now()) : S() ? G().widok(S(), id) : { faza: 'menu' }) }); };
  const rozeslij = () => { stan.wer++; zapisz(); Object.keys(stan.gracze).forEach(wyslij); };
  const zmiana = () => { rozeslij(); rysuj(); };
  const api = { zmiana, zapisz, rysuj: () => rysuj(), im: i => stan.gracze[i]?.imie || '?', start, zywy: id => jest(id), rozeslij,
    // Wspólna tablica wieczoru: gry dopisują punkty i odznaki do nagród.
    punkty: (id, gra, n) => { TABLICA.dodaj(stan.tab, id, gra, n); zapisz(); }, odznaka: (k, id, n) => { TABLICA.odznaka(stan.tab, k, id, n); zapisz(); },
    // Gracze jako stworki. opis(id) zwraca { stan, slowa, dopisek, znak }.
    ekipa: (ids, opis = () => ({})) => el('ul', { class: 'ekipa' + (ids.length > 8 ? ' tlum' : '') }, ids.map(i => { const g = stan.gracze[i], o = opis(i) || {}; return el('li', { class: o.stan || '' },
      o.slowa?.length ? el('div', { class: 'dymek' }, o.slowa.map(s => el('span', {}, s))) : null,
      stworek(g?.kolor, o.stan || (jest(i) ? '' : 'spi')), el('b', { class: 'im' }, g?.imie || '?'), el('small', {}, jest(i) || o.stan === 'out' ? o.dopisek || '' : 'bez połączenia')); })),
    duzy: (t, f, a = {}) => el('button', { class: 'duzy', onclick: f, ...a }, t), link: (t, f, a = {}) => el('button', { class: 'link', onclick: f, ...a }, t),
    wybor: (o, k, t, l) => el('div', { class: 'ust' }, el('span', {}, t), el('div', { class: 'seg', role: 'group', 'aria-label': t }, l.map(([v, n]) => el('button', { 'aria-pressed': String(o[k] === v), onclick: e => { o[k] = v; zapisz(); e.currentTarget.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, n)))) };

  function odbierz(m) {
    if (typeof m.dev !== 'string' || !/^[\w-]{12}$/.test(m.dev)) return;
    if (m.typ === 'pa') { delete slad[m.dev]; const g = Object.values(stan.gracze).find(g => g.dev === m.dev); if (g) { g.dev = null; gracze(); zapisz(); } return; }
    if (m.typ === 'hej') {
      const imie = String(m.imie || '').trim().replace(/\s+/g, ' ').slice(0, 14); if (!imie) return;
      const w = zaloguj(stan, m.dev, imie, zywy);
      if (!w.id) return siec.wyslij('t/' + m.dev, { faza: w.zajete ? 'zajete' : 'pelno', wer: 0 });
      const swiezy = !zywy(m.dev); slad[m.dev] = Date.now();
      if (w.zmiana) { rozeslij(); return gracze(); }
      if (m.wer !== stan.wer) wyslij(w.id);
      if (swiezy) gracze();
      return;
    }
    const id = Object.keys(stan.gracze).find(i => stan.gracze[i].dev === m.dev);
    if (id && m.typ === 'fw') { slad[m.dev] = Date.now(); if (stan.odl) odlK?.fw(id, m); return; }
    if (!id || !S()?.runda || m.gra !== stan.ktora || m.nr !== S().nr) return;
    slad[m.dev] = Date.now();
    if (m.typ === 'nastepna') { if (S().runda.faza === 'koniec') start(); }
    else if (G().odbierz(S(), id, m, api)) zmiana();
  }
  function start() { const ids = Object.keys(stan.gracze); if (ids.length < G().min) return; G().start(S(), ids, api); zmiana(); }
  // Tryb testowy: boty to gracze z dev „bot…”, które same odpowiadają (G().bot zwraca wiadomość albo null).
  const jestBot = g => g?.dev?.startsWith('bot');
  function boty(n) { let i = 0; while (Object.keys(stan.gracze).length < n && i < 20) { i++; const dev = 'bot' + String(i).padStart(9, '0'); if (Object.values(stan.gracze).some(g => g.dev === dev)) continue; zaloguj(stan, dev, 'Bot ' + i, zywy); slad[dev] = Date.now(); } rozeslij(); gracze(); }
  setInterval(() => { for (const g of Object.values(stan.gracze)) if (jestBot(g)) slad[g.dev] = Date.now(); const s = S(); if (!s?.runda || !G().bot) return;
    for (const [id, g] of Object.entries(stan.gracze)) { if (!jestBot(g)) continue; const m = G().bot(s, id, api); if (m && G().odbierz(s, id, { ...m, gra: stan.ktora, nr: s.nr }, api)) zmiana(); } }, 900);
  function usun(id) {
    const r = S()?.runda, wGrze = r && r.faza !== 'koniec' && r.gracze.includes(id);
    if (!confirm(`Usunąć gracza ${stan.gracze[id].imie}?` + (wGrze ? ' Ta runda zostanie przerwana.' : ''))) return;
    const d = stan.gracze[id].dev; delete stan.gracze[id]; if (d) siec.wyslij('t/' + d, { faza: 'brak', wer: 0 });
    // Skończone rundy trzymają identyfikatory graczy, więc też je czyścimy.
    for (const s of Object.values(stan.gry)) if (s.runda?.gracze.includes(id)) s.runda = null;
    zmiana();
  }
  function qr(kl) { const q = qrcode(0, 'M'); q.addData(link); q.make(); const d = el('div', { class: 'qr ' + kl }); d.innerHTML = q.createSvgTag({ cellSize: 4, margin: 3, scalable: true }); d.dataset.link = link; return d; }
  // Podłoga ze stworkami w menu i w ustawieniach.
  const lista = () => el('ul', { class: 'gracze' }, Object.entries(stan.gracze).sort((a, b) => b[1].wyg - a[1].wyg).map(([id, g]) => { const st = !jest(id) ? 'bez połączenia' : S()?.runda ? G().status(S(), id) : '';
    return el('li', {}, stworek(g.kolor, jest(id) ? '' : 'spi'), el('b', { class: 'im' }, g.imie), el('small', {}, st || (stan.tab.pkt[id] ? stan.tab.pkt[id] + ' pkt' : g.wyg ? wygrane(g.wyg) : '')), el('button', { class: 'x', 'aria-label': 'Usuń: ' + g.imie, title: 'Usuń gracza', onclick: () => usun(id) }, '×')); }));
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
  const doMenu = () => { const r = S()?.runda; if (r && r.faza !== 'koniec' && !confirm('Przerwać rundę i wrócić do menu?')) return; if (S()) S().runda = null; stan.ktora = null; zmiana(); };

  let odlK = null;
  const ids = () => Object.keys(stan.gracze);
  // Ranking wieczoru i nagrody (okno z menu, a przed północą także na ekranie odliczania).
  const tablicaDom = () => { const r = TABLICA.ranking(stan.tab, ids()), n = TABLICA.nagrody(stan.tab, ids()); if (!r.length) return null;
    return el('div', { class: 'tablica' }, el('h2', {}, 'Tablica wieczoru'), el('ol', { class: 'rank' }, r.map(i => el('li', {}, stworek(stan.gracze[i].kolor), el('b', { class: 'im' }, stan.gracze[i].imie), el('span', {}, (stan.tab.pkt[i] || 0) + ' pkt')))),
      n.length ? el('div', { class: 'nagrody' }, n.map(x => el('p', {}, el('b', {}, x.nazwa + ': '), x.ids.map(api.im).join(', '), el('small', {}, ` (${x.wartosc} ${x.za})`)))) : null); };
  function rysuj() {
    odlK?.stop(); odlK = null;
    if (stan.odl) { document.body.dataset.gra = 'odl'; odlK = ODL.ekran(stan, api, { wyjdz: () => { stan.odl = null; zmiana(); }, nagrody: () => tablicaDom() }); return app.replaceChildren(odlK.dom); }
    document.body.dataset.gra = stan.ktora || '';
    if (!stan.ktora) return app.replaceChildren(el('div', { class: 'hol' }, el('section', { class: 'lewa' }, el('h1', {}, 'W co gramy?'),
      el('div', { class: 'kafle' }, Object.entries(GRY).map(([id, g]) => { const k = el('button', { class: 'kafel', 'data-gra': id, onclick: () => { stan.ktora = id; S().runda = null; zmiana(); } }, el('span', { class: 'ryc', 'aria-hidden': 'true' }), el('b', {}, g.nazwa), el('span', {}, g.opis)); k.querySelector('.ryc').append(...g.rycina()); return k; })),
      el('nav', { class: 'stopka' }, api.duzy('Odliczanie do północy', () => { stan.odl = ODL.nowe('polnoc', Date.now()); zmiana(); }, { class: 'duzy drugi sredni' }), tablicaDom() && api.link('Tablica wieczoru', () => { const d = el('dialog', { class: 'szeroki', onclick: () => d.close(), onclose: () => d.remove() }, tablicaDom(), el('p', {}, 'Dotknij, żeby zamknąć.')); document.body.append(d); d.showModal(); }), el('span', { class: 'testowy' }, 'Tryb testowy z botami: ', [4, 5, 6].map(n => api.link('do ' + n, () => boty(n)))), pelny(), przyciskInstaluj(), Object.keys(stan.gracze).length > 0 && api.link('Nowa impreza', () => { if (confirm('Usunąć graczy i wyzerować wygrane?')) { localStorage.removeItem('gry-ekran'); location.reload(); } }))), wejscie(), podloga()));
    if (!S().runda) { const b = el('button', { class: 'duzy', id: 'start', onclick: start }); napisStart(b);
      return app.replaceChildren(el('div', { class: 'hol' }, el('section', { class: 'lewa' }, api.link('Menu gier', doMenu), el('h1', {}, G().nazwa), el('ol', { class: 'jak' }, G().jak.map(x => el('li', {}, x))), b, el('div', { class: 'ustawienia' }, G().ustawienia(S(), api))), wejscie(), podloga())); }
    app.replaceChildren(el('div', { class: 'gra' }, el('header', {}, api.link('Menu gier', doMenu), el('b', {}, G().nazwa), G().naglowek?.(S()),
      api.link('Pokaż kod QR', () => { const d = el('dialog', { onclick: () => d.close(), onclose: () => d.remove() }, qr(''), el('p', {}, 'Zeskanuj i wpisz swoją nazwę. Dotknij, żeby zamknąć.')); document.body.append(d); d.showModal(); }), pelny()),
      el('section', { class: 'scena ' + S().runda.faza }, G().ekran(S(), api).flat().filter(Boolean))));
  }
  zapisz(); siec.start = () => Object.keys(stan.gracze).forEach(wyslij); siec.start(); rysuj(); nieGas();
  setInterval(() => { if (S()?.runda && G().tik?.(S(), api)) zmiana(); }, 250);
  let bylo = ''; setInterval(() => { const t = Object.keys(stan.gracze).map(jest).join(); if (t !== bylo) { bylo = t; gracze(); } }, 2000);
  document.addEventListener('visibilitychange', () => document.hidden || nieGas());
}
