// Podłoga: dwie drużyny zajmują pola planszy 4×4, odpowiadając na pytania z kategorii pola. Wygrywa linia czterech albo więcej pól.
(() => {
  const P = PODLOGA, Q = QUIZ; let A = null;
  const KAT = ['Sylwester', 'Ciekawostki', 'Influencerzy', 'Polskie memy', 'Bydgoszcz', 'Muzyka', 'Sport', 'Geografia', 'Film i seriale', 'Internet'];
  const KOL = ['#e8352b', '#2446d0'], czas = r => r.start + r.T;
  const dr = (S, t) => S.runda.druz[t].map(i => S.gracze[i]?.imie || '?').join(', ');
  const zamknij = (S, a, zal) => { if (P.zamknij(S.runda, zal)) S.runda.wynikOd = Date.now(); };
  const koniec = (S, a) => { const r = S.runda; if (r.faza !== 'koniec' || r.zapisano) return; r.zapisano = true; Object.entries(P.punktyKoncowe(r)).forEach(([id, n]) => a?.punkty(id, 'podloga', n)); };
  const dalej = (S, a) => { const r = S.runda; P.dalej(r, Date.now()); r.wynikOd = 0; koniec(S, a); };
  const pole = (r, i) => ({ t: r.pl[i], k: r.kat[i] });
  const plansza = (S, r, klik) => el('div', { class: 'pl-plansza', role: 'grid' }, r.kat.map((k, i) => el(klik && r.pl[i] === null ? 'button' : 'div', { class: 'pl-pole' + (r.pl[i] !== null ? ' t' + r.pl[i] : '') + (r.cel === i ? ' cel' : '') + (r.linia.includes(i) ? ' linia' : ''), 'aria-label': k + (r.pl[i] !== null ? ', drużyna ' + (r.pl[i] + 1) : ', wolne'), ...(klik && r.pl[i] === null ? { onclick: () => klik(i) } : {}) }, k)));
  const kafle = (p, liczby, poprawna) => el('div', { class: 'kahoot' }, p.opcje.map((t, i) => el('div', { class: 'ka k' + i + (poprawna != null ? (i === poprawna ? ' ok' : ' zle') : '') }, el('span', { class: 'ksz', 'aria-hidden': 'true' }, Q.KSZTALTY[i]), el('b', {}, t), liczby && liczby[i] ? el('small', {}, '👍'.repeat(0) + liczby[i]) : null)));

  GRY.podloga = {
    nazwa: 'Podłoga', opis: 'Dwie drużyny, plansza 4×4. Zajmij linię czterech pól', min: 4,
    jak: ['Drużyny na zmianę wybierają pole planszy. Kapitan wybiera pole i odpowiada, reszta drużyny podpowiada na telefonach.', 'Dobra odpowiedź zajmuje pole. Zła przekazuje turę, a pole zostaje wolne z nowym pytaniem.', 'Wygrywa pierwsza linia czterech pól (w poziomie, pionie lub po skosie) albo więcej pól po 30 ruchach.'],
    rycina: () => [stworek(0), stworek(7), stworek(3)],
    nowy: () => ({ nr: 0, runda: null, tryb: 'druzyny', pa: null, pb: null, uzyte: [] }),
    ustawienia(S, a) {
      A = a; const ids = Object.keys(S.gracze), wyb = (k, t) => el('label', { class: 'ust' }, el('span', {}, t), el('select', { onchange: e => { S[k] = e.target.value || null; a.zapisz(); } }, el('option', { value: '' }, 'Losowo'), ids.map(i => el('option', { value: i, selected: S[k] === i }, S.gracze[i].imie))));
      return [a.wybor(S, 'tryb', 'Kto gra', [['druzyny', 'Drużyny'], ['pojedynek', 'Pojedynek']]), S.tryb === 'pojedynek' ? [wyb('pa', 'Gracz czerwony'), wyb('pb', 'Gracz niebieski')] : el('p', { class: 'mini' }, 'Wszyscy są dzielenie losowo na dwie drużyny.'), el('p', { class: 'mini' }, 'W pojedynku reszta ogląda. Kto dołączy w trakcie, ogląda do następnej gry.')];
    },
    start(S, ids, a) {
      A = a || A; let g = ids.slice().sort(() => los(3) - 1).sort(() => los(3) - 1), druz;
      if (S.tryb === 'pojedynek') { const x = S.pa && ids.includes(S.pa) ? S.pa : g[0], y = S.pb && ids.includes(S.pb) && S.pb !== x ? S.pb : g.find(i => i !== x); druz = [[x], [y]]; } else druz = [g.filter((_, i) => i % 2 === 0), g.filter((_, i) => i % 2 === 1)];
      const kats = KAT.slice().sort(() => los(3) - 1).slice(0, 8), kat = [...kats, ...kats].sort(() => los(3) - 1), im = ids.map(i => S.gracze[i]?.imie || '?'), b = PYTANIA;
      const pyt = kat.map(k => { let idx = Q.losuj(b, [k], 3, S.uzyte, los, true); if (!idx.length) idx = Q.losuj(b, PACZKI, 3, S.uzyte, los, true); return idx.map(i => Q.przygotuj(b[i], los, im)); });
      S.nr++; S.runda = P.nowa(druz, kat, pyt, Date.now());
    },
    odbierz(S, id, m, a) {
      A = a || A; const r = S.runda; if (m.kol !== r.ruchy) return false;
      if (m.typ === 'pole') return P.wybierz(r, id, Number(m.i), i => a.zywy(i));
      if (m.typ === 'odp') { const ok = P.odp(r, id, m.i, i => a.zywy(i)); if (ok && id === P.kapitan(r, r.na, i => a.zywy(i))) zamknij(S, a); return ok; }
      return false;
    },
    tik(S, a) {
      A = a || A; const r = S.runda, t = Date.now(); if (!r) return false;
      if (r.faza === 'pyt') { const z = document.getElementById('zegar'); if (z) { z.textContent = minuty(czas(r)); z.classList.toggle('malo', czas(r) - t < 5000); } if (t >= czas(r) + 800) { zamknij(S, a); return true; } }
      else if (r.faza === 'wynik' && t - (r.wynikOd ||= t) > 12000) { dalej(S, a); return true; }
      else if (r.faza === 'wybor' && t - r.start > (a.zywy(P.kapitan(r, r.na, i => a.zywy(i))) ? 60000 : 12000)) { const w = r.pl.map((x, i) => x === null ? i : -1).filter(i => i >= 0); P.wybierz(r, P.kapitan(r, r.na, i => a.zywy(i)), w[los(w.length)], i => a.zywy(i)); return true; }
      return false;
    },
    status(S, id) { const r = S.runda, t = P.druzyna(r, id); if (t < 0) return 'ogląda'; return (t ? 'niebieski' : 'czerwony') + (P.kapitan(r, r.na) === id && r.faza !== 'koniec' && r.na === t ? ', kapitan' : ''); },
    naglowek: S => S.runda.faza === 'koniec' ? null : el('span', { class: 'bilans' }, 'Ruch ', el('b', {}, S.runda.ruchy + 1), ' z ', el('b', {}, S.runda.max)),
    widok(S, id) {
      const r = S.runda; if (!r) return { faza: 'lobby', nr: S.nr }; const t = P.druzyna(r, id); if (t < 0) return { faza: 'czekaj', nr: S.nr };
      const kap = P.kapitan(r, r.na, i => A?.zywy(i) ?? true) === id, b = { nr: S.nr, kol: r.ruchy, druzyna: t, jej: r.na === t, kap };
      if (r.faza === 'wybor') return { ...b, faza: 'wybor', plansza: kap && r.na === t ? r.kat.map((k, i) => [i, k, r.pl[i] !== null]) : [], kto: S.gracze[P.kapitan(r, r.na)]?.imie };
      if (r.faza === 'pyt') { const p = P.aktualne(r); return { ...b, faza: 'pyt', kat: r.kat[r.cel], opcje: r.na === t ? p.opcje : null, moj: kap ? r.final : r.porady[id] ?? null, zostalo: Math.max(0, (czas(r) - Date.now()) / 1000) }; }
      if (r.faza === 'wynik') return { ...b, faza: 'wynik', ok: r.wynik.ok };
      return { ...b, faza: 'koniec', wygrana: r.wygrany === 'remis' ? 'remis' : r.wygrany === t ? 'tak' : 'nie' };
    },
    ekran(S, a) {
      A = a; const r = S.runda, lead = t => el('p', { class: 'lead' }, t), kto = t => el('span', { class: 'pl-druz t' + t }, (t ? 'Niebiescy: ' : 'Czerwoni: ') + dr(S, t));
      const kap = a.im(P.kapitan(r, r.na, i => a.zywy(i))), uklad = (bok, rys) => el('div', { class: 'pl-uklad' }, rys, bok);
      if (r.faza === 'wybor') return [uklad(el('div', { class: 'pl-bok' }, el('h1', {}, (r.na ? 'Niebiescy' : 'Czerwoni') + ' wybierają'), lead(`Kapitan: ${kap}. Wybiera pole na telefonie (host też może kliknąć pole).`), kto(0), kto(1), el('div', { class: 'dol' }, a.link('Zakończ grę', () => { P.koniec(r); koniec(S, a); a.zmiana(); }))), plansza(S, r, i => { P.wybierz(r, P.kapitan(r, r.na, j => a.zywy(j)), i, j => a.zywy(j)); a.zmiana(); }))];
      if (r.faza === 'pyt') { const p = P.aktualne(r), l = [0, 0, 0, 0]; Object.values(r.porady).forEach(i => l[i]++); return [uklad(el('div', { class: 'pl-bok' }, el('div', { class: 'pl-pyt' }, el('div', { class: 'zegar', id: 'zegar' }, minuty(czas(r))), el('small', {}, r.kat[r.cel]), el('h1', { class: 'pyt' }, p.q)), kafle(p, l), lead(`Odpowiada ${kap}. Reszta drużyny podpowiada (liczby przy odpowiedziach).`), el('div', { class: 'dol' }, a.duzy('Zakończ pytanie', () => { zamknij(S, a); a.zmiana(); }), a.link('Zalicz mimo wszystko', () => { zamknij(S, a, true); a.zmiana(); }))), plansza(S, r))]; }
      if (r.faza === 'wynik') { const p = P.aktualne(r); return [uklad(el('div', { class: 'pl-bok' }, el('h1', {}, r.wynik.ok ? 'Pole zajęte!' : 'Pudło, tura przechodzi'), lead(`Poprawna: ${p.opcje[p.k]}. ${p.w || ''}`), kafle(p, null, p.k), el('div', { class: 'dol' }, a.duzy('Dalej', () => { dalej(S, a); a.zmiana(); }), !r.wynik.ok && a.link('Zalicz mimo wszystko', () => { r.pl[r.cel] = r.na; r.wynik = { ...r.wynik, ok: true, host: true }; const l = P.szukaj(r, r.na); if (l) { r.wygrany = r.na; r.linia = l; } else r.u[r.cel] = Math.max(0, r.u[r.cel] - 1); a.zmiana(); }))), plansza(S, r))]; }
      const w = r.wygrany; return [uklad(el('div', { class: 'pl-bok' }, el('h1', {}, w === 'remis' ? 'Remis!' : (w ? 'Niebiescy wygrywają' : 'Czerwoni wygrywają')), lead(w === 'remis' ? 'Tyle samo pól.' : dr(S, w)), kto(0), kto(1), el('div', { class: 'dol' }, a.duzy('Następna runda', a.start), a.link('Ustawienia', () => { S.runda = null; a.zmiana(); }))), plansza(S, r))];
    },
    telefon(v, a) {
      const kol = v.druzyna ? 'niebiescy' : 'czerwoni';
      if (v.faza === 'wybor') return v.kap && v.jej ? [el('h1', { class: 'mniejszy' }, 'Wybierz pole'), el('div', { class: 'pl-plansza tel' }, v.plansza.map(([i, k, zajete]) => el('button', { type: 'button', class: 'pl-pole', disabled: zajete, onclick: e => { e.currentTarget.parentNode.querySelectorAll('button').forEach(b => b.disabled = true); a.pewnie({ typ: 'pole', i }, x => x.faza !== 'wybor'); } }, k)))] : [el('h1', { class: 'mniejszy' }, v.jej ? `Kapitan ${v.kto} wybiera pole` : 'Przeciwnicy wybierają pole'), el('p', {}, `Jesteś w drużynie: ${kol}.`)];
      if (v.faza === 'pyt') { if (!v.opcje) return [el('h1', { class: 'mniejszy' }, v.kat), el('p', {}, 'Odpowiada drużyna przeciwna. Patrz na telewizor.')];
        const zegar = el('div', { class: 'zegar', id: 'zegar' }, minuty(a.koniecCzasu));
        if (v.moj != null && v.kap) return [el('h1', {}, 'Wysłane'), el('div', { class: 'wyb k' + v.moj }, el('span', { class: 'ksz' }, Q.KSZTALTY[v.moj]), el('b', {}, v.opcje[v.moj]))];
        return [zegar, el('p', { class: 'mini' }, v.kap ? 'Jesteś kapitanem: Twoja odpowiedź jest ostateczna.' : 'Podpowiedz kapitanowi. Możesz zmienić zdanie.'), el('div', { class: 'kahoot tel' }, v.opcje.map((t, i) => el('button', { type: 'button', class: 'ka k' + i + (v.moj === i ? ' wybrana' : ''), onclick: e => { if (v.kap) e.currentTarget.parentNode.querySelectorAll('button').forEach(b => b.disabled = true); a.pewnie({ typ: 'odp', i }, x => x.moj === i || x.faza !== 'pyt'); } }, el('span', { class: 'ksz', 'aria-hidden': 'true' }, Q.KSZTALTY[i]), el('b', {}, t))))]; }
      if (v.faza === 'wynik') return [el('h1', {}, v.ok ? (v.jej ? 'Pole nasze!' : 'Pole dla przeciwników') : 'Pudło'), el('p', {}, 'Wyniki na telewizorze.')];
      return [el('h1', {}, v.wygrana === 'tak' ? 'Wygraliście!' : v.wygrana === 'remis' ? 'Remis' : 'Tym razem nie'), a.nastepna()];
    },
    bot(S, id) {
      const r = S.runda; if (P.druzyna(r, id) < 0 || Math.random() < .5) return null; const kap = P.kapitan(r, r.na) === id;
      if (r.faza === 'wybor' && kap && r.na === P.druzyna(r, id)) { const w = r.pl.map((x, i) => x === null ? i : -1).filter(i => i >= 0); return { typ: 'pole', kol: r.ruchy, i: w[los(w.length)] }; }
      if (r.faza === 'pyt' && r.na === P.druzyna(r, id) && (kap ? r.final == null : r.porady[id] == null)) { const p = P.aktualne(r); return { typ: 'odp', kol: r.ruchy, i: Math.random() < .55 ? p.k : los(4) }; }
      return null;
    },
  };
})();
