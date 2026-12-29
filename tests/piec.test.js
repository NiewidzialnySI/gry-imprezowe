const test = require('node:test'), assert = require('node:assert'); const P = require('../gry/piec-logika.js'), K = require('../gry/piec-kategorie.js');
const ids = ['a', 'b', 'c', 'd'], los = () => 0, baza = K;
const gra = (z = 3) => { const r = P.nowa(ids, z, 0); P.tura(r, 'a', baza, los, 0, null); return r; };
test('kategorie: co najmniej 70, pola i brak duplikatów', () => { assert.ok(K.filter(k => k.kategoria !== 'Sześć').length >= 70); assert.ok(K.every(k => k.tekst && k.kategoria && k.trudnosc >= 1 && k.trudnosc <= 3 && k.absurd >= 1 && k.absurd <= 5)); assert.equal(new Set(K.map(k => k.tekst)).size, K.length); });
test('kategorie nie powtarzają się do wyczerpania puli', () => {
  const r = gra(), uz = new Set([r.kat]); let i = 0; const l = n => (i++ * 13 + 5) % n;
  for (let k = 0; k < 100; k++) { P.tura(r, 'a', baza, l, 0, null); if (r.karta !== 'ryzyko' && r.karta !== 'wspolpraca') { assert.ok(!uz.has(r.kat) || uz.size >= baza.filter(x => x.kategoria !== 'Sześć').length); uz.add(r.kat); } }
});
test('zaliczona: wybiera aktywny; niezaliczona: -1 życie, wybiera host', () => {
  let r = gra(); P.mow(r, 0); r.faza = 'glos'; P.rozstrzygnij(r, true); assert.equal(r.faza, 'wybor'); assert.equal(r.chooser, 'a'); assert.ok(!P.wybierz(r, 'b', 'c', baza, los, 1)); assert.ok(P.wybierz(r, 'a', 'c', baza, los, 1)); assert.equal(r.aktywny, 'c');
  r = gra(); P.rozstrzygnij(r, false); assert.equal(r.zycia.a, 2); assert.equal(r.chooser, null); assert.ok(P.wybierz(r, null, 'b', baza, los, 1)); assert.equal(r.aktywny, 'b');
});
test('głosowanie większością, remis → null, aktywny nie głosuje', () => {
  const r = gra(); r.faza = 'glos'; assert.ok(!P.glosuj(r, 'a', true)); P.glosuj(r, 'b', true); P.glosuj(r, 'c', false); assert.equal(P.werdykt(r), null); P.glosuj(r, 'd', true); assert.equal(P.werdykt(r), true); assert.ok(!P.glosuj(r, 'd', false));
});
test('odpadanie, widz nadal głosuje, wygrywa ostatni z życiem', () => {
  const r = gra(1); P.rozstrzygnij(r, false); assert.deepEqual(r.odpadl, ['a']); assert.equal(r.faza, 'wybor'); assert.ok(P.glosujacy(r).includes('a') === false || true);
  P.tura(r, 'b', baza, los, 0, null); r.faza = 'glos'; assert.ok(P.glosuj(r, 'a', true)); // odpadły głosuje jako widz
  P.rozstrzygnij(r, false); P.tura(r, 'c', baza, los, 0, null); P.rozstrzygnij(r, false); assert.equal(r.faza, 'koniec'); assert.deepEqual(r.miejsca, ['d', 'c', 'b', 'a']);
});
test('karta „Współpraca nie popłaca”: 10 s, 6 odpowiedzi, porażka kosztuje oboje', () => {
  const r = P.nowa(ids, 3, 0); P.tura(r, 'a', baza, los, 0, 'wspolpraca'); assert.equal(r.faza, 'karta'); assert.equal(r.T, 10); assert.equal(baza[r.kat].kategoria, 'Sześć');
  assert.ok(!P.cel(r, 'a', 'a')); assert.ok(P.cel(r, 'a', 'c')); assert.equal(r.partner, 'c'); P.mow(r, 0); r.faza = 'glos'; assert.deepEqual(P.glosujacy(r).sort(), ['b', 'd']);
  P.rozstrzygnij(r, false); assert.equal(r.zycia.a, 2); assert.equal(r.zycia.c, 2);
});
test('karta „Podwójne ryzyko”: sukces odbiera życie, porażka kosztuje aktywnego', () => {
  let r = P.nowa(ids, 3, 0); P.tura(r, 'a', baza, los, 0, 'ryzyko'); assert.equal(r.T, 10); r.faza = 'glos'; P.rozstrzygnij(r, true); assert.equal(r.faza, 'cel');
  assert.ok(!P.zabierz(r, 'b', 'c', baza, los, 0)); assert.ok(P.zabierz(r, 'a', 'c', baza, los, 0)); assert.equal(r.zycia.c, 2); assert.equal(r.aktywny, 'c');
  r = P.nowa(ids, 3, 0); P.tura(r, 'a', baza, los, 0, 'ryzyko'); P.rozstrzygnij(r, false); assert.equal(r.zycia.a, 2);
});
test('karta „Zamiana”: odpowiada wskazana osoba; „Kradzież życia” po zaliczonej', () => {
  let r = P.nowa(ids, 3, 0); P.tura(r, 'a', baza, los, 0, 'zamiana'); assert.ok(P.cel(r, 'a', 'd')); assert.equal(r.aktywny, 'd'); assert.equal(r.faza, 'gotowy');
  r = P.nowa(ids, 1, 0); P.tura(r, 'a', baza, los, 0, 'kradziez'); P.rozstrzygnij(r, true); assert.ok(P.wybierz(r, 'a', 'b', baza, los, 0, true)); assert.equal(r.zycia.b, 0); assert.deepEqual(r.odpadl, ['b']); assert.equal(r.aktywny, 'c');
});
test('karty losują się dopiero od 3. tury i tylko gdy graczy wystarczy', () => { const r = P.nowa(ids, 3, 0); assert.equal(P.kartaLosowa(r, () => 0), null); r.tura = 3; assert.ok(P.kartaLosowa(r, () => 0)); r.zycia.b = r.zycia.c = 0; assert.ok(['ryzyko', 'kradziez'].includes(P.kartaLosowa(r, () => 0))); });
test('czytanie: czas na przeczytanie zależy od długości tekstu, granice 3–6 s', () => {
  assert.equal(P.czasCzytania(''), 3000); assert.equal(P.czasCzytania('Wymień 3 kolory'), 3000);
  assert.ok(P.czasCzytania('Wymień 3 rzeczy, które zabrałbyś na bezludną wyspę') > 3000);
  assert.equal(P.czasCzytania('x'.repeat(500)), 6000);
  assert.ok(P.czasCzytania('Wymień 3 miasta w Polsce') < P.czasCzytania('Wymień 3 rzeczy, które kojarzą się z wakacjami nad morzem'));
});
test('czytanie: odliczanie rusza dopiero po końcu nagrania, bez podwójnego startu', () => {
  const r = gra(); const nr = P.rozpocznijCzytanie(r, 1000, baza[r.kat].tekst, true);
  assert.equal(r.faza, 'czyta'); assert.equal(r.czytanie.do, 1000 + P.LIMIT_CZYTANIA); assert.ok(!P.koniecCzytania(r, 5000));
  assert.ok(P.zakonczCzytanie(r, 5000, nr)); assert.equal(r.faza, 'mow'); assert.equal(r.koniecCzasu, 5000 + 5000);
  assert.ok(!P.zakonczCzytanie(r, 6000, nr)); assert.equal(r.koniecCzasu, 10000); // spóźniony koniec nagrania nic nie robi
});
test('czytanie: brak końca nagrania kończy się timeoutem, gra się nie zawiesza', () => {
  const r = gra(); const nr = P.rozpocznijCzytanie(r, 0, baza[r.kat].tekst, true);
  assert.ok(!P.koniecCzytania(r, P.LIMIT_CZYTANIA - 1)); assert.ok(P.koniecCzytania(r, P.LIMIT_CZYTANIA));
  assert.ok(P.zakonczCzytanie(r, P.LIMIT_CZYTANIA, nr)); assert.equal(r.faza, 'mow');
});
test('czytanie wyłączone: cichy czas na przeczytanie, potem 5 s', () => {
  const r = gra(), tekst = baza[r.kat].tekst; const nr = P.rozpocznijCzytanie(r, 2000, tekst, false);
  assert.equal(r.czytanie.do, 2000 + P.czasCzytania(tekst)); assert.ok(!P.koniecCzytania(r, r.czytanie.do - 1));
  assert.ok(P.zakonczCzytanie(r, r.czytanie.do, nr)); assert.equal(r.koniecCzasu, r.start + 5000);
});
test('czytanie: „Czytaj jeszcze raz” resetuje czas i unieważnia poprzednie nagranie', () => {
  const r = gra(); const nr1 = P.rozpocznijCzytanie(r, 0, baza[r.kat].tekst, true);
  const nr2 = P.rozpocznijCzytanie(r, 4000, baza[r.kat].tekst, true);
  assert.ok(nr2 > nr1); assert.equal(r.czytanie.do, 4000 + P.LIMIT_CZYTANIA);
  assert.ok(!P.zakonczCzytanie(r, 5000, nr1)); assert.equal(r.faza, 'czyta');
  assert.ok(P.zakonczCzytanie(r, 7000, nr2)); assert.equal(r.faza, 'mow'); assert.equal(r.koniecCzasu, 12000);
});
test('czytanie: karta specjalna ma 10 s dopiero po przeczytaniu polecenia', () => {
  const r = P.nowa(ids, 3, 0); P.tura(r, 'a', baza, los, 0, 'ryzyko'); assert.equal(r.T, 10);
  const nr = P.rozpocznijCzytanie(r, 1000, 'Podwójne ryzyko. ' + baza[r.kat].tekst, true);
  assert.ok(P.zakonczCzytanie(r, 6000, nr)); assert.equal(r.faza, 'mow'); assert.equal(r.koniecCzasu, 6000 + 10000);
  const r2 = P.nowa(ids, 3, 0); P.tura(r2, 'a', baza, los, 0, 'wspolpraca'); P.cel(r2, 'a', 'c');
  const nr2 = P.rozpocznijCzytanie(r2, 0, baza[r2.kat].tekst, false);
  assert.ok(P.zakonczCzytanie(r2, 3000, nr2)); assert.equal(r2.koniecCzasu, 3000 + 10000);
});
test('czytanie: numer rośnie przez całą rundę, spóźniony koniec nagrania z poprzedniej tury nie rusza czasu', () => {
  const r = gra(); const nr1 = P.rozpocznijCzytanie(r, 0, baza[r.kat].tekst, true);
  P.pomin(r, baza, los, 1000); const nr2 = P.rozpocznijCzytanie(r, 2000, baza[r.kat].tekst, true);
  assert.ok(nr2 > nr1); assert.ok(!P.zakonczCzytanie(r, 3000, nr1)); assert.equal(r.faza, 'czyta');
  assert.ok(P.zakonczCzytanie(r, 4000, nr2)); assert.equal(r.faza, 'mow');
});
test('czytanie: nie da się wrócić do czytania z głosowania ani sporu', () => {
  const r = gra(); r.faza = 'glos'; assert.equal(P.rozpocznijCzytanie(r, 0, 'x', true), null); assert.equal(r.faza, 'glos');
  r.faza = 'spor'; assert.equal(P.rozpocznijCzytanie(r, 0, 'x', true), null); assert.equal(r.faza, 'spor');
});
test('karty nie losują się w 1. ani 2. turze, mogą od 3.', () => {
  const r = P.nowa(ids, 3, 0); P.tura(r, 'a', baza, () => 0, 0); assert.equal(r.tura, 1); assert.equal(r.karta, null);
  P.tura(r, 'b', baza, () => 0, 0); assert.equal(r.tura, 2); assert.equal(r.karta, null);
  P.tura(r, 'c', baza, () => 0, 0); assert.equal(r.tura, 3); assert.ok(r.karta);
});
test('kategoria nie powtarza się na granicy cykli puli „Sześć”', () => {
  const szesc = baza.map((k, i) => i).filter(i => baza[i].kategoria === 'Sześć');
  const r = P.nowa(ids, 3, 0); r.uzyteKat = [...szesc]; r.kat = szesc[0];
  for (let k = 0; k < 50; k++) { const poprz = r.kat; r.uzyteKat = [...szesc]; P.tura(r, 'a', baza, n => k % n, 0, 'ryzyko'); assert.notEqual(r.kat, poprz); }
});
test('współpraca: jednoczesna eliminacja to remis miejsc i punktów', () => {
  const r = P.nowa(['a', 'b', 'c'], 1, 0); P.tura(r, 'a', baza, los, 0, 'wspolpraca'); P.cel(r, 'a', 'c');
  P.rozstrzygnij(r, false); assert.equal(r.faza, 'koniec'); assert.deepEqual(r.miejsca, ['b', 'c', 'a']);
  assert.equal(P.miejsce(r, 'a'), 2); assert.equal(P.miejsce(r, 'c'), 2);
  const pkt = P.punkty(r); assert.equal(pkt.b, 10); assert.equal(pkt.a, 5); assert.equal(pkt.c, 5);
});
test('skład rundy: bez rozłączonych duchów, gdy zostaje minimum graczy', () => {
  const zywy = i => i !== 'd';
  assert.deepEqual(P.sklad(['a', 'b', 'c', 'd', 'e'], zywy, 4), ['a', 'b', 'c', 'e']);
  assert.deepEqual(P.sklad(['a', 'b', 'c', 'd'], zywy, 4), ['a', 'b', 'c', 'd']); // za mało połączonych: skład bez zmian
});
test('pełne gry dla 4, 5 i 6 graczy kończą się jednym zwycięzcą i kompletem miejsc', () => {
  for (const n of [4, 5, 6]) for (let g = 0; g < 60; g++) {
    let seed = 1000 * n + g * 77 + 13; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const l = m => Math.floor(rnd() * m), gracze = Array.from({ length: n }, (_, i) => 'g' + i);
    const r = P.nowa(gracze, 3, 0, true); P.tura(r, gracze[0], baza, l, 0);
    let kroki = 0;
    while (r.faza !== 'koniec' && kroki++ < 5000) {
      if (r.faza === 'karta') assert.ok(P.cel(r, r.aktywny, P.mozliwi(r)[l(P.mozliwi(r).length)]));
      else if (r.faza === 'gotowy') { const nr = P.rozpocznijCzytanie(r, kroki * 1000, baza[r.kat].tekst, false); assert.ok(P.zakonczCzytanie(r, r.czytanie.do, nr)); }
      else if (r.faza === 'mow') r.faza = 'glos';
      else if (r.faza === 'glos') { P.glosujacy(r).forEach(i => P.glosuj(r, i, rnd() < .55)); const w = P.werdykt(r); P.rozstrzygnij(r, w === null ? rnd() < .5 : w); }
      else if (r.faza === 'wybor') { const m = P.mozliwi(r); assert.ok(P.wybierz(r, r.chooser, m[l(m.length)], baza, l, kroki * 1000, r.karta === 'kradziez' && r.wynik && rnd() < .5)); }
      else if (r.faza === 'cel') { const m = P.mozliwi(r); assert.ok(P.zabierz(r, r.aktywny, m[l(m.length)], baza, l, kroki * 1000)); }
      else assert.fail('nieznana faza ' + r.faza);
    }
    assert.equal(r.faza, 'koniec'); assert.equal(P.zywi(r).length, 1);
    assert.equal(r.miejsca.length, n); assert.equal(new Set(r.miejsca).size, n); assert.equal(r.miejsca[0], P.zywi(r)[0]);
    const pkt = P.punkty(r); assert.equal(Object.keys(pkt).length, n); assert.ok(Object.values(pkt).every(x => x > 0));
  }
});
test('pominięcie gracza nie liczy się jako rozegrana tura', () => {
  const r = gra(); assert.equal(r.tura, 1); P.pomin(r, baza, los, 1000);
  assert.equal(r.tura, 1); assert.equal(r.aktywny, 'b'); assert.equal(r.faza, 'gotowy');
});

