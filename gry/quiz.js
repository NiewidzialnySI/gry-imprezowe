// Quiz błyskawiczny: pytanie na telewizorze, cztery kolorowe odpowiedzi na telefonach. Szybkość i seria dają punkty.
(() => {
  const Q = QUIZ; let A = null;
  const baza = S => [...PYTANIA, ...(S.wlasne || [])];
  const paczki = S => [...new Set(baza(S).map(q => q.p))];
  const czas = r => r.start + r.T;
  const zamknijPyt = (S, a) => { const r = S.runda, p = r.pyt[r.kol]; if (p.ekipa && p.k == null) { r.faza = 'sedzia'; return; } Q.zamknij(r); r.wynikOd = Date.now(); };
  const doTablicy = (S, a) => { const r = S.runda; if (r.zapisano) return; r.zapisano = true; const rank = Q.ranking(r); Object.entries(r.suma).forEach(([id, s]) => a?.punkty(id, 'quiz', Math.round(s / 250))); if (rank[0] && r.suma[rank[0]] > 0) a?.odznaka('quiz', rank[0], 1); };
  const dalej = (S, a) => { const r = S.runda; Q.nastepne(r, Date.now()); r.wynikOd = 0; if (r.faza === 'koniec') doTablicy(S, a); };

  const kafle = (p, kl = '', pokaz = true, poprawna = null, liczby = null) => el('div', { class: 'kahoot ' + kl }, p.opcje.map((t, i) => el('div', { class: 'ka k' + i + (poprawna != null ? (i === poprawna ? ' ok' : ' zle') : ''), 'aria-label': Q.NAZWY[i] + ': ' + t }, el('span', { class: 'ksz', 'aria-hidden': 'true' }, Q.KSZTALTY[i]), pokaz && el('b', {}, t), liczby && el('small', {}, liczby[i]))));

  GRY.quiz = {
    nazwa: 'Quiz błyskawiczny', opis: 'Pytanie, cztery kolory, liczy się szybkość', min: MIN,
    jak: ['Pytanie jest na telewizorze, a na telefonie cztery duże przyciski z kolorami i kształtami.', 'Im szybciej odpowiesz poprawnie, tym więcej punktów. Seria poprawnych daje bonus.', 'Na końcu jest podium, a punkty trafiają do tablicy wieczoru.'],
    rycina: () => [stworek(3), stworek(7), stworek(1)],
    nowy: () => ({ nr: 0, uzyte: [], runda: null, ile: 10, czas: 0, trud: 0, tresc: true, paczki: [...PACZKI], wlasne: [], info: '' }),
    ustawienia(S, a) {
      A = a; const tytul = el('summary', {}), opis = () => { tytul.textContent = `Paczki pytań i własne pytania (w grze: ${baza(S).filter(q => S.paczki.includes(q.p)).length})`; }; opis();
      const pole = el('textarea', { id: 'wlasne-pyt', rows: 5, placeholder: 'CSV: pytanie;poprawna;zła1;zła2;zła3;wyjaśnienie;paczka\nalbo JSON: [{"q":"…","ok":"…","zle":["…","…","…"]}]' }), info = el('p', { class: 'mini' }, S.info);
      const kat = el('div', { class: 'kat' }); const rys = () => kat.replaceChildren(...paczki(S).map(k => el('button', { 'aria-pressed': String(S.paczki.includes(k)), onclick: e => { const w = S.paczki.includes(k); if (w && S.paczki.length <= 1) return; S.paczki = w ? S.paczki.filter(x => x !== k) : [...S.paczki, k]; e.currentTarget.setAttribute('aria-pressed', String(!w)); a.zapisz(); opis(); } }, k))); rys();
      return [a.wybor(S, 'ile', 'Liczba pytań', [[6, '6'], [10, '10'], [16, '16']]), a.wybor(S, 'trud', 'Trudność', [[0, 'mieszanka'], [1, 'łatwe'], [2, 'średnie'], [3, 'trudne']]), a.wybor(S, 'czas', 'Czas na odpowiedź', [[0, 'z bazy'], [10, '10 s'], [15, '15 s'], [20, '20 s'], [30, '30 s']]), a.wybor(S, 'tresc', 'Treść odpowiedzi na telefonie', [[true, 'widać'], [false, 'tylko kolory']]),
        el('details', {}, tytul, kat, el('label', { for: 'wlasne-pyt' }, 'Własne pytania (CSV lub JSON). „Ekipa” to pytania, w których host wskazuje poprawną osobę.'), pole,
          el('button', { class: 'duzy sredni', onclick: () => { const w = Q.importuj(pole.value, 'Własne'); S.wlasne = [...S.wlasne.filter(x => x.p === 'Wasza ekipa' || !w.pytania.length), ...w.pytania]; if (w.pytania.length) { S.uzyte = []; w.pytania.forEach(q => { if (!S.paczki.includes(q.p)) S.paczki.push(q.p); }); } S.info = `Wczytano ${w.pytania.length} pytań${w.bledy.length ? ', pominięto ' + w.bledy.length + ': ' + w.bledy.slice(0, 2).join('; ') : ''}.`; a.zapisz(); a.rysuj(); } }, 'Wczytaj pytania'),
                    el('button', { class: 'link', onclick: () => { const w = Q.importuj(pole.value, 'Wasza ekipa'); w.pytania.forEach(q => { q.p = 'Wasza ekipa'; }); S.wlasne = [...S.wlasne.filter(x => !(w.pytania.length && x.p === 'Wasza ekipa')), ...w.pytania]; if (w.pytania.length) { S.uzyte = []; w.pytania.forEach(q => { if (!S.paczki.includes(q.p)) S.paczki.push(q.p); }); } S.info = `Wczytano ${w.pytania.length} pytań${w.bledy.length ? ', pominięto ' + w.bledy.length + ': ' + w.bledy.slice(0, 2).join('; ') : ''}.`; a.zapisz(); a.rysuj(); } }, 'Zapisz jako „Wasza ekipa”'),
          el('button', { class: 'link', onclick: () => { pole.value = 'Question,Answer 1,Answer 2,Answer 3,Answer 4,Time limit,Correct answer(s)\nPytanie o Waszą ekipę?,Odpowiedź A,Odpowiedź B,Odpowiedź C,Odpowiedź D,20,1'; } }, 'Wstaw szablon (układ Kahoota)'), info)];
    },
    start(S, ids, a) {
      A = a || A; const b = baza(S), im = ids.map(i => S.gracze[i]?.imie || '?'); let idx = Q.losuj(b, S.paczki, S.ile, S.uzyte, los, false, S.trud || 0); if (!idx.length) idx = Q.losuj(b, PACZKI, S.ile, S.uzyte, los);
      S.nr++; S.runda = Q.nowa(ids, idx.map(i => Q.przygotuj(b[i], los, im)), (S.czas || 0) * 1000, Date.now());
    },
    odbierz(S, id, m, a) {
      A = a || A; const r = S.runda; if (m.kol !== r.kol) return false;
      if (m.typ === 'odp') { if (!Q.odp(r, id, m.i, Date.now())) return false; if (Q.wszyscy(r)) zamknijPyt(S, A); return true; }
      return false;
    },
    tik(S, a) {
      A = a || A; const r = S.runda, t = Date.now(); if (!r) return false;
      if (r.faza === 'pyt') { const z = document.getElementById('zegar'); if (z) { z.textContent = minuty(czas(r)); z.classList.toggle('malo', czas(r) - t < 5000); } if (t >= czas(r) + 800) { zamknijPyt(S, A); return true; } }
      else if (r.faza === 'wynik' && t - (r.wynikOd ||= t) > 25000) { dalej(S, A); return true; }
      return false;
    },
    status(S, id) { const r = S.runda; if (!r.gracze.includes(id)) return 'od następnej'; if (r.faza === 'pyt') return r.odp[id] ? 'odpowiedział(a)' : 'myśli…'; if (r.faza === 'wynik') return r.wyn[id]?.ok ? '+' + r.wyn[id].pkt : '0'; return ''; },
    naglowek: S => S.runda.faza === 'koniec' ? null : el('span', { class: 'bilans' }, 'Pytanie ', el('b', {}, S.runda.kol + 1), ' z ', el('b', {}, S.runda.pyt.length)),
    widok(S, id) {
      const r = S.runda; if (!r) return { faza: 'lobby', nr: S.nr }; if (!r.gracze.includes(id)) return { faza: 'czekaj', nr: S.nr };
      const b = { nr: S.nr, kol: r.kol }, p = r.pyt[r.kol], rank = Q.ranking(r);
      if (r.faza === 'pyt') return { ...b, faza: 'pyt', ile: p.opcje.length, opcje: S.tresc || p.ekipa ? p.opcje : null, moj: r.odp[id]?.i ?? null, zostalo: Math.max(0, (czas(r) - Date.now()) / 1000) };
      if (r.faza === 'sedzia') return { ...b, faza: 'sedzia', moj: r.odp[id]?.i ?? null };
      if (r.faza === 'wynik') return { ...b, faza: 'wynik', ok: r.wyn[id].ok, odp: r.wyn[id].i, pkt: r.wyn[id].pkt, seria: r.seria[id], miejsce: rank.indexOf(id) + 1, zm: Q.zmiana(r, id), suma: r.suma[id], poprawna: p.k };
      return { ...b, faza: 'koniec', miejsce: rank.indexOf(id) + 1, suma: r.suma[id] };
    },
    ekran(S, a) {
      A = a; const r = S.runda, p = r.faza === 'koniec' ? null : r.pyt[r.kol], lead = t => el('p', { class: 'lead' }, t), rank = Q.ranking(r), n = r.gracze.length;
      if (r.faza === 'pyt') return [el('div', { class: 'glowa czas' }, el('div', { class: 'zegar', id: 'zegar' }, minuty(czas(r))), el('div', {}, el('h1', { class: 'pyt' }, p.q), lead(`Odpowiedzi: ${Object.keys(r.odp).length} z ${n}`))), kafle(p), el('div', { class: 'dol' }, a.duzy('Zakończ pytanie', () => { zamknijPyt(S, a); a.zmiana(); }), a.link('Pomiń pytanie', () => { dalej(S, a); a.zmiana(); }))];
      if (r.faza === 'sedzia') return [el('div', { class: 'glowa' }, el('h1', { class: 'pyt' }, p.q), lead('Host rozstrzyga: kto jest poprawną odpowiedzią?')), el('div', { class: 'dol' }, p.opcje.map((t, i) => a.duzy(t, () => { p.k = i; zamknijPyt(S, a); a.zmiana(); })))];
      if (r.faza === 'wynik') { const ile = p.opcje.map((_, i) => r.gracze.filter(x => r.odp[x]?.i === i).length);
        return [el('div', { class: 'glowa' }, el('h1', { class: 'pyt' }, p.q), p.w && lead(p.w)), kafle(p, 'wynik', true, p.k, ile.map(x => x + ' os.')),
          el('ol', { class: 'ranking maly' }, rank.slice(0, 5).map((id, j) => { const z = Q.zmiana(r, id); return el('li', {}, el('b', {}, `${j + 1}. ${a.im(id)}`), el('span', {}, r.suma[id]), el('small', {}, (r.wyn[id].ok ? `+${r.wyn[id].pkt}` : '0') + (z > 0 ? ` ↑${z}` : z < 0 ? ` ↓${-z}` : '') + (r.seria[id] > 1 ? ` · seria ${r.seria[id]}` : ''))); })),
          el('div', { class: 'dol' }, a.duzy(r.kol + 1 >= r.pyt.length ? 'Podium' : 'Następne pytanie', () => { dalej(S, a); a.zmiana(); }))]; }
      const max = Math.max(1, r.suma[rank[0]]), podium = [rank[1], rank[0], rank[2]].filter(Boolean);
      return [el('div', { class: 'glowa' }, el('h1', {}, `Wygrywa ${a.im(rank[0])}`)), el('div', { class: 'slupki podium' }, podium.map(i => el('div', { class: i === rank[0] ? 'top' : '' }, stworek(S.gracze[i]?.kolor), el('span', { class: 'slup', style: `--h:${r.suma[i] / max}` }, rank.indexOf(i) + 1), el('b', { class: 'im' }, a.im(i)), el('small', {}, r.suma[i] + ' pkt')))),
        rank.length > 3 ? el('p', { class: 'lead' }, rank.slice(3).map((i, j) => `${j + 4}. ${a.im(i)} (${r.suma[i]})`).join('   ')) : null, el('div', { class: 'dol' }, a.duzy('Następna runda', a.start), a.link('Ustawienia', () => { S.runda = null; a.zmiana(); }))];
    },
    telefon(v, a) {
      if (v.faza === 'pyt') {
        const zegar = el('div', { class: 'zegar', id: 'zegar' }, minuty(a.koniecCzasu));
        if (v.moj != null) return [el('h1', {}, 'Wysłane'), el('div', { class: 'wyb k' + v.moj }, el('span', { class: 'ksz' }, Q.KSZTALTY[v.moj]), v.opcje && el('b', {}, v.opcje[v.moj])), el('p', {}, 'Czekamy na resztę.')];
        return [zegar, el('div', { class: 'kahoot tel' }, Array.from({ length: v.ile }, (_, i) => el('button', { type: 'button', class: 'ka k' + i, 'aria-label': Q.NAZWY[i] + (v.opcje ? ': ' + v.opcje[i] : ''), onclick: e => { e.currentTarget.parentNode.querySelectorAll('button').forEach(b => b.disabled = true); a.pewnie({ typ: 'odp', i }, x => x.moj != null || x.faza !== 'pyt'); } }, el('span', { class: 'ksz', 'aria-hidden': 'true' }, Q.KSZTALTY[i]), v.opcje && el('b', {}, v.opcje[i]))))];
      }
      if (v.faza === 'sedzia') return [el('h1', {}, 'Host rozstrzyga'), el('p', {}, 'Chwila…')];
      if (v.faza === 'wynik') return [el('p', { class: v.ok ? 'wygr' : '' }, v.ok ? 'Dobrze!' : v.odp == null ? 'Brak odpowiedzi' : 'Źle'), el('h1', {}, v.ok ? `+${v.pkt}` : '0'), v.seria > 1 && el('p', {}, `Seria: ${v.seria}`), el('p', {}, `Miejsce ${v.miejsce}${v.zm > 0 ? ' ↑' + v.zm : v.zm < 0 ? ' ↓' + -v.zm : ''}, razem ${v.suma}`)];
      return [el('h1', {}, `Miejsce ${v.miejsce}`), el('p', {}, `${v.suma} pkt`), a.nastepna()];
    },
    bot(S, id) { const r = S.runda; if (r.faza === 'pyt' && !r.odp[id] && r.gracze.includes(id) && Math.random() < .25) return { typ: 'odp', kol: r.kol, i: Math.random() < .6 ? r.pyt[r.kol].k ?? 0 : los(4) }; return null; },
  };
})();
