// Pixel Peek: spikselowany obraz na telewizorze powoli się wyostrza. Kto pierwszy wpisze nazwę na telefonie, dostaje najwięcej punktów.
(() => {
  const P = PIXEL, kolejka = new Map();
  const dane = i => PIXEL_OBRAZY[i];
  const obraz = i => { let o = kolejka.get(i); if (!o) { o = new Image(); o.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(dane(i).svg); kolejka.set(i, o); } return o; };
  // Rysuje obraz w rozdzielczości res×res i powiększa bez wygładzania.
  function maluj(cv, i, res) {
    const im = obraz(i), g = cv.getContext('2d'), m = document.createElement('canvas'); m.width = m.height = res;
    const rysuj = () => { const mg = m.getContext('2d'); mg.imageSmoothingEnabled = true; mg.drawImage(im, 0, 0, res, res); g.imageSmoothingEnabled = false; g.drawImage(m, 0, 0, cv.width, cv.height); };
    if (im.complete && im.naturalWidth) rysuj(); else im.addEventListener('load', rysuj, { once: true });
  }
  const sek = S => S.sek * 1000;
  const koniecRundy = (S, a) => { const r = S.runda; P.zamknij(r); const f = r.historia.at(-1); Object.entries(f).forEach(([id, w]) => a?.punkty(id, 'pixel', Math.round(w.pkt / 100))); if (r.pierwszy) a?.odznaka('pixel', r.pierwszy, 1); };
  const koniecGry = () => {};
  let A = null;

  GRY.pixel = {
    nazwa: 'Pixel Peek', opis: 'Obraz się wyostrza, kto pierwszy rozpozna?', min: MIN,
    jak: ['Na telewizorze jest mocno spikselowany obraz, który z każdą chwilą robi się wyraźniejszy.', 'Wpisz na telefonie, co to jest. Im szybciej trafisz, tym więcej punktów.', 'Zła próba blokuje Cię na 2 sekundy. Nikt nie widzi Twoich prób.'],
    rycina: () => [stworek(0), stworek(8), stworek(3)],
    nowy: () => ({ nr: 0, uzyte: [], runda: null, ile: 6, sek: 30 }),
    ustawienia: (S, a) => (A = a, [a.wybor(S, 'ile', 'Liczba obrazów', [[4, '4'], [6, '6'], [10, '10']]), a.wybor(S, 'sek', 'Czas na obraz', [[20, '20 s'], [30, '30 s'], [45, '45 s']])]),
    start(S, ids, a) {
      A = a || A; let w = PIXEL_OBRAZY.map((_, i) => i).filter(i => !S.uzyte.includes(i)); if (w.length < S.ile) { S.uzyte = []; w = PIXEL_OBRAZY.map((_, i) => i); }
      const pula = tasuj(w); S.uzyte.push(...pula.slice(0, S.ile)); S.nr++; S.runda = P.nowa(ids, pula, S.ile, S.sek, Date.now()); S.runda.ost = {};
    },
    odbierz(S, id, m, a) {
      A = a || A; const r = S.runda;
      if (m.typ === 'odp') { if (m.kol !== r.kol) return false; const w = P.odp(r, id, m.d, [dane(r.obrazy[r.kol]).nazwa, ...dane(r.obrazy[r.kol]).aliasy], Date.now()); if (w.zm && P.wszyscy(r)) koniecRundy(S, A); return w.zm; }
      return false;
    },
    tik(S, a) {
      A = a || A; const r = S.runda, t = Date.now(); if (!r) return false;
      if (r.faza === 'obraz') {
        const z = document.getElementById('zegar'); if (z) { const zost = r.start + r.T - t; z.textContent = minuty(r.start + r.T); z.classList.toggle('malo', zost < 5000); }
        const cv = document.getElementById('pxc'); if (cv) { const e = P.etap(t - r.start, r.T); if (cv.dataset.e !== String(e)) { cv.dataset.e = e; maluj(cv, r.obrazy[r.kol], P.ROZ[e]); } }
        if (P.koniecCzasu(r, t)) { koniecRundy(S, A); return true; }
      } else if (r.faza === 'wynik' && !r.reczny && t - (r.wynikOd ||= t) > 9000) { P.nastepny(r, t); r.wynikOd = 0; if (r.faza === 'koniec') {} return true; }
      return false;
    },
    status(S, id) { const r = S.runda; if (!r.gracze.includes(id)) return 'od następnej'; if (r.faza === 'obraz') return r.wyn[id] ? 'zgadnięte' : 'myśli…'; return r.wyn?.[id] ? r.wyn[id].pkt + ' pkt' : ''; },
    naglowek: S => S.runda.faza === 'koniec' ? null : el('span', { class: 'bilans' }, 'Obraz ', el('b', {}, S.runda.kol + 1), ' z ', el('b', {}, S.runda.obrazy.length)),
    widok(S, id) {
      const r = S.runda; if (!r) return { faza: 'lobby', nr: S.nr }; if (!r.gracze.includes(id)) return { faza: 'czekaj', nr: S.nr };
      const b = { nr: S.nr, kol: r.kol, n: r.obrazy.length };
      if (r.faza === 'obraz') return { ...b, faza: 'obraz', zrobione: !!r.wyn[id], pkt: r.wyn[id]?.pkt || 0, proba: r.proby[id] || 0, ocena: r.ost?.[id] || '', blok: Math.max(0, (r.blok[id] || 0) - Date.now()), zostalo: Math.max(0, (r.start + r.T - Date.now()) / 1000) };
      const s = P.suma(r); if (r.faza === 'wynik') return { ...b, faza: 'wynik', odp: dane(r.obrazy[r.kol]).nazwa, pkt: r.wyn[id]?.pkt || 0, razem: s[id] || 0 };
      return { ...b, faza: 'koniec', razem: s[id] || 0, miejsce: Object.entries(s).sort((x, y) => y[1] - x[1]).findIndex(([i]) => i === id) + 1 };
    },
    ekran(S, a) {
      A = a; const r = S.runda, lead = t => el('p', { class: 'lead' }, t), s = P.suma(r), ekipa = () => a.ekipa(r.gracze, i => ({ dopisek: this.status(S, i) }));
      const ob = (i, res) => { const cv = el('canvas', { id: 'pxc', class: 'pxc', width: 512, height: 512, role: 'img', 'aria-label': 'Obraz do odgadnięcia' }); maluj(cv, i, res); return cv; };
      if (r.faza === 'obraz') { const t = Date.now(), e = P.etap(t - r.start, r.T), ocz = r.odrzucone.filter(x => !r.wyn[x.id]);
        const cv = ob(r.obrazy[r.kol], P.ROZ[e]); cv.dataset.e = e;
        return [el('div', { class: 'glowa czas' }, el('div', { class: 'zegar', id: 'zegar' }, minuty(r.start + r.T)), el('div', {}, el('h1', {}, 'Co to jest?'), lead('Wpisz na telefonie. Im szybciej, tym więcej punktów.'))),
          el('div', { class: 'pixel' }, cv, ekipa()),
          el('div', { class: 'dol' }, a.link('Pomiń obraz', () => { koniecRundy(S, a); a.zmiana(); }),
            a.link((this.pokazProby ? 'Ukryj' : 'Pokaż') + ' próby (tylko host)', () => { this.pokazProby = !this.pokazProby; a.rysuj(); }),
            ...(this.pokazProby ? ocz.slice(-6).map(x => a.link(`Zalicz: ${a.im(x.id)} „${x.tekst}”`, () => { if (P.zalicz(r, x.id) && P.wszyscy(r)) koniecRundy(S, a); a.zmiana(); })) : []))]; }
      if (r.faza === 'wynik') return [el('div', { class: 'glowa' }, el('h1', {}, dane(r.obrazy[r.kol]).nazwa), lead(r.pierwszy ? `Pierwszy: ${a.im(r.pierwszy)}` : 'Nikt nie zgadł')), el('div', { class: 'pixel' }, ob(r.obrazy[r.kol], 256), a.ekipa(r.gracze, i => ({ dopisek: r.wyn[i] ? '+' + r.wyn[i].pkt : '0' }))),
        el('div', { class: 'dol' }, a.duzy(r.kol + 1 >= r.obrazy.length ? 'Podsumowanie' : 'Następny obraz', () => { P.nastepny(r, Date.now()); r.wynikOd = 0; a.zmiana(); }))];
      const rank = [...r.gracze].sort((x, y) => (s[y] || 0) - (s[x] || 0)), max = Math.max(1, ...Object.values(s));
      return [el('div', { class: 'glowa' }, el('h1', {}, `Wygrywa ${a.im(rank[0])}`)), el('div', { class: 'slupki' }, rank.map(i => el('div', { class: i === rank[0] ? 'top' : '' }, stworek(S.gracze[i]?.kolor), el('span', { class: 'slup', style: `--h:${(s[i] || 0) / max}` }, s[i] || 0), el('b', { class: 'im' }, a.im(i))))),
        el('div', { class: 'dol' }, a.duzy('Następna runda', a.start), a.link('Ustawienia', () => { S.runda = null; a.zmiana(); }))];
    },
    telefon(v, a) {
      if (v.faza === 'wynik') return [el('h1', {}, v.odp), el('p', { class: v.pkt ? 'wygr' : '' }, v.pkt ? `+${v.pkt} pkt` : 'Tym razem bez punktów'), el('p', {}, `Razem w grze: ${v.razem}`)];
      if (v.faza === 'koniec') return [el('h1', {}, `Miejsce ${v.miejsce}`), el('p', {}, `Razem: ${v.razem} pkt`), a.nastepna()];
      if (v.zrobione) return [el('p', { class: 'wygr' }, 'Zgadnięte!'), el('h1', {}, `+${v.pkt} pkt`), el('p', {}, 'Czekamy na resztę.')];
      const kom = { zle: 'Źle', blisko: 'Blisko!' }[v.ocena] || '', pole = el('input', { id: 'tekst', maxlength: 40, autocomplete: 'off', autocapitalize: 'off', enterkeyhint: 'send', 'aria-label': 'Twoja odpowiedź', value: a.szkic, oninput: e => { a.szkic = e.target.value; } });
      const g = el('button', { class: 'duzy', type: 'submit' }, 'Sprawdź'), info = el('p', { class: 'ocena ' + v.ocena, role: 'status' }, kom);
      let kon = Date.now() + v.blok; const odlicz = () => { const z = kon - Date.now(); g.disabled = z > 0; g.textContent = z > 0 ? `Czekaj ${Math.ceil(z / 1000)} s` : 'Sprawdź'; if (z <= 0) clearInterval(t); };
      const t = setInterval(() => { if (!document.body.contains(g)) clearInterval(t); else odlicz(); }, 200); odlicz();
      return [el('div', { class: 'zegar', id: 'zegar' }, minuty(a.koniecCzasu)), el('h1', { class: 'mniejszy' }, 'Co to jest?'), info,
        el('form', { onsubmit: e => { e.preventDefault(); const d = pole.value.trim(); if (!d || g.disabled) return; g.disabled = true; a.pewnie({ typ: 'odp', d }, x => x.proba > v.proba || x.zrobione || x.faza !== 'obraz' || x.kol !== v.kol); } }, pole, g)];
    },
    bot(S, id) { const r = S.runda; if (r.faza === 'obraz' && !r.wyn[id] && Math.random() < .1) return { typ: 'odp', kol: r.kol, d: dane(r.obrazy[r.kol]).nazwa }; return null; },
  };
})();
