// Refleks: telewizor mówi „Czekaj…”, a po losowym czasie „TERAZ!”. Wygrywa najszybszy palec. Falstart blokuje w rundzie.
(() => {
  const R = REFLEKS; let A = null;
  const wynik = (S, a) => { const r = S.runda, p = R.podlicz(r); r.wynikOd = Date.now(); Object.entries(p).forEach(([id, n]) => a?.punkty(id, 'refleks', n)); if (r.wygrany) a?.odznaka('refleks', r.wygrany, 1); };

  GRY.refleks = {
    nazwa: 'Refleks', opis: 'Czekaj… TERAZ! Kto naciśnie pierwszy?', min: MIN,
    jak: ['Telewizor pokazuje „Czekaj…”, a po losowym czasie „TERAZ!”.', 'Dotknij ekranu telefonu jak najszybciej po sygnale.', 'Dotknięcie przed sygnałem to falstart i blokada w tej rundzie. Gramy 5 rund.'],
    rycina: () => [stworek(2), stworek(4), stworek(8)],
    nowy: () => ({ nr: 0, runda: null, ile: 5 }),
    ustawienia: (S, a) => (A = a, [a.wybor(S, 'ile', 'Liczba rund', [[3, '3'], [5, '5'], [8, '8']]), el('p', { class: 'mini' }, 'Czas mierzy telefon od chwili pokazania sygnału. Przez internet sygnał może dotrzeć do telefonów z różnicą dziesiątych części sekundy.')]),
    start(S, ids, a) { A = a || A; S.nr++; S.runda = R.nowa(ids, S.ile, Date.now()); },
    odbierz(S, id, m, a) {
      A = a || A; const r = S.runda; if (m.kol !== r.kol) return false;
      if (m.typ === 'falstart') return R.falstart(r, id);
      if (m.typ === 'klik') { const ok = R.klik(r, id, Number(m.ms), Date.now()); if (ok && R.gotowa(r, Date.now())) wynik(S, A); return ok; }
      return false;
    },
    tik(S, a) {
      A = a || A; const r = S.runda, t = Date.now(); if (!r) return false;
      if (r.faza === 'stoj') return R.sygnal(r, t);
      if (r.faza === 'teraz' && R.gotowa(r, t)) { wynik(S, A); return true; }
      if (r.faza === 'wynik' && t - (r.wynikOd ||= t) > 7000) { R.nastepna(r, t); r.wynikOd = 0; return true; }
      return false;
    },
    status(S, id) { const r = S.runda; if (!r.gracze.includes(id)) return 'od następnej'; if (r.faza === 'koniec') return ''; if (r.fals[id]) return 'falstart'; if (r.faza === 'wynik') return r.czasy[id] != null ? r.czasy[id] + ' ms' : '—'; if (r.faza === 'teraz') return r.czasy[id] != null ? 'jest' : ''; return ''; },
    naglowek: S => S.runda.faza === 'koniec' ? null : el('span', { class: 'bilans' }, 'Runda ', el('b', {}, S.runda.kol + 1), ' z ', el('b', {}, S.runda.ile)),
    widok(S, id) {
      const r = S.runda; if (!r) return { faza: 'lobby', nr: S.nr }; if (!r.gracze.includes(id)) return { faza: 'czekaj', nr: S.nr };
      const b = { nr: S.nr, kol: r.kol }, s = R.suma(r);
      if (r.faza === 'stoj') return { ...b, faza: 'stoj', fals: !!r.fals[id] };
      if (r.faza === 'teraz') return { ...b, faza: 'teraz', fals: !!r.fals[id], ms: r.czasy[id] ?? null };
      if (r.faza === 'wynik') { const k = Object.entries(r.czasy).sort((x, y) => x[1] - y[1]).findIndex(([i]) => i === id); return { ...b, faza: 'wynik', fals: !!r.fals[id], ms: r.czasy[id] ?? null, miejsce: k < 0 ? 0 : k + 1, pkt: r.pkt[id] || 0, razem: s[id] || 0 }; }
      return { ...b, faza: 'koniec', razem: s[id] || 0 };
    },
    ekran(S, a) {
      A = a; const r = S.runda, s = R.suma(r), im = a.im, ekipa = () => a.ekipa(r.gracze, i => ({ dopisek: this.status(S, i), stan: r.fals[i] ? 'out' : '' }));
      if (r.faza === 'stoj') return [el('div', { class: 'refl-duze' }, el('h1', {}, 'Czekaj…'), el('p', { class: 'lead' }, 'Nie dotykaj, dopóki nie pojawi się sygnał.')), ekipa(), el('div', { class: 'dol' }, a.link('Pomiń rundę', () => { R.podlicz(r); r.wynikOd = Date.now(); a.zmiana(); }))];
      if (r.faza === 'teraz') return [el('div', { class: 'refl-duze' }, el('h1', {}, 'TERAZ!')), ekipa(), el('div', { class: 'dol' })];
      if (r.faza === 'wynik') { const k = Object.entries(r.czasy).sort((x, y) => x[1] - y[1]);
        return [el('div', { class: 'glowa' }, el('h1', {}, r.wygrany ? `${im(r.wygrany)}: ${r.czasy[r.wygrany]} ms` : 'Nikt nie zdążył')), el('ol', { class: 'ranking' }, k.map(([i, ms], j) => el('li', {}, el('b', {}, `${j + 1}. ${im(i)}`), el('span', {}, ms + ' ms'), el('small', {}, '+' + r.pkt[i])))), r.gracze.filter(i => r.fals[i]).length ? el('p', { class: 'lead' }, 'Falstart: ' + r.gracze.filter(i => r.fals[i]).map(im).join(', ')) : null,
          el('div', { class: 'dol' }, a.duzy(r.kol + 1 >= r.ile ? 'Podsumowanie' : 'Następna runda', () => { R.nastepna(r, Date.now()); r.wynikOd = 0; a.zmiana(); }))]; }
      const sr = R.srednie(r), rank = [...r.gracze].sort((x, y) => (s[y] || 0) - (s[x] || 0));
      return [el('div', { class: 'glowa' }, el('h1', {}, `Najszybszy refleks: ${im(rank[0])}`)), el('ol', { class: 'ranking' }, rank.map((i, j) => el('li', {}, el('b', {}, `${j + 1}. ${im(i)}`), el('span', {}, (s[i] || 0) + ' pkt'), el('small', {}, sr[i] ? 'średnio ' + sr[i] + ' ms' : '')))), el('div', { class: 'dol' }, a.duzy('Jeszcze raz', a.start), a.link('Ustawienia', () => { S.runda = null; a.zmiana(); }))];
    },
    telefon(v, a) {
      if (v.faza === 'stoj') { const b = el('button', { class: 'refl stoj', type: 'button', disabled: v.fals }, v.fals ? 'Falstart! Czekaj na następną rundę' : 'Czekaj…'); if (!v.fals) b.addEventListener('pointerdown', e => { e.preventDefault(); b.disabled = true; b.textContent = 'Falstart!'; a.pewnie({ typ: 'falstart' }, x => x.fals || x.faza !== 'stoj'); }); return [b]; }
      if (v.faza === 'teraz') {
        if (v.ms != null) return [el('p', { class: 'wygr' }, 'Jest!'), el('h1', {}, v.ms + ' ms'), el('p', {}, 'Czekamy na resztę.')];
        if (v.fals) return [el('h1', {}, 'Falstart'), el('p', {}, 'Blokada w tej rundzie.')];
        const t0 = performance.now(), b = el('button', { class: 'refl teraz', type: 'button' }, 'TERAZ!'); b.addEventListener('pointerdown', e => { e.preventDefault(); const ms = performance.now() - t0; b.disabled = true; b.textContent = Math.round(ms) + ' ms'; a.pewnie({ typ: 'klik', ms }, x => x.ms != null || x.fals || x.faza !== 'teraz'); }); return [b];
      }
      if (v.faza === 'wynik') return [el('h1', {}, v.fals ? 'Falstart' : v.ms != null ? `${v.ms} ms` : 'Za późno'), el('p', { class: v.pkt ? 'wygr' : '' }, v.miejsce ? `Miejsce ${v.miejsce}, +${v.pkt} pkt` : 'Bez punktów'), el('p', {}, `Razem: ${v.razem}`)];
      return [el('h1', {}, 'Koniec'), el('p', {}, `Razem: ${v.razem} pkt`), a.nastepna()];
    },
    bot(S, id) { const r = S.runda; if (!r.gracze.includes(id)) return null; if (r.faza === 'teraz' && r.czasy[id] == null && !r.fals[id] && Date.now() - r.tSyg > 180 + (id.charCodeAt(1) % 5) * 90) return { typ: 'klik', kol: r.kol, ms: Date.now() - r.tSyg }; return null; },
  };
})();
