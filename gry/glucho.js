// Rysunkowy głuchy telefon: wygląd na dużym ekranie i na telefonie. Zasady są w glucho-logika.js, hasła w glucho-hasla.js.
(() => {
  const L = GLUCHO, KOL_RYS = ['#17130f', '#e8352b', '#2446d0', '#fffdf5'], NAZWY_KOL = ['czarny', 'czerwony', 'niebieski'];
  const glosow = n => n === 1 ? '1 głos' : (n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? n + ' głosy' : n + ' głosów');
  let A = null; // ostatnio widziany interfejs dużego ekranu (potrzebny do pytania, kto jest połączony)
  const zywy = () => A ? A.zywy : () => true;
  const imiona = S => S.runda.gracze.map(i => S.gracze[i]?.imie || '?');
  const zapas = S => () => HASLA_GLUCHO[los(HASLA_GLUCHO.length)];

  // Rysunek z kresek jako SVG. Ten sam kod na telefonie i na telewizorze, więc wygląda tak samo.
  function rysunek(k, kl = '') {
    const s = document.createElement('span'); s.className = 'rys ' + kl;
    const sc = k.map(([c, ...p]) => { let d = ''; for (let i = 0; i + 1 < p.length; i += 2) d += (i ? 'L' : 'M') + p[i] + ' ' + p[i + 1]; return `<path d="${d}" stroke="${KOL_RYS[c] || KOL_RYS[0]}" stroke-width="${c === 3 ? 48 : 14}"/>`; }).join('');
    s.innerHTML = `<svg viewBox="0 0 ${L.BOK} ${L.BOK}" role="img" aria-label="Rysunek" fill="none" stroke-linecap="round" stroke-linejoin="round">${sc}</svg>`;
    return s;
  }
  const zawartosc = (e, kl = '') => e.t === 'r' ? (e.puste ? el('span', { class: 'rys pusty ' + kl }, el('em', {}, 'pusta kartka')) : rysunek(e.d, kl)) : el('span', { class: 'napis ' + kl }, e.puste ? el('em', {}, 'bez podpisu') : e.d);

  function zakoncz(S) { L.zamknijEtap(S.runda, zywy(), Date.now(), imiona(S), zapas(S), los); }
  const poWyslaniu = S => { if (L.gotowe(S.runda, zywy(), Date.now())) zakoncz(S); };
  // Koniec głosowania: punkty dla uczestników zwycięskich łańcuchów (po 1 za kategorię) i odznaka rysownika.
  function koniecGlosow(S, a) {
    const r = S.runda; if (r.faza === 'koniec') return; r.faza = 'koniec'; if (r.punktyDane) return; r.punktyDane = true;
    L.wyniki(r).forEach((w, k) => w.top.forEach(c => { const uczestnicy = new Set(r.lancuchy[c].etapy.filter(e => e.a && !e.puste).map(e => e.a)); uczestnicy.forEach(id => a?.punkty(id, 'glucho', 1));
      if (k === 1) r.lancuchy[c].etapy.filter(e => e.t === 'r' && e.a && !e.puste).forEach(e => a?.odznaka('rysownik', e.a, w.max)); }));
  }
  const doGlosowania = r => { r.faza = 'glos'; r.glosy = {}; r.auto = false; };

  GRY.glucho = {
    nazwa: 'Rysunkowy głuchy telefon', opis: 'Rysujecie i podpisujecie, aż hasło się zepsuje', min: L.MIN,
    jak: ['Gra na 4–6 osób. Każdy zaczyna własny łańcuch, nikt nie czeka na swoją kolej.', 'Dostajesz hasło i je rysujesz (60 s). Następny widzi tylko Twój rysunek i go podpisuje (30 s).', 'Na koniec telewizor pokazuje, co z tego wyszło, a Wy głosujecie.'],
    rycina: () => [stworek(2), stworek(9), stworek(5)],
    nowy: () => ({ nr: 0, uzyte: [], runda: null, zrodlo: 'paczka', pauza: [] }),
    ustawienia(S, a) { A = a; return [a.wybor(S, 'zrodlo', 'Hasła', [['paczka', 'losowe z paczki'], ['wlasne', 'wpisują gracze']]), el('p', { class: 'mini' }, `Potrzeba minimum ${L.MIN} graczy. Przy ${L.MAX + 1} i więcej reszta zostaje widzami do następnej gry.`)]; },
    start(S, ids, a) {
      A = a || A; const ok = A ? ids.filter(A.zywy) : ids, baza = ok.length >= L.MIN ? ok : ids;
      const siedzieli = tasuj(baza.filter(i => S.pauza.includes(i))), reszta = tasuj(baza.filter(i => !S.pauza.includes(i)));
      const gr = [...siedzieli, ...reszta].slice(0, L.MAX); S.pauza = baza.filter(i => !gr.includes(i));
      const gracze = tasuj(gr), im = gracze.map(i => S.gracze[i]?.imie || '?');
      let slowa = null;
      if (S.zrodlo === 'paczka') { let w = HASLA_GLUCHO.map((_, i) => i).filter(i => !S.uzyte.includes(i)); if (w.length < gracze.length) { S.uzyte = []; w = HASLA_GLUCHO.map((_, i) => i); } slowa = tasuj(w).slice(0, gracze.length); S.uzyte.push(...slowa); slowa = slowa.map(i => HASLA_GLUCHO[i]); }
      S.nr++; S.runda = L.nowa(gracze, im, slowa, S.zrodlo, Date.now(), los);
    },
    odbierz(S, id, m, a) {
      A = a || A; const r = S.runda; if (m.kol !== r.kol) return false;
      if ((m.typ === 'haslo' && r.faza === 'haslo') || (m.typ === 'etap' && r.faza === 'etap')) { if (!L.wyslij(r, id, m.d, Date.now())) return false; poWyslaniu(S); return true; }
      if (m.typ === 'glos') { if (!L.glosuj(r, id, m.g)) return false; if (L.wszyscyGlosowali(r)) koniecGlosow(S, A); return true; }
      return false;
    },
    tik(S, a) {
      A = a || A; const r = S.runda, t = Date.now(); if (!r) return false;
      if (r.faza === 'haslo' || r.faza === 'etap') {
        const z = document.getElementById('zegar'); if (z) { z.textContent = minuty(r.koniecCzasu); z.classList.toggle('malo', r.koniecCzasu - t < 10000); }
        if (L.gotowe(r, zywy(), t) || L.doKonca(r, t)) { zakoncz(S); return true; }
      } else if (r.faza === 'pokaz' && r.auto && t >= r.nast) {
        if (L.koniecPokazu(r)) doGlosowania(r); else { L.krok(r, 1); r.nast = t + (r.ps === r.uklad.length ? 9000 : 6500); }
        return true;
      }
      return false;
    },
    bot(S, id) {
      const r = S.runda, i = r.gracze.indexOf(id); if (i < 0 || Math.random() < .3) return null;
      if (r.faza === 'haslo' && !r.zrobione[id]) return { typ: 'haslo', kol: 0, d: 'bot wymyśla hasło' };
      if (r.faza === 'etap' && !r.zrobione[id]) return { typ: 'etap', kol: r.kol, d: L.rodzaj(r) === 'r' ? [[0, 100, 100, 600, 500]] : 'podpis bota' };
      if (r.faza === 'glos' && !(r.glosy[id] || []).every(x => x != null)) { const o = r.gracze.map((_, c) => c).filter(c => c !== i), p = () => o[los(o.length)]; return { typ: 'glos', kol: r.kol, g: [p(), p(), p()] }; }
      return null;
    },
    status(S, id) {
      const r = S.runda; if (!r.gracze.includes(id)) return 'od następnej';
      if (r.faza === 'haslo') return r.zrobione[id] ? 'gotowe' : 'pisze…';
      if (r.faza === 'etap') return r.zrobione[id] ? 'gotowe' : L.rodzaj(r) === 'r' ? 'rysuje…' : 'podpisuje…';
      if (r.faza === 'glos') return (r.glosy[id] || []).filter(x => x != null).length === 3 ? 'głos oddany' : 'głosuje…';
      return '';
    },
    naglowek: S => S.runda.faza === 'etap' ? el('span', { class: 'bilans' }, 'Etap ', el('b', {}, S.runda.kol), ' z ', el('b', {}, S.runda.uklad.length)) : null,

    widok(S, id) {
      const r = S.runda; if (!r) return { faza: 'lobby', nr: S.nr };
      const i = r.gracze.indexOf(id); if (i < 0) return { faza: 'czekaj', nr: S.nr };
      const baza = { nr: S.nr, kol: r.kol };
      if (r.faza === 'haslo') return { ...baza, faza: 'haslo', zrobione: !!r.zrobione[id], moje: r.zrobione[id]?.d || '', zostalo: Math.max(0, (r.koniecCzasu - Date.now()) / 1000) };
      if (r.faza === 'etap') return { ...baza, faza: 'etap', zrobione: !!r.zrobione[id], ...L.widokEtapu(r, id), zostalo: Math.max(0, (r.koniecCzasu - Date.now()) / 1000) };
      if (r.faza === 'pokaz') return { ...baza, faza: 'pokaz' };
      const wyn = L.wyniki(r), opis = c => [c, '„' + r.lancuchy[c].etapy[0].d + '”', r.lancuchy[c].etapy[0].a ? 'zaczął(a): ' + (S.gracze[r.lancuchy[c].wlasc]?.imie || '?') : '', '', S.gracze[r.lancuchy[c].wlasc]?.postac];
      if (r.faza === 'glos') return { ...baza, faza: 'glos', kat: L.KATEGORIE, moje: r.glosy[id] || [null, null, null], opcje: r.gracze.map((_, c) => c).filter(c => c !== i).map(opis) };
      return { ...baza, faza: 'koniec', wygrali: wyn.map(w => ({ nazwa: w.nazwa, kto: w.top.map(c => r.lancuchy[c].etapy[0].d).join(' | ') })) };
    },

    ekran(S, a) {
      A = a; const r = S.runda, ekipa = () => a.ekipa(r.gracze, i => ({ dopisek: this.status(S, i) })), lead = t => el('p', { class: 'lead' }, t);
      const czeka = () => r.gracze.filter(i => !r.zrobione[i]);
      if (r.faza === 'haslo' || r.faza === 'etap') {
        const rz = L.rodzaj(r), tytul = rz === 'h' ? 'Wpisz hasło do rysowania' : rz === 'r' ? 'Rysuj to, co dostałeś' : 'Podpisz rysunek';
        return [el('div', { class: 'glowa czas' }, el('div', { class: 'zegar', id: 'zegar' }, minuty(r.koniecCzasu)), el('div', {}, el('h1', {}, tytul), lead(rz === 'h' ? 'Na telefonie. Im bardziej bezczelne, tym lepiej.' : `Etap ${r.kol} z ${r.uklad.length}. Każdy widzi tylko to, co zrobił poprzedni gracz.`))), ekipa(),
          el('div', { class: 'dol' }, a.duzy('Dalej bez czekania', () => { zakoncz(S); a.zmiana(); }), ...czeka().map(i => a.link('Pomiń: ' + a.im(i), () => { L.pomin(r, i); poWyslaniu(S); a.zmiana(); })))];
      }
      if (r.faza === 'pokaz') {
        const l = r.lancuchy[r.pc], e = l.etapy[r.ps], P = r.uklad.length, autor = x => x.a ? a.im(x.a) : 'paczka haseł', nazwa = { h: 'Hasło', r: 'Rysunek', p: 'Podpis' };
        const koniec = L.koniecPokazu(r);
        return [el('div', { class: 'glowa' }, el('h1', {}, `Łańcuch ${r.pc + 1} z ${r.n}`), lead(l.etapy[0].a ? `Zaczyna ${a.im(l.wlasc)}` : 'Hasło z paczki')),
          el('div', { class: 'galeria' }, el('div', { class: 'duza' }, el('p', { class: 'podpis' }, el('b', {}, nazwa[e.t]), ' · ', autor(e)), zawartosc(e, 'duzy')),
            el('div', { class: 'miniatury' }, l.etapy.slice(0, r.ps).map((x, j) => el('div', { class: 'mini-etap' }, el('small', {}, `${j + 1}. ${autor(x)}`), zawartosc(x, 'maly'))))),
          el('div', { class: 'dol' }, a.link('‹ Wstecz', () => { if (L.krok(r, -1)) { r.nast = Date.now() + 6500; a.zmiana(); } }), a.duzy(koniec ? 'Głosowanie' : 'Dalej ›', () => { if (koniec) doGlosowania(r); else { L.krok(r, 1); r.nast = Date.now() + 6500; } a.zmiana(); }),
            a.link('Następny łańcuch', () => { if (L.lancuchNastepny(r)) a.zmiana(); }, { disabled: r.pc >= r.n - 1 }), a.link(r.auto ? 'Zatrzymaj odtwarzanie' : 'Odtwarzaj automatycznie', () => { r.auto = !r.auto; r.nast = Date.now() + 6500; a.zmiana(); }),
            !koniec && a.link('Do głosowania', () => { doGlosowania(r); a.zmiana(); }))];
      }
      if (r.faza === 'glos') return [el('div', { class: 'glowa' }, el('h1', {}, 'Głosujcie na telefonach'), lead('Trzy kategorie, głos na łańcuch. Na własny łańcuch głosować nie można.'), el('ol', { class: 'jak' }, L.KATEGORIE.map(k => el('li', {}, k)))), ekipa(), el('div', { class: 'dol' }, a.link('Zakończ głosowanie', () => { koniecGlosow(S, a); a.zmiana(); }))];
      const w = L.wyniki(r), final = c => { const e = r.lancuchy[c].etapy; return e[e.length - 1]; };
      return [el('div', { class: 'glowa' }, el('h1', {}, 'Wyniki')), el('div', { class: 'wyniki' }, w.map(x => el('section', { class: 'wynik' }, el('h2', {}, x.nazwa),
        x.top.length ? x.top.map(c => el('div', { class: 'zwyciezca' }, stworek(S.gracze[r.lancuchy[c].wlasc]?.postac), el('div', {}, el('b', {}, '„' + r.lancuchy[c].etapy[0].d + '”'), el('small', {}, glosow(x.max) + (x.top.length > 1 ? ' (remis)' : ''))), zawartosc(final(c), 'maly'))) : el('p', {}, 'Nikt nie zagłosował')))),
        el('div', { class: 'dol' }, a.duzy('Następna runda', a.start), a.link('Obejrzyj jeszcze raz', () => { r.faza = 'pokaz'; r.pc = 0; r.ps = 0; a.zmiana(); }), a.link('Ustawienia', () => { S.runda = null; a.zmiana(); }))];
    },

    telefon(v, a) {
      const zegar = el('div', { class: 'zegar', id: 'zegar' }, minuty(a.koniecCzasu)), czekaj = t => [el('h1', {}, 'Wysłane'), el('p', {}, t || 'Czekamy na resztę.')];
      if (v.faza === 'haslo') {
        if (v.zrobione) return czekaj(v.moje ? `Twoje hasło: „${v.moje}”. Czekamy na resztę.` : 'Czekamy na resztę.');
        return [zegar, el('h1', { class: 'mniejszy' }, 'Wymyśl hasło do rysowania'), el('p', { class: 'mini' }, 'Sylwestrowe, scenicznie, bezczelnie. Bez obrażania nikogo konkretnego. Może być {gracz}, zamieni się w czyjeś imię.'), pole(v, a, 'haslo', 'Hasło')];
      }
      if (v.faza === 'etap') {
        if (v.zrobione) return czekaj();
        if (v.rodzaj === 'p') return [zegar, el('h1', { class: 'mniejszy' }, v.puste ? 'Poprzedni gracz nic nie narysował' : 'Co to jest?'), v.puste ? el('p', { class: 'mini' }, 'Pusta kartka. Wymyśl cokolwiek sylwestrowego.') : rysunek(v.rys, 'telefon-rys'), pole(v, a, 'etap', 'Twój podpis')];
        return [zegar, v.puste ? el('p', { class: 'tekst-poprz' }, 'Poprzednik nie dał podpisu. Narysuj coś sylwestrowego po swojemu.') : el('p', { class: 'tekst-poprz' }, el('small', {}, 'Narysuj: '), v.tekst), plotno(v, a)];
      }
      if (v.faza === 'pokaz') return [el('h1', {}, 'Patrz na telewizor'), el('p', {}, 'Pokazujemy łańcuchy po kolei. Za chwilę głosowanie.')];
      if (v.faza === 'glos') {
        const wybor = [...v.moje];
        return [el('h1', { class: 'mniejszy' }, 'Głosuj na łańcuchy'), ...v.kat.flatMap((k, i) => [el('h2', {}, k), a.odpowiedzi(v.opcje, v.moje[i], c => { wybor[i] = c; a.pewnie({ typ: 'glos', g: wybor }, x => x.faza !== 'glos' || x.moje[i] === c); })])];
      }
      return [el('h1', {}, 'Wyniki na telewizorze'), ...v.wygrali.map(w => el('p', {}, el('b', {}, w.nazwa + ': '), w.kto || 'brak głosów')), a.nastepna()];
    },
  };

  // Pole tekstowe z przyciskiem „Gotowe”. Po czasie wysyła się samo.
  function pole(v, a, typ, etykieta) {
    const p = el('input', { id: 'tekst', maxlength: 60, autocomplete: 'off', enterkeyhint: 'send', value: a.szkic, oninput: e => { a.szkic = e.target.value; } });
    const g = el('button', { class: 'duzy', type: 'submit' }, 'Gotowe'); let poszlo = false;
    const wyslij = () => { if (poszlo) return; poszlo = true; g.textContent = 'Wysyłam…'; g.disabled = true; a.pewnie({ typ, d: p.value.trim() }, x => x.zrobione || x.kol !== v.kol || x.faza !== v.faza); };
    const f = el('form', { onsubmit: e => { e.preventDefault(); wyslij(); } }, el('label', { for: 'tekst' }, etykieta), p, g);
    const t = setInterval(() => { if (!document.body.contains(f)) return clearInterval(t); if (a.koniecCzasu && Date.now() >= a.koniecCzasu) { clearInterval(t); wyslij(); } }, 250);
    return f;
  }

  // Pole rysowania. Kreski trzymamy we współrzędnych 0–1000, więc rozmiar ekranu nie ma znaczenia.
  function plotno(v, a) {
    const klucz = [v.gra, v.nr, v.kol].join(), zap = pamiec.get('gry-gt-szkic');
    const st = { k: zap && zap.klucz === klucz ? zap.k : [], c: 0, gumka: false }, B = L.BOK;
    const cv = el('canvas', { class: 'plotno', width: B, height: B, 'aria-label': 'Pole rysowania' }), g = cv.getContext('2d'), blad = el('p', { class: 'blad', role: 'alert' });
    let akt = null, poszlo = false;
    const linia = (c, p) => { g.strokeStyle = KOL_RYS[c]; g.lineWidth = c === 3 ? 48 : 14; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(p[0][0], p[0][1]); if (p.length === 1) g.lineTo(p[0][0] + .01, p[0][1]); else p.slice(1).forEach(q => g.lineTo(q[0], q[1])); g.stroke(); };
    const odmaluj = () => { g.fillStyle = KOL_RYS[3]; g.fillRect(0, 0, B, B); st.k.forEach(k => linia(k[0], L.pary(k))); if (akt) linia(akt.c, akt.p); };
    const zapisz = () => pamiec.set('gry-gt-szkic', { klucz, k: st.k });
    const poz = e => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(B, (e.clientX - r.left) / r.width * B)), Math.max(0, Math.min(B, (e.clientY - r.top) / r.height * B))]; };
    cv.addEventListener('pointerdown', e => { if (poszlo || (e.pointerType === 'mouse' && e.button !== 0)) return; e.preventDefault(); if (st.k.length >= 120) { blad.textContent = 'Limit kresek. Cofnij którąś albo wyczyść.'; return; } blad.textContent = ''; try { cv.setPointerCapture(e.pointerId); } catch {} akt = { c: st.gumka ? 3 : st.c, p: [poz(e)], id: e.pointerId }; odmaluj(); });
    cv.addEventListener('pointermove', e => { if (!akt || e.pointerId !== akt.id) return; e.preventDefault(); for (const ev of (e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e])) { const p = poz(ev), l = akt.p[akt.p.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) >= 3) akt.p.push(p); } odmaluj(); });
    const koniec = e => { if (!akt || (e && e.pointerId !== akt.id)) return; const u = L.uprosc(akt.p, 2.5); st.k.push(L.kodujRys([[akt.c, ...u.flat()]])[0]); akt = null; zapisz(); odmaluj(); };
    cv.addEventListener('pointerup', koniec); cv.addEventListener('pointercancel', koniec);
    cv.addEventListener('touchmove', e => e.preventDefault(), { passive: false }); cv.addEventListener('contextmenu', e => e.preventDefault());
    odmaluj();
    const narz = (t, f, kl = '', a2 = {}) => el('button', { type: 'button', class: 'narz ' + kl, onclick: f, ...a2 }, t);
    const kolory = [0, 1, 2].map(c => narz('', e => { st.c = c; st.gumka = false; pokaz(); }, 'kolor', { style: `--c:${KOL_RYS[c]}`, 'aria-label': NAZWY_KOL[c] })), gumka = narz('Gumka', () => { st.gumka = !st.gumka; pokaz(); });
    const pokaz = () => { kolory.forEach((b, c) => b.setAttribute('aria-pressed', String(!st.gumka && st.c === c))); gumka.setAttribute('aria-pressed', String(st.gumka)); }; pokaz();
    const wyslij = () => { if (poszlo) return; poszlo = true; ok.textContent = 'Wysyłam…'; ok.disabled = true; a.pewnie({ typ: 'etap', d: L.kodujRys(st.k) }, x => x.zrobione || x.kol !== v.kol || x.faza !== v.faza); };
    const ok = el('button', { class: 'duzy', type: 'button', onclick: wyslij }, 'Gotowe');
    const t = setInterval(() => { if (!document.body.contains(cv)) return clearInterval(t); if (a.koniecCzasu && Date.now() >= a.koniecCzasu) { clearInterval(t); wyslij(); } }, 250);
    return el('div', { class: 'rysowanie' }, cv, el('div', { class: 'narzedzia' }, ...kolory, gumka, narz('Cofnij', () => { st.k.pop(); zapisz(); odmaluj(); }), narz('Wyczyść', () => { st.k = []; zapisz(); odmaluj(); })), blad, ok);
  }
})();
