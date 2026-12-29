// Czyje to zdanie?: anonimowe odpowiedzi na bezczelne pytania, zgadujecie autorów.
(() => {
  const Z = ZDANIE; let A = null;
  const czas = r => r.start + Z.CZAS[r.faza] * 1000;
  const doZgad = (S, a) => { const r = S.runda; Z.doZgadywania(r, los, Date.now()); if (r.faza === 'wynik') nagroda(S, a); };
  function nagroda(S, a) { const r = S.runda; if (r.punktyDane === r.kol) return; r.punktyDane = r.kol; if (!r.trafione) Z.podlicz(r); Object.entries(r.trafione || {}).forEach(([id, n]) => { a?.punkty(id, 'zdanie', n); a?.odznaka('tropiciel', id, n); }); }
  const wynik = (S, a) => { const r = S.runda; if (r.faza !== 'zgaduj') return; Z.podlicz(r); nagroda(S, a); };

  GRY.zdanie = {
    nazwa: 'Czyje to zdanie?', opis: 'Anonimowe, bezczelne odpowiedzi. Zgadnij, kto to napisał', min: MIN,
    jak: ['Dostajecie osobiste pytanie i anonimowo na nie odpowiadacie.', 'Odpowiedzi pojawiają się na telewizorze w losowej kolejności.', 'Na telefonie wskazujesz autora każdej odpowiedzi. Autorzy wychodzą na jaw po głosowaniu.'],
    rycina: () => [stworek(1), stworek(5), stworek(7)],
    nowy: () => ({ nr: 0, uzyte: [], runda: null, ile: 3 }),
    ustawienia: (S, a) => (A = a, [a.wybor(S, 'ile', 'Liczba pytań', [[2, '2'], [3, '3'], [5, '5']])]),
    start(S, ids, a) { A = a || A; let w = ZDANIE_PYTANIA.map((_, i) => i).filter(i => !S.uzyte.includes(i)); if (w.length < S.ile) { S.uzyte = []; w = ZDANIE_PYTANIA.map((_, i) => i); } const p = tasuj(w).slice(0, S.ile); S.uzyte.push(...p); S.nr++; S.runda = Z.nowa(ids, p, Date.now()); },
    odbierz(S, id, m, a) {
      A = a || A; const r = S.runda; if (m.kol !== r.kol) return false;
      if (m.typ === 'pisz') { if (!Z.pisz(r, id, m.d)) return false; if (Z.wszyscyPisali(r)) doZgad(S, A); return true; }
      if (m.typ === 'zgaduj') { if (!Z.zgaduj(r, id, m.m)) return false; if (Z.wszyscyZgadli(r)) wynik(S, A); return true; }
      return false;
    },
    tik(S, a) {
      A = a || A; const r = S.runda, t = Date.now(); if (!r || !['pisz', 'zgaduj'].includes(r.faza)) return false;
      const z = document.getElementById('zegar'); if (z) { z.textContent = minuty(czas(r)); z.classList.toggle('malo', czas(r) - t < 10000); }
      if (t < czas(r) + 2500) return false;
      if (r.faza === 'pisz') { if (Object.keys(r.wpisane).length < 1) { Z.nastepna(r, t); return true; } doZgad(S, A); } else wynik(S, A); return true;
    },
    status(S, id) { const r = S.runda; if (!r.gracze.includes(id)) return 'od następnej'; if (r.faza === 'pisz') return r.wpisane[id] ? 'gotowe' : 'pisze…'; if (r.faza === 'zgaduj') return r.tipy[id] ? 'zgadł(a)' : 'zgaduje…'; if (r.faza === 'wynik') return (r.trafione?.[id] || 0) + ' trafień'; return ''; },
    naglowek: S => S.runda.faza === 'koniec' ? null : el('span', { class: 'bilans' }, 'Pytanie ', el('b', {}, S.runda.kol + 1), ' z ', el('b', {}, S.runda.pytania.length)),
    widok(S, id) {
      const r = S.runda; if (!r) return { faza: 'lobby', nr: S.nr }; if (!r.gracze.includes(id)) return { faza: 'czekaj', nr: S.nr };
      const b = { nr: S.nr, kol: r.kol }, s = Z.suma(r), q = r.faza === 'koniec' ? '' : ZDANIE_PYTANIA[r.pytania[r.kol]];
      if (r.faza === 'pisz') return { ...b, faza: 'pisz', pyt: q, zrobione: !!r.wpisane[id], moje: r.wpisane[id] || '', zostalo: Math.max(0, (czas(r) - Date.now()) / 1000) };
      if (r.faza === 'zgaduj') return { ...b, faza: 'zgaduj', pyt: q, zrobione: !!r.tipy[id], odp: r.odp.map((o, i) => [i, o.t, o.a === id]), kto: r.gracze.filter(x => x !== id).map(x => [x, S.gracze[x]?.imie || '?']).sort((x, y) => x[1].localeCompare(y[1], 'pl')), zostalo: Math.max(0, (czas(r) - Date.now()) / 1000) };
      if (r.faza === 'wynik') return { ...b, faza: 'wynik', pominiete: !!(r.pominiete || r.odp.length < 3), trafil: r.trafione?.[id] || 0, z: Object.keys(r.tipy[id] || {}).length, razem: s[id] || 0 };
      return { ...b, faza: 'koniec', razem: s[id] || 0 };
    },
    ekran(S, a) {
      A = a; const r = S.runda, lead = t => el('p', { class: 'lead' }, t), ekipa = () => a.ekipa(r.gracze, i => ({ dopisek: this.status(S, i) })), q = r.faza === 'koniec' ? '' : ZDANIE_PYTANIA[r.pytania[r.kol]];
      if (r.faza === 'pisz') return [el('div', { class: 'glowa czas' }, el('div', { class: 'zegar', id: 'zegar' }, minuty(czas(r))), el('div', {}, el('h1', { class: 'pyt' }, q), lead('Odpowiedz anonimowo na telefonie.'))), ekipa(), el('div', { class: 'dol' }, a.duzy('Dalej bez czekania', () => { if (Object.keys(r.wpisane).length) doZgad(S, a); else Z.nastepna(r, Date.now()); a.zmiana(); }))];
      if (r.faza === 'zgaduj') return [el('div', { class: 'glowa czas' }, el('div', { class: 'zegar', id: 'zegar' }, minuty(czas(r))), el('div', {}, el('h1', { class: 'pyt' }, q), lead('Kto to napisał? Wskaż autora każdej odpowiedzi na telefonie.'))), el('ol', { class: 'opcje' }, r.odp.map(o => el('li', {}, o.t))), ekipa(), el('div', { class: 'dol' }, a.link('Zakończ zgadywanie', () => { wynik(S, a); a.zmiana(); }))];
      if (r.faza === 'wynik') { const dalej = el('div', { class: 'dol' }, a.duzy(r.kol + 1 >= r.pytania.length ? 'Podsumowanie' : 'Następne pytanie', () => { Z.nastepna(r, Date.now()); a.zmiana(); }));
        // Mniej niż 3 odpowiedzi: nie pokazujemy ani odpowiedzi, ani autorów (także w rundzie zapisanej przed poprawką).
        if (r.pominiete || r.odp.length < 3) return [el('div', { class: 'glowa' }, el('h1', { class: 'pyt' }, q), lead('Za mało odpowiedzi, więc pomijamy to pytanie. Autorzy zostają anonimowi.')), ekipa(), dalej];
        return [el('div', { class: 'glowa' }, el('h1', { class: 'pyt' }, q)), el('ol', { class: 'opcje wynik-op' }, r.odp.map((o, i) => el('li', {}, el('b', {}, '„' + o.t + '”'), el('small', {}, `${a.im(o.a)} · trafili: ${Z.ktoTrafil(r, i).map(a.im).join(', ') || 'nikt'}`)))), ekipa(), dalej]; }
      const s = Z.suma(r), rank = [...r.gracze].sort((x, y) => (s[y] || 0) - (s[x] || 0)), max = Math.max(1, ...Object.values(s));
      return [el('div', { class: 'glowa' }, el('h1', {}, `Najlepszy detektyw: ${a.im(rank[0])}`)), el('div', { class: 'slupki' }, rank.map(i => el('div', { class: i === rank[0] ? 'top' : '' }, stworek(S.gracze[i]?.kolor), el('span', { class: 'slup', style: `--h:${(s[i] || 0) / max}` }, s[i] || 0), el('b', { class: 'im' }, a.im(i))))), el('div', { class: 'dol' }, a.duzy('Następna runda', a.start), a.link('Ustawienia', () => { S.runda = null; a.zmiana(); }))];
    },
    telefon(v, a) {
      const zegar = el('div', { class: 'zegar', id: 'zegar' }, minuty(a.koniecCzasu));
      if (v.faza === 'pisz') {
        if (v.zrobione) return [el('h1', {}, 'Wysłane'), el('p', {}, 'Anonimowo. Czekamy na resztę.')];
        const p = el('textarea', { id: 'tekst', maxlength: 80, rows: 3, 'aria-label': 'Twoja odpowiedź', oninput: e => { a.szkic = e.target.value; } }), g = el('button', { class: 'duzy', type: 'submit' }, 'Wyślij'); p.value = a.szkic;
        return [zegar, el('h1', { class: 'mniejszy' }, v.pyt), el('form', { onsubmit: e => { e.preventDefault(); const d = p.value.trim(); if (!d) return; g.disabled = true; g.textContent = 'Wysyłam…'; a.pewnie({ typ: 'pisz', d }, x => x.zrobione || x.faza !== 'pisz'); } }, p, g)];
      }
      if (v.faza === 'zgaduj') {
        if (v.zrobione) return [el('h1', {}, 'Wysłane'), el('p', {}, 'Czekamy na resztę.')];
        const m = {}, g = el('button', { class: 'duzy', type: 'button', onclick: () => { g.disabled = true; g.textContent = 'Wysyłam…'; a.pewnie({ typ: 'zgaduj', m }, x => x.zrobione || x.faza !== 'zgaduj'); } }, 'Gotowe');
        return [zegar, el('h1', { class: 'mniejszy' }, 'Kto to napisał?'), ...v.odp.map(([i, t, moja]) => el('div', { class: 'zgad' }, el('p', { class: 'tekst-poprz' }, '„' + t + '”'), moja ? el('p', { class: 'mini' }, 'To Twoja odpowiedź') : el('select', { 'aria-label': 'Autor: ' + t, onchange: e => { if (e.target.value) m[i] = e.target.value; else delete m[i]; } }, el('option', { value: '' }, 'Wybierz autora'), v.kto.map(([id, n]) => el('option', { value: id }, n))))), g];
      }
      if (v.faza === 'wynik') return v.pominiete ? [el('h1', {}, 'Pytanie pominięte'), el('p', {}, 'Za mało odpowiedzi. Autorzy zostają anonimowi.'), el('p', {}, `Razem w grze: ${v.razem}`)]
        : [el('h1', {}, `Trafione: ${v.trafil}`), el('p', {}, `Razem w grze: ${v.razem}`), el('p', {}, 'Autorzy na telewizorze.')];
      return [el('h1', {}, 'Koniec'), el('p', {}, `Trafione razem: ${v.razem}`), a.nastepna()];
    },
    bot(S, id) { const r = S.runda; if (!r.gracze.includes(id) || Math.random() < .5) return null;
      if (r.faza === 'pisz' && !r.wpisane[id]) return { typ: 'pisz', kol: r.kol, d: 'odpowiedź bota ' + id };
      if (r.faza === 'zgaduj' && !r.tipy[id]) { const m = {}, inni = r.gracze.filter(x => x !== id); r.odp.forEach((o, i) => { if (o.a !== id) m[i] = inni[los(inni.length)]; }); return { typ: 'zgaduj', kol: r.kol, m }; } return null; },
  };
})();
