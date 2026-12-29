// 5 sekund: trzy odpowiedzi w pięć sekund, reszta ekipy ocenia. Gracze mają życia, ostatni z życiem wygrywa.
(() => {
  const P = PIEC, KAT = PIEC_KATEGORIE; let A = null;
  const zy = (r, id) => r.zycia[id] || 0, serca = (r, id, max) => '♥'.repeat(zy(r, id)) + '♡'.repeat(Math.max(0, max - zy(r, id)));
  const nowaTura = (S, id) => { const r = S.runda; P.tura(r, id, KAT, los, Date.now()); r.fs = Date.now(); };
  const koniecGry = (S, a) => { const r = S.runda; if (r.faza !== 'koniec' || r.zapisano) return; r.zapisano = true; r.miejsca.forEach((id, i) => a?.punkty(id, 'piec', P.PKT[i] ?? 1)); if (r.miejsca[0]) a?.odznaka('zyciowy', r.miejsca[0], 1); };
  const werdyktHosta = (S, ok, a) => { const r = S.runda; P.rozstrzygnij(r, ok); r.fs = Date.now(); koniecGry(S, a); };
  const los_ = l => l[los(l.length)];
  const zegar5 = r => Math.max(0, Math.ceil(((r.pauza != null ? Date.now() + r.pauza : r.koniecCzasu) - Date.now()) / 1000));
  // Czytanie polecenia na głos na dużym ekranie (Web Speech API, pl-PL). Bez polskiego głosu albo bez
  // syntezy mowy faza czytania trwa cicho tyle, ile trzeba na przeczytanie tekstu (3–6 s, logika gry).
  const synteza = () => typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
  const glosPolski = () => { try { return synteza()?.getVoices().find(v => v.lang && v.lang.toLowerCase().replace('_', '-').startsWith('pl')) || null; } catch { return null; } };
  const zatrzymajMowe = () => { try { synteza()?.cancel(); } catch {} };
  const polecenie = r => (r.karta === 'wspolpraca' || r.karta === 'ryzyko' ? P.OPISY[r.karta][0] + '. ' : '') + KAT[r.kat].tekst;
  // Start fazy czytania; odliczanie rusza dopiero po końcu mowy albo po czasie na przeczytanie (tik).
  function rozpocznij(S) {
    const r = S.runda, tekst = polecenie(r), glos = S.czyta !== false ? glosPolski() : null;
    zatrzymajMowe();
    const nr = P.rozpocznijCzytanie(r, Date.now(), tekst, !!glos); if (nr == null) return false;
    if (glos) {
      try {
        const u = new SpeechSynthesisUtterance(tekst); u.lang = 'pl-PL'; u.voice = glos;
        const koniec = () => { if (P.zakonczCzytanie(r, Date.now(), nr)) A?.zmiana(); };
        u.onend = koniec; u.onerror = koniec; synteza().speak(u);
      } catch { P.rozpocznijCzytanie(r, Date.now(), tekst, false); } // mowa padła: cichy czas na czytanie
    }
    return true;
  }

  GRY.piec = {
    nazwa: '5 sekund', opis: 'Trzy odpowiedzi w pięć sekund. Reszta ekipy ocenia', min: 4,
    jak: ['Aktywny gracz dostaje kategorię, duży ekran czyta ją na głos, a potem ma 5 sekund na wymienienie trzech odpowiedzi.', 'Pozostali głosują na telefonach: zaliczone albo nie. Host ma ostatnie słowo.', 'Zaliczone: wskazujesz następnego. Nie: tracisz życie. Wygrywa ostatni z życiem. Czasem pojawia się karta specjalna.'],
    rycina: () => [stworek(5), stworek(2, 'out'), stworek(8)],
    nowy: () => ({ nr: 0, runda: null, zycia: 3, karty: true, dzwiek: true, czyta: true }),
    ustawienia: (S, a) => (A = a, [a.wybor(S, 'zycia', 'Życia na start', [[3, '3'], [5, '5']]), a.wybor(S, 'karty', 'Karty specjalne', [[true, 'tak'], [false, 'nie']]), a.wybor(S, 'czyta', 'Czytanie polecenia na głos', [[true, 'tak'], [false, 'nie']]), a.wybor(S, 'dzwiek', 'Dźwięk odliczania', [[true, 'tak'], [false, 'nie']]), el('p', { class: 'mini' }, `Potrzeba minimum 4 graczy. Przy ${6 + 1} i więcej gra się nadal, ale radzimy zostać przy 4–6.`)]),
    start(S, ids, a) { A = a || A; DZWIEK.wl = S.dzwiek; DZWIEK.wlacz(); zatrzymajMowe(); glosPolski(); S.nr++; const g = tasuj(ids); S.runda = P.nowa(g, S.zycia, Date.now(), S.karty); nowaTura(S, g[0]); },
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
      const zyw = i => a.zywy(i);
      if (r.faza === 'czyta') {
        // Koniec czasu na czytanie (albo twardy limit mowy): odliczanie rusza, spóźnione onend już nic nie zrobi.
        if (P.koniecCzytania(r, t)) { zatrzymajMowe(); P.zakonczCzytanie(r, t, r.czytanie.nr); return true; }
      } else if (r.faza === 'mow') {
        const z = document.getElementById('zegar5'), s = zegar5(r); if (z) { z.textContent = s; if (r.ost !== s && r.pauza == null) { r.ost = s; if (s > 0) DZWIEK.tik(s); } }
        if (r.pauza == null && t >= r.koniecCzasu) { DZWIEK.koniec(); r.faza = 'glos'; r.start = t; r.fz = 'glos'; r.fs = t; return true; }
      } else if (r.faza === 'glos') {
        const v = P.glosujacy(r).filter(zyw), wszyscy = v.every(i => r.glosy[i] != null);
        if (wszyscy || t - r.fs > P.GLOSOWANIE) { const w = P.werdykt(r); if (w === null) { r.faza = 'spor'; r.fs = t; } else werdyktHosta(S, w, A); return true; }
      } else if (r.faza === 'gotowy' && !zyw(r.aktywny) && t - r.fs > 20000) { nowaTura(S, P.nastepnyPo(r, r.aktywny)); return true; }
      else if (r.faza === 'karta' && !zyw(r.aktywny) && t - r.fs > 20000) { P.cel(r, r.aktywny, los_(P.mozliwi(r))); r.fs = t; return true; }
      else if ((r.faza === 'wybor' || r.faza === 'cel') && t - r.fs > (r.chooser && zyw(r.chooser) ? 45000 : 60000)) { const c = los_(P.mozliwi(r)); if (r.faza === 'wybor') P.wybierz(r, r.chooser, c, KAT, los, t); else P.zabierz(r, r.aktywny, c, KAT, los, t); r.fs = t; koniecGry(S, A); return true; }
      return false;
    },
    status(S, id) { const r = S.runda; if (!r.gracze.includes(id)) return 'od następnej'; return serca(r, id, S.zycia) + (id === r.aktywny && r.faza !== 'koniec' ? ' ▶' : ''); },
    naglowek: S => S.runda.faza === 'koniec' ? null : el('span', { class: 'bilans' }, 'Tura ', el('b', {}, S.runda.tura)),
    widok(S, id) {
      const r = S.runda; if (!r) return { faza: 'lobby', nr: S.nr }; if (!r.gracze.includes(id)) return { faza: 'czekaj', nr: S.nr };
      const im = i => S.gracze[i]?.imie || '?', b = { nr: S.nr, kol: r.tura, zycia: zy(r, id), zyje: zy(r, id) > 0, ja: r.aktywny === id, partner: r.partner === id, aktywny: im(r.aktywny), partnerImie: r.partner ? im(r.partner) : '', karta: r.karta ? P.OPISY[r.karta] : null };
      const lista = (l) => l.map(i => [i, im(i), '', '', S.gracze[i]?.kolor]);
      if (r.faza === 'karta') return { ...b, faza: 'karta', kandydaci: r.aktywny === id ? lista(P.mozliwi(r)) : [] };
      if (r.faza === 'gotowy') return { ...b, faza: 'gotowy' };
      if (r.faza === 'czyta') return { ...b, faza: 'czyta', kat: r.aktywny === id || r.partner === id ? KAT[r.kat].tekst : '' };
      if (r.faza === 'mow') return { ...b, faza: 'mow', kat: r.aktywny === id || r.partner === id ? KAT[r.kat].tekst : '', zostalo: r.pauza != null ? r.pauza / 1000 : Math.max(0, (r.koniecCzasu - Date.now()) / 1000), stop: r.pauza != null };
      if (r.faza === 'glos') return { ...b, faza: 'glos', kat: KAT[r.kat].tekst, moj: r.glosy[id] ?? null, glosuje: P.glosujacy(r).includes(id) };
      if (r.faza === 'spor') return { ...b, faza: 'spor' };
      if (r.faza === 'wybor') return { ...b, faza: 'wybor', wybiera: r.chooser === id, wynik: r.wynik, lista: r.chooser === id ? lista(P.mozliwi(r)) : [], kradziez: r.karta === 'kradziez' && r.wynik === true };
      if (r.faza === 'cel') return { ...b, faza: 'cel', wybiera: r.chooser === id, lista: r.chooser === id ? lista(P.mozliwi(r)) : [] };
      return { ...b, faza: 'koniec', miejsce: r.miejsca.indexOf(id) + 1 };
    },
    ekran(S, a) {
      A = a; const r = S.runda, im = a.im, k = r.faza === 'koniec' ? null : KAT[r.kat], lead = t => el('p', { class: 'lead' }, t), max = S.zycia;
      const ekipa = () => a.ekipa(r.gracze, i => ({ dopisek: this.status(S, i), stan: zy(r, i) ? '' : 'out' }));
      const karta = r.karta && r.faza !== 'koniec' ? el('p', { class: 'info' }, el('b', {}, P.OPISY[r.karta][0] + ': '), P.OPISY[r.karta][1]) : null;
      const hostWybor = (f) => el('div', { class: 'dol' }, el('span', {}, 'Host wskazuje:'), P.mozliwi(r).map(i => a.link(im(i), () => { f(i); a.zmiana(); })), a.link('Następny po kolei', () => { pomin(); a.zmiana(); }));
      const pomin = () => { zatrzymajMowe(); P.pomin(r, KAT, los, Date.now()); r.fs = Date.now(); };
      const gdzie = r.partner ? `${im(r.aktywny)} i ${im(r.partner)}` : im(r.aktywny);
      if (r.faza === 'karta') return [el('div', { class: 'glowa' }, el('h1', {}, P.OPISY[r.karta][0]), lead(P.OPISY[r.karta][1]), lead(`${im(r.aktywny)} wybiera osobę na telefonie.`)), ekipa(), el('div', { class: 'dol' }, a.link('Pomiń gracza', () => { pomin(); a.zmiana(); }))];
      if (r.faza === 'gotowy') return [el('div', { class: 'glowa' }, el('h1', {}, `Teraz: ${gdzie}`), lead('Kategoria pojawi się po starcie i zostanie przeczytana na głos. Naciśnij START na telefonie albo tutaj.'), karta), ekipa(), el('div', { class: 'dol' }, a.duzy('Pokaż kategorię i start', () => { DZWIEK.wlacz(); rozpocznij(S); a.zmiana(); }), a.link('Pomiń gracza', () => { pomin(); a.zmiana(); }))];
      if (r.faza === 'czyta') return [el('div', { class: 'glowa czas' }, el('div', { class: 'zegar czyta' }, 'Czytam…'), el('div', {}, el('h1', { class: 'pyt' }, k.tekst), lead(`${gdzie}: słuchaj polecenia. Czas ruszy po przeczytaniu.`), karta)), ekipa(),
        el('div', { class: 'dol' }, S.czyta !== false && a.link('Czytaj jeszcze raz', () => { rozpocznij(S); a.zmiana(); }), a.link('MÓW! Start teraz', () => { zatrzymajMowe(); P.zakonczCzytanie(r, Date.now(), r.czytanie.nr); a.zmiana(); }), a.link('Pomiń gracza', () => { pomin(); a.zmiana(); }))];
      if (r.faza === 'mow') return [el('div', { class: 'glowa czas' }, el('div', { class: 'zegar', id: 'zegar5' }, zegar5(r)), el('div', {}, el('h1', { class: 'pyt' }, k.tekst), lead(`${gdzie}: MÓW!`), karta)), ekipa(),
        el('div', { class: 'dol' }, a.link(r.pauza != null ? 'Wznów czas' : 'Zatrzymaj czas', () => { if (r.pauza != null) { r.koniecCzasu = Date.now() + r.pauza; r.pauza = null; } else r.pauza = Math.max(0, r.koniecCzasu - Date.now()); a.zmiana(); }), a.link('Powtórz kategorię', () => { rozpocznij(S); a.zmiana(); }), a.link('Koniec czasu', () => { r.faza = 'glos'; r.start = Date.now(); a.zmiana(); }), a.link('Pomiń gracza', () => { pomin(); a.zmiana(); }))];
      if (r.faza === 'glos' || r.faza === 'spor') { const c = P.policz(r), v = P.glosujacy(r).length;
        return [el('div', { class: 'glowa' }, el('h1', { class: 'pyt' }, k.tekst), lead(r.faza === 'spor' ? 'Remis. Host rozstrzyga.' : `Czy ${gdzie} zaliczył${r.partner ? 'i' : '(a)'}? Głosy: ${c.tak + c.nie} z ${v}`)), ekipa(), el('div', { class: 'dol' }, a.duzy('Zalicz', () => { werdyktHosta(S, true, a); a.zmiana(); }), a.duzy('Odrzuć', () => { werdyktHosta(S, false, a); a.zmiana(); }), a.link('Powtórz kategorię', () => { rozpocznij(S); a.zmiana(); }))]; }
      if (r.faza === 'wybor') return [el('div', { class: 'glowa' }, el('h1', {}, r.wynik ? 'Zaliczone!' : `${im(r.aktywny)} traci życie`), lead(r.chooser ? `${im(r.chooser)} wybiera następnego${r.karta === 'kradziez' ? ' albo zabiera życie' : ''}.` : 'Host wskazuje następnego gracza.')), ekipa(), hostWybor(i => { P.wybierz(r, null, i, KAT, los, Date.now()); r.fs = Date.now(); koniecGry(S, a); })];
      if (r.faza === 'cel') return [el('div', { class: 'glowa' }, el('h1', {}, 'Sukces! Zabierz komuś życie'), lead(`${im(r.aktywny)} wybiera ofiarę na telefonie.`)), ekipa(), hostWybor(i => { P.zabierz(r, r.aktywny, i, KAT, los, Date.now()); r.fs = Date.now(); koniecGry(S, a); })];
      const m = r.miejsca; return [el('div', { class: 'glowa' }, el('h1', {}, `Wygrywa ${im(m[0])}`)), el('ol', { class: 'ranking' }, m.map((i, j) => el('li', {}, el('b', {}, `${j + 1}. ${im(i)}`), el('span', {}, serca(r, i, max)), el('small', {}, j ? 'odpadł(a)' : 'ostatni z życiem')))), el('div', { class: 'dol' }, a.duzy('Następna runda', a.start), a.link('Ustawienia', () => { S.runda = null; a.zmiana(); }))];
    },
    telefon(v, a) {
      const zycia = el('p', { class: 'serca', 'aria-label': 'Życia: ' + v.zycia }, v.zyje ? '♥'.repeat(v.zycia) : 'Odpadłeś. Możesz głosować jako widz.'), gracz = v.partner ? 'Współpracujesz' : null;
      if (v.faza === 'karta') return [el('h1', { class: 'mniejszy' }, v.karta[0]), el('p', {}, v.karta[1]), v.ja ? a.odpowiedzi(v.kandydaci, null, c => a.pewnie({ typ: 'cel', cel: c }, x => x.faza !== 'karta')) : el('p', {}, `${v.aktywny} wybiera osobę…`)];
      if (v.faza === 'gotowy') return v.ja ? [v.karta && el('p', { class: 'info' }, v.karta[0] + ': ' + v.karta[1]), el('button', { class: 'duzy start5', type: 'button', onclick: e => { e.currentTarget.disabled = true; a.pewnie({ typ: 'start' }, x => x.faza !== 'gotowy'); } }, 'START'), zycia] : [el('h1', { class: 'mniejszy' }, `Teraz gra ${v.aktywny}${v.partnerImie ? ' z ' + v.partnerImie : ''}`), v.partner && el('p', {}, 'Jesteś partnerem. Przygotuj się.'), v.karta && el('p', { class: 'info' }, v.karta[0]), zycia];
      if (v.faza === 'czyta') return v.ja || v.partner ? [el('div', { class: 'mow czyta' }, 'Czytam…'), el('p', { class: 'tekst-poprz' }, v.kat), el('p', {}, 'Słuchaj polecenia. Czas ruszy po przeczytaniu.')] : [el('h1', {}, 'Czytam…'), el('p', {}, `${v.aktywny} słucha polecenia…`)];
      if (v.faza === 'mow') return v.ja || v.partner ? [el('div', { class: 'mow' }, 'MÓW!'), el('p', { class: 'tekst-poprz' }, v.kat), el('div', { class: 'zegar', id: 'zegar' }, v.stop ? 'stop' : minuty(a.koniecCzasu))] : [el('h1', {}, `${v.aktywny} mówi…`), el('p', {}, 'Słuchaj uważnie. Zaraz ocenisz odpowiedź.')];
      if (v.faza === 'glos') return v.glosuje ? [el('p', { class: 'tekst-poprz' }, v.kat), el('p', {}, `Czy ${v.aktywny}${v.partnerImie ? ' i ' + v.partnerImie : ''} się udało?`), el('div', { class: 'wybor' }, [[true, 'ZALICZONE'], [false, 'NIEZALICZONE']].map(([t, n]) => el('button', { type: 'button', 'aria-pressed': String(v.moj === t), onclick: () => a.pewnie({ typ: 'glos', tak: t }, x => x.faza !== 'glos' || x.moj === t) }, n)))] : [el('h1', {}, 'Ocena ekipy'), el('p', {}, 'Czekaj na werdykt.')];
      if (v.faza === 'spor') return [el('h1', {}, 'Remis'), el('p', {}, 'Host rozstrzyga.')];
      if (v.faza === 'wybor') return v.wybiera ? [el('p', { class: v.wynik ? 'wygr' : '' }, v.wynik ? 'Zaliczone!' : 'Niezaliczone'), el('h1', { class: 'mniejszy' }, 'Wybierz następnego'), a.odpowiedzi(v.lista, null, c => a.pewnie({ typ: 'wybierz', cel: c }, x => x.faza !== 'wybor')), v.kradziez && [el('h2', {}, 'Albo zabierz życie'), a.odpowiedzi(v.lista, null, c => a.pewnie({ typ: 'wybierz', cel: c, kradnij: true }, x => x.faza !== 'wybor'))]] : [el('p', { class: v.wynik ? 'wygr' : '' }, v.wynik ? 'Zaliczone!' : 'Niezaliczone'), el('p', {}, 'Wybieramy następnego…'), zycia];
      if (v.faza === 'cel') return v.wybiera ? [el('h1', { class: 'mniejszy' }, 'Komu zabierasz życie?'), a.odpowiedzi(v.lista, null, c => a.pewnie({ typ: 'zabierz', cel: c }, x => x.faza !== 'cel'))] : [el('h1', {}, 'Podwójne ryzyko udane'), el('p', {}, `${v.aktywny} wybiera ofiarę…`), zycia];
      return [el('h1', {}, v.miejsce === 1 ? 'Wygrałeś!' : `Miejsce ${v.miejsce}`), a.nastepna()];
    },
    bot(S, id) {
      const r = S.runda; if (!r.gracze.includes(id) || Math.random() < .6) return null; const c = () => los_(P.mozliwi(r));
      if (r.faza === 'gotowy' && r.aktywny === id) return { typ: 'start', kol: r.tura };
      if (r.faza === 'karta' && r.aktywny === id) return { typ: 'cel', kol: r.tura, cel: c() };
      if (r.faza === 'glos' && P.glosujacy(r).includes(id) && r.glosy[id] == null) return { typ: 'glos', kol: r.tura, tak: Math.random() < .6 };
      if (r.faza === 'wybor' && r.chooser === id) return { typ: 'wybierz', kol: r.tura, cel: c() };
      if (r.faza === 'cel' && r.aktywny === id) return { typ: 'zabierz', kol: r.tura, cel: c() };
      return null;
    },
  };
})();
