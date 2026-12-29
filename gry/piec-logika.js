// Zasady „5 sekund” bez sieci i ekranu (testy: tests/piec.test.js).
const PIEC = (() => {
  const OPISY = {
    wspolpraca: ['Współpraca nie popłaca', 'Aktywny gracz wybiera drugą osobę. Razem mają 10 sekund na 6 różnych odpowiedzi. Jeśli ekipa nie zaliczy, oboje tracą życie.'],
    ryzyko: ['Podwójne ryzyko', 'Sześć odpowiedzi w 10 sekund. Sukces pozwala odebrać życie wybranemu przeciwnikowi, porażka kosztuje jedno życie.'],
    zamiana: ['Zamiana', 'Aktywny gracz zamienia się miejscami z wybraną osobą i to ona odpowiada na kategorię oraz ponosi konsekwencje.'],
    kradziez: ['Kradzież życia', 'Po zaliczonej odpowiedzi możesz odebrać życie przeciwnikowi zamiast wyznaczać następnego gracza. Następny gra okradziony, a jeśli odpadł — kolejny po nim.'],
  };
  const T = { zwykla: 5, dluga: 10 }, GLOSOWANIE = 15000, SPOR = 30000;
  // Faza czytania polecenia przed odliczaniem: czas na przeczytanie zależy od długości tekstu (3–6 s),
  // a przy odtwarzaniu nagrania obowiązuje twardy limit, żeby gra nie wisiała, gdy nagranie nie zgłosi końca.
  const LIMIT_CZYTANIA = 12000;
  const czasCzytania = tekst => Math.min(6000, Math.max(3000, 1800 + String(tekst || '').length * 70));
  // Nagranie polecenia (tylko duży ekran): zwykłe kategorie (0–72) mają jeden plik, a karty „Sześć”
  // (73–80) osobny dla współpracy i ryzyka, bo nagranie zaczyna się od nazwy karty. Pliki to base64 MP3.
  // Po zmianie puli wygeneruj nagrania od nowa (gry/piec-glos/generuj.py) i zaktualizuj PIERWSZA_SZESC.
  const PIERWSZA_SZESC = 73;
  const plikNagrania = (kat, karta) => `gry/piec-glos/${String(kat).padStart(3, '0')}${kat >= PIERWSZA_SZESC && (karta === 'wspolpraca' || karta === 'ryzyko') ? '-' + karta : ''}.mp3.b64`;
  const nowa = (ids, zycia, teraz, karty = true) => ({ gracze: ids, n: ids.length, zycia: Object.fromEntries(ids.map(i => [i, zycia])), odpadl: [], aktywny: ids[0], kat: null, faza: 'gotowy', start: teraz, koniecCzasu: 0, T: 5, glosy: {}, karta: null, karty: karty !== false, partner: null, tura: 0, uzyteKat: [], pauza: null, chooser: null, wynik: null, miejsca: [], czytanie: null, czytanieNr: 0, grupy: [] });
  const zywi = r => r.gracze.filter(i => r.zycia[i] > 0);
  const nastepnyPo = (r, id) => { const z = zywi(r); if (!z.length) return null; for (let k = 1; k <= r.n; k++) { const c = r.gracze[(r.gracze.indexOf(id) + k) % r.n]; if (r.zycia[c] > 0) return c; } return z[0]; };
  function kartaLosowa(r, los) {
    if (r.karty === false || r.tura < 3 || los(100) >= 30) return null; const z = zywi(r).length, o = [];
    if (z >= 3) o.push('wspolpraca', 'zamiana'); if (z >= 2) o.push('ryzyko', 'kradziez'); return o.length ? o[los(o.length)] : null;
  }
  // Nowa tura dla danego gracza. Kategoria „Sześć” (6 odpowiedzi) tylko do kart na 10 sekund.
  function tura(r, id, baza, los, teraz, karta, licz = true) {
    r.aktywny = id; if (licz) r.tura++; // pominięcie gracza nie jest rozegraną turą
    r.glosy = {}; r.partner = null; r.chooser = null; r.wynik = null; r.pauza = null; r.start = teraz; r.czytanie = null;
    r.karta = r.karty === false ? null : karta === undefined ? kartaLosowa(r, los) : karta; const dluga = r.karta === 'wspolpraca' || r.karta === 'ryzyko'; r.T = dluga ? T.dluga : T.zwykla;
    const w = baza.map((k, i) => i).filter(i => (baza[i].kategoria === 'Sześć') === dluga); let sw = w.filter(i => !r.uzyteKat.includes(i)); if (!sw.length) { r.uzyteKat = r.uzyteKat.filter(i => !w.includes(i)); sw = w.length > 1 ? w.filter(i => i !== r.kat) : w; }
    const i = sw[los(sw.length)]; r.uzyteKat.push(i); r.kat = i; r.faza = r.karta === 'wspolpraca' || r.karta === 'zamiana' ? 'karta' : 'gotowy';
  }
  function cel(r, id, cel_) { // gracz wskazuje osobę dla karty (współpraca / zamiana)
    if (r.faza !== 'karta' || id !== r.aktywny || cel_ === id || !(r.zycia[cel_] > 0)) return false;
    if (r.karta === 'wspolpraca') r.partner = cel_; else r.aktywny = cel_; r.faza = 'gotowy'; return true;
  }
  const mow = (r, teraz) => { r.faza = 'mow'; r.start = teraz; r.koniecCzasu = teraz + r.T * 1000; r.pauza = null; r.czytanie = null; };
  // Start fazy czytania (też „Czytaj jeszcze raz” i powtórka kategorii). mowa=true: gra nagranie
  // i czekamy na jego koniec, ale nie dłużej niż LIMIT_CZYTANIA; mowa=false: cichy czas na przeczytanie 3–6 s.
  // Zwraca numer czytania; tylko zakończenie z bieżącym numerem startuje odliczanie, więc spóźniony
  // koniec nagrania po timeoutcie albo po ponownym czytaniu nie ruszy czasu drugi raz.
  function rozpocznijCzytanie(r, teraz, tekst, mowa) {
    if (!['gotowy', 'czyta', 'mow'].includes(r.faza)) return null;
    const nr = ++r.czytanieNr; // monotoniczny przez całą rundę: spóźniony koniec nagrania z poprzedniej tury nie ruszy czasu
    r.faza = 'czyta'; r.pauza = null;
    r.czytanie = { nr, od: teraz, mowa: !!mowa, do: teraz + (mowa ? LIMIT_CZYTANIA : czasCzytania(tekst)) };
    return nr;
  }
  // Błąd nagrania (brak pliku, dekodowanie, zablokowane odtwarzanie): bieżące czytanie przechodzi
  // na cichy czas na przeczytanie 3–6 s liczony od błędu. Spóźniony błąd poprzedniego czytania nic nie robi.
  function cicheCzytaniePoBledzie(r, teraz, tekst, nr) {
    if (r.faza !== 'czyta' || !r.czytanie || r.czytanie.nr !== nr || !r.czytanie.mowa) return false;
    r.czytanie.mowa = false; r.czytanie.do = teraz + czasCzytania(tekst); return true;
  }
  const koniecCzytania = (r, teraz) => r.faza === 'czyta' && r.czytanie != null && teraz >= r.czytanie.do;
  function zakonczCzytanie(r, teraz, nr) {
    if (r.faza !== 'czyta' || !r.czytanie || r.czytanie.nr !== nr) return false;
    mow(r, teraz); return true;
  }
  const glosujacy = r => r.gracze.filter(i => i !== r.aktywny && i !== r.partner);
  function glosuj(r, id, tak) { if (r.faza !== 'glos' || !glosujacy(r).includes(id) || r.glosy[id] != null) return false; r.glosy[id] = !!tak; return true; }
  const policz = r => { const v = Object.values(r.glosy); return { tak: v.filter(x => x).length, nie: v.filter(x => !x).length }; };
  const werdykt = r => { const { tak, nie } = policz(r); return tak > nie ? true : nie > tak ? false : null; };
  function strata(r, id) { if (!(r.zycia[id] > 0)) return false; r.zycia[id]--; const odpadl = r.zycia[id] === 0; if (odpadl) r.odpadl.push(id); if (zywi(r).length <= 1) { r.faza = 'koniec'; r.miejsca = [...zywi(r), ...[...r.odpadl].reverse()]; } return odpadl; }
  // Punkty za miejsca; jednoczesna eliminacja (współpraca) to remis: punkty z zajętych miejsc dzielone po równo.
  function punkty(r) { const pkt = {}; r.miejsca.forEach((id, i) => pkt[id] = PKT[i] ?? 1);
    for (const g of r.grupy || []) { const poz = g.map(id => r.miejsca.indexOf(id)).filter(i => i >= 0); if (poz.length < 2) continue;
      const srednia = poz.reduce((a, i) => a + (PKT[i] ?? 1), 0) / poz.length; g.forEach(id => { if (id in pkt) pkt[id] = srednia; }); }
    return pkt; }
  const miejsce = (r, id) => { const g = (r.grupy || []).find(g => g.includes(id)); return (g ? Math.min(...g.map(x => r.miejsca.indexOf(x))) : r.miejsca.indexOf(id)) + 1; };
  // Zastosowanie werdyktu (głosowanie albo decyzja hosta).
  function rozstrzygnij(r, ok) {
    r.wynik = ok; const a = r.aktywny;
    if (r.karta === 'wspolpraca') { if (ok) { r.faza = 'wybor'; r.chooser = a; } else { const d1 = strata(r, a), d2 = strata(r, r.partner); if (d1 && d2) r.grupy.push([a, r.partner]); if (r.faza !== 'koniec') { r.faza = 'wybor'; r.chooser = null; } } return; }
    if (r.karta === 'ryzyko') { if (ok) { r.faza = 'cel'; r.chooser = a; } else { strata(r, a); if (r.faza !== 'koniec') { r.faza = 'wybor'; r.chooser = null; } } return; }
    if (ok) { r.faza = 'wybor'; r.chooser = a; } else { strata(r, a); if (r.faza !== 'koniec') { r.faza = 'wybor'; r.chooser = null; } }
  }
  const mozliwi = r => zywi(r).filter(i => i !== r.aktywny);
  // Wybór następnego gracza (lub kradzież życia). kto: wybierający albo null dla hosta.
  function wybierz(r, kto, cel_, baza, los, teraz, kradnij = false) {
    if (r.faza !== 'wybor' || (kto !== null && kto !== r.chooser)) return false; const mozl = zywi(r).filter(i => i !== r.aktywny || zywi(r).length === 1);
    if (!(r.zycia[cel_] > 0) || (cel_ === r.aktywny && zywi(r).length > 1)) return false;
    if (kradnij) { if (r.karta !== 'kradziez' || !r.wynik) return false; strata(r, cel_); if (r.faza === 'koniec') return true; if (!(r.zycia[cel_] > 0)) cel_ = nastepnyPo(r, r.aktywny); }
    tura(r, cel_, baza, los, teraz); return true;
  }
  function zabierz(r, kto, cel_, baza, los, teraz) { // „Podwójne ryzyko”: sukces → odebranie życia
    if (r.faza !== 'cel' || kto !== r.aktywny || cel_ === r.aktywny || !(r.zycia[cel_] > 0)) return false; strata(r, cel_); if (r.faza === 'koniec') return true;
    tura(r, r.zycia[cel_] > 0 ? cel_ : nastepnyPo(r, r.aktywny), baza, los, teraz); return true;
  }
  const pomin = (r, baza, los, teraz) => { tura(r, nastepnyPo(r, r.aktywny), baza, los, teraz, undefined, false); };
  const PKT = [10, 6, 4, 3, 2, 1];
  // Skład nowej rundy: bez rozłączonych „duchów”, o ile zostaje co najmniej min połączonych.
  const sklad = (ids, zywy, min) => { const pol = ids.filter(zywy); return pol.length >= min ? pol : ids; };
  return { OPISY, PIERWSZA_SZESC, T, GLOSOWANIE, SPOR, PKT, LIMIT_CZYTANIA, czasCzytania, plikNagrania, nowa, zywi, nastepnyPo, kartaLosowa, tura, cel, mow, rozpocznijCzytanie, cicheCzytaniePoBledzie, koniecCzytania, zakonczCzytanie, glosujacy, glosuj, policz, werdykt, strata, rozstrzygnij, mozliwi, wybierz, zabierz, pomin, punkty, miejsce, sklad };
})();
if (typeof module !== 'undefined') module.exports = PIEC;
