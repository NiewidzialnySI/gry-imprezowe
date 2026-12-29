// Silnik pytań i punktacji: Quiz błyskawiczny, Teleturniej żyć i Podłoga. Bez sieci i ekranu (testy: tests/quiz.test.js).
const QUIZ = (() => {
  const KSZTALTY = ['▲', '◆', '●', '■'], KOLORY = ['#e8352b', '#2446d0', '#ffc700', '#19b36b'], NAZWY = ['trójkąt', 'romb', 'koło', 'kwadrat'];
  // Pytanie z bazy → pytanie do zadania: opcje wymieszane, k = numer poprawnej (null dla pytań o ekipę, rozstrzyga host).
  function przygotuj(p, los, imiona = []) {
    if (p.ekipa) { const o = imiona.slice(); for (let i = o.length - 1; i > 0; i--) { const j = los(i + 1); [o[i], o[j]] = [o[j], o[i]]; } return { q: p.q, opcje: o.slice(0, 4), k: null, ekipa: true, w: p.w, p: p.p, t: p.t, sek: p.sek || 0 }; }
    const o = [p.ok, ...p.zle].map((t, i) => [t, i === 0]);
    for (let i = o.length - 1; i > 0; i--) { const j = los(i + 1); [o[i], o[j]] = [o[j], o[i]]; }
    return { q: p.q, opcje: o.map(x => x[0]), k: o.findIndex(x => x[1]), w: p.w || '', p: p.p, t: p.t, sek: p.sek || 0 };
  }
  // Pula pytań: wybrane paczki, bez powtórzeń do wyczerpania puli (uzyte = indeksy już zadane).
  // trud: 0 = mieszanka 40% łatwych, 40% średnich, 20% trudnych (braki uzupełniane innymi), 1–3 = tylko ta trudność.
  function losuj(baza, paczki, ile, uzyte, los, bezEkipy = false, trud = 0) {
    let w = baza.map((q, i) => i).filter(i => paczki.includes(baza[i].p) && !(bezEkipy && baza[i].ekipa) && (!trud || (baza[i].t || 2) === trud));
    let swieze = w.filter(i => !uzyte.includes(i)); if (swieze.length < ile) { uzyte.length = 0; swieze = w; }
    for (let i = swieze.length - 1; i > 0; i--) { const j = los(i + 1); [swieze[i], swieze[j]] = [swieze[j], swieze[i]]; }
    let wyb;
    if (trud) wyb = swieze.slice(0, ile);
    else { const g = { 1: [], 2: [], 3: [] }; swieze.forEach(i => g[baza[i].t || 2].push(i)); const n1 = Math.round(ile * .4), n3 = Math.round(ile * .2), cel = { 1: n1, 3: n3, 2: ile - n1 - n3 }; wyb = [];
      for (const d of [1, 2, 3]) wyb.push(...g[d].splice(0, cel[d]));
      for (const d of [2, 1, 3]) while (wyb.length < ile && g[d].length) wyb.push(g[d].shift());
      for (let i = wyb.length - 1; i > 0; i--) { const j = los(i + 1); [wyb[i], wyb[j]] = [wyb[j], wyb[i]]; } }
    uzyte.push(...wyb); return wyb;
  }
  // Punkty: 500–1000 za poprawną zależnie od szybkości, bonus za serię (od drugiej poprawnej z rzędu: +100 za każdą, max +500).
  const punkty = (ms, T, seria) => Math.round(1000 - 500 * Math.max(0, Math.min(1, ms / T))) + Math.min(500, 100 * Math.max(0, seria - 1));
  const czasP = (p, T0) => T0 || (p?.sek || 15) * 1000;
  // Czas na przeczytanie pytania i odpowiedzi przed startem odliczania: 2,5–7 s zależnie od długości tekstu.
  const czytanie = p => Math.round(Math.max(2500, Math.min(7000, 1800 + 28 * ((p?.q || '').length + (p?.opcje || []).join(' ').length))));
  const final = r => r.pyt.length > 1 && r.kol === r.pyt.length - 1; // ostatnie pytanie za podwójne punkty
  const stat0 = ids => Object.fromEntries(ids.map(i => [i, { ok: 0, maxSeria: 0, naj: null }]));
  // Runda zaczyna się fazą 'czyta': start = moment ruszenia odliczania, czytaDo = koniec czytania.
  const nowa = (ids, pyt, T, teraz) => { const c = czytanie(pyt[0]); return { gracze: ids, pyt, kol: 0, T0: T, T: czasP(pyt[0], T), faza: 'czyta', start: teraz + c, czytaDo: teraz + c, odp: {}, wyn: {}, seria: {}, suma: Object.fromEntries(ids.map(i => [i, 0])), poprz: ids, miejsce0: {}, stat: stat0(ids) }; };
  const rozpocznij = (r, teraz) => { if (r.faza !== 'czyta') return false; r.faza = 'pyt'; r.start = teraz; r.czytaDo = teraz; return true; };
  // Odpowiedź tylko po starcie odliczania; 800 ms łaski na opóźnienie sieci po końcu czasu.
  const odp = (r, id, i, teraz) => { if (r.faza !== 'pyt' || !r.gracze.includes(id) || r.odp[id] || !Number.isInteger(i) || i < 0 || i >= r.pyt[r.kol].opcje.length || teraz < r.start || teraz - r.start > r.T + 800) return false; r.odp[id] = { i, t: teraz - r.start }; return true; };
  const wszyscy = r => r.gracze.every(i => r.odp[i]);
  const ranking = r => [...r.gracze].sort((a, b) => r.suma[b] - r.suma[a] || r.gracze.indexOf(a) - r.gracze.indexOf(b));
  const miejsce = (r, id) => 1 + r.gracze.filter(x => r.suma[x] > r.suma[id]).length; // remis = to samo miejsce
  // Zamknięcie pytania. Dla pytania o ekipę najpierw trzeba ustawić p.k (host). Powtórne zamknięcie nie dolicza punktów.
  function zamknij(r) {
    if (r.faza !== 'pyt' && r.faza !== 'sedzia') return false;
    const p = r.pyt[r.kol], mnoz = final(r) ? 2 : 1; r.poprz = ranking(r); r.miejsce0 = Object.fromEntries(r.gracze.map(id => [id, miejsce(r, id)])); r.stat ||= stat0(r.gracze);
    for (const id of r.gracze) { const o = r.odp[id], ok = !!o && o.i === p.k, st = r.stat[id] ||= { ok: 0, maxSeria: 0, naj: null }; r.seria[id] = ok ? (r.seria[id] || 0) + 1 : 0; const pkt = ok ? punkty(o.t, r.T, r.seria[id]) * mnoz : 0; r.wyn[id] = { ok, pkt, i: o ? o.i : null, mnoz }; r.suma[id] += pkt;
      if (ok) { st.ok++; st.maxSeria = Math.max(st.maxSeria, r.seria[id]); if (st.naj == null || o.t < st.naj) st.naj = o.t; } }
    r.faza = 'wynik'; return true;
  }
  const nastepne = (r, teraz) => { if (r.kol + 1 >= r.pyt.length) { r.faza = 'koniec'; return; } r.kol++; r.T = czasP(r.pyt[r.kol], r.T0); const c = czytanie(r.pyt[r.kol]); r.faza = 'czyta'; r.start = teraz + c; r.czytaDo = teraz + c; r.odp = {}; r.wyn = {}; };
  const zmiana = (r, id) => (r.miejsce0?.[id] ?? (r.poprz.indexOf(id) + 1)) - miejsce(r, id); // dodatnia = awans

  // ---- import pytań z CSV / JSON ----
  function csv(tekst) {
    const wiersze = []; let w = [], poz = '', wCyt = false; const del = /;/.test(tekst) ? ';' : /\t/.test(tekst) ? '\t' : ',';
    for (let i = 0; i < tekst.length; i++) { const c = tekst[i];
      if (wCyt) { if (c === '"') { if (tekst[i + 1] === '"') { poz += '"'; i++; } else wCyt = false; } else poz += c; }
      else if (c === '"') wCyt = true; else if (c === del) { w.push(poz); poz = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && tekst[i + 1] === '\n') i++; w.push(poz); poz = ''; if (w.some(x => x.trim())) wiersze.push(w); w = []; } else poz += c; }
    w.push(poz); if (w.some(x => x.trim())) wiersze.push(w); return wiersze;
  }
  // Zwraca { pytania, bledy }. Każde pytanie: { p, q, ok, zle:[3], t, w }.
  function importuj(tekst, paczka = 'Własne') {
    const pyt = [], bledy = [], widziane = new Set(); const t = String(tekst || '').trim(); if (!t) return { pytania: pyt, bledy };
    const dodaj = (q, ok, zle, w, p, nr, sek) => { q = String(q ?? '').trim().slice(0, 200); ok = String(ok ?? '').trim().slice(0, 80); zle = (zle || []).map(x => String(x ?? '').trim().slice(0, 80)).filter(Boolean); if (!q || !ok || zle.length < 1 || zle.length > 3) return bledy.push(`pozycja ${nr}: potrzeba pytania, poprawnej i 1–3 błędnych`);
      const norm = s => s.toLocaleLowerCase('pl'); if (new Set([ok, ...zle].map(norm)).size !== zle.length + 1) return bledy.push(`pozycja ${nr}: odpowiedzi się powtarzają`);
      if (widziane.has(norm(q))) return bledy.push(`pozycja ${nr}: duplikat pytania`); widziane.add(norm(q));
      while (zle.length < 3) zle.push('—'.repeat(zle.length + 1)); pyt.push({ p: String(p || '').trim() || paczka, q, ok, zle, t: 2, w: String(w || '').trim().slice(0, 200), sek: Math.max(0, Math.min(120, Number(sek) || 0)) }); };
    if (t[0] === '[' || t[0] === '{') { try { let d = JSON.parse(t); if (!Array.isArray(d)) d = d.pytania || [d]; if (!Array.isArray(d)) d = [d];
      d.forEach((x, i) => { if (!x || typeof x !== 'object') return bledy.push(`pozycja ${i + 1}: pusta pozycja`);
        if (Array.isArray(x.answers) && Number.isInteger(x.correctIndex)) { if (x.correctIndex < 0 || x.correctIndex >= x.answers.length) return bledy.push(`pozycja ${i + 1}: poprawna odpowiedź poza listą`); dodaj(x.question, x.answers[x.correctIndex], x.answers.filter((_, j) => j !== x.correctIndex), x.explanation, x.category, i + 1, x.timeSec); }
        else if (Array.isArray(x)) dodaj(x[0], x[1], x.slice(2, 5), x[5], x[6], i + 1);
        else dodaj(x.q ?? x.pytanie, x.ok ?? x.poprawna ?? x.odpowiedz, x.zle ?? x.bledne ?? x.zleOdp, x.w ?? x.wyjasnienie, x.p ?? x.paczka, i + 1); }); } catch (e) { bledy.push('niepoprawny JSON'); } return { pytania: pyt, bledy }; }
    const w = csv(t);
    if (/^question$/i.test((w[0]?.[0] || '').trim()) && /answer\s*1/i.test(w[0][1] || '')) { // układ szablonu Kahoota: Question, Answer 1–4, Time limit, Correct answer(s)
      w.slice(1).forEach((r, i) => { const k = String(r[6] ?? '').split(/[,;\s]+/).map(Number).find(n => n >= 1 && n <= 4); const odp = [r[1], r[2], r[3], r[4]].map(x => String(x ?? '').trim()); if (!k || !odp[k - 1]) return bledy.push(`pozycja ${i + 1}: brak poprawnej odpowiedzi (kolumna Correct answer)`); dodaj(r[0], odp[k - 1], odp.filter((x, j) => j !== k - 1 && x), '', null, i + 1, r[5]); });
      return { pytania: pyt, bledy }; }
    const start = /^(pytanie|question|q)$/i.test((w[0]?.[0] || '').trim()) ? 1 : 0;
    w.slice(start).forEach((r, i) => dodaj(r[0], r[1], r.slice(2, 5), r[5], r[6], i + 1)); return { pytania: pyt, bledy };
  }
  // Pytania „Wasza ekipa”: samo pytanie, opcje to imiona graczy, poprawną osobę wskazuje host.
  // Format: jedno pytanie w linii, CSV (liczy się pierwsza kolumna) albo JSON (lista tekstów lub obiektów z q/question).
  function importujEkipa(tekst) {
    const pyt = [], bledy = [], widziane = new Set(); const t = String(tekst || '').trim(); if (!t) return { pytania: pyt, bledy };
    const dodaj = (q, nr) => { q = String(q ?? '').trim().slice(0, 200); if (!q || /^(pytanie|question|q)$/i.test(q)) return; const n = q.toLocaleLowerCase('pl'); if (widziane.has(n)) return bledy.push(`pozycja ${nr}: duplikat pytania`); widziane.add(n); pyt.push({ p: 'Wasza ekipa', q, ekipa: true, t: 1, w: 'Rozstrzyga host.', sek: 0 }); };
    if (t[0] === '[' || t[0] === '{') { try { let d = JSON.parse(t); if (!Array.isArray(d)) d = d.pytania || [d]; if (!Array.isArray(d)) d = [d];
      d.forEach((x, i) => dodaj(typeof x === 'string' ? x : x?.q ?? x?.pytanie ?? x?.question, i + 1)); } catch (e) { bledy.push('niepoprawny JSON'); } return { pytania: pyt, bledy }; }
    csv(t).forEach((r, i) => dodaj(r[0], i + 1)); return { pytania: pyt, bledy };
  }
  return { KSZTALTY, KOLORY, NAZWY, przygotuj, losuj, punkty, czytanie, final, nowa, rozpocznij, odp, wszyscy, ranking, miejsce, zamknij, nastepne, zmiana, csv, importuj, importujEkipa };
})();
if (typeof module !== 'undefined') module.exports = QUIZ;
