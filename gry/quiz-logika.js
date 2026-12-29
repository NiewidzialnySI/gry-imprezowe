// Silnik pytań i punktacji: Quiz błyskawiczny, Teleturniej żyć i Podłoga. Bez sieci i ekranu (testy: tests/quiz.test.js).
const QUIZ = (() => {
  const KSZTALTY = ['▲', '◆', '●', '■'], KOLORY = ['#e8352b', '#2446d0', '#ffc700', '#19b36b'], NAZWY = ['trójkąt', 'romb', 'koło', 'kwadrat'];
  // Pytanie z bazy → pytanie do zadania: opcje wymieszane, k = numer poprawnej (null dla pytań o ekipę, rozstrzyga host).
  function przygotuj(p, los, imiona = []) {
    if (p.ekipa) { const o = imiona.slice(); for (let i = o.length - 1; i > 0; i--) { const j = los(i + 1); [o[i], o[j]] = [o[j], o[i]]; } return { q: p.q, opcje: o.slice(0, 4), k: null, ekipa: true, w: p.w, p: p.p, t: p.t }; }
    const o = [p.ok, ...p.zle].map((t, i) => [t, i === 0]);
    for (let i = o.length - 1; i > 0; i--) { const j = los(i + 1); [o[i], o[j]] = [o[j], o[i]]; }
    return { q: p.q, opcje: o.map(x => x[0]), k: o.findIndex(x => x[1]), w: p.w || '', p: p.p, t: p.t };
  }
  // Pula pytań: wybrane paczki, bez powtórzeń do wyczerpania puli (uzyte = indeksy już zadane).
  function losuj(baza, paczki, ile, uzyte, los, bezEkipy = false) {
    let w = baza.map((q, i) => i).filter(i => paczki.includes(baza[i].p) && !(bezEkipy && baza[i].ekipa));
    let swieze = w.filter(i => !uzyte.includes(i)); if (swieze.length < ile) { uzyte.length = 0; swieze = w; }
    for (let i = swieze.length - 1; i > 0; i--) { const j = los(i + 1); [swieze[i], swieze[j]] = [swieze[j], swieze[i]]; }
    const wyb = swieze.slice(0, ile); uzyte.push(...wyb); return wyb;
  }
  // Punkty: 500–1000 za poprawną zależnie od szybkości, bonus za serię (od drugiej poprawnej z rzędu: +100 za każdą, max +500).
  const punkty = (ms, T, seria) => Math.round(1000 - 500 * Math.max(0, Math.min(1, ms / T))) + Math.min(500, 100 * Math.max(0, seria - 1));
  const nowa = (ids, pyt, T, teraz) => ({ gracze: ids, pyt, kol: 0, T, faza: 'pyt', start: teraz, odp: {}, wyn: {}, seria: {}, suma: Object.fromEntries(ids.map(i => [i, 0])), poprz: ids, miejsce0: {} });
  const odp = (r, id, i, teraz) => { if (r.faza !== 'pyt' || !r.gracze.includes(id) || r.odp[id] || !Number.isInteger(i) || i < 0 || i >= r.pyt[r.kol].opcje.length) return false; r.odp[id] = { i, t: teraz - r.start }; return true; };
  const wszyscy = r => r.gracze.every(i => r.odp[i]);
  const ranking = r => [...r.gracze].sort((a, b) => r.suma[b] - r.suma[a] || r.gracze.indexOf(a) - r.gracze.indexOf(b));
  // Zamknięcie pytania. Dla pytania o ekipę najpierw trzeba ustawić p.k (host).
  function zamknij(r) {
    const p = r.pyt[r.kol]; r.poprz = ranking(r);
    for (const id of r.gracze) { const o = r.odp[id], ok = !!o && o.i === p.k; r.seria[id] = ok ? (r.seria[id] || 0) + 1 : 0; const pkt = ok ? punkty(o.t, r.T, r.seria[id]) : 0; r.wyn[id] = { ok, pkt, i: o ? o.i : null }; r.suma[id] += pkt; }
    r.faza = 'wynik';
  }
  const nastepne = (r, teraz) => { if (r.kol + 1 >= r.pyt.length) { r.faza = 'koniec'; return; } r.kol++; r.faza = 'pyt'; r.start = teraz; r.odp = {}; r.wyn = {}; };
  const zmiana = (r, id) => r.poprz.indexOf(id) - ranking(r).indexOf(id); // dodatnia = awans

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
    const pyt = [], bledy = []; const t = String(tekst || '').trim(); if (!t) return { pytania: pyt, bledy };
    const dodaj = (q, ok, zle, w, p, nr) => { q = String(q ?? '').trim().slice(0, 200); ok = String(ok ?? '').trim().slice(0, 80); zle = (zle || []).map(x => String(x ?? '').trim().slice(0, 80)).filter(Boolean); if (!q || !ok || zle.length < 1 || zle.length > 3) return bledy.push(`pozycja ${nr}: potrzeba pytania, poprawnej i 1–3 błędnych`); while (zle.length < 3) zle.push('—'.repeat(zle.length + 1)); pyt.push({ p: String(p || '').trim() || paczka, q, ok, zle, t: 2, w: String(w || '').trim().slice(0, 200) }); };
    if (t[0] === '[' || t[0] === '{') { try { let d = JSON.parse(t); if (!Array.isArray(d)) d = d.pytania || [d];
      d.forEach((x, i) => Array.isArray(x) ? dodaj(x[0], x[1], x.slice(2, 5), x[5], x[6], i + 1) : dodaj(x.q ?? x.pytanie, x.ok ?? x.poprawna ?? x.odpowiedz, x.zle ?? x.bledne ?? x.zleOdp, x.w ?? x.wyjasnienie, x.p ?? x.paczka, i + 1)); } catch (e) { bledy.push('niepoprawny JSON'); } return { pytania: pyt, bledy }; }
    const w = csv(t); const start = /^(pytanie|question|q)$/i.test((w[0]?.[0] || '').trim()) ? 1 : 0;
    w.slice(start).forEach((r, i) => dodaj(r[0], r[1], r.slice(2, 5), r[5], r[6], i + 1)); return { pytania: pyt, bledy };
  }
  return { KSZTALTY, KOLORY, NAZWY, przygotuj, losuj, punkty, nowa, odp, wszyscy, ranking, zamknij, nastepne, zmiana, csv, importuj };
})();
if (typeof module !== 'undefined') module.exports = QUIZ;
