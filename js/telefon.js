// Telefon gracza. Łączy się raz, a grę rysuje moduł wybrany na dużym ekranie.
async function telefon() {
  document.body.className = 'telefon';
  const app = document.getElementById('app'), pokoj = location.hash.slice(3);
  if (!/^[\w-]{22}$/.test(pokoj)) return app.replaceChildren(el('section', {}, el('h1', {}, 'Zły kod'), el('p', {}, 'Zeskanuj kod z ekranu jeszcze raz.')));
  const dev = pamiec.get('gry-dev') || losId(9); pamiec.set('gry-dev', dev);
  let imie = pamiec.get('gry-imie') || '', wszedl = pamiec.get('gry-pokoj') === pokoj && !!imie, v = null, podpis = '', info = '', klucz = '', proba = 0;
  const siec = await polacz(pokoj, 't/' + dev, m => {
    if (!wszedl) return;
    // Każda wiadomość ekranu, też zajete/prosba/brak/pelno, musi mieć rosnącą wersję bez wielkiego skoku,
    // inaczej podrobiona wiadomość z wersją z kosmosu zamroziłaby albo wyrzuciła telefon.
    if (!czyPrzyjacWer(v?.wer ?? null, m.wer)) return;
    if (m.faza === 'zajete' || m.faza === 'prosba') { v = null; podpis = ''; return rysuj(m.faza); }
    if (m.faza === 'brak' || m.faza === 'pelno') { info = m.faza === 'pelno' ? 'W grze jest już 20 osób.' : 'Usunięto Cię z gry. Możesz wejść ponownie.'; return wyjdz(); }
    if (v && m.faza !== 'odl' && (m.gra !== v.gra || m.nr !== v.nr || m.faza !== v.faza)) navigator.vibrate?.(60);
    const k = [m.gra, m.nr, m.kol].join(); if (k !== klucz) { klucz = k; api.szkic = ''; }
    v = m; if (m.zostalo != null) api.koniecCzasu = Date.now() + m.zostalo * 1000;
    // Nie odświeżaj, gdy nic się dla gracza nie zmieniło (np. właśnie pisze).
    const { wer, zostalo, ...reszta } = m, p = JSON.stringify(reszta); if (p !== podpis) { podpis = p; rysuj(); }
  });
  const hej = () => wszedl && siec.wyslij('ekran', { typ: 'hej', dev, imie, wer: v?.wer ?? 0 });
  const wyjdz = () => { wszedl = false; v = null; podpis = ''; pamiec.set('gry-pokoj', null); rysuj(); };
  const api = { szkic: '', koniecCzasu: 0, wyslij: t => siec.wyslij('ekran', { ...t, dev }),
    // Wysyła ponownie, aż ekran potwierdzi nowym stanem.
    pewnie(tresc, ok) { const { gra, nr, kol } = v, moja = ++proba; let n = 0; const f = () => { if (moja !== proba || !v || v.gra !== gra || v.nr !== nr || v.kol !== kol || ok(v) || n++ > 20) return; siec.wyslij('ekran', { ...tresc, dev, gra, nr, kol }); setTimeout(f, 1500); }; f(); },
    nastepna: () => el('button', { class: 'duzy', onclick: e => { e.currentTarget.disabled = true; api.pewnie({ typ: 'nastepna' }, x => x.faza !== 'koniec'); } }, 'Następna runda'),
    // Lista odpowiedzi do dotknięcia: [[id, tekst, dopisek, klasa]]
    odpowiedzi: (l, wybrane, wyslij, kl = '') => el('div', { class: 'wybor ' + kl }, l.map(([i, n, d, k, kol]) => el('button', { class: k || '', 'aria-pressed': String(wybrane === i), onclick: e => { e.currentTarget.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); wyslij(i); } }, kol != null && stworek(kol), el('span', {}, n, d && el('small', {}, d))))) };
  siec.start = hej; setInterval(hej, 3000);
  setInterval(() => { const z = document.getElementById('zegar'); if (z) z.textContent = minuty(api.koniecCzasu); }, 250);

  function rysuj(stan) {
    document.body.dataset.gra = v?.faza === 'odl' ? 'odl' : v?.gra || ''; let t;
    const wyloguj = el('button', { class: 'link', onclick: () => { siec.wyslij('ekran', { typ: 'pa', dev }); info = ''; wyjdz(); } }, 'Zmień nazwę');
    if (!wszedl) {
      const pole = el('input', { id: 'imie', maxlength: 14, autocomplete: 'nickname', required: true, value: imie, enterkeyhint: 'go' });
      t = [el('h1', {}, 'Wpisz swoją nazwę'), info && el('p', { class: 'info', role: 'alert' }, info), el('form', { onsubmit: e => { e.preventDefault(); imie = pole.value.trim(); if (!imie) return; info = ''; wszedl = true; pamiec.set('gry-imie', imie); pamiec.set('gry-pokoj', pokoj); nieGas(); hej(); rysuj(); } },
        el('label', { for: 'imie' }, 'Nazwa'), pole, el('button', { class: 'duzy' }, 'Wchodzę')), el('p', {}, 'Wracasz do gry? Wpisz tę samą nazwę co wcześniej.')];
    } else if (stan === 'zajete') t = [el('h1', {}, `„${imie}” już gra`), el('p', {}, 'Jeśli to Ty, zamknij grę na drugim telefonie albo karcie i poczekaj kilka sekund.'), wyloguj];
    else if (stan === 'prosba') t = [el('h1', {}, 'Czekam na zgodę ekranu'), el('p', {}, `Nazwa „${imie}” grała już na innym telefonie. Host musi kliknąć „Zezwól” na dużym ekranie, żeby przejęcie doszło do skutku.`), wyloguj];
    else if (!v) t = [el('h1', {}, 'Łączę z ekranem…'), el('p', {}, 'Sprawdź, czy strona jest otwarta na laptopie.'), wyloguj];
    else if (v.faza === 'menu') t = [stworek(v.ja.kolor), el('h1', {}, 'Jesteś w środku!'), el('p', {}, 'To Twój stworek. Grę wybieracie na dużym ekranie, telefon przełączy się sam.'), wyloguj, przyciskInstaluj()];
    else if (v.faza === 'odl') t = ODL.telefon(v, api);
    else if (v.faza === 'lobby') t = [el('h1', {}, GRY[v.gra].nazwa), el('ol', { class: 'jak' }, GRY[v.gra].jak.map(x => el('li', {}, x))), el('p', {}, 'Czekamy na start na dużym ekranie.'), wyloguj];
    else if (v.faza === 'czekaj') t = [el('h1', {}, 'Runda już trwa'), el('p', {}, 'Wchodzisz do gry w następnej.')];
    else t = GRY[v.gra].telefon(v, api);
    app.replaceChildren(...[v?.ja && el('header', {}, stworek(v.ja.kolor), el('b', {}, v.ja.imie), el('span', {}, wygrane(v.ja.wyg || 0))), el('section', { class: v?.faza || '' }, t.flat().filter(Boolean))].filter(Boolean));
  }
  rysuj(); hej();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && wszedl) nieGas(); });
}
