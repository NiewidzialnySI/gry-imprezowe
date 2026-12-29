// Impostor: wygląd na dużym ekranie i na telefonie. Zasady są w impostor-logika.js, hasła w impostor-hasla.js.
GRY.impostor = {
  nazwa: 'Impostor', opis: 'Wszyscy znają hasło. Ktoś tylko udaje', min: MIN,
  jak: ['Wszyscy dostają na telefon to samo hasło, oprócz impostora.', 'Każdy wpisuje skojarzenie. Pokazują się wszystkie naraz.', 'Po dyskusji telefony wybierają: głosujemy albo jeszcze jedna kolejka. Decyduje większość.', 'Wyrzucacie podejrzanego albo gracie dalej.'],
  rycina: () => [stworek(7), stworek(4, 'imp'), stworek(6)],
  nowy: () => ({ nr: 0, uzyte: [], runda: null, bilans: { ekipa: 0, imp: 0 }, podp: 'slowo', ileImp: 1, znaja: true, szansa: true, sek: 60, wlasne: [], bez: [] }),
  start: (S, ids) => nowaRunda(S, ids),
  widok: (S, id) => widok(S, id),
  odbierz(S, id, m) {
    const r = S.runda; if (m.kol !== r.kol) return false;
    if (m.typ === 'slowo' && wpisz(r, id, m.slowo)) { if (zywi(r).every(i => r.slowa[r.kol - 1][i])) dyskusja(r, S.sek); return true; }
    if (m.typ === 'decyzja' && decyduj(r, id, m.co)) { if (zywi(r).every(i => r.decyzje[i])) zamknijDecyzje(S); return true; }
    if (m.typ === 'glos' && glosuj(r, id, m.na)) { if (zywi(r).every(i => r.glosy[i])) zamknijGlosy(S); return true; }
    return m.typ === 'strzal' && strzal(S, id, m.haslo);
  },
  tik(S) { const r = S.runda; if (!r) return false; if (uplynal(S)) return true;
    if (r.faza === 'gadka' && Date.now() >= r.koniecCzasu) { doDecyzji(r); return true; }
    const koniec = r.faza === 'gadka' ? r.koniecCzasu : r.faza === 'decyzja' ? terminDecyzji(r) : r.faza === 'glos' ? terminGlosu(r) : r.faza === 'pisz' ? terminPisz(r) : r.faza === 'strzal' ? terminStrzal(r) : 0;
    const z = koniec && document.getElementById('zegar'); if (z) { z.textContent = minuty(koniec); z.classList.toggle('malo', koniec - Date.now() < 10000); } return false; },
  // Tryb testowy: bot pisze skojarzenie (nigdy hasła, impostor też), głosuje i strzela, gdy sam wypadnie.
  bot(S, id) { const r = S.runda; if (!r || !r.gracze.includes(id) || Math.random() < .5) return null;
    if (r.faza === 'pisz' && zywi(r).includes(id) && !r.slowa[r.kol - 1][id]) { const pula = ['klimat', 'akcja', 'sprawa', 'temat', 'pomysł', 'historia', 'rzecz', 'coś'].filter(w => norm(w) !== norm(r.haslo)); return { typ: 'slowo', kol: r.kol, slowo: pula[los(pula.length)] }; }
    if (r.faza === 'decyzja' && zywi(r).includes(id) && !r.decyzje[id]) return { typ: 'decyzja', kol: r.kol, co: Math.random() < .3 ? ZA_KOLEJKA : ZA_GLOSEM };
    if (r.faza === 'glos' && zywi(r).includes(id) && !r.glosy[id]) { const inni = zywi(r).filter(i => i !== id); return { typ: 'glos', kol: r.kol, na: moznaDalej(r) && Math.random() < .2 ? DALEJ : inni[los(inni.length)] }; }
    if (r.faza === 'strzal' && id === r.wyrzucony) return { typ: 'strzal', kol: r.kol, haslo: r.opcje[los(r.opcje.length)] };
    return null; },
  status(S, id) { const r = S.runda; if (r.faza === 'koniec') return ''; if (!r.gracze.includes(id)) return 'od następnej'; if (r.out.includes(id)) return 'wypada'; return r.faza === 'pisz' ? (r.slowa[r.kol - 1][id] ? 'gotowe' : 'pisze…') : r.faza === 'decyzja' ? (r.decyzje[id] ? 'gotowe' : 'wybiera…') : r.faza === 'glos' ? (r.glosy[id] ? 'głos oddany' : 'głosuje…') : ''; },
  naglowek: S => el('span', { class: 'bilans' }, 'Ekipa ', el('b', {}, S.bilans.ekipa), ' : ', el('b', {}, S.bilans.imp), ' Impostor'),
  ustawienia(S, a) {
    const lw = (k, t) => a.wybor(S, k, t, [[true, 'tak'], [false, 'nie']]);
    return [a.wybor(S, 'ileImp', 'Ilu impostorów', [[1, '1'], [2, '2'], [3, '3'], ['los', 'losowo']]), el('p', { class: 'mini' }, '2 impostorów od 5 graczy, 3 od 7. „Losowo” ukrywa liczbę.'),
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
  stworki(S, a) {
    const r = S.runda, n = r.faza === 'pisz' ? r.kol - 1 : r.kol, k = r.faza === 'koniec', ile = k || r.faza === 'strzal' ? zlicz(r).ile : {};
    return a.ekipa(r.gracze, i => ({ stan: k && r.imp.includes(i) ? 'imp' : r.out.includes(i) ? 'out' : '', slowa: r.slowa.slice(0, n).map(s => s[i]).filter(Boolean), dopisek: k ? (ile[i] ? 'głosy: ' + ile[i] : '') : this.status(S, i) }));
  },
  ekran(S, a) {
    const r = S.runda, st = this.stworki(S, a), z = zywi(r);
    const lead = t => el('p', { class: 'lead' }, t), ilu = r.tajne ? 'Nie wiadomo, ilu jest impostorów.' : r.imp.length === 1 ? 'Jest jeden impostor.' : `Impostorów jest ${r.imp.length}.`;
    if (r.faza === 'pisz') { const m = z.filter(i => !r.slowa[r.kol - 1][i]);
      return [el('div', { class: 'glowa czas' }, el('div', { class: 'zegar', id: 'zegar' }, minuty(terminPisz(r) || Date.now() + PISZ_SEK * 1000)), el('div', {}, r.info && el('p', { class: 'info' }, r.info), el('h1', {}, r.kol > 1 ? 'Jeszcze jedno skojarzenie' : 'Wpiszcie skojarzenie'), lead('Jedno słowo, na telefonie. ' + ilu))),
        st, el('div', { class: 'dol' }, a.link('Dalej bez brakujących', () => { dyskusja(r, S.sek); a.zmiana(); }),
          m.length >= 2 && el('p', { class: 'mini' }, `Uwaga: brakuje jeszcze ${m.length} ${m.length < 5 ? 'skojarzenia' : 'skojarzeń'} — dalej pokaże tylko wpisane.`))]; }
    if (r.faza === 'gadka') return [el('div', { class: 'glowa czas' }, el('div', { class: 'zegar', id: 'zegar' }, minuty(r.koniecCzasu)), el('div', {}, el('h1', {}, 'Kto tu ściemnia?'), lead(ilu))), st, el('div', { class: 'dol' }, a.duzy('Pytamy: głosujemy?', () => { doDecyzji(r); a.zmiana(); }), a.link('Dodaj 30 sekund', () => { r.koniecCzasu += 30000; a.zmiana(); }))];
    if (r.faza === 'decyzja') { const c = z.filter(i => r.decyzje[i] === ZA_GLOSEM).length, k = z.filter(i => r.decyzje[i] === ZA_KOLEJKA).length;
      return [el('div', { class: 'glowa czas' }, el('div', { class: 'zegar', id: 'zegar' }, minuty(terminDecyzji(r) || Date.now() + DECYZJA_SEK * 1000)), el('div', {}, el('h1', {}, 'Głosujemy czy jeszcze jedna kolejka?'), lead(`Wybierzcie na telefonach. Głosujemy: ${c} · Jeszcze kolejka: ${k} · oddano ${c + k} z ${z.length}. Remis to jeszcze jedna kolejka.`))),
        st, el('div', { class: 'dol' }, a.duzy('Host: głosujemy', () => { zamknijDecyzje(S, Date.now(), ZA_GLOSEM); a.zmiana(); }), a.duzy('Host: jeszcze kolejka', () => { zamknijDecyzje(S, Date.now(), ZA_KOLEJKA); a.zmiana(); }, { class: 'duzy drugi' }))]; }
    if (r.faza === 'glos') return [el('div', { class: 'glowa czas' }, el('div', { class: 'zegar', id: 'zegar' }, minuty(terminGlosu(r) || Date.now() + GLOS_SEK * 1000)), el('div', {}, el('h1', {}, 'Wyrzucamy kogoś?'), lead('Głosujcie na telefonach, macie 30 sekund.' + (moznaDalej(r) ? ' Przy remisie nikt nie wypada.' : ' Ostatnia szansa: przy remisie impostor ucieka.')))), st, el('div', { class: 'dol' }, a.duzy('Zakończ głosowanie', () => { zamknijGlosy(S); a.zmiana(); }))];
    if (r.faza === 'strzal') return [el('div', { class: 'glowa czas' }, el('div', { class: 'zegar', id: 'zegar' }, minuty(terminStrzal(r) || Date.now() + STRZAL_SEK * 1000)), el('div', {}, el('h1', {}, `Mamy impostora: ${a.im(r.wyrzucony)}`), lead('Ostatnia szansa: wybiera na telefonie, jakie było hasło.'))),
      st, el('div', { class: 'dol' }, a.link('Pomiń strzał', () => { if (r.faza !== 'strzal') return; poWyrzuceniu(S, a.im(r.wyrzucony)); a.zmiana(); }))];
    return [el('div', { class: 'glowa' }, el('h1', {}, NAPIS[r.wynik]), el('p', { class: 'haslo' }, 'Hasło: ', el('b', {}, r.haslo)), r.strzal && r.strzal !== r.haslo && lead(`Strzał impostora: ${r.strzal}`)), st, el('div', { class: 'dol' }, a.duzy('Następna runda', a.start), a.link('Ustawienia', () => { S.runda = null; a.zmiana(); }))];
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
      if (v.moje) return [el('div', { class: 'zegar', id: 'zegar' }, minuty(a.koniecCzasu)), this.karta(v), el('p', {}, 'Wysłane: ', el('b', {}, v.moje), '. Czekamy na resztę.')];
      const blad = el('p', { class: 'blad', role: 'alert' }), g = el('button', { class: 'duzy' }, 'Wyślij');
      const pole = el('input', { id: 'slowo', maxlength: 24, autocomplete: 'off', required: true, value: a.szkic, enterkeyhint: 'send', oninput: e => { a.szkic = e.target.value; } });
      return [el('div', { class: 'zegar', id: 'zegar' }, minuty(a.koniecCzasu)), v.info && el('p', { class: 'info' }, v.info), this.karta(v), el('form', { onsubmit: e => { e.preventDefault(); const s = pole.value.trim(); if (!s) return; if (!v.imp && norm(s) === norm(v.haslo)) { blad.textContent = 'To jest hasło. Wpisz skojarzenie.'; return; } blad.textContent = ''; g.textContent = 'Wysyłam…'; a.pewnie({ typ: 'slowo', slowo: s }, x => x.faza !== 'pisz' || x.moje); } },
        el('label', { for: 'slowo' }, v.kol > 1 ? 'Nowe skojarzenie z tym samym hasłem' : 'Twoje skojarzenie z hasłem'), pole, blad, g), slowa];
    }
    if (v.faza === 'gadka') return [el('div', { class: 'zegar', id: 'zegar' }, minuty(a.koniecCzasu)), el('p', {}, 'Dyskusja. Kto tu ściemnia?'), slowa, this.karta(v, true)];
    if (v.faza === 'decyzja') return [el('div', { class: 'zegar', id: 'zegar' }, minuty(a.koniecCzasu)), el('h1', { class: 'mniejszy' }, 'Co dalej?'), el('p', {}, 'Po dyskusji: głosujecie na kogoś czy gracie jeszcze jedną kolejkę na to samo hasło? Decyduje większość, remis to kolejka.'),
      a.odpowiedzi([[ZA_GLOSEM, 'Głosujemy'], [ZA_KOLEJKA, 'Jeszcze jedna kolejka']], v.moj, c => a.pewnie({ typ: 'decyzja', co: c }, x => x.faza !== 'decyzja' || x.moj === c)),
      el('p', {}, v.moj ? `Wybór zapisany. Możesz go zmienić, dopóki reszta wybiera. Oddano ${v.oddane} z ${v.uprawnieni}.` : `Oddano ${v.oddane} z ${v.uprawnieni}.`)];
    if (v.faza === 'glos') return [el('div', { class: 'zegar', id: 'zegar' }, minuty(a.koniecCzasu)), el('h1', {}, 'Kogo wyrzucamy?'), a.odpowiedzi([...v.kto.map(([i, n, k]) => [i, n, v.slowa.find(x => x[0] === n)?.[1].join(', '), '', k]), ...(v.dalej ? [[DALEJ, 'Nikogo, jeszcze jedna kolejka', '', 'dalej']] : [])], v.moj, i => a.pewnie({ typ: 'glos', na: i }, x => x.faza !== 'glos' || x.moj === i)), v.moj && el('p', {}, 'Głos oddany. Możesz go zmienić, dopóki reszta głosuje.')];
    if (v.faza === 'strzal') return v.opcje ? [el('div', { class: 'zegar', id: 'zegar' }, minuty(a.koniecCzasu)), el('h1', {}, 'Mają Cię! Jakie było hasło?'), a.odpowiedzi(v.opcje.map(h => [h, h]), null, h => a.pewnie({ typ: 'strzal', haslo: h }, x => x.faza !== 'strzal'), 'dwa')] : [el('div', { class: 'zegar', id: 'zegar' }, minuty(a.koniecCzasu)), el('h1', {}, 'Impostor: ' + v.kto), el('p', {}, 'Teraz próbuje odgadnąć hasło.')];
    return [el('p', { class: v.wygrana ? 'wygr' : '' }, v.wygrana ? 'Wygrywasz!' : 'Tym razem przegrana'), el('h1', {}, NAPIS[v.wynik]), el('p', {}, `${v.ilu > 1 ? 'Impostorzy' : 'Impostor'}: ${v.kto}. Hasło: ${v.haslo}.`), a.nastepna()];
  },
};
