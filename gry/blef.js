// Blef: prawdziwy, dziwny fakt z luką. Wszyscy wymyślają fałszywe uzupełnienie, potem głosują, które jest prawdziwe.
(() => {
  const B = BLEF; let A = null;
  const fakt = r => BLEF_FAKTY[r.fakty[r.kol]];
  const glosOd = (S, a) => { const r = S.runda; B.doGlosowania(r, fakt(r), los); r.start = Date.now(); };
  const wynik = (S, a) => { const r = S.runda, p = B.podlicz(r); Object.entries(p).forEach(([id, n]) => a?.punkty(id, 'blef', Math.round(n / 100))); Object.entries(r.oszukani).forEach(([id, n]) => a?.odznaka('blefiarz', id, n)); };
  const czas = r => r.start + B.CZAS[r.faza] * 1000;

  GRY.blef = {
    nazwa: 'Blef', opis: 'Prawdziwy dziwny fakt i wasze podróbki', min: MIN,
    jak: ['Na telewizorze jest prawdziwy, dziwny fakt z luką.', 'Każdy wpisuje na telefonie wiarygodną, fałszywą odpowiedź.', 'Potem głosujecie, która jest prawdziwa. Punkty za prawdę i za każdego, kogo oszukasz.'],
    rycina: () => [stworek(6), stworek(0, 'imp'), stworek(9)],
    nowy: () => ({ nr: 0, uzyte: [], runda: null, ile: 5 }),
    ustawienia: (S, a) => (A = a, [a.wybor(S, 'ile', 'Liczba faktów', [[3, '3'], [5, '5'], [8, '8']])]),
    start(S, ids, a) { A = a || A; let w = BLEF_FAKTY.map((_, i) => i).filter(i => !S.uzyte.includes(i)); if (w.length < S.ile) { S.uzyte = []; w = BLEF_FAKTY.map((_, i) => i); } const f = tasuj(w).slice(0, S.ile); S.uzyte.push(...f); S.nr++; S.runda = B.nowa(ids, f, Date.now()); },
    odbierz(S, id, m, a) {
      A = a || A; const r = S.runda; if (m.kol !== r.kol) return false;
      if (m.typ === 'pisz') { if (!B.pisz(r, id, m.d, fakt(r))) return false; if (B.wszyscyPisali(r)) glosOd(S, A); return true; }
      if (m.typ === 'glos') { if (!B.glosuj(r, id, m.i)) return false; if (B.wszyscyGlosowali(r)) wynik(S, A); return true; }
      return false;
    },
    tik(S, a) {
      A = a || A; const r = S.runda, t = Date.now(); if (!r || !['pisz', 'glos'].includes(r.faza)) return false;
      const z = document.getElementById('zegar'); if (z) { z.textContent = minuty(czas(r)); z.classList.toggle('malo', czas(r) - t < 10000); }
      if (t < czas(r) + 2500) return false;
      if (r.faza === 'pisz') { if (!Object.keys(r.falsze).length && !r.trafili.length) { B.nastepna(r, t); return true; } glosOd(S, A); } else wynik(S, A); return true;
    },
    status(S, id) { const r = S.runda; if (!r.gracze.includes(id)) return 'od następnej'; if (r.faza === 'pisz') return r.falsze[id] || r.trafili.includes(id) ? 'gotowe' : 'wymyśla…'; if (r.faza === 'glos') return r.glosy[id] != null ? 'głos oddany' : 'głosuje…'; if (r.faza === 'wynik') return '+' + (r.pkt[id] || 0); return ''; },
    naglowek: S => S.runda.faza === 'koniec' ? null : el('span', { class: 'bilans' }, 'Fakt ', el('b', {}, S.runda.kol + 1), ' z ', el('b', {}, S.runda.fakty.length)),
    widok(S, id) {
      const r = S.runda; if (!r) return { faza: 'lobby', nr: S.nr }; if (!r.gracze.includes(id)) return { faza: 'czekaj', nr: S.nr };
      const b = { nr: S.nr, kol: r.kol }, f = r.faza === 'koniec' ? null : fakt(r), s = B.suma(r);
      if (r.faza === 'pisz') return { ...b, faza: 'pisz', fakt: f[0], zrobione: !!(r.falsze[id] || r.trafili.includes(id)), moje: r.falsze[id] || '', zostalo: Math.max(0, (czas(r) - Date.now()) / 1000) };
      if (r.faza === 'glos') return { ...b, faza: 'glos', fakt: f[0], moj: r.glosy[id] ?? null, opcje: B.mojeOpcje(r, id).map(([i, o]) => [i, o.t]), zostalo: Math.max(0, (czas(r) - Date.now()) / 1000) };
      if (r.faza === 'wynik') return { ...b, faza: 'wynik', prawda: B.wyglad(f[1]), pkt: r.pkt[id] || 0, razem: s[id] || 0, trafil: r.trafili.includes(id) };
      return { ...b, faza: 'koniec', razem: s[id] || 0 };
    },
    ekran(S, a) {
      A = a; const r = S.runda, lead = t => el('p', { class: 'lead' }, t), ekipa = () => a.ekipa(r.gracze, i => ({ dopisek: this.status(S, i) })), f = r.faza === 'koniec' ? null : fakt(r);
      const zdanie = () => el('h1', { class: 'pyt' }, f[0]);
      if (r.faza === 'pisz') return [el('div', { class: 'glowa czas' }, el('div', { class: 'zegar', id: 'zegar' }, minuty(czas(r))), el('div', {}, zdanie(), lead('Wpisz na telefonie wiarygodną, ale fałszywą odpowiedź.'))), ekipa(), el('div', { class: 'dol' }, a.duzy('Dalej bez czekania', () => { if (Object.keys(r.falsze).length + r.trafili.length) glosOd(S, a); else B.nastepna(r, Date.now()); a.zmiana(); }))];
      if (r.faza === 'glos') return [el('div', { class: 'glowa czas' }, el('div', { class: 'zegar', id: 'zegar' }, minuty(czas(r))), el('div', {}, zdanie(), lead('Która odpowiedź jest prawdziwa? Głosujcie. Na własną nie można.'))), el('ol', { class: 'opcje' }, r.opcje.map(o => el('li', {}, o.t))), ekipa(), el('div', { class: 'dol' }, a.link('Zakończ głosowanie', () => { wynik(S, a); a.zmiana(); }))];
      if (r.faza === 'wynik') { const ile = i => Object.values(r.glosy).filter(x => x === i).length;
        return [el('div', { class: 'glowa' }, zdanie(), lead(`Prawda: ${B.wyglad(f[1])}. ${f[3] || ''}`)), el('ol', { class: 'opcje wynik-op' }, r.opcje.map((o, i) => el('li', { class: o.prawda ? 'prawda' : '' }, el('b', {}, o.t), el('small', {}, o.prawda ? `PRAWDA · ${ile(i)} gł.` : `${o.autorzy.map(a.im).join(', ')} · ${ile(i)} gł.`)))),
          r.trafili.length ? lead(`Przypadkiem trafili prawdę: ${r.trafili.map(a.im).join(', ')} (premia)`) : null, ekipa(), el('div', { class: 'dol' }, a.duzy(r.kol + 1 >= r.fakty.length ? 'Podsumowanie' : 'Następny fakt', () => { B.nastepna(r, Date.now()); a.zmiana(); }))]; }
      const s = B.suma(r), rank = [...r.gracze].sort((x, y) => (s[y] || 0) - (s[x] || 0)), max = Math.max(1, ...Object.values(s));
      return [el('div', { class: 'glowa' }, el('h1', {}, `Najlepszy blefiarz: ${a.im(rank[0])}`)), el('div', { class: 'slupki' }, rank.map(i => el('div', { class: i === rank[0] ? 'top' : '' }, stworek(S.gracze[i]?.kolor), el('span', { class: 'slup', style: `--h:${(s[i] || 0) / max}` }, s[i] || 0), el('b', { class: 'im' }, a.im(i))))), el('div', { class: 'dol' }, a.duzy('Następna runda', a.start), a.link('Ustawienia', () => { S.runda = null; a.zmiana(); }))];
    },
    telefon(v, a) {
      const zegar = el('div', { class: 'zegar', id: 'zegar' }, minuty(a.koniecCzasu));
      if (v.faza === 'pisz') {
        if (v.zrobione) return [el('h1', {}, 'Wysłane'), el('p', {}, v.moje ? `Twoja podróbka: ${v.moje}. Czekamy na resztę.` : 'Czekamy na resztę.')];
        const p = el('input', { id: 'tekst', maxlength: 50, autocomplete: 'off', enterkeyhint: 'send', value: a.szkic, oninput: e => { a.szkic = e.target.value; } }), g = el('button', { class: 'duzy', type: 'submit' }, 'Wyślij');
        return [zegar, el('p', { class: 'tekst-poprz' }, v.fakt), el('form', { onsubmit: e => { e.preventDefault(); const d = p.value.trim(); if (!d) return; g.disabled = true; g.textContent = 'Wysyłam…'; a.pewnie({ typ: 'pisz', d }, x => x.zrobione || x.faza !== 'pisz'); } }, el('label', { for: 'tekst' }, 'Fałszywa odpowiedź (zastąpi lukę)'), p, g)];
      }
      if (v.faza === 'glos') return [zegar, el('p', { class: 'tekst-poprz' }, v.fakt), v.opcje.length ? a.odpowiedzi(v.opcje.map(([i, t]) => [i, t]), v.moj, i => a.pewnie({ typ: 'glos', i }, x => x.faza !== 'glos' || x.moj === i)) : el('p', {}, 'Brak odpowiedzi do wyboru.')];
      if (v.faza === 'wynik') return [el('p', {}, 'Prawda:'), el('h1', {}, v.prawda), el('p', { class: v.pkt ? 'wygr' : '' }, v.pkt ? `+${v.pkt} pkt` : 'Bez punktów'), v.trafil ? el('p', {}, 'Przypadkiem wpisałeś prawdę. Premia!') : null, el('p', {}, `Razem: ${v.razem}`)];
      return [el('h1', {}, 'Koniec blefowania'), el('p', {}, `Razem: ${v.razem} pkt`), a.nastepna()];
    },
    bot(S, id) { const r = S.runda; if (!r.gracze.includes(id) || Math.random() < .5) return null;
      if (r.faza === 'pisz' && !r.falsze[id] && !r.trafili.includes(id)) return { typ: 'pisz', kol: r.kol, d: 'odpowiedź bota ' + id };
      if (r.faza === 'glos' && r.glosy[id] == null) { const o = B.mojeOpcje(r, id); if (o.length) return { typ: 'glos', kol: r.kol, i: o[los(o.length)][0] }; } return null; },
  };
})();
