// Zgodność par: w parach piszecie to samo pytanie osobno. Punkt, gdy odpowiedzi są takie same.
(() => {
  const P = PARA; let A = null;
  const czas = r => r.start + r.T;
  const zamknij = (S, a) => { const r = S.runda; P.zamknij(r); r.wynikOd = Date.now(); };
  const koniec = (S, a) => { const r = S.runda; if (r.zapisano) return; r.zapisano = true; r.gracze.forEach(i => a?.punkty(i, 'para', Math.round(r.suma[i] / 50))); };
  const dalej = (S, a) => { const r = S.runda; P.dalej(r, Date.now()); if (r.faza === 'koniec') koniec(S, a); r.wynikOd = 0; };
  const pytanie = r => r.pyt[r.kol];
  const BOT = ['pizza', 'kot', 'woda', 'sylwester', 'kawa', 'pies'];

  GRY.para = {
    nazwa: 'Zgodność par', opis: 'W parach piszecie to samo. Zgadzacie się? Punkt!', min: 4,
    jak: ['Losujemy pary, a każdy dostaje to samo pytanie i pisze odpowiedź sam.', 'Jeśli obie odpowiedzi są takie same (bez różnicy w wielkości liter, polskich znakach i kropkach), para dostaje punkt.', 'Za każdym razem pary są inne. Host może zaliczyć odpowiedzi, które znaczą to samo.'],
    rycina: () => [stworek(5), stworek(5), stworek(9)],
    nowy: () => ({ nr: 0, runda: null, ile: 8, uzyte: [] }),
    ustawienia: (S, a) => (A = a, [a.wybor(S, 'ile', 'Liczba rund', [[5, '5'], [8, '8'], [12, '12']]), el('p', { class: 'mini' }, 'Przy nieparzystej liczbie graczy jedna osoba jest sędzią w rundzie. Sędziowie zmieniają się po kolei.')]),
    start(S, ids, a) { A = a || A; const i = P.losuj(PARA_PYTANIA, S.ile, S.uzyte, los); S.nr++; S.runda = P.nowa(ids, S.ile, i.map(k => PARA_PYTANIA[k]), Date.now(), los); },
    odbierz(S, id, m, a) { A = a || A; const r = S.runda; if (m.kol !== r.kol || m.typ !== 'pisz') return false; const ok = P.odp(r, id, m.d); if (ok && P.gotowa(r)) zamknij(S, A); return ok; },
    tik(S, a) {
      A = a || A; const r = S.runda, t = Date.now(); if (!r) return false;
      if (r.faza === 'pisz') { const z = document.getElementById('zegar'); if (z) { z.textContent = minuty(czas(r)); z.classList.toggle('malo', czas(r) - t < 5000); } if (t >= czas(r) + 800 || P.gotowa(r, i => a.zywy(i))) { zamknij(S, a); return true; } }
      else if (r.faza === 'wynik' && t - (r.wynikOd ||= t) > 20000) { dalej(S, a); return true; }
      return false;
    },
    status(S, id) { const r = S.runda; if (!r.gracze.includes(id)) return 'od następnej'; if (r.faza === 'koniec') return r.suma[id] + ' pkt'; if (r.wolny === id) return 'sędzia'; if (r.faza === 'pisz') return r.odp[id] != null ? '✓' : '…'; return r.suma[id] + ' pkt'; },
    naglowek: S => S.runda.faza === 'koniec' ? null : el('span', { class: 'bilans' }, 'Runda ', el('b', {}, S.runda.kol + 1), ' z ', el('b', {}, S.runda.ile)),
    widok(S, id) {
      const r = S.runda; if (!r) return { faza: 'lobby', nr: S.nr }; if (!r.gracze.includes(id)) return { faza: 'czekaj', nr: S.nr };
      const b = { nr: S.nr, kol: r.kol, suma: r.suma[id] }, im = i => S.gracze[i]?.imie || '?';
      const para = r.pary.find(p => p.includes(id)), partner = para && im(para.find(i => i !== id));
      if (r.faza === 'pisz') return { ...b, faza: 'pisz', pyt: pytanie(r), sedzia: r.wolny === id, partner, zrobione: r.odp[id] != null, zostalo: Math.max(0, (czas(r) - Date.now()) / 1000) };
      if (r.faza === 'wynik') { const w = r.wynik.find(x => x.a === id || x.b === id); return { ...b, faza: 'wynik', sedzia: r.wolny === id, partner, ok: !!w?.ok, moja: w && (w.a === id ? w.ta : w.tb), jego: w && (w.a === id ? w.tb : w.ta) }; }
      return { ...b, faza: 'koniec', miejsce: r.miejsca.indexOf(id) + 1 };
    },
    ekran(S, a) {
      A = a; const r = S.runda, lead = t => el('p', { class: 'lead' }, t), ekipa = () => a.ekipa(r.gracze, i => ({ dopisek: GRY.para.status(S, i) }));
      if (r.faza === 'pisz') return [el('div', { class: 'glowa czas' }, el('div', { class: 'zegar', id: 'zegar' }, minuty(czas(r))), el('div', {}, el('h1', { class: 'pyt' }, pytanie(r)), lead('Piszcie odpowiedź na telefonie. Pasuje do pary? Punkt.'))),
        el('p', { class: 'lead' }, 'Pary: ' + r.pary.map(([x, y]) => `${a.im(x)} + ${a.im(y)}`).join('   ') + (r.wolny ? `   Sędzia: ${a.im(r.wolny)}` : '')), ekipa(), el('div', { class: 'dol' }, a.duzy('Zakończ pisanie', () => { zamknij(S, a); a.zmiana(); }))];
      if (r.faza === 'wynik') return [el('div', { class: 'glowa' }, el('h1', { class: 'pyt' }, pytanie(r))), el('ul', { class: 'pary' }, r.wynik.map((w, i) => el('li', { class: w.ok ? 'ok' : 'zle' }, el('b', {}, `${a.im(w.a)}: ${w.ta ?? '—'}`), el('b', {}, `${a.im(w.b)}: ${w.tb ?? '—'}`), el('span', {}, w.ok ? (w.host ? 'zaliczone przez hosta' : 'zgodne +1') : 'różne'), a.link(w.ok ? 'Cofnij' : 'Zalicz mimo różnic', () => { P.zalicz(r, i); a.zmiana(); })))), ekipa(), el('div', { class: 'dol' }, a.duzy(r.kol + 1 >= r.ile ? 'Wyniki' : 'Następne pytanie', () => { dalej(S, a); a.zmiana(); }))];
      const m = r.miejsca, max = Math.max(1, ...Object.values(r.suma));
      return [el('div', { class: 'glowa' }, el('h1', {}, `Najlepsza zgodność: ${a.im(m[0])}`)), el('div', { class: 'slupki podium' }, m.slice(0, 6).map(i => el('div', { class: i === m[0] ? 'top' : '' }, stworek(S.gracze[i]?.kolor), el('span', { class: 'slup', style: `--h:${r.suma[i] / max}` }, r.suma[i]), el('b', { class: 'im' }, a.im(i))))), el('div', { class: 'dol' }, a.duzy('Następna runda', a.start), a.link('Ustawienia', () => { S.runda = null; a.zmiana(); }))];
    },
    telefon(v, a) {
      if (v.faza === 'pisz') {
        if (v.sedzia) return [el('h1', {}, 'Jesteś sędzią'), el('p', {}, 'W tej rundzie tylko patrzysz. Dostaniesz pół punktu.')];
        if (v.zrobione) return [el('h1', {}, 'Wysłane'), el('p', {}, `Czekamy na: ${v.partner}.`)];
        const p = el('input', { id: 'tekst', maxlength: 60, autocomplete: 'off', 'aria-label': 'Twoja odpowiedź', oninput: e => { a.szkic = e.target.value; } }), g = el('button', { class: 'duzy', type: 'submit' }, 'Wyślij'); p.value = a.szkic;
        return [el('div', { class: 'zegar', id: 'zegar' }, minuty(a.koniecCzasu)), el('h1', { class: 'mniejszy' }, v.pyt), el('p', { class: 'mini' }, `Para: ${v.partner}. Napisz to, co on napisze.`), el('form', { onsubmit: e => { e.preventDefault(); const d = p.value.trim(); if (!d) return; g.disabled = true; g.textContent = 'Wysyłam…'; a.pewnie({ typ: 'pisz', d }, x => x.zrobione || x.faza !== 'pisz'); } }, p, g)];
      }
      if (v.faza === 'wynik') return v.sedzia ? [el('h1', {}, 'Sędziujesz'), el('p', {}, 'Wyniki na telewizorze.')] : [el('h1', {}, v.ok ? 'Zgadzacie się!' : 'Nie tym razem'), el('p', {}, `Ty: ${v.moja ?? '—'}`), el('p', {}, `${v.partner}: ${v.jego ?? '—'}`), el('p', { class: 'mini' }, `Razem: ${v.suma} pkt`)];
      return [el('h1', {}, v.miejsce === 1 ? 'Wygrałeś!' : `Miejsce ${v.miejsce}`), el('p', {}, `${v.suma} pkt`), a.nastepna()];
    },
    bot(S, id) { const r = S.runda; if (!r.gracze.includes(id) || r.faza !== 'pisz' || r.odp[id] != null || Math.random() < .5) return null; const p = r.pary.find(x => x.includes(id)); if (!p) return null; return { typ: 'pisz', kol: r.kol, d: BOT[(r.kol + (r.hist.length > 0 ? 0 : 0)) % 3 + (Math.random() < .3 ? 3 : 0)] }; },
  };
})();
