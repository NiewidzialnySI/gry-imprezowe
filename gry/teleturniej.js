// Teleturniej żyć: silnik pytań z Quizu, ale zamiast punktów liczą się życia. Wszyscy odpowiadają, najszybszy poprawny wybiera kolejną osobę.
(() => {
  const T = TELE, Q = QUIZ; let A = null;
  const im = (S, i) => S.gracze[i]?.imie || '?', serca = (r, id, max) => '♥'.repeat(r.zycia[id] || 0) + '♡'.repeat(Math.max(0, max - (r.zycia[id] || 0)));
  const czas = r => r.start + r.T;
  const zakoncz = (S, a) => { const r = S.runda; if (T.aktualne(r).ekipa && T.aktualne(r).k == null) { if (T.specjalne(r) == null) { r.faza = 'sedzia'; return; } } T.zamknij(r); r.wynikOd = Date.now(); koniecGry(S, a); };
  const koniecGry = (S, a) => { const r = S.runda; if (r.faza !== 'koniec' || r.zapisano) return; r.zapisano = true; r.miejsca.forEach((id, i) => a?.punkty(id, 'zyciowy', T.PKT[i] ?? 1)); if (r.miejsca[0]) a?.odznaka('zyciowy', r.miejsca[0], 1); };
  const kafle = (p, kl = '', poprawna = null) => el('div', { class: 'kahoot ' + kl }, p.opcje.map((t, i) => el('div', { class: 'ka k' + i + (poprawna != null ? (i === poprawna ? ' ok' : ' zle') : '') }, el('span', { class: 'ksz', 'aria-hidden': 'true' }, Q.KSZTALTY[i]), el('b', {}, t))));
  const kto = (S, r) => r.kto.length === 1 ? im(S, r.kto[0]) : 'wszyscy';

  GRY.teleturniej = {
    nazwa: 'Teleturniej żyć', opis: 'Błąd kosztuje życie. Ostatni z życiem wygrywa', min: 4,
    jak: ['Każdy ma 3 życia. Wszyscy odpowiadają naraz, błąd kosztuje życie.', 'Najszybszy poprawny wskazuje osobę do kolejnego pytania albo bierze je na siebie i próbuje odebrać życie rywalowi.', 'Gdy zostaje dwóch graczy, jest finałowy pojedynek. Odpadli oglądają i głosują w pytaniach specjalnych.'],
    rycina: () => [stworek(0), stworek(6, 'out'), stworek(4)],
    nowy: () => ({ nr: 0, runda: null, zycia: 3, paczki: [...PACZKI], uzyte: [], uzyteSpec: [] }),
    ustawienia(S, a) { A = a; const kat = el('div', { class: 'kat' }), rys = () => kat.replaceChildren(...PACZKI.map(k => el('button', { 'aria-pressed': String(S.paczki.includes(k)), onclick: e => { const w = S.paczki.includes(k); if (w && S.paczki.length <= 1) return; S.paczki = w ? S.paczki.filter(x => x !== k) : [...S.paczki, k]; e.currentTarget.setAttribute('aria-pressed', String(!w)); a.zapisz(); } }, k))); rys();
      return [a.wybor(S, 'zycia', 'Życia na start', [[3, '3'], [5, '5']]), el('details', {}, el('summary', {}, 'Paczki pytań'), kat), el('p', { class: 'mini' }, 'Potrzeba minimum 4 graczy. Pytania łatwe, średnie i trudne są mieszane, po każdym jest krótkie wyjaśnienie.')]; },
    start(S, ids, a) {
      A = a || A; const b = PYTANIA, im_ = ids.map(i => S.gracze[i]?.imie || '?'), paczki = S.paczki.length ? S.paczki : PACZKI;
      const paczka = () => Q.losuj(b, paczki, 40, S.uzyte, los, true).map(i => Q.przygotuj(b[i], los, im_)).sort((x, y) => x.t - y.t + (los(3) - 1)); // łagodne mieszanie: od łatwych do trudnych
      const sp = Q.losuj(b, ['Ekipa'], 6, S.uzyteSpec, los);
      S.nr++; const r = T.nowa(ids, S.zycia, paczka(), sp.map(i => Q.przygotuj(b[i], los, im_)), Date.now(), paczka); S.runda = r; T.pytanie(r, ids, 'wsz', Date.now());
    },
    odbierz(S, id, m, a) {
      A = a || A; const r = S.runda; if (m.kol !== r.licznik) return false;
      if (m.typ === 'odp') { if (!T.odp(r, id, m.i, Date.now())) return false; if (T.gotowe(r)) zakoncz(S, A); return true; }
      if (m.typ === 'wybor') return T.wybor(r, id, m.tryb, m.cel, Date.now());
      return false;
    },
    tik(S, a) {
      const r = S.runda, t = Date.now(); if (!r) return false;
      if (r.faza === 'pyt') { const z = document.getElementById('zegar'); if (z) { z.textContent = minuty(czas(r)); z.classList.toggle('malo', czas(r) - t < 5000); } const zyw = r.kto.filter(i => a.zywy(i)); if (t >= czas(r) + 800 || (zyw.length && zyw.every(i => r.odp[i]))) { zakoncz(S, a); return true; } }
      else if (r.faza === 'wynik' && t - (r.wynikOd ||= t) > 18000) { T.dalej(r, t); r.wynikOd = 0; return true; }
      else if (r.faza === 'wybor' && t - r.start > (a.zywy(r.chooser) ? 40000 : 15000)) { const c = T.kandydaci(r); T.wybor(r, r.chooser, 'wskaz', c[los(c.length)], t); return true; }
      return false;
    },
    status(S, id) { const r = S.runda; if (!r.gracze.includes(id)) return 'od następnej'; const z = serca(r, id, S.zycia); if (r.faza === 'pyt') return z + (r.kto.includes(id) ? (r.odp[id] ? ' ✓' : ' …') : ''); return z; },
    naglowek: S => S.runda.faza === 'koniec' ? null : el('span', { class: 'bilans' }, S.runda.tryb === 'final' ? 'Finał' : S.runda.special ? 'Pytanie specjalne' : 'Pytanie ' + S.runda.licznik),
    widok(S, id) {
      const r = S.runda; if (!r) return { faza: 'lobby', nr: S.nr }; if (!r.gracze.includes(id)) return { faza: 'czekaj', nr: S.nr };
      const b = { nr: S.nr, kol: r.licznik, zycia: r.zycia[id], zyje: r.zycia[id] > 0, odpadl: r.zycia[id] === 0 }, p = r.faza === 'koniec' ? null : T.aktualne(r), lista = l => l.map(i => [i, im(S, i), '', '', S.gracze[i]?.postac]);
      if (r.faza === 'pyt') return { ...b, faza: 'pyt', odpowiadam: r.kto.includes(id), ile: p.opcje.length, opcje: p.opcje, ekipa: !!p.ekipa, kto: kto(S, r), moj: r.odp[id]?.i ?? null, tryb: r.tryb, zostalo: Math.max(0, (czas(r) - Date.now()) / 1000) };
      if (r.faza === 'sedzia') return { ...b, faza: 'sedzia' };
      if (r.faza === 'wynik') return { ...b, faza: 'wynik', ok: r.wynik.poprawni.includes(id), stracil: r.wynik.zdarz.some(e => Array.isArray(e) && e[1] === id), udzial: r.kto.includes(id), poprawna: p.opcje[p.k] };
      if (r.faza === 'wybor') return { ...b, faza: 'wybor', wybiera: r.chooser === id, chooser: im(S, r.chooser), lista: r.chooser === id ? lista(T.kandydaci(r)) : [] };
      return { ...b, faza: 'koniec', miejsce: r.miejsca.indexOf(id) + 1 };
    },
    ekran(S, a) {
      A = a; const r = S.runda, p = r.faza === 'koniec' ? null : T.aktualne(r), lead = t => el('p', { class: 'lead' }, t);
      const ekipa = () => a.ekipa(r.gracze, i => ({ dopisek: GRY.teleturniej.status(S, i), stan: r.zycia[i] ? '' : 'out' }));
      if (r.faza === 'pyt') return [el('div', { class: 'glowa czas' }, el('div', { class: 'zegar', id: 'zegar' }, minuty(czas(r))), el('div', {}, el('h1', { class: 'pyt' }, p.q), lead(r.tryb === 'final' ? `Finał: odpowiada ${kto(S, r)}` : r.special ? 'Pytanie specjalne: głosują wszyscy, także odpadnięci.' : r.tryb === 'wsz' ? 'Odpowiadają wszyscy. Błąd kosztuje życie.' : `Odpowiada ${kto(S, r)}${r.tryb === 'wezme' ? `, żeby odebrać życie: ${a.im(r.ofiara)}` : ''}`))), kafle(p), ekipa(), el('div', { class: 'dol' }, a.duzy('Zakończ pytanie', () => { zakoncz(S, a); a.zmiana(); }), a.link('Pomiń pytanie', () => { T.zamknij(r, r.gracze); T.dalej(r, Date.now()); a.zmiana(); }))];
      if (r.faza === 'sedzia') return [el('div', { class: 'glowa' }, el('h1', { class: 'pyt' }, p.q), lead('Remis głosów. Host rozstrzyga:')), el('div', { class: 'dol' }, p.opcje.map((t, i) => a.duzy(t, () => { p.k = i; zakoncz(S, a); a.zmiana(); })))];
      if (r.faza === 'wynik') { const zd = r.wynik.zdarz.filter(Array.isArray).map(e => e[1]);
        return [el('div', { class: 'glowa' }, el('h1', { class: 'pyt' }, p.q), lead(`Poprawna: ${p.opcje[p.k]}. ${p.w || ''}`), r.wynik.zdarz[0] === 'anulowane' ? lead('Wszyscy się pomylili, pytanie anulowane.') : zd.length ? lead('Tracą życie: ' + zd.map(a.im).join(', ')) : lead('Nikt nie traci życia.')), kafle(p, 'wynik', p.k), ekipa(),
          el('div', { class: 'dol' }, a.duzy('Dalej', () => { T.dalej(r, Date.now()); r.wynikOd = 0; a.zmiana(); }), ...zd.map(i => a.link('Zalicz mimo wszystko: ' + a.im(i), () => { T.cofnij(r, i); a.zmiana(); })))]; }
      if (r.faza === 'wybor') return [el('div', { class: 'glowa' }, el('h1', {}, `${a.im(r.chooser)} wybiera`), lead('Wskaż kogoś, kto odpowie na kolejne pytanie, albo weź je na siebie i odbierz życie rywalowi.')), ekipa(), el('div', { class: 'dol' }, el('span', {}, 'Host wskazuje:'), T.kandydaci(r).map(i => a.link(a.im(i), () => { T.wybor(r, r.chooser, 'wskaz', i, Date.now()); a.zmiana(); })))];
      const m = r.miejsca; return [el('div', { class: 'glowa' }, el('h1', {}, `Wygrywa ${a.im(m[0])}`)), el('ol', { class: 'ranking' }, m.map((i, j) => el('li', {}, el('b', {}, `${j + 1}. ${a.im(i)}`), el('span', {}, serca(r, i, S.zycia)), el('small', {}, j ? 'odpadł(a)' : 'ostatni z życiem')))), el('div', { class: 'dol' }, a.duzy('Następna runda', a.start), a.link('Ustawienia', () => { S.runda = null; a.zmiana(); }))];
    },
    telefon(v, a) {
      const z = el('p', { class: 'serca' }, v.zyje ? '♥'.repeat(v.zycia) : 'Odpadłeś, ale oglądasz dalej.');
      if (v.faza === 'pyt') {
        if (!v.odpowiadam) return [el('h1', { class: 'mniejszy' }, `Odpowiada: ${v.kto}`), el('p', {}, v.odpadl ? 'Oglądasz z trybun.' : 'Patrz na telewizor.'), z];
        const zegar = el('div', { class: 'zegar', id: 'zegar' }, minuty(a.koniecCzasu));
        if (v.moj != null) return [el('h1', {}, 'Wysłane'), el('div', { class: 'wyb k' + v.moj }, el('span', { class: 'ksz' }, Q.KSZTALTY[v.moj]), el('b', {}, v.opcje[v.moj])), z];
        return [zegar, el('div', { class: 'kahoot tel' }, v.opcje.map((t, i) => el('button', { type: 'button', class: 'ka k' + i, onclick: e => { e.currentTarget.parentNode.querySelectorAll('button').forEach(b => b.disabled = true); a.pewnie({ typ: 'odp', i }, x => x.moj != null || x.faza !== 'pyt'); } }, el('span', { class: 'ksz', 'aria-hidden': 'true' }, Q.KSZTALTY[i]), el('b', {}, t))))];
      }
      if (v.faza === 'sedzia') return [el('h1', {}, 'Host rozstrzyga'), z];
      if (v.faza === 'wynik') return [el('p', { class: v.ok ? 'wygr' : '' }, !v.udzial ? 'Patrzysz' : v.ok ? 'Dobrze!' : 'Źle'), el('h1', {}, v.stracil ? 'Tracisz życie' : 'Bez straty'), el('p', {}, `Poprawna: ${v.poprawna}`), z];
      if (v.faza === 'wybor') return v.wybiera ? [el('h1', { class: 'mniejszy' }, 'Kto odpowie na następne pytanie?'), a.odpowiedzi(v.lista, null, c => a.pewnie({ typ: 'wybor', tryb: 'wskaz', cel: c }, x => x.faza !== 'wybor')), el('h2', {}, 'Albo bierzesz pytanie na siebie i atakujesz:'), a.odpowiedzi(v.lista, null, c => a.pewnie({ typ: 'wybor', tryb: 'wezme', cel: c }, x => x.faza !== 'wybor')), el('p', { class: 'mini' }, 'Dobra odpowiedź odbiera życie atakowanemu. Zła kosztuje Ciebie.')] : [el('h1', { class: 'mniejszy' }, `${v.chooser} wybiera…`), z];
      return [el('h1', {}, v.miejsce === 1 ? 'Wygrałeś!' : `Miejsce ${v.miejsce}`), a.nastepna()];
    },
    bot(S, id) {
      const r = S.runda; if (!r.gracze.includes(id) || Math.random() < .55) return null;
      if (r.faza === 'pyt' && r.kto.includes(id) && !r.odp[id]) { const p = T.aktualne(r); return { typ: 'odp', kol: r.licznik, i: p.k != null && Math.random() < .6 ? p.k : los(p.opcje.length) }; }
      if (r.faza === 'wybor' && r.chooser === id) { const c = T.kandydaci(r); return { typ: 'wybor', kol: r.licznik, tryb: Math.random() < .5 ? 'wskaz' : 'wezme', cel: c[los(c.length)] }; }
      return null;
    },
  };
})();