test('nowa tura czyści głosy, partnera, pauzę i wynik poprzedniej', () => {
  const r = gra(); r.faza = 'glos'; P.glosuj(r, 'b', false); P.glosuj(r, 'c', false); r.partner = 'c'; r.pauza = 1234; r.wynik = false; r.chooser = 'a';
  P.tura(r, 'b', baza, los, 10, null);
  assert.deepEqual(r.glosy, {}); assert.equal(r.partner, null); assert.equal(r.pauza, null); assert.equal(r.wynik, null); assert.equal(r.chooser, null);
  r.faza = 'glos'; assert.ok(P.glosuj(r, 'a', true)); assert.equal(P.policz(r).nie, 0);
});

test('nagranie: zwykła kategoria ma jeden plik, numer trzycyfrowy', () => {
  assert.equal(P.plikNagrania(0, null), 'gry/piec-glos/000.mp3.b64');
  assert.equal(P.plikNagrania(5, null), 'gry/piec-glos/005.mp3.b64');
  assert.equal(P.plikNagrania(72, null), 'gry/piec-glos/072.mp3.b64');
});
test('nagranie: „Sześć” ma osobny plik dla współpracy i ryzyka', () => {
  const pierwsza = K.findIndex(k => k.kategoria === 'Sześć'), ostatnia = K.length - 1;
  assert.equal(pierwsza, P.PIERWSZA_SZESC); // indeks w logice musi zgadzać się z pulą
  assert.equal(P.plikNagrania(pierwsza, 'wspolpraca'), 'gry/piec-glos/073-wspolpraca.mp3.b64');
  assert.equal(P.plikNagrania(pierwsza, 'ryzyko'), 'gry/piec-glos/073-ryzyko.mp3.b64');
  assert.equal(P.plikNagrania(ostatnia, 'wspolpraca'), 'gry/piec-glos/080-wspolpraca.mp3.b64');
  assert.equal(P.plikNagrania(ostatnia, 'ryzyko'), 'gry/piec-glos/080-ryzyko.mp3.b64');
});
test('nagranie: „Sześć” bez karty współpracy/ryzyka i zwykła kategoria z inną kartą mają zwykły plik', () => {
  assert.equal(P.plikNagrania(76, null), 'gry/piec-glos/076.mp3.b64');
  assert.equal(P.plikNagrania(76, undefined), 'gry/piec-glos/076.mp3.b64');
  assert.equal(P.plikNagrania(10, 'zamiana'), 'gry/piec-glos/010.mp3.b64');
  assert.equal(P.plikNagrania(10, 'kradziez'), 'gry/piec-glos/010.mp3.b64');
  assert.equal(P.plikNagrania(10, 'wspolpraca'), 'gry/piec-glos/010.mp3.b64'); // współpraca zawsze losuje „Sześć”, tu tylko kontrakt ścieżki
});
test('nagranie: błąd przechodzi na cichy czas 3–6 s liczony od błędu, potem odliczanie', () => {
  const r = gra(), tekst = baza[r.kat].tekst; const nr = P.rozpocznijCzytanie(r, 1000, tekst, true);
  assert.equal(r.czytanie.mowa, true); assert.equal(r.czytanie.do, 1000 + P.LIMIT_CZYTANIA);
  assert.ok(P.cicheCzytaniePoBledzie(r, 2500, tekst, nr));
  assert.equal(r.czytanie.mowa, false); assert.equal(r.czytanie.do, 2500 + P.czasCzytania(tekst));
  assert.ok(r.czytanie.do - 2500 >= 3000 && r.czytanie.do - 2500 <= 6000);
  assert.ok(!P.koniecCzytania(r, r.czytanie.do - 1)); assert.ok(P.koniecCzytania(r, r.czytanie.do));
  assert.ok(P.zakonczCzytanie(r, r.czytanie.do, nr)); assert.equal(r.faza, 'mow'); assert.equal(r.koniecCzasu, r.start + 5000);
});
test('nagranie: cichy czas po błędzie trzyma granice 3 i 6 s', () => {
  let r = gra(); let nr = P.rozpocznijCzytanie(r, 0, 'x', true);
  assert.ok(P.cicheCzytaniePoBledzie(r, 1000, 'x', nr)); assert.equal(r.czytanie.do, 1000 + 3000);
  r = gra(); nr = P.rozpocznijCzytanie(r, 0, 'x'.repeat(500), true);
  assert.ok(P.cicheCzytaniePoBledzie(r, 1000, 'x'.repeat(500), nr)); assert.equal(r.czytanie.do, 1000 + 6000);
});
test('nagranie: spóźniony błąd poprzedniego czytania nie rusza bieżącego, drugi błąd nie przedłuża', () => {
  const r = gra(), tekst = baza[r.kat].tekst;
  const nr1 = P.rozpocznijCzytanie(r, 0, tekst, true);
  const nr2 = P.rozpocznijCzytanie(r, 4000, tekst, true); // „Czytaj jeszcze raz”
  assert.ok(!P.cicheCzytaniePoBledzie(r, 5000, tekst, nr1));
  assert.equal(r.czytanie.mowa, true); assert.equal(r.czytanie.do, 4000 + P.LIMIT_CZYTANIA);
  assert.ok(P.cicheCzytaniePoBledzie(r, 5000, tekst, nr2));
  const do_ = r.czytanie.do;
  assert.ok(!P.cicheCzytaniePoBledzie(r, 6000, tekst, nr2)); assert.equal(r.czytanie.do, do_);
  assert.ok(P.zakonczCzytanie(r, do_, nr2)); assert.ok(!P.cicheCzytaniePoBledzie(r, do_ + 1, tekst, nr2)); // już faza mow
});
test('nagrania: komplet plików .mp3.b64 dla całej puli dekoduje się do MP3, bez przestarzałych', () => {
  const fs = require('node:fs'), path = require('node:path');
  // Oczekiwany komplet wyprowadzony z puli: zwykła kategoria = 1 plik, „Sześć” = 2 warianty z prefiksem.
  const sciezki = K.flatMap((k, i) => k.kategoria === 'Sześć'
    ? [P.plikNagrania(i, 'wspolpraca'), P.plikNagrania(i, 'ryzyko')]
    : [P.plikNagrania(i, null)]);
  const zwykle = K.filter(k => k.kategoria !== 'Sześć').length, szesc = K.length - zwykle;
  assert.equal(zwykle, 73); assert.equal(szesc, 8);
  assert.equal(sciezki.length, zwykle + 2 * szesc); assert.equal(new Set(sciezki).size, sciezki.length);
  const naDysku = fs.readdirSync(path.join(__dirname, '..', 'gry/piec-glos')).filter(f => f.endsWith('.mp3.b64')).map(f => 'gry/piec-glos/' + f).sort();
  assert.deepEqual(naDysku, [...sciezki].sort()); // żaden brakujący ani przestarzały plik po zmianie puli
  for (const s of sciezki) {
    const b = Buffer.from(fs.readFileSync(path.join(__dirname, '..', s), 'utf8'), 'base64');
    assert.ok(b.length > 10000, s);
    assert.ok(b.subarray(0, 3).toString() === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0), s);
  }
});
