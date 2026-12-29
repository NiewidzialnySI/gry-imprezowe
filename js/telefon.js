// Telefon gracza. Łączy się raz, a grę rysuje moduł wybrany na dużym ekranie.
async function telefon() {
  document.body.className = 'telefon';
  const app = document.getElementById('app'), pokoj = location.hash.slice(3);
  if (!/^[\w-]{22}$/.test(pokoj)) return app.replaceChildren(el('section', {}, el('h1', {}, 'Zły kod'), el('p', {}, 'Zeskanuj kod z ekranu jeszcze raz.')));
  const dev = pamiec.get('gry-dev') || losId(9); pamiec.set('gry-dev', dev);
  let imie = pamiec.get('gry-imie') || '', wszedl = pamiec.get('gry-pokoj') === pokoj && !!imie, v = null, podpis = '', info = '', klucz = '', proba = 0;
  let transport = null;
  // Postać z kreatora: zapamiętana na telefonie, host waliduje id opcji.
  let postac = walidujPostac(pamiec.get('gry-postac')), postacZmieniona = false, edycja = false;
  const siec = await polacz(pokoj, 't/' + dev, m => {
    if (m.typ === 'rtc') return transport?.sygnalizacja(m);
    if (m.typ === 'ping') return siec.wyslij('ekran', { typ: 'pong', dev, id: m.id, t: m.t });
    odbierzWidok(m);
  });
  // WebRTC do dużego ekranu (sygnalizacja i zapas przez MQTT). Widoki przychodzą kanałem pewnym
  // albo MQTT, akcje wychodzą kanałem według klasyfikacji w js/transport.js.
  transport = TRANSPORT.telefon({
    sygnal: m => siec.wyslij('ekran', { typ: 'rtc', dev, ...m }),
    naWidok: m => odbierzWidok(m),
  });
  window.__rtc = transport;
  function odbierzWidok(m) {
    if (!wszedl) return;
    // Każda wiadomość ekranu, też zajete/prosba/brak/pelno, musi mieć rosnącą wersję bez wielkiego skoku,
    // inaczej podrobiona wiadomość z wersją z kosmosu zamroziłaby albo wyrzuciła telefon.
    if (!czyPrzyjacWer(v?.wer ?? null, m.wer)) return;
    if (m.faza === 'zajete' || m.faza === 'prosba') { v = null; podpis = ''; return rysuj(m.faza); }
    if (m.faza === 'brak' || m.faza === 'pelno') { info = m.faza === 'pelno' ? 'W grze jest już 20 osób.' : 'Usunięto Cię z gry. Możesz wejść ponownie.'; return wyjdz(); }
    if (v && m.faza !== 'odl' && (m.gra !== v.gra || m.nr !== v.nr || m.faza !== v.faza)) navigator.vibrate?.(60);
    const k = [m.gra, m.nr, m.kol].join(); if (k !== klucz) { klucz = k; api.szkic = ''; }
    v = m; if (m.ja?.postac && !edycja) { postac = walidujPostac(m.ja.postac); pamiec.set('gry-postac', postac); } if (m.zostalo != null) api.koniecCzasu = Date.now() + m.zostalo * 1000;
    // Nie odświeżaj, gdy nic się dla gracza nie zmieniło (np. właśnie pisze).
    const { wer, zostalo, ...reszta } = m, p = JSON.stringify(reszta); if (p !== podpis) { podpis = p; rysuj(); }
  }
  const hej = () => wszedl && siec.wyslij('ekran', { typ: 'hej', dev, imie, wer: v?.wer ?? 0, postac, nowaPostac: postacZmieniona });
  const wyjdz = () => { wszedl = false; edycja = false; v = null; podpis = ''; transport.zamknij(); pamiec.set('gry-pokoj', null); rysuj(); };
  // Akcja jednorazowa idzie WebRTC i MQTT naraz (ekran deduplikuje po _aid, wygrywa szybsza droga,
  // zerwanie kanału nie gubi akcji). Sterowanie ciągłe tylko jedną drogą: WebRTC, a bez niego MQTT.
  const wyslijAkcje = m => { const poszlo = transport.wyslijAkcje(m); if (!poszlo || TRANSPORT.kanalAkcji(m) === 'pewny') siec.wyslij('ekran', m); };
  const api = { szkic: '', koniecCzasu: 0, wyslij: t => wyslijAkcje({ ...t, dev, _aid: losId(6) }),
    // Wysyła ponownie, aż ekran potwierdzi nowym stanem. Ten sam _aid przy ponowieniach,
    // więc ekran wykona akcję raz, którąkolwiek drogą dojdzie najpierw.
    pewnie(tresc, ok) { const { gra, nr, kol } = v, moja = ++proba, aid = losId(6); let n = 0; const f = () => { if (moja !== proba || !v || v.gra !== gra || v.nr !== nr || v.kol !== kol || ok(v) || n++ > 20) return; wyslijAkcje({ ...tresc, dev, gra, nr, kol, _aid: aid }); setTimeout(f, 1500); }; f(); },
    nastepna: () => el('button', { class: 'duzy', onclick: e => { e.currentTarget.disabled = true; api.pewnie({ typ: 'nastepna' }, x => x.faza !== 'koniec'); } }, 'Następna runda'),
    // Lista odpowiedzi do dotknięcia: [[id, tekst, dopisek, klasa]]
    odpowiedzi: (l, wybrane, wyslij, kl = '') => el('div', { class: 'wybor ' + kl }, l.map(([i, n, d, k, kol]) => el('button', { class: k || '', 'aria-pressed': String(wybrane === i), onclick: e => { e.currentTarget.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); wyslij(i); } }, kol != null && stworek(kol), el('span', {}, n, d && el('small', {}, d))))) };
  siec.start = hej; setInterval(hej, 3000);
  setInterval(() => { const z = document.getElementById('zegar'); if (z) z.textContent = minuty(api.koniecCzasu); }, 250);

  // Kreator postaci: podgląd na żywo i rzędy opcji. Nazwa wybranej opcji jest widoczna
  // przy etykiecie rzędu, przyciski mają ją też w aria-label.
  function kreator() {
    const podglad = el('div', { class: 'kreator-podglad' }, stworek(postac));
    const rzad = (etykieta, lista, pole, ikona) => {
      const nazwa = el('b', {}, lista.find(o => o.id === postac[pole])?.nazwa || '');
      return el('div', { class: 'kreator-rzad' }, el('span', { class: 'kreator-etykieta' }, etykieta + ': ', nazwa),
        el('div', { class: 'kreator-opcje', role: 'group', 'aria-label': etykieta }, lista.map(o =>
          el('button', { type: 'button', class: 'kreator-opcja', 'aria-label': etykieta + ': ' + o.nazwa, 'aria-pressed': String(postac[pole] === o.id),
            onclick: e => { postac = { ...postac, [pole]: o.id }; postacZmieniona = true; pamiec.set('gry-postac', postac);
              podglad.replaceChildren(stworek(postac)); nazwa.textContent = o.nazwa;
              e.currentTarget.parentNode.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, ikona(o)))));
    };
    const losowa = () => ({ ksztalt: POSTAC.ksztalty[los(POSTAC.ksztalty.length)].id, kolor: POSTAC.kolory[los(POSTAC.kolory.length)].id,
      oczy: POSTAC.oczy[los(POSTAC.oczy.length)].id, dodatek: POSTAC.dodatki[los(POSTAC.dodatki.length)].id });
    const pomoc = (tekst, f) => el('button', { type: 'button', class: 'kreator-pomoc', 'aria-label': tekst + ' postać', onclick: () => { postac = f(); postacZmieniona = true; pamiec.set('gry-postac', postac); rysuj(edycja ? 'edycja' : undefined); } }, tekst);
    return [podglad,
      rzad('Kształt', POSTAC.ksztalty, 'ksztalt', o => stworek({ ...postac, ksztalt: o.id })),
      rzad('Kolor', POSTAC.kolory, 'kolor', o => { const s = el('span', { class: 'kreator-probka' }); s.style.background = o.hex; return s; }),
      rzad('Oczy', POSTAC.oczy, 'oczy', o => stworek({ ...postac, oczy: o.id })),
      rzad('Dodatek', POSTAC.dodatki, 'dodatek', o => stworek({ ...postac, dodatek: o.id })),
      el('div', { class: 'kreator-pomoce' }, pomoc('Losuj', losowa), pomoc('Domyślna', () => domyslnaPostac(0)))];
  }
  const zmienPostac = () => el('button', { class: 'duzy drugi', onclick: () => { postac = walidujPostac(v.ja.postac); edycja = true; rysuj('edycja'); } }, 'Zmień postać');

  function rysuj(stan) {
    if (edycja && !stan && v && ['menu', 'lobby'].includes(v.faza)) return; // nie przerysowuj kreatora spod palca
    if (edycja && v && !['menu', 'lobby'].includes(v.faza)) edycja = false;
    document.body.dataset.gra = v?.faza === 'odl' ? 'odl' : v?.gra || ''; let t;
    const wyloguj = el('button', { class: 'link', onclick: () => { siec.wyslij('ekran', { typ: 'pa', dev }); info = ''; wyjdz(); } }, 'Zmień nazwę');
    if (!wszedl) {
      const pole = el('input', { id: 'imie', maxlength: 14, autocomplete: 'nickname', required: true, value: imie, enterkeyhint: 'go', oninput: () => { imie = pole.value; } });
      const [podglad, ...opcje] = kreator(), pomoce = opcje.pop();
      t = [info && el('p', { class: 'info', role: 'alert' }, info),
        el('form', { onsubmit: e => { e.preventDefault(); imie = pole.value.trim(); if (!imie) return; info = ''; wszedl = true; pamiec.set('gry-imie', imie); pamiec.set('gry-pokoj', pokoj); pamiec.set('gry-postac', postac); nieGas(); hej(); rysuj(); } },
          el('div', { class: 'kreator-gora' }, podglad, el('div', { class: 'kreator-nazwa' }, el('label', { for: 'imie' }, 'Nazwa'), pole,
            el('p', { class: 'kreator-podpowiedz' }, 'Wracasz? Ta sama nazwa co wcześniej.'))),
          opcje, el('div', { class: 'kreator-dol' }, pomoce, el('button', { class: 'duzy' }, 'Wchodzę')))];
    } else if (edycja) {
      const [podglad, ...opcje] = kreator();
      t = [el('div', { class: 'kreator-gora' }, podglad, el('div', { class: 'kreator-nazwa' }, el('h1', { class: 'mniejszy' }, 'Zmień postać'),
          el('button', { class: 'duzy', onclick: () => { edycja = false; postacZmieniona = true; pamiec.set('gry-postac', postac); wyslijAkcje({ typ: 'postac', dev, postac, _aid: losId(6) }); rysuj(); } }, 'Zapisz postać'),
          el('button', { class: 'link', onclick: () => { edycja = false; postac = walidujPostac(v?.ja?.postac); pamiec.set('gry-postac', postac); rysuj(); } }, 'Wróć bez zmian'))),
        opcje];
    } else if (stan === 'zajete') t = [el('h1', {}, `„${imie}” już gra`), el('p', {}, 'Jeśli to Ty, zamknij grę na drugim telefonie albo karcie i poczekaj kilka sekund.'), wyloguj];
    else if (stan === 'prosba') t = [el('h1', {}, 'Czekam na zgodę ekranu'), el('p', {}, `Nazwa „${imie}” grała już na innym telefonie. Host musi kliknąć „Zezwól” na dużym ekranie, żeby przejęcie doszło do skutku.`), wyloguj];
    else if (!v) t = [el('h1', {}, 'Łączę z ekranem…'), el('p', {}, 'Sprawdź, czy strona jest otwarta na laptopie.'), wyloguj];
    else if (v.faza === 'menu') t = [stworek(v.ja), el('h1', {}, 'Jesteś w środku!'), el('p', {}, 'To Twój stworek. Grę wybieracie na dużym ekranie, telefon przełączy się sam.'), zmienPostac(), wyloguj, przyciskInstaluj()];
    else if (v.faza === 'odl') t = ODL.telefon(v, api);
    else if (v.faza === 'lobby') t = [el('h1', {}, GRY[v.gra].nazwa), el('ol', { class: 'jak' }, GRY[v.gra].jak.map(x => el('li', {}, x))), el('p', {}, 'Czekamy na start na dużym ekranie.'), zmienPostac(), wyloguj];
    else if (v.faza === 'czekaj') t = [el('h1', {}, 'Runda już trwa'), el('p', {}, 'Wchodzisz do gry w następnej.')];
    else t = GRY[v.gra].telefon(v, api);
    app.replaceChildren(...[v?.ja && el('header', {}, stworek(v.ja), el('b', {}, v.ja.imie), el('span', {}, wygrane(v.ja.wyg || 0))), el('section', { class: !wszedl || edycja ? 'kreator' : v?.faza || '' }, t.flat().filter(Boolean))].filter(Boolean));
  }
  rysuj(); hej();
  setTimeout(() => { if (wszedl) transport.wznow(); }, 1000); // reload telefonu: poproś o nową ofertę
  document.addEventListener('visibilitychange', () => { if (!document.hidden && wszedl) { nieGas(); transport.wznow(); hej(); } });
  addEventListener('online', () => { if (wszedl) { transport.wznow(); hej(); } });
}
