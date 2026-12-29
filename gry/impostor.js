// Impostor: wygląd na dużym ekranie i na telefonie. Zasady są w impostor-logika.js, hasła w impostor-hasla.js.
GRY.impostor = {
  nazwa: 'Impostor', opis: 'Wszyscy znają hasło. Ktoś tylko udaje', min: MIN,
  jak: ['Wszyscy dostają na telefon to samo hasło, oprócz impostora.', 'Każdy wpisuje skojarzenie. Pokazują się wszystkie naraz.', 'Dyskutujecie i głosujecie: kogoś wyrzucacie albo gracie jeszcze jedną kolejkę.'],
  rycina: '<svg viewBox="0 0 200 110"><circle cx="38" cy="55" r="26" fill="#ffd23f"/><circle cx="100" cy="55" r="34" fill="#ff5a5f"/><circle cx="162" cy="55" r="26" fill="#3ddc97"/><rect x="62" y="40" width="76" height="24" rx="12" fill="#2b0a1c"/><circle cx="86" cy="52" r="6" fill="#fff"/><circle cx="114" cy="52" r="6" fill="#fff"/></svg>',
  nowy: () => ({ nr: 0, uzyte: [], runda: null, bilans: { ekipa: 0, imp: 0 }, podp: 'slowo', ileImp: 1, znaja: true, szansa: true, sek: 60, wlasne: [], bez: [] }),
  start: (S, ids) => nowaRunda(S, ids),
  widok: (S, id) => widok(S, id),
  odbierz(S, id, m) {
    const r = S.runda; if (m.kol !== r.kol) return false;
    if (m.typ === 'slowo' && wpisz(r, id, m.slowo)) { if (zywi(r).every(i => r.slowa[r.kol - 1][i])) dyskusja(r, S.sek); return true; }
    if (m.typ === 'glos' && glosuj(r, id, m.na)) { if (zywi(r).every(i => r.glosy[i])) zamknijGlosy(S); return true; }
    return m.typ === 'strzal' && strzal(S, id, m.haslo);
  },
  tik(S) { const r = S.runda; if (r.faza !== 'gadka') return false; if (Date.now() >= r.koniecCzasu) { glosowanie(r); return true; } const z = document.getElementById('zegar'); if (z) { z.textContent = minuty(r.koniecCzasu); z.classList.toggle('malo', r.koniecCzasu - Date.now() < 10000); } return false; },
  status(S, id) { const r = S.runda; if (r.faza === 'koniec') return ''; if (!r.gracze.includes(id)) return 'od następnej'; if (r.out.includes(id)) return 'wypada'; return r.faza === 'pisz' ? (r.slowa[r.kol - 1][id] ? 'gotowe' : 'pisze…') : r.faza === 'glos' ? (r.glosy[id] ? 'głos oddany' : 'głosuje…') : ''; },
  naglowek: S => el('span', { class: 'bilans' }, 'Ekipa ', el('b', {}, S.bilans.ekipa), ' : ', el('b', {}, S.bilans.imp), ' Impostor'),
  ustawienia(S, a) {
    const lw = (k, t) => a.wybor(S, k, t, [[true, 'tak'], [false, 'nie']]);
    return [a.wybor(S, 'ileImp', 'Ilu impostorów', [[1, '1'], [2, '2'], [3, '3'], ['los', 'losowo']]), el('p', { class: 'mini' }, 'Dwóch wchodzi od 5 graczy, trzech od 7. Przy mniejszej liczbie gra sama zmniejszy. „Losowo” ukrywa liczbę.'),
      a.wybor(S, 'podp', 'Impostor dostaje', [['slowo', 'podpowiedź'], ['kat', 'kategorię'], ['nic', 'nic']]), a.wybor(S, 'sek', 'Czas na dyskusję', [[30, '30 s'], [60, '1 min'], [120, '2 min'], [180, '3 min']]),
      lw('znaja', 'Impostorzy wiedzą o sobie'), lw('szansa', 'Złapany może odgadnąć hasło'), this.hasla(S, a)];
  },
  hasla(S, a) {
    const kat = [...Object.keys(HASLA), ...(S.wlasne.length ? ['Własne'] : [])], tytul = el('summary', {});
    const opis = () => { tytul.textContent = `Kategorie i własne hasła (w grze: ${baza(S).reduce((s, [, l]) => s + l.length, 0)})`; }; opis();
    const pole = el('textarea', { id: 'wlasne', rows: 5, placeholder: 'hasło | podpowiedź\nszef Marka | krawat' }); pole.value = S.wlasne.map(x => x.filter(Boolean).join(' | ')).join('\n');
    return el('details', { open: this.otwarte, ontoggle: e => { this.otwarte = e.target.open; } }, tytul,
      el('div', { class: 'kat' }, kat.map(k => el('button', { 'aria-pressed': String(!S.bez.includes(k)), onclick: e => { const wl = S.bez.includes(k); if (!wl && S.bez.length >= kat.length - 1) return; S.bez = wl ? S.bez.filter(x => x !== k) : [...S.bez, k]; e.currentTarget.setAttribute('aria-pressed', String(wl)); a.zapisz(); opis(); } }, k))),
      el('label', { for: 'wlasne' }, 'Własne hasła, jedno w linii. Po kresce podpowiedź dla impostora.'), pole,
      el('button', { class: 'duzy sredni', onclick: () => { S.wlasne = czytajWlasne(pole.value); S.bez = S.bez.filter(k => k !== 'Własne'); a.zapisz(); a.rysuj(); } }, 'Zapisz hasła'));
  },
  tablica(S, a) {
    const r = S.runda, n = r.faza === 'pisz' ? r.kol - 1 : r.kol; if (!n) return null;
    const ile = r.faza === 'koniec' || r.faza === 'strzal' ? zlicz(r).ile : null;
    return el('ul', { class: 'tablica' }, r.gracze.map(i => el('li', { class: (r.faza === 'koniec' && r.imp.includes(i) ? 'imp' : '') + (r.out.includes(i) ? ' out' : '') }, a.aw(i), el('span', { class: 'kto' }, a.im(i)), el('span', { class: 'sl' }, r.slowa.slice(0, n).map(s => s[i]).filter(Boolean).map(s => el('b', {}, s))), ile?.[i] && el('small', {}, 'głosy: ' + ile[i]))));
  },
  ekran(S, a) {
    const r = S.runda, tab = this.tablica(S, a), z = zywi(r);
    const nad = el('p', { class: 'nad' }, `Kolejka ${r.kol}. ` + (r.tajne ? 'Nie wiadomo, ilu jest impostorów' : 'Impostorów: ' + r.imp.length));
    if (r.faza === 'pisz') { const m = z.filter(i => !r.slowa[r.kol - 1][i]); return [r.info && el('p', { class: 'info' }, r.info), nad, el('h1', {}, 'Wpiszcie skojarzenie'), el('p', { class: 'lead' }, 'Jedno słowo, na telefonie. Czekamy na: ' + m.map(a.im).join(', ')), tab, a.link('Dalej bez brakujących', () => { dyskusja(r, S.sek); a.zmiana(); }, { disabled: m.length > z.length - 2 })]; }
    if (r.faza === 'gadka') return [nad, el('div', { class: 'czas' }, el('div', { class: 'zegar', id: 'zegar' }, minuty(r.koniecCzasu)), el('div', {}, a.duzy('Głosujemy', () => { glosowanie(r); a.zmiana(); }), a.link('Dodaj 30 sekund', () => { r.koniecCzasu += 30000; a.zmiana(); }))), tab];
    if (r.faza === 'glos') return [nad, el('h1', {}, 'Wyrzucamy kogoś?'), el('p', { class: 'lead' }, `Głosy: ${Object.keys(r.glosy).length} z ${z.length}.` + (moznaDalej(r) ? ' Przy remisie nikt nie wypada.' : ' Ostatnia szansa: przy remisie impostor ucieka.')), tab, a.link('Zakończ głosowanie', () => { zamknijGlosy(S); a.zmiana(); }, { disabled: !Object.keys(r.glosy).length })];
    if (r.faza === 'strzal') return [el('p', { class: 'nad' }, 'Mamy impostora!'), el('h1', {}, a.im(r.wyrzucony)), el('p', { class: 'lead' }, 'Ostatnia szansa: wybiera na telefonie, jakie było hasło.'), tab];
    return [el('p', { class: 'nad' }, 'Hasło: ' + r.haslo), el('h1', {}, NAPIS[r.wynik]), el('p', { class: 'lead' }, `${r.imp.length > 1 ? 'Impostorzy' : 'Impostor'}: ${r.imp.map(a.im).join(', ')}.` + (r.strzal ? ` Strzał: ${r.strzal}.` : '')), tab, el('div', { class: 'rzad' }, a.duzy('Następna runda', a.start), a.link('Ustawienia', () => { S.runda = null; a.zmiana(); }))];
  },
  karta(v, mala) {
    const tyl = el('span', { class: 'tyl' }, el('b', {}, 'Przytrzymaj'), el('span', {}, 'żeby zobaczyć hasło'));
    const przod = el('span', { class: 'przod' + (v.imp ? ' zly' : '') }, v.imp
      ? [el('b', {}, 'IMPOSTOR'), el('span', {}, v.podp ? 'Podpowiedź: ' + v.podp : 'Nie znasz hasła. Blefuj!'), v.inni.length ? el('span', {}, 'Razem z: ' + v.inni.join(', ')) : '']
      : [el('b', {}, v.haslo), el('span', {}, v.kat)]);
    const k = el('button', { type: 'button', class: 'karta' + (mala ? ' mala' : ''), 'aria-label': 'Przytrzymaj, żeby zobaczyć hasło' }, tyl, przod);
    const on = e => { e.preventDefault(); k.classList.add('widac'); }, off = () => k.classList.remove('widac');
    k.addEventListener('pointerdown', on); ['pointerup', 'pointercancel', 'pointerleave', 'blur', 'keyup'].forEach(z => k.addEventListener(z, off));
    k.addEventListener('keydown', e => e.key === ' ' && on(e)); k.addEventListener('contextmenu', e => e.preventDefault());
    return k;
  },
  telefon(v, a) {
    const slowa = v.slowa[0][1].length ? el('dl', { class: 'slowa' }, v.slowa.map(([n, s]) => [el('dt', {}, n), el('dd', {}, s.join(', '))]).flat()) : null;
    if (v.out && !['strzal', 'koniec'].includes(v.faza)) return [el('h1', {}, 'Wypadasz z rundy'), el('p', {}, 'Patrz, jak gra reszta, i nie podpowiadaj.'), slowa];
    if (v.faza === 'pisz') {
      if (v.moje) return [this.karta(v), el('p', {}, 'Wysłane: ', el('b', {}, v.moje), '. Czekamy na resztę.')];
      const blad = el('p', { class: 'blad', role: 'alert' }), g = el('button', { class: 'duzy' }, 'Wyślij');
      const pole = el('input', { id: 'slowo', maxlength: 24, autocomplete: 'off', required: true, value: a.szkic, enterkeyhint: 'send', oninput: e => { a.szkic = e.target.value; } });
      return [v.info && el('p', { class: 'info' }, v.info), this.karta(v), el('form', { onsubmit: e => { e.preventDefault(); const s = pole.value.trim(); if (!s) return; if (!v.imp && norm(s) === norm(v.haslo)) { blad.textContent = 'To jest hasło. Wpisz skojarzenie.'; return; } blad.textContent = ''; g.textContent = 'Wysyłam…'; a.pewnie({ typ: 'slowo', slowo: s }, x => x.faza !== 'pisz' || x.moje); } },
        el('label', { for: 'slowo' }, v.kol > 1 ? 'Nowe skojarzenie z tym samym hasłem' : 'Twoje skojarzenie z hasłem'), pole, blad, g), slowa];
    }
    if (v.faza === 'gadka') return [el('div', { class: 'zegar', id: 'zegar' }, minuty(a.koniecCzasu)), el('p', {}, 'Dyskusja. Kto tu ściemnia?'), slowa, this.karta(v, true)];
    if (v.faza === 'glos') return [el('h1', {}, 'Kogo wyrzucamy?'), a.odpowiedzi([...v.kto.map(([i, n]) => [i, n, v.slowa.find(x => x[0] === n)?.[1].join(', ')]), ...(v.dalej ? [[DALEJ, 'Nikogo, jeszcze jedna kolejka', '', 'dalej']] : [])], v.moj, i => a.pewnie({ typ: 'glos', na: i }, x => x.faza !== 'glos' || x.moj === i)), v.moj && el('p', {}, 'Głos oddany. Możesz go zmienić, dopóki reszta głosuje.')];
    if (v.faza === 'strzal') return v.opcje ? [el('h1', {}, 'Mają Cię! Jakie było hasło?'), a.odpowiedzi(v.opcje.map(h => [h, h]), null, h => a.pewnie({ typ: 'strzal', haslo: h }, x => x.faza !== 'strzal'), 'dwa')] : [el('h1', {}, 'Impostor: ' + v.kto), el('p', {}, 'Teraz próbuje odgadnąć hasło.')];
    return [el('p', { class: v.wygrana ? 'wygr' : '' }, v.wygrana ? 'Wygrywasz!' : 'Tym razem przegrana'), el('h1', {}, NAPIS[v.wynik]), el('p', {}, `${v.ilu > 1 ? 'Impostorzy' : 'Impostor'}: ${v.kto}. Hasło: ${v.haslo}.`), a.nastepna()];
  },
};
