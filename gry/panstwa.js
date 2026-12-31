// Państwa-miasta: losowa litera, wszyscy piszą naraz hasła z kategorii. Unikat 10 pkt, powtórka 5, samotna poprawna 15.
(() => {
  const P = PANSTWA; let A = null;
  const zamknij = (S, a) => { P.zamknij(S.runda); };
  const koniec = (S, a) => { const r = S.runda; if (r.zapisano) return; r.zapisano = true; r.gracze.forEach(i => a?.punkty(i, 'panstwa', Math.round(P.suma(r, i) / 10))); };
  const dalej = (S, a) => { const r = S.runda; P.dalej(r, Date.now()); if (r.faza === 'koniec') koniec(S, a); };
  const BOT = { A: ['Austria', 'Ateny', 'Anna', 'Arbuz', 'Aparat'], B: ['Belgia', 'Berlin', 'Bocian', 'Basia', 'Buty'], K: ['Kanada', 'Kraków', 'Kot', 'Kasia', 'Krzesło'], M: ['Malta', 'Mielec', 'Mysz', 'Marek', 'Młotek'], P: ['Polska', 'Poznań', 'Pies', 'Paweł', 'Parasol'], S: ['Szwecja', 'Sopot', 'Słoń', 'Stefan', 'Szafa'] };
  const slowaBota = (l, n) => P.KATEGORIE.slice(0, n).map((_, i) => (BOT[l] || [])[i] || (l + ['ola', 'ama', 'iki', 'ens', 'oro'][i % 5] + (i > 4 ? i : '')));

  GRY.panstwa = {
    nazwa: 'Państwa-miasta', opis: 'Losujemy literę, piszecie hasła na tę literę.', min: 3,
    jak: ['Losujemy literę, a każdy wpisuje na telefonie hasła z kategorii: państwo, miasto, zwierzę…', 'Wszystkie hasła muszą zaczynać się na wylosowaną literę.', 'Hasło tylko Twoje: 10 pkt, a jeśli nikt inny nie ma nic poprawnego, 15. Takie samo jak u kogoś: 5 pkt.', 'Gdy ktoś wypełni wszystko, reszta ma jeszcze 10 sekund. Host może odrzucić dziwne hasło.'],
    rycina: () => [stworek(2), stworek(7), stworek(4)],
    nowy: () => ({ nr: 0, runda: null, ile: 5, sek: 90, kat: 5 }),
    ustawienia: (S, a) => (A = a, [a.wybor(S, 'ile', 'Liczba liter', [[3, '3'], [5, '5'], [8, '8']]), a.wybor(S, 'sek', 'Czas na literę', [[60, '60 s'], [90, '90 s'], [120, '120 s']]), a.wybor(S, 'kat', 'Kategorie', [[5, '5'], [7, '7'], [10, '10']])]),
    start(S, ids, a) { A = a || A; S.nr++; S.runda = P.nowa(ids, S.ile, S.kat, S.sek, Date.now(), los); },
    odbierz(S, id, m, a) {
      A = a || A; const r = S.runda; if (m.kol !== r.kol || m.typ !== 'wyslij') return false;
      const ok = P.odp(r, id, m.d, Date.now()); if (ok && P.gotowa(r, i => A.zywy(i))) zamknij(S, A); return ok;
    },
    tik(S, a) {
      A = a || A; const r = S.runda, t = Date.now(); if (!r || r.faza !== 'pisz') return false;
      const z = document.getElementById('zegar'); if (z) { z.textContent = minuty(r.koniecCzasu); z.classList.toggle('malo', r.koniecCzasu - t < 10000); }
      if (t >= r.koniecCzasu + 1500 || P.gotowa(r, i => a.zywy(i))) { zamknij(S, a); return true; }
      return false;
    },
    status(S, id) { const r = S.runda; if (!r.gracze.includes(id)) return 'od następnej'; if (r.faza === 'pisz') return r.odp[id] ? '✓' : '…'; return P.suma(r, id) + ' pkt'; },
    naglowek: S => S.runda.faza === 'koniec' ? null : el('span', { class: 'bilans' }, 'Litera ', el('b', {}, S.runda.kol + 1), ' z ', el('b', {}, S.runda.ile)),
    widok(S, id) {
      const r = S.runda; if (!r) return { faza: 'lobby', nr: S.nr }; if (!r.gracze.includes(id)) return { faza: 'czekaj', nr: S.nr };
      const b = { nr: S.nr, kol: r.kol, suma: P.suma(r, id) };
      if (r.faza === 'pisz') return { ...b, faza: 'pisz', litera: r.litera, kat: r.kat, wyslane: !!r.odp[id], zostalo: Math.max(0, (r.koniecCzasu - Date.now()) / 1000) };
      if (r.faza === 'wynik') return { ...b, faza: 'wynik', litera: r.litera, razem: r.pkt[id].razem };
      return { ...b, faza: 'koniec', miejsce: r.miejsca.indexOf(id) + 1 };
    },
    ekran(S, a) {
      A = a; const r = S.runda, lead = t => el('p', { class: 'lead' }, t), ekipa = () => a.ekipa(r.gracze, i => ({ dopisek: GRY.panstwa.status(S, i) }));
      if (r.faza === 'pisz') return [el('div', { class: 'glowa czas' }, el('div', { class: 'zegar pm-litera' }, r.litera), el('div', {}, el('div', { class: 'zegar pm-czas', id: 'zegar' }, minuty(r.koniecCzasu)), lead('Kategorie: ' + r.kat.join(', ') + '.'))),
        ekipa(), el('div', { class: 'dol' }, a.duzy('Zakończ pisanie', () => { zamknij(S, a); a.zmiana(); }))];
      if (r.faza === 'wynik') {
        const ile = r.kat.length;
        return [el('div', { class: 'glowa' }, el('h1', {}, 'Litera ' + r.litera), lead('Dotknij hasła, żeby je odrzucić albo przywrócić.')),
          el('table', { class: 'pm-tab' + (ile > 7 ? ' gesta' : '') }, el('thead', {}, el('tr', {}, el('th', {}, ''), r.kat.map(k => el('th', {}, k)), el('th', {}, 'Razem'))),
            el('tbody', {}, r.gracze.map(i => el('tr', {}, el('th', {}, a.im(i)), r.kat.map((_, k) => { const o = r.odp[i][k], p = r.pkt[i].pkt[k], zle = !P.wazna(r, i, k);
              return el('td', { class: !o ? 'pusto' : zle ? 'zle' : '' }, o ? el('button', { type: 'button', title: zle ? 'Przywróć' : 'Odrzuć', onclick: () => { P.odrzuc(r, i, k); a.zmiana(); } }, el('span', {}, o), el('b', {}, zle ? (r.odrzut[i + ':' + k] ? 'odrzucone' : 'zła litera') : '+' + p)) : '—'); }), el('td', { class: 'razem' }, '+' + r.pkt[i].razem))))),
          el('div', { class: 'dol' }, a.duzy(r.kol + 1 >= r.ile ? 'Wyniki' : 'Następna litera', () => { dalej(S, a); a.zmiana(); }))];
      }
      const m = r.miejsca, max = Math.max(1, ...r.gracze.map(i => P.suma(r, i)));
      return [el('div', { class: 'glowa' }, el('h1', {}, `Mistrz alfabetu: ${a.im(m[0])}`)), el('div', { class: 'slupki podium' }, m.slice(0, 6).map(i => el('div', { class: i === m[0] ? 'top' : '' }, stworek(S.gracze[i]), el('span', { class: 'slup', style: `--h:${P.suma(r, i) / max}` }, P.suma(r, i)), el('b', { class: 'im' }, a.im(i))))), el('div', { class: 'dol' }, a.duzy('Następna runda', a.start), a.link('Ustawienia', () => { S.runda = null; a.zmiana(); }))];
    },
    telefon(v, a) {
      if (v.faza === 'pisz') {
        if (v.wyslane) return [el('h1', {}, 'Wysłane'), el('p', {}, 'Czekamy na resztę. Wyniki na telewizorze.')];
        if (!Array.isArray(a.szkic)) a.szkic = [];
        const pola = v.kat.map((k, i) => el('label', { class: 'pm-pole' }, el('span', {}, k), el('input', { maxlength: 40, autocomplete: 'off', autocapitalize: 'words', enterkeyhint: i + 1 < v.kat.length ? 'next' : 'done', value: a.szkic[i] || '', 'aria-label': k + ' na literę ' + v.litera, oninput: e => { a.szkic[i] = e.target.value; } })));
        const g = el('button', { class: 'duzy', type: 'submit' }, 'Gotowe');
        const wyslij = () => { if (g.disabled) return; g.disabled = true; g.textContent = 'Wysyłam…'; const d = v.kat.map((_, i) => a.szkic[i] || ''); a.pewnie({ typ: 'wyslij', d }, x => x.wyslane || x.faza !== 'pisz'); };
        const f = el('form', { onsubmit: e => { e.preventDefault(); wyslij(); } }, el('div', { class: 'pm-gora' }, el('div', { class: 'zegar', id: 'zegar' }, minuty(a.koniecCzasu)), el('div', { class: 'pm-lit' }, v.litera)), ...pola, g);
        // Koniec czasu: wysyłamy to, co jest, żeby niedokończone hasła się nie zgubiły.
        const t = setInterval(() => { if (!f.isConnected) return clearInterval(t); if (Date.now() >= a.koniecCzasu - 1000) { clearInterval(t); wyslij(); } }, 300);
        return [f];
      }
      if (v.faza === 'wynik') return [el('h1', {}, `Litera ${v.litera}: +${v.razem}`), el('p', {}, `Razem: ${v.suma} pkt`), el('p', { class: 'mini' }, 'Hasła na telewizorze.')];
      return [el('h1', {}, v.miejsce === 1 ? 'Wygrałeś!' : `Miejsce ${v.miejsce}`), el('p', {}, `${v.suma} pkt`), a.nastepna()];
    },
    bot(S, id) { const r = S.runda; if (!r.gracze.includes(id) || r.faza !== 'pisz' || r.odp[id] || Math.random() < .5) return null; return { typ: 'wyslij', kol: r.kol, d: slowaBota(r.litera, r.kat.length).map(w => Math.random() < .15 ? '' : w) }; },
  };
})();
