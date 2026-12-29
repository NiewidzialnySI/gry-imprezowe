// Zasady gry „Bijatyka” bez sieci i ekranu (testy: tests/bijatyka.test.js).
// Turniej 1 na 1: drabinka losowana na starcie, walki po 45 s, czekający obstawiają zwycięzcę.
// Symulację prowadzi host: czas wchodzi argumentem teraz (ms), losowość argumentem los.
// Arena: x od -90 do 90, y to wysokość nad podłogą. Postacie to stworki graczy z kreatora.
const BIJATYKA = (() => {
  const WALKA_MS = 45000, OBSTAW_MS = 10000, WYNIK_MS = 4500, START_MS = 2500;
  const HP = 100, ARENA = 90, MIN_ODSTEP = 16;
  const PREDKOSC = 62, SKOK = 150, GRAWITACJA = 420;
  const CIOS = { zasieg: 30, obrazenia: 6, czas: 260, przerwa: 380 };
  const KOPNIAK = { zasieg: 40, obrazenia: 9, czas: 380, przerwa: 560 };
  const PKT = { wygrana: 3, ko: 1, obstawienie: 2, mistrz: 3 };
  // Kombosy: sekwencja akcji w oknie 1,6 s daje premię do obrażeń i nazwę na ekranie.
  const KOMBOSY = [
    { nazwa: 'Seria', sekwencja: ['cios', 'cios', 'kopniak'], premia: 6 },
    { nazwa: 'Kontra', sekwencja: ['blok', 'cios', 'kopniak'], premia: 5 },
    { nazwa: 'Z powietrza', sekwencja: ['skok', 'kopniak'], premia: 5 },
  ];
  const ogranicz = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const tasuj = (l, los) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(los() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // Drabinka: potęga dwójki, wolne losy dla pierwszych rozstawionych przy niepełnej obsadzie.
  function drabinka(ids, los = Math.random) {
    const rozstawieni = tasuj(ids, los);
    let rozmiar = 4; while (rozmiar < rozstawieni.length) rozmiar *= 2;
    const pary = [];
    for (let i = 0; i < rozmiar / 2; i++) {
      const a = rozstawieni[i] ?? null, b = rozstawieni[rozmiar - 1 - i] ?? null;
      pary.push({ a, b, zwyciezca: a && !b ? a : b && !a ? b : null, wolnyLos: !(a && b) });
    }
    return { rozmiar, rundy: [pary], rozstawieni };
  }
  const nastepnaRunda = pary => {
    const dalej = [];
    for (let i = 0; i < pary.length; i += 2)
      dalej.push({ a: pary[i].zwyciezca, b: pary[i + 1]?.zwyciezca ?? null, zwyciezca: null, wolnyLos: false });
    return dalej;
  };
  const nazwaRundy = (rozmiar, nr) => {
    const zostalo = rozmiar / 2 ** nr;
    return zostalo === 2 ? 'Finał' : zostalo === 4 ? 'Półfinał' : zostalo === 8 ? 'Ćwierćfinał' : 'Runda ' + (nr + 1);
  };

  function wojownik(id, x, kier) {
    return { id, x, y: 0, vx: 0, vy: 0, kier, hp: HP, wej: { x: 0, y: 0, blok: false, czas: 0 },
      atak: null, atakDo: 0, gotowyOd: 0, ogluszonyDo: 0, blyskDo: 0, sekwencja: [], kombos: null, kombosDo: 0 };
  }
  function ustawWalke(r, teraz) {
    const para = r.drab.rundy[r.rundaNr][r.paraNr];
    r.walczacy = [para.a, para.b];
    r.woj = { [para.a]: wojownik(para.a, -34, 1), [para.b]: wojownik(para.b, 34, -1) };
    r.obstawienia = {}; r.faza = 'obstawianie'; r.doFazy = teraz + OBSTAW_MS;
    r.zwyciezcaWalki = null; r.ko = false; r.zdarzenia.push({ typ: 'para', a: para.a, b: para.b });
  }
  function nowa(ids, teraz, los = Math.random) {
    const gracze = ids.slice(0, 8);
    const r = { gracze, kol: 0, faza: 'obstawianie', drab: drabinka(gracze, los), rundaNr: 0, paraNr: 0,
      pkt: {}, wygrane: {}, obstawioneTrafne: {}, historia: [], zdarzenia: [], mistrz: null,
      walczacy: [], woj: {}, obstawienia: {}, doFazy: teraz + OBSTAW_MS, zwyciezcaWalki: null, ko: false };
    gracze.forEach(id => { r.pkt[id] = 0; r.wygrane[id] = 0; r.obstawioneTrafne[id] = 0; });
    // Wolne losy nie grają pierwszej rundy; pierwsza prawdziwa para otwiera turniej.
    while (r.drab.rundy[0][r.paraNr]?.wolnyLos) r.paraNr++;
    if (r.paraNr >= r.drab.rundy[0].length) { r.drab.rundy.push(nastepnaRunda(r.drab.rundy[0])); r.rundaNr = 1; r.paraNr = 0; }
    ustawWalke(r, teraz);
    return r;
  }

  const walczy = (r, id) => r.walczacy.includes(id);
  function obstaw(r, id, naKogo, teraz) {
    if (r.faza !== 'obstawianie' || !r.gracze.includes(id) || walczy(r, id) || !walczy(r, naKogo)) return false;
    r.obstawienia[id] = naKogo; return true;
  }
  function wejscie(r, id, x, y, blok, teraz) {
    const w = r.woj[id]; if (!w) return;
    const skok = y < -0.55 && w.wej.y >= -0.55;
    w.wej = { x: ogranicz(x || 0, -1, 1), y: ogranicz(y || 0, -1, 1), blok: !!blok, czas: teraz };
    if (skok && r.faza === 'walka' && w.y === 0 && teraz >= w.ogluszonyDo && !w.atak) {
      w.vy = SKOK; zapiszAkcje(r, w, 'skok', teraz);
    }
    if (blok && !w.blokPoprz) zapiszAkcje(r, w, 'blok', teraz);
    w.blokPoprz = !!blok;
  }
  function zapiszAkcje(r, w, akcja, teraz) {
    w.sekwencja = [...w.sekwencja.filter(s => teraz - s.czas < 1600), { akcja, czas: teraz }].slice(-3);
    const nazwy = w.sekwencja.map(s => s.akcja);
    for (const k of KOMBOSY) {
      const s = k.sekwencja;
      if (nazwy.length >= s.length && s.every((a, i) => nazwy[nazwy.length - s.length + i] === a)) {
        w.kombos = k; w.kombosDo = teraz + 1600; w.sekwencja = [];
        r.zdarzenia.push({ typ: 'kombos', id: w.id, nazwa: k.nazwa });
        return k;
      }
    }
    return null;
  }
  function atak(r, id, rodzaj, teraz) {
    const w = r.woj[id]; if (!w || r.faza !== 'walka') return false;
    const spec = rodzaj === 'kopniak' ? KOPNIAK : CIOS;
    if (teraz < w.gotowyOd || teraz < w.ogluszonyDo || w.atak) return false;
    if (w.wej.blok && w.y === 0) return false; // blok trzyma ręce, nie bije
    zapiszAkcje(r, w, rodzaj, teraz);
    w.atak = rodzaj; w.atakDo = teraz + spec.czas; w.atakTrafil = false; w.gotowyOd = teraz + spec.przerwa;
    r.zdarzenia.push({ typ: 'atak', id, rodzaj });
    return true;
  }
  function trafienie(r, atakujacy, broniony, teraz) {
    const spec = atakujacy.atak === 'kopniak' ? KOPNIAK : CIOS;
    const blokuje = broniony.wej.blok && broniony.y === 0 && teraz >= broniony.ogluszonyDo;
    let obrazenia = spec.obrazenia;
    if (atakujacy.kombos && teraz < atakujacy.kombosDo) { obrazenia += atakujacy.kombos.premia; atakujacy.kombos = null; }
    if (blokuje) obrazenia = 1;
    broniony.hp = Math.max(0, broniony.hp - obrazenia);
    broniony.blyskDo = teraz + 180;
    broniony.vx += atakujacy.kier * (blokuje ? 26 : 58);
    if (!blokuje) broniony.ogluszonyDo = teraz + 320;
    r.zdarzenia.push({ typ: blokuje ? 'blok' : 'trafienie', id: broniony.id, od: atakujacy.id, obrazenia });
    if (broniony.hp <= 0) zakonczWalke(r, atakujacy.id, true, teraz);
  }
  function zakonczWalke(r, zwyciezca, ko, teraz) {
    if (r.faza !== 'walka') return;
    r.faza = 'wynik'; r.doFazy = teraz + WYNIK_MS; r.zwyciezcaWalki = zwyciezca; r.ko = ko;
    const para = r.drab.rundy[r.rundaNr][r.paraNr];
    para.zwyciezca = zwyciezca;
    r.wygrane[zwyciezca]++; r.pkt[zwyciezca] += PKT.wygrana + (ko ? PKT.ko : 0);
    for (const [id, naKogo] of Object.entries(r.obstawienia))
      if (naKogo === zwyciezca) { r.pkt[id] += PKT.obstawienie; r.obstawioneTrafne[id]++; }
    r.historia.push({ runda: r.rundaNr, a: para.a, b: para.b, zwyciezca, ko });
    r.zdarzenia.push({ typ: ko ? 'ko' : 'wynik', zwyciezca });
  }
  function krokWalki(r, teraz, dtMs) {
    const dt = dtMs / 1000, [ia, ib] = r.walczacy, A = r.woj[ia], B = r.woj[ib];
    for (const [w, przeciwnik] of [[A, B], [B, A]]) {
      if (teraz - w.wej.czas > 700) { w.wej.x = 0; w.wej.y = 0; w.wej.blok = false; } // cisza telefonu = stop
      const kuc = w.wej.y > 0.55 && w.y === 0;
      w.kuc = kuc;
      if (teraz >= w.ogluszonyDo && !w.atak && !kuc && !(w.wej.blok && w.y === 0))
        w.vx = w.wej.x * PREDKOSC * (w.y > 0 ? 0.75 : 1);
      else if (w.y === 0) w.vx *= Math.max(0, 1 - dt * 9);
      w.x = ogranicz(w.x + w.vx * dt, -ARENA, ARENA);
      if (w.y > 0 || w.vy > 0) { w.y += w.vy * dt; w.vy -= GRAWITACJA * dt; if (w.y <= 0) { w.y = 0; w.vy = 0; } }
      if (w.y === 0 && przeciwnik) w.kier = przeciwnik.x >= w.x ? 1 : -1;
      if (w.atak && teraz >= w.atakDo) w.atak = null;
    }
    // Postacie nie przechodzą przez siebie na ziemi.
    if (A.y < 26 && B.y < 26 && Math.abs(A.x - B.x) < MIN_ODSTEP) {
      const srodek = (A.x + B.x) / 2, znak = A.x <= B.x ? -1 : 1;
      A.x = ogranicz(srodek + znak * MIN_ODSTEP / 2, -ARENA, ARENA);
      B.x = ogranicz(srodek - znak * MIN_ODSTEP / 2, -ARENA, ARENA);
    }
    for (const [w, przeciwnik] of [[A, B], [B, A]]) {
      if (!w.atak || w.atakTrafil || r.faza !== 'walka') continue;
      const spec = w.atak === 'kopniak' ? KOPNIAK : CIOS;
      const dx = (przeciwnik.x - w.x) * w.kier;
      const wysokoscOk = Math.abs((przeciwnik.y + (przeciwnik.kuc ? 12 : 22)) - (w.y + 22)) < 34;
      if (dx > 0 && dx < spec.zasieg && wysokoscOk) { w.atakTrafil = true; trafienie(r, w, przeciwnik, teraz); }
    }
    if (r.faza === 'walka' && teraz >= r.doFazy) {
      const zw = A.hp === B.hp ? (r.drab.rozstawieni.indexOf(ia) < r.drab.rozstawieni.indexOf(ib) ? ia : ib) : A.hp > B.hp ? ia : ib;
      zakonczWalke(r, zw, false, teraz);
    }
  }
  // Przejście dalej po wyniku: następna para, następna runda drabinki albo mistrz.
  function dalej(r, teraz) {
    if (r.faza !== 'wynik') return false;
    const pary = r.drab.rundy[r.rundaNr];
    let p = r.paraNr + 1;
    while (p < pary.length && pary[p].wolnyLos) p++;
    if (p < pary.length) { r.paraNr = p; r.kol++; ustawWalke(r, teraz); return true; }
    if (pary.length === 1) {
      r.mistrz = pary[0].zwyciezca; r.faza = 'koniec'; r.pkt[r.mistrz] += PKT.mistrz;
      r.zdarzenia.push({ typ: 'mistrz', zwyciezca: r.mistrz }); return true;
    }
    r.drab.rundy.push(nastepnaRunda(pary)); r.rundaNr++; r.paraNr = 0; r.kol++;
    ustawWalke(r, teraz); return true;
  }
  function krok(r, teraz, dtMs) {
    if (r.faza === 'obstawianie' && teraz >= r.doFazy) {
      r.faza = 'walka'; r.doFazy = teraz + WALKA_MS; r.zdarzenia.push({ typ: 'start' });
    } else if (r.faza === 'walka') krokWalki(r, teraz, Math.min(dtMs, 50));
    else if (r.faza === 'wynik' && teraz >= r.doFazy) dalej(r, teraz);
    return r;
  }
  const ranking = r => [...r.gracze].sort((a, b) =>
    (r.pkt[b] - r.pkt[a]) || (r.wygrane[b] - r.wygrane[a]) || (r.obstawioneTrafne[b] - r.obstawioneTrafne[a]) ||
    r.drab.rozstawieni.indexOf(a) - r.drab.rozstawieni.indexOf(b));
  // Bot: idzie do przeciwnika, bije w zasięgu, czasem blokuje i skacze; obstawia losowo.
  function botRuch(r, id, teraz, los = Math.random) {
    if (r.faza === 'obstawianie' && !walczy(r, id))
      return r.obstawienia[id] ? null : { obstaw: r.walczacy[Math.floor(los() * 2)] };
    const w = r.woj[id]; if (!w || r.faza !== 'walka') return null;
    const przeciwnik = r.woj[r.walczacy.find(x => x !== id)];
    const dx = przeciwnik.x - w.x, blisko = Math.abs(dx) < 34;
    const ruch = { x: blisko ? (los() < 0.25 ? -Math.sign(dx) * 0.6 : 0) : Math.sign(dx), y: 0, blok: false, akcja: null };
    if (przeciwnik.atak && blisko && los() < 0.45) ruch.blok = true;
    else if (blisko && teraz >= w.gotowyOd && los() < 0.75) ruch.akcja = los() < 0.55 ? 'cios' : 'kopniak';
    else if (!blisko && los() < 0.06) ruch.y = -1;
    else if (blisko && los() < 0.08) ruch.y = 1;
    return ruch;
  }
  return { WALKA_MS, OBSTAW_MS, WYNIK_MS, START_MS, HP, ARENA, PKT, KOMBOSY,
    drabinka, nazwaRundy, nowa, obstaw, wejscie, atak, krok, dalej, ranking, botRuch, walczy };
})();
if (typeof module !== 'undefined') module.exports = BIJATYKA;
