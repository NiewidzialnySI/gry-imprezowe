// 5 sekund: trzy odpowiedzi w pięć sekund, reszta ekipy ocenia. Gracze mają życia, ostatni z życiem wygrywa.
(() => {
  const P = PIEC, KAT = PIEC_KATEGORIE; let A = null;
  const zy = (r, id) => r.zycia[id] || 0, serca = (r, id, max) => '♥'.repeat(zy(r, id)) + '♡'.repeat(Math.max(0, max - zy(r, id)));
  const nowaTura = (S, id) => { const r = S.runda; P.tura(r, id, KAT, los, Date.now()); r.fs = Date.now(); };
  const koniecGry = (S, a) => { const r = S.runda; if (r.faza !== 'koniec' || r.zapisano) return; r.zapisano = true; Object.entries(P.punkty(r)).forEach(([id, n]) => a?.punkty(id, 'piec', n)); if (r.miejsca[0]) a?.odznaka('zyciowy', r.miejsca[0], 1); };
  const werdyktHosta = (S, ok, a) => { const r = S.runda; P.rozstrzygnij(r, ok); r.fs = Date.now(); koniecGry(S, a); };
  const los_ = l => l[los(l.length)];
  const zegar5 = r => Math.max(0, Math.ceil(((r.pauza != null ? Date.now() + r.pauza : r.koniecCzasu) - Date.now()) / 1000));
  // Czytanie polecenia na głos tylko na dużym ekranie: nagranie MP3 z gry/piec-glos/ (plik .mp3.b64,
  // czyli base64, bo tak pliki trafiają do repo). Telefony niczego nie pobierają. Przy wyłączonym czytaniu
  // albo błędzie nagrania faza czytania trwa cicho tyle, ile trzeba na przeczytanie tekstu (3–6 s, logika gry).
  const polecenie = r => (r.karta === 'wspolpraca' || r.karta === 'ryzyko' ? P.OPISY[r.karta][0] + '. ' : '') + KAT[r.kat].tekst;
  const nagrania = new Map(); // ścieżka -> Promise z adresem zdekodowanego nagrania (Blob URL), żeby „Czytaj jeszcze raz” grało od razu
  let odtwarzane = null; // { nr, audio } bieżącego czytania na tym ekranie; null po odświeżeniu hosta w trakcie czytania
  const zatrzymajNagranie = () => { const o = odtwarzane; odtwarzane = null; if (o?.audio) { o.audio.onended = o.audio.onerror = null; try { o.audio.pause(); } catch {} } };
  function adresNagrania(sciezka) {
    if (!nagrania.has(sciezka)) {
      const pobieranie = (async () => {
        const odp = await fetch(sciezka); if (!odp.ok) throw new Error('brak nagrania ' + sciezka);
        const bin = atob((await odp.text()).replace(/\s+/g, '')), bajty = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bajty[i] = bin.charCodeAt(i);
        return URL.createObjectURL(new Blob([bajty], { type: 'audio/mpeg' }));
      })();
      nagrania.set(sciezka, pobieranie);
      pobieranie.catch(() => { if (nagrania.get(sciezka) === pobieranie) nagrania.delete(sciezka); }); // błąd nie blokuje ponownej próby
    }
    return nagrania.get(sciezka);
  }
  // Start fazy czytania; odliczanie rusza dopiero po końcu nagrania albo po czasie na przeczytanie (tik).
  function rozpocznij(S) {
    const r = S.runda, tekst = polecenie(r);
    zatrzymajNagranie();
    if (S.czyta === false) return P.rozpocznijCzytanie(r, Date.now(), tekst, false) != null;
    const nr = P.rozpocznijCzytanie(r, Date.now(), tekst, true); if (nr == null) return false;
    const o = { nr, audio: null }; odtwarzane = o;
    // Błąd pobrania, dekodowania albo odtwarzania (też zablokowany autoplay): cichy czas na czytanie.
    // Spóźniony błąd po zmianie tury, ponownym czytaniu albo zatrzymaniu nic nie robi.
    const blad = () => { if (odtwarzane !== o) return; odtwarzane = null; if (S.runda === r && P.cicheCzytaniePoBledzie(r, Date.now(), tekst, nr)) A?.zmiana(); };
    adresNagrania(P.plikNagrania(r.kat, r.karta)).then(adres => {
      if (odtwarzane !== o || S.runda !== r || r.faza !== 'czyta' || r.czytanie?.nr !== nr) return; // tura zdążyła się zmienić
      const audio = new Audio(adres); o.audio = audio;
      audio.onended = () => { if (odtwarzane === o) odtwarzane = null; if (S.runda === r && P.zakonczCzytanie(r, Date.now(), nr)) A?.zmiana(); };
      audio.onerror = blad;
      audio.play()?.catch(blad);
    }).catch(blad);
    return true;
  }

  GRY.piec = {
    nazwa: '5 sekund', opis: 'Trzy odpowiedzi w pięć sekund. Ekipa głosuje, ostatni z życiem wygrywa', min: 4,
    jak: ['Aktywny gracz naciska START. Kategoria pokazuje się na ekranie i jest czytana na głos z nagrania, a 5 sekund na trzy odpowiedzi rusza dopiero po przeczytaniu.', 'Głosują wszyscy poza aktywnym i partnerem, także odpadli jako widzowie. Większość wygrywa, remis rozstrzyga host (bez decyzji przez 30 sekund: niezaliczone).', 'Zaliczone: aktywny wskazuje następnego. Niezaliczone: traci życie, a następnego wskazuje host. Wygrywa ostatni z życiem.', 'Karty specjalne: współpraca i podwójne ryzyko to 6 odpowiedzi w 10 sekund, zamiana oddaje turę innej osobie, a kradzież życia po sukcesie pozwala zabrać życie zamiast wskazywać następnego.'],
    rycina: () => [stworek(5), stworek(2, 'out'), stworek(8)],
    nowy: () => ({ nr: 0, runda: null, zycia: 3, karty: true, dzwiek: true, czyta: true }),
    ustawienia: (S, a) => (A = a, zatrzymajNagranie(), [a.wybor(S, 'zycia', 'Życia na start', [[1, '1'], [3, '3'], [5, '5']]), a.wybor(S, 'karty', 'Karty specjalne', [[true, 'tak'], [false, 'nie']]), a.wybor(S, 'czyta', 'Czytanie polecenia na głos', [[true, 'tak'], [false, 'nie']]), a.wybor(S, 'dzwiek', 'Dźwięk odliczania', [[true, 'tak'], [false, 'nie']]), el('p', { class: 'mini' }, `Potrzeba minimum 4 graczy. Przy ${6 + 1} i więcej gra się nadal, ale radzimy zostać przy 4–6. Karty: współpraca, podwójne ryzyko, zamiana i kradzież życia. Polecenie czyta nagranie na dużym ekranie; przy wyłączonym czytaniu albo błędzie nagrania ekran daje czas na ciche przeczytanie.`)]),
    start(S, ids, a) { A = a || A; DZWIEK.wl = S.dzwiek; DZWIEK.wlacz(); zatrzymajNagranie(); S.nr++; const g = tasuj(P.sklad(ids, i => a.zywy(i), 4)); S.runda = P.nowa(g, S.zycia, Date.now(), S.karty); nowaTura(S, g[0]); },
    odbierz(S, id, m, a) {
      A = a || A; const r = S.runda; if (m.kol !== r.tura) return false;
      if (m.typ === 'start' && r.faza === 'gotowy' && id === r.aktywny) { rozpocznij(S); return true; }
      if (m.typ === 'cel' && r.faza === 'karta') { const o = P.cel(r, id, m.cel); if (o) r.fs = Date.now(); return o; }
      if (m.typ === 'glos') return P.glosuj(r, id, m.tak);
      if (m.typ === 'wybierz' && r.faza === 'wybor') { const o = P.wybierz(r, id, m.cel, KAT, los, Date.now(), !!m.kradnij); if (o) { r.fs = Date.now(); koniecGry(S, A); } return o; }
      if (m.typ === 'zabierz' && r.faza === 'cel') { const o = P.zabierz(r, id, m.cel, KAT, los, Date.now()); if (o) { r.fs = Date.now(); koniecGry(S, A); } return o; }
      return false;
    },
    tik(S, a) {
      A = a || A; const r = S.runda, t = Date.now(); if (!r) return false; if (r.faza !== r.fz) { r.fz = r.faza; r.fs = t; }
      const zyw = i => a.zywy(i); if (zyw(r.aktywny)) r.bp = null;
      if (r.faza === 'czyta') {
        // Koniec czasu na czytanie (albo twardy limit nagrania): odliczanie rusza, spóźniony koniec nagrania już nic nie zrobi.
        // Nagranie, którego lokalnie nie ma (odświeżenie ekranu w trakcie czytania, zgubiony koniec), też kończy
        // czytanie po 2 s, żeby gra nie wisiała do twardego limitu.
        const graNagranie = odtwarzane?.nr === r.czytanie?.nr && (!odtwarzane.audio || !odtwarzane.audio.ended);
        const brakNagrania = r.czytanie?.mowa && t - r.czytanie.od > 2000 && !graNagranie;
        if (P.koniecCzytania(r, t) || brakNagrania) { zatrzymajNagranie(); P.zakonczCzytanie(r, t, r.czytanie.nr); return true; }
      } else if (r.faza === 'mow') {
        const z = document.getElementById('zegar5'), s = zegar5(r); if (z) { z.textContent = s; z.classList.toggle('malo', s <= 2 && r.pauza == null); if (r.ost !== s && r.pauza == null) { r.ost = s; if (s > 0) DZWIEK.tik(s); } }
        if (r.pauza == null && t >= r.koniecCzasu) { DZWIEK.koniec(); r.faza = 'glos'; r.start = t; r.fz = 'glos'; r.fs = t; return true; }
      } else if (r.faza === 'spor') {
        if (t - r.fs > P.SPOR) { werdyktHosta(S, false, A); return true; } // remis bez decyzji hosta = niezaliczone
      } else if (r.faza === 'glos') {
        const v = P.glosujacy(r).filter(zyw), wszyscy = v.every(i => r.glosy[i] != null);
        if (wszyscy || t - r.fs > P.GLOSOWANIE) { const w = P.werdykt(r); if (w === null) { r.faza = 'spor'; r.fs = t; } else werdyktHosta(S, w, A); return true; }
      } else if ((r.faza === 'gotowy' || r.faza === 'karta') && !zyw(r.aktywny)) {
        // Limit liczy się od rozłączenia aktywnego, nie od wejścia w fazę.
        r.bp ??= t; if (t - r.bp > 20000) { r.bp = null; if (r.faza === 'gotowy') nowaTura(S, P.nastepnyPo(r, r.aktywny)); else { P.cel(r, r.aktywny, los_(P.mozliwi(r))); r.fs = t; } return true; }
      }
      else if ((r.faza === 'wybor' || r.faza === 'cel') && t - r.fs > (r.chooser && zyw(r.chooser) ? 45000 : 60000)) { const c = los_(P.mozliwi(r)); if (r.faza === 'wybor') P.wybierz(r, r.chooser, c, KAT, los, t); else P.zabierz(r, r.aktywny, c, KAT, los, t); r.fs = t; koniecGry(S, A); return true; }
      return false;
    },
    status(S, id) { const r = S.runda; if (!r.gracze.includes(id)) return 'od następnej'; return serca(r, id, S.zycia) + (r.faza === 'koniec' ? '' : id === r.aktywny ? ' ▶ gra' : id === r.partner ? ' partner' : ''); },
    naglowek: S => S.runda.faza === 'koniec' ? null : el('span', { class: 'bilans' }, 'Tura ', el('b', {}, S.runda.tura)),
    widok(S, id) {
      const r = S.runda; if (!r) return { faza: 'lobby', nr: S.nr }; if (!r.gracze.includes(id)) return { faza: 'czekaj', nr: S.nr };
      const im = i => S.gracze[i]?.imie || '?', b = { nr: S.nr, kol: r.tura, zycia: zy(r, id), zyje: zy(r, id) > 0, ja: r.aktywny === id, partner: r.partner === id, aktywny: im(r.aktywny), partnerImie: r.partner ? im(r.partner) : '', karta: r.karta ? P.OPISY[r.karta] : null };
      const lista = (l) => l.map(i => [i, im(i), serca(r, i, S.zycia), '', S.gracze[i]?.postac]);
      if (r.faza === 'karta') return { ...b, faza: 'karta', kandydaci: r.aktywny === id ? lista(P.mozliwi(r)) : [] };
      if (r.faza === 'gotowy') return { ...b, faza: 'gotowy' };
      if (r.faza === 'czyta') return { ...b, faza: 'czyta', mowa: !!r.czytanie?.mowa, kat: r.aktywny === id || r.partner === id ? KAT[r.kat].tekst : '' };
      if (r.faza === 'mow') return { ...b, faza: 'mow', kat: r.aktywny === id || r.partner === id ? KAT[r.kat].tekst : '', zostalo: r.pauza != null ? r.pauza / 1000 : Math.max(0, (r.koniecCzasu - Date.now()) / 1000), stop: r.pauza != null };
      if (r.faza === 'glos') return { ...b, faza: 'glos', kat: KAT[r.kat].tekst, moj: r.glosy[id] ?? null, glosuje: P.glosujacy(r).includes(id), oddane: Object.keys(r.glosy).length, uprawnieni: P.glosujacy(r).length };
      if (r.faza === 'spor') return { ...b, faza: 'spor' };
      if (r.faza === 'wybor') return { ...b, faza: 'wybor', wybiera: r.chooser === id, wynik: r.wynik, lista: r.chooser === id ? lista(P.mozliwi(r)) : [], kradziez: r.karta === 'kradziez' && r.wynik === true };
      if (r.faza === 'cel') return { ...b, faza: 'cel', wybiera: r.chooser === id, lista: r.chooser === id ? lista(P.mozliwi(r)) : [] };
      return { ...b, faza: 'koniec', miejsce: P.miejsce(r, id) };
    },
    ekran(S, a) {
      A = a; const r = S.runda, im = a.im, k = r.faza === 'koniec' ? null : KAT[r.kat], lead = t => el('p', { class: 'lead' }, t), max = S.zycia;
      const ekipa = () => a.ekipa(r.gracze, i => ({ dopisek: this.status(S, i), stan: zy(r, i) ? '' : 'out' }));
      const karta = r.karta && r.faza !== 'koniec' ? el('p', { class: 'info' }, el('b', {}, 'Karta: ' + P.OPISY[r.karta][0]), ['czyta', 'mow'].includes(r.faza) ? '' : ': ' + P.OPISY[r.karta][1]) : null;
      const hostWybor = (f, etykieta, pominEtykieta) => el('div', { class: 'dol' }, el('span', {}, etykieta), P.mozliwi(r).map(i => a.link(im(i), () => { f(i); a.zmiana(); })), a.link(pominEtykieta, () => { pomin(); a.zmiana(); }));
      const pomin = () => { zatrzymajNagranie(); P.pomin(r, KAT, los, Date.now()); r.fs = Date.now(); };
      const gdzie = r.partner ? `${im(r.aktywny)} i ${im(r.partner)}` : im(r.aktywny);
      if (r.faza === 'karta') return [el('div', { class: 'glowa' }, el('h1', {}, P.OPISY[r.karta][0]), lead(P.OPISY[r.karta][1]), lead(`${im(r.aktywny)} wybiera osobę na telefonie.`)), ekipa(), hostWybor(i => { P.cel(r, r.aktywny, i); r.fs = Date.now(); }, 'Awaryjnie host wskazuje:', 'Pomiń gracza (bez odpowiedzi)')];
      if (r.faza === 'gotowy') return [el('div', { class: 'glowa' }, el('h1', {}, `Teraz: ${gdzie}`), lead(S.gracze[r.aktywny]?.dev?.startsWith('bot') ? 'Bot zaczyna sam za chwilę. Czas ruszy po przeczytaniu polecenia.' : 'Kategoria pojawi się po starcie. Czas ruszy po przeczytaniu polecenia. Naciśnij START na telefonie albo tutaj.'), karta), ekipa(), el('div', { class: 'dol' }, a.duzy('Pokaż kategorię i start', () => { DZWIEK.wlacz(); rozpocznij(S); a.zmiana(); }), a.link('Pomiń gracza (bez odpowiedzi)', () => { pomin(); a.zmiana(); }))];
      if (r.faza === 'czyta') return [el('div', { class: 'glowa czas' }, el('div', { class: 'zegar czyta' }, 'Czytam…'), el('div', {}, el('h1', { class: 'pyt' }, k.tekst), lead(r.czytanie?.mowa ? `${gdzie}: słuchaj polecenia. Czas ruszy po przeczytaniu.` : `${gdzie}: przeczytaj polecenie. Czas ruszy za chwilę.`), karta)), ekipa(),
        el('div', { class: 'dol' }, S.czyta !== false && a.link('Czytaj jeszcze raz', () => { rozpocznij(S); a.zmiana(); }), a.link('MÓW! Start teraz', () => { zatrzymajNagranie(); P.zakonczCzytanie(r, Date.now(), r.czytanie.nr); a.zmiana(); }), a.link('Pomiń gracza (bez odpowiedzi)', () => { pomin(); a.zmiana(); }))];
      if (r.faza === 'mow') return [el('div', { class: 'glowa czas' }, el('div', { class: 'zegar', id: 'zegar5' }, zegar5(r)), el('div', {}, el('h1', { class: 'pyt' }, k.tekst), lead(r.pauza != null ? 'PAUZA — czas zatrzymany' : `${gdzie}: MÓW!`), karta)), ekipa(),
        el('div', { class: 'dol' }, a.link(r.pauza != null ? 'Wznów czas' : 'Zatrzymaj czas', () => { if (r.pauza != null) { r.koniecCzasu = Date.now() + r.pauza; r.pauza = null; } else r.pauza = Math.max(0, r.koniecCzasu - Date.now()); a.zmiana(); }), a.link('Od nowa: czytaj i licz czas', () => { rozpocznij(S); a.zmiana(); }), a.link('Koniec czasu', () => { r.faza = 'glos'; r.start = Date.now(); a.zmiana(); }), a.link('Pomiń gracza (bez odpowiedzi)', () => { pomin(); a.zmiana(); }))];
      if (r.faza === 'glos' || r.faza === 'spor') { const c = P.policz(r), v = P.glosujacy(r).filter(i => a.zywy(i) || r.glosy[i] != null).length;
        return [el('div', { class: 'glowa' }, el('h1', { class: 'pyt' }, k.tekst), lead(r.faza === 'spor' ? `Remis ${c.tak}:${c.nie}. Host rozstrzyga — bez decyzji za 30 sekund: niezaliczone.` : `Czy ${gdzie} zaliczył${r.partner ? 'i' : '(a)'}? Zaliczone: ${c.tak} · Niezaliczone: ${c.nie} · oddano ${c.tak + c.nie} z ${v}`)), ekipa(), el('div', { class: 'dol' }, a.duzy('Host: Zalicz', () => { werdyktHosta(S, true, a); a.zmiana(); }), a.duzy('Host: Odrzuć', () => { werdyktHosta(S, false, a); a.zmiana(); }, { class: 'duzy drugi' }))]; }
      if (r.faza === 'wybor') return [el('div', { class: 'glowa' }, el('h1', {}, r.wynik ? 'Zaliczone!' : r.partner ? (zy(r, r.aktywny) === 0 && zy(r, r.partner) === 0 ? `${im(r.aktywny)} i ${im(r.partner)} odpadają!` : zy(r, r.aktywny) === 0 ? `${im(r.aktywny)} odpada! ${im(r.partner)} traci życie` : zy(r, r.partner) === 0 ? `${im(r.partner)} odpada! ${im(r.aktywny)} traci życie` : `${im(r.aktywny)} i ${im(r.partner)} tracą życie`) : zy(r, r.aktywny) === 0 ? `${im(r.aktywny)} odpada!` : `${im(r.aktywny)} traci życie`), lead(r.chooser ? `${im(r.chooser)} wybiera następnego${r.karta === 'kradziez' ? ' albo zabiera życie' : ''}. Bez wyboru gra sama wskaże następnego.` : 'Host wskazuje następnego gracza. Bez wyboru gra sama wskaże następnego.')), ekipa(), hostWybor(i => { P.wybierz(r, null, i, KAT, los, Date.now()); r.fs = Date.now(); koniecGry(S, a); }, 'Awaryjnie host wskazuje:', r.karta === 'kradziez' && r.wynik ? 'Następny po kolei (bez kradzieży)' : 'Następny po kolei')];
      if (r.faza === 'cel') return [el('div', { class: 'glowa' }, el('h1', {}, 'Sukces! Zabierz komuś życie'), lead(`${im(r.aktywny)} wybiera ofiarę na telefonie.`)), ekipa(), hostWybor(i => { P.zabierz(r, r.aktywny, i, KAT, los, Date.now()); r.fs = Date.now(); koniecGry(S, a); }, 'Awaryjnie host zabiera życie:', 'Pomiń kradzież życia')];
      const m = r.miejsca; return [el('div', { class: 'glowa' }, el('h1', {}, `Wygrywa ${im(m[0])}`)), ekipa(), el('ol', { class: 'ranking' }, m.map((i, j) => el('li', {}, el('b', {}, `${j + 1}. ${im(i)}`), el('span', {}, serca(r, i, max)), el('small', {}, (r.grupy || []).some(g => g.includes(i)) ? 'remis' : j ? 'odpadł(a)' : 'ostatni z życiem')))), el('div', { class: 'dol' }, a.duzy('Następna runda', a.start), a.link('Ustawienia', () => { S.runda = null; a.zmiana(); }))];
    },
    telefon(v, a) {
      const zycia = el('p', { class: 'serca', 'aria-label': 'Życia: ' + v.zycia }, v.zyje ? 'Życia: ' + '♥'.repeat(v.zycia) : 'Odpadłeś. Możesz głosować jako widz.');
      if (v.faza === 'karta') return [el('h1', { class: 'mniejszy' }, v.karta[0]), el('p', {}, v.karta[1]), v.ja ? [el('h2', {}, 'Wybierz osobę'), a.odpowiedzi(v.kandydaci, null, c => a.pewnie({ typ: 'cel', cel: c }, x => x.faza !== 'karta'))] : el('p', {}, `${v.aktywny} wybiera osobę…`), zycia];
      if (v.faza === 'gotowy') return v.ja ? [el('p', {}, 'Twoja kolej. START pokaże kategorię; czas ruszy po przeczytaniu.'), v.karta && el('p', { class: 'info' }, v.karta[0] + ': ' + v.karta[1]), el('button', { class: 'duzy start5', type: 'button', onclick: e => { e.currentTarget.disabled = true; a.pewnie({ typ: 'start' }, x => x.faza !== 'gotowy'); } }, 'START'), zycia] : [el('h1', { class: 'mniejszy' }, `Teraz gra ${v.aktywny}${v.partnerImie ? ' z ' + v.partnerImie : ''}`), el('p', {}, v.partner ? `Jesteś partnerem. START naciska ${v.aktywny}. Przygotuj się.` : `START naciska ${v.aktywny}.`), v.karta && el('p', { class: 'info' }, v.karta[0] + ': ' + v.karta[1]), zycia];
      if (v.faza === 'czyta') return v.ja || v.partner ? [el('div', { class: 'mow czyta' }, 'Czytam…'), el('p', { class: 'tekst-poprz' }, v.kat), v.partner && el('p', {}, `Razem z ${v.aktywny} — mówcie na zmianę.`), el('p', {}, v.mowa ? 'Słuchaj polecenia. Czas ruszy po przeczytaniu.' : 'Przeczytaj polecenie. Czas ruszy za chwilę.')] : [el('h1', {}, 'Czytam…'), el('p', {}, `Kategoria jest na dużym ekranie. Zaraz ocenisz odpowiedź: ${v.aktywny}${v.partnerImie ? ' i ' + v.partnerImie : ''}.`)];
      if (v.faza === 'mow') return v.ja || v.partner ? [el('div', { class: 'mow' }, v.stop ? 'PAUZA' : 'MÓW!'), el('p', { class: 'tekst-poprz' }, v.kat), v.partner && el('p', {}, `Razem z ${v.aktywny} — mówcie na zmianę.`), el('div', { class: 'zegar', id: 'zegar' }, v.stop ? 'PAUZA' : minuty(a.koniecCzasu))] : [el('h1', {}, `${v.aktywny} mówi…`), el('p', {}, 'Słuchaj uważnie. Zaraz ocenisz odpowiedź.')];
      if (v.faza === 'glos') return v.glosuje ? [el('p', { class: 'tekst-poprz' }, v.kat), el('p', {}, `Czy ${v.aktywny}${v.partnerImie ? ' i ' + v.partnerImie : ''} się udało?`), el('div', { class: 'wybor' }, [[true, 'ZALICZONE'], [false, 'NIEZALICZONE']].map(([t, n]) => el('button', { type: 'button', disabled: v.moj != null, 'aria-pressed': String(v.moj === t), onclick: () => a.pewnie({ typ: 'glos', tak: t }, x => x.faza !== 'glos' || x.moj === t) }, n))), el('p', {}, v.moj != null ? `Głos oddany. Oddano ${v.oddane} z ${v.uprawnieni}. Czekamy na resztę ekipy.` : `Oddano ${v.oddane} z ${v.uprawnieni}.`), zycia] : [el('h1', {}, 'Ocena ekipy'), el('p', {}, 'Czekaj na werdykt.'), zycia];
      if (v.faza === 'spor') return [el('h1', {}, 'Remis'), el('p', {}, 'Host rozstrzyga.'), zycia];
      if (v.faza === 'wybor') { const werdykt = v.wynik ? 'Zaliczone!' : v.ja || v.partner ? (v.zycia === 0 ? 'Niezaliczone. Odpadłeś!' : 'Niezaliczone. Tracisz życie.') : v.partnerImie ? `Niezaliczone. ${v.aktywny} i ${v.partnerImie} tracą życie.` : `Niezaliczone. ${v.aktywny} traci życie.`;
        return v.wybiera ? [el('p', { class: v.wynik ? 'wygr' : '' }, werdykt), el('h1', { class: 'mniejszy' }, 'Wybierz następnego'), v.kradziez && el('p', {}, 'Możesz też przewinąć niżej i zamiast tego zabrać komuś życie.'), a.odpowiedzi(v.lista, null, c => a.pewnie({ typ: 'wybierz', cel: c }, x => x.faza !== 'wybor')), v.kradziez && [el('h2', {}, 'Albo zabierz życie'), a.odpowiedzi(v.lista, null, c => a.pewnie({ typ: 'wybierz', cel: c, kradnij: true }, x => x.faza !== 'wybor'), 'kradnij')], zycia] : [el('p', { class: v.wynik ? 'wygr' : '' }, werdykt), el('p', {}, 'Wybieramy następnego…'), zycia]; }
      if (v.faza === 'cel') return v.wybiera ? [el('h1', { class: 'mniejszy' }, 'Komu zabierasz życie?'), a.odpowiedzi(v.lista, null, c => a.pewnie({ typ: 'zabierz', cel: c }, x => x.faza !== 'cel')), zycia] : [el('h1', {}, 'Podwójne ryzyko udane'), el('p', {}, `${v.aktywny} wybiera ofiarę…`), zycia];
      return [el('h1', {}, v.miejsce === 1 ? 'Wygrałeś!' : `Miejsce ${v.miejsce}`), el('p', {}, 'Ranking jest na dużym ekranie.'), zycia, a.nastepna()];
    },
    bot(S, id) {
      const r = S.runda; if (!r.gracze.includes(id) || Math.random() < .6) return null; const c = () => los_(P.mozliwi(r));
      if (r.faza === 'gotowy' && r.aktywny === id) return { typ: 'start', kol: r.tura };
      if (r.faza === 'karta' && r.aktywny === id) return { typ: 'cel', kol: r.tura, cel: c() };
      if (r.faza === 'glos' && P.glosujacy(r).includes(id) && r.glosy[id] == null) return { typ: 'glos', kol: r.tura, tak: Math.random() < .6 };
      if (r.faza === 'wybor' && r.chooser === id) return { typ: 'wybierz', kol: r.tura, cel: c(), kradnij: r.karta === 'kradziez' && r.wynik && Math.random() < .5 };
      if (r.faza === 'cel' && r.aktywny === id) return { typ: 'zabierz', kol: r.tura, cel: c() };
      return null;
    },
  };
})();
