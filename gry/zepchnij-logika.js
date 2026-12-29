// Zasady gry „Zepchnij” bez sieci i ekranu (testy: tests/zepchnij.test.js).
// Symulację prowadzi host: czas zawsze wchodzi argumentem teraz (ms), losowość argumentem los,
// więc przy podanym los cała gra jest deterministyczna. Jednostki: arena ma promień 100, stworek 7,
// prędkości w jednostkach na sekundę.
const ZEPCHNIJ = (() => {
  const ARENA_R = 100, MIN_R = 34, GRACZ_R = 7, CEL = 2, LADOWANIE = 3500, SZARZA_MS = 450, START_MS = 3000;
  // Fizyka: drążek na maksa daje prędkość graniczną PRZYSPIESZENIE/TARCIE = 80 j/s,
  // po puszczeniu stworek staje w ok. 0,75 s (prędkość spada do ~5%). Impuls szarży 135 j/s
  // sam z siebie niesie na 135/4 ≈ 34 j, więc ze środka (i z promienia startowego 60) nie wyrzuca
  // szarżującego z areny. Trafiony szarżą dostaje impuls sprężysty plus ODEPCHNIECIE, razem
  // ok. 240 j/s, co przy krawędzi kończy się wypadnięciem nawet przy kontrze drążkiem.
  const PRZYSPIESZENIE = 320, TARCIE = 4, MAX_PREDKOSC = 210, IMPULS_SZARZY = 135, ODEPCHNIECIE = 120, SPREZYSTOSC = 0.85;
  const START_R = 60; // promień rozstawienia na początku rundy
  // Etapy kurczenia areny: [początek ms, koniec ms, promień przed, promień po].
  const ETAPY = [[10000, 13000, 100, 82], [20000, 23000, 82, 64], [28000, 31000, 64, 48], [36000, 39000, 48, MIN_R]];
  const ogranicz = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function rozstaw(r, teraz, los = Math.random) {
    const obrot = los() * Math.PI * 2;
    r.postacie = {};
    r.gracze.forEach((id, i) => {
      const kat = obrot + (i / Math.max(1, r.gracze.length)) * Math.PI * 2;
      const x = Math.cos(kat) * START_R, y = Math.sin(kat) * START_R;
      r.postacie[id] = {
        x, y, vx: 0, vy: 0, zyje: true,
        wej: { x: 0, y: 0, czas: 0 },
        kier: { x: -Math.cos(kat), y: -Math.sin(kat) }, // początkowo ku środkowi
        szarzaDo: 0, gotowaOd: 0, wypadl: null,
      };
    });
    r.czas = 0; r.faza = 'start'; r.doStartu = teraz + START_MS;
    r.zwyciezca = null; r.remis = false; r.zdarzenia = [];
    return r;
  }

  function nowa(ids, teraz, los = Math.random, cel = CEL) {
    const gracze = ids.slice(0, 8);
    const r = {
      gracze, kol: 0, faza: 'start',
      wygrane: {}, pkt: {}, historia: [], cel: cel === 3 ? 3 : 2,
      zwyciezca: null, remis: false, czas: 0, doStartu: teraz + START_MS, wynikOd: 0,
      postacie: {}, zdarzenia: [],
    };
    for (const id of gracze) { r.wygrane[id] = 0; r.pkt[id] = 0; }
    return rozstaw(r, teraz, los);
  }

  // Zapisuje wektor drążka (przycięty do długości 1). Działa też przed startem, żeby dało się celować.
  function wejscie(r, id, x, y, teraz) {
    const p = r.postacie[id];
    if (!p || !p.zyje || !isFinite(x) || !isFinite(y)) return false;
    const dl = Math.hypot(x, y);
    if (dl > 1) { x /= dl; y /= dl; }
    p.wej = { x, y, czas: teraz };
    if (dl > 0.2) { const d = Math.hypot(x, y); p.kier = { x: x / d, y: y / d }; }
    return true;
  }

  function szarza(r, id, teraz) {
    const p = r.postacie[id];
    if (r.faza !== 'gra' || !p || !p.zyje || teraz < p.gotowaOd) return false;
    const dlWej = Math.hypot(p.wej.x, p.wej.y);
    const k = dlWej > 0.2 ? { x: p.wej.x / dlWej, y: p.wej.y / dlWej } : p.kier;
    p.vx += k.x * IMPULS_SZARZY; p.vy += k.y * IMPULS_SZARZY;
    p.kier = { x: k.x, y: k.y };
    p.szarzaDo = teraz + SZARZA_MS;
    p.gotowaOd = teraz + LADOWANIE;
    r.zdarzenia.push({ typ: 'szarza', id });
    return true;
  }

  function promienAreny(czasMs) {
    let promien = ARENA_R;
    for (const [od, do_, przed, po] of ETAPY) {
      if (czasMs < od) return przed;
      if (czasMs < do_) return przed + (po - przed) * ((czasMs - od) / (do_ - od));
      promien = po;
    }
    return promien;
  }

  // Prawda, gdy najbliższe kurczenie zacznie się za co najwyżej 2,5 s (i jeszcze się nie zaczęło).
  function ostrzezenie(czasMs) {
    return ETAPY.some(([od]) => od - czasMs > 0 && od - czasMs <= 2500);
  }

  function zderzenia(r, teraz) {
    const zywi = r.gracze.filter(id => r.postacie[id].zyje);
    for (let i = 0; i < zywi.length; i++) for (let j = i + 1; j < zywi.length; j++) {
      const a = r.postacie[zywi[i]], b = r.postacie[zywi[j]];
      let nx = b.x - a.x, ny = b.y - a.y;
      const odl = Math.hypot(nx, ny), min = GRACZ_R * 2;
      if (odl >= min) continue;
      if (odl < 0.0001) { nx = 1; ny = 0; } else { nx /= odl; ny /= odl; }
      // Rozdzielenie nakładania po połowie.
      const przesun = (min - odl) / 2;
      a.x -= nx * przesun; a.y -= ny * przesun;
      b.x += nx * przesun; b.y += ny * przesun;
      // Impuls sprężysty wzdłuż normalnej, tylko gdy stworki się zbliżają.
      const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (vn >= 0) continue;
      const impuls = (-(1 + SPREZYSTOSC) * vn) / 2;
      a.vx -= impuls * nx; a.vy -= impuls * ny;
      b.vx += impuls * nx; b.vy += impuls * ny;
      // Szarżujący dokłada mocne odepchnięcie i sam lekko zwalnia.
      const aSzarzuje = teraz < a.szarzaDo, bSzarzuje = teraz < b.szarzaDo;
      if (aSzarzuje && !bSzarzuje) { b.vx += nx * ODEPCHNIECIE; b.vy += ny * ODEPCHNIECIE; a.vx *= 0.8; a.vy *= 0.8; }
      else if (bSzarzuje && !aSzarzuje) { a.vx -= nx * ODEPCHNIECIE; a.vy -= ny * ODEPCHNIECIE; b.vx *= 0.8; b.vy *= 0.8; }
    }
  }

  // Jeden krok symulacji. Zwraca true, gdy w tym kroku przybyło zdarzeń.
  function krok(r, teraz, dtMs) {
    const zdarzenPrzed = r.zdarzenia.length;
    if (r.faza === 'start') {
      if (teraz >= r.doStartu) { r.faza = 'gra'; r.czas = 0; r.zdarzenia.push({ typ: 'start' }); }
      return r.zdarzenia.length > zdarzenPrzed;
    }
    if (r.faza !== 'gra') return false;
    const dt = ogranicz(dtMs, 0, 50) / 1000;
    r.czas += dt * 1000 * (r.gracze.length >= 6 ? 1.5 : 1);
    for (const id of r.gracze) {
      const p = r.postacie[id];
      if (!p.zyje) continue;
      // Cisza z telefonu dłuższa niż 600 ms znaczy puszczony drążek.
      const wej = teraz - p.wej.czas > 600 ? { x: 0, y: 0 } : p.wej;
      p.vx += wej.x * PRZYSPIESZENIE * dt;
      p.vy += wej.y * PRZYSPIESZENIE * dt;
      const tlumienie = Math.exp(-TARCIE * dt);
      p.vx *= tlumienie; p.vy *= tlumienie;
      const predkosc = Math.hypot(p.vx, p.vy);
      if (predkosc > MAX_PREDKOSC) { p.vx *= MAX_PREDKOSC / predkosc; p.vy *= MAX_PREDKOSC / predkosc; }
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
    zderzenia(r, teraz);
    // Wypadnięcie: środek stworka wyraźnie poza areną. Najpierw zbieramy wszystkich,
    // żeby jednoczesne wypadnięcie ostatnich dwóch było remisem, a nie wygraną szybszego w pętli.
    const granica = promienAreny(r.czas) + 2;
    const wypadli = r.gracze.filter(id => {
      const p = r.postacie[id];
      return p.zyje && Math.hypot(p.x, p.y) > granica;
    });
    for (const id of wypadli) {
      const p = r.postacie[id];
      p.zyje = false; p.wypadl = r.czas;
      r.zdarzenia.push({ typ: 'wypadl', id });
    }
    if (wypadli.length) {
      for (const id of r.gracze) if (r.postacie[id].zyje) r.pkt[id] += wypadli.length;
    }
    const zywi = r.gracze.filter(id => r.postacie[id].zyje);
    if (zywi.length <= 1) {
      if (zywi.length === 1) {
        r.zwyciezca = zywi[0]; r.remis = false;
        r.wygrane[r.zwyciezca]++; r.pkt[r.zwyciezca] += 3;
      } else { r.zwyciezca = null; r.remis = true; }
      r.faza = 'wynik'; r.wynikOd = teraz;
      r.historia.push({ zwyciezca: r.zwyciezca, remis: r.remis });
      r.zdarzenia.push({ typ: 'wynik', zwyciezca: r.zwyciezca, remis: r.remis });
    }
    return r.zdarzenia.length > zdarzenPrzed;
  }

  function nastepna(r, teraz, los = Math.random) {
    if (r.faza !== 'wynik') return null;
    if (r.gracze.some(id => r.wygrane[id] >= (r.cel || CEL))) { r.faza = 'koniec'; return 'koniec'; }
    r.kol++;
    rozstaw(r, teraz, los);
    return 'gra';
  }

  function ladunek(r, id, teraz) {
    const p = r.postacie[id];
    if (!p) return 0;
    if (teraz >= p.gotowaOd) return 1;
    return ogranicz(1 - (p.gotowaOd - teraz) / LADOWANIE, 0, 1);
  }

  function ranking(r) {
    return r.gracze.slice().sort((a, b) =>
      r.wygrane[b] - r.wygrane[a] || r.pkt[b] - r.pkt[a] || r.gracze.indexOf(a) - r.gracze.indexOf(b));
  }

  // Sterowanie bota: wraca ku środkowi (tym mocniej, im bliżej krawędzi), omija sąsiadów,
  // a gdy ma naładowaną szarżę i przeciwnik jest blisko, a bot bliżej środka niż on — szarżuje na niego.
  function botRuch(r, id, teraz) {
    const p = r.postacie[id];
    if (!p || !p.zyje) return { x: 0, y: 0, szarza: false };
    const promien = promienAreny(r.czas);
    const odlSrodka = Math.hypot(p.x, p.y);
    const doSrodka = odlSrodka > 0.001 ? { x: -p.x / odlSrodka, y: -p.y / odlSrodka } : { x: 0, y: 0 };
    // Najbliższy żywy przeciwnik.
    let cel = null, celOdl = Infinity, celSrodek = Infinity;
    for (const inny of r.gracze) {
      if (inny === id) continue;
      const q = r.postacie[inny];
      if (!q.zyje) continue;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < celOdl) { celOdl = d; cel = q; celSrodek = Math.hypot(q.x, q.y); }
    }
    const przyKrawedzi = odlSrodka > promien - 16;
    const chceSzarzowac = r.faza === 'gra' && !przyKrawedzi && cel && celOdl < 36 &&
      odlSrodka < celSrodek && odlSrodka < promien * 0.72 && teraz >= p.gotowaOd;
    // W trakcie własnej szarży bot nie hamuje regulatorem, tylko leci na pędzie (chyba że jest przy krawędzi).
    if (teraz < p.szarzaDo && !przyKrawedzi) return { x: 0, y: 0, szarza: false };
    let celVx, celVy;
    if (chceSzarzowac) {
      // Ustaw się w stronę przeciwnika (z lekkim wyprzedzeniem jego ruchu) i szarżuj.
      const celX = cel.x + cel.vx * 0.18 - p.x, celY = cel.y + cel.vy * 0.18 - p.y;
      const celDl = Math.hypot(celX, celY) || 1;
      celVx = (celX / celDl) * 80;
      celVy = (celY / celDl) * 80;
    } else {
      // Prędkość docelowa ku środkowi rośnie wraz z bliskością krawędzi; w środku bot prawie stoi,
      // z lekkim dryfem stycznym (kierunek zależy od miejsca na liście), żeby nie było martwego punktu.
      const sila = ogranicz((odlSrodka - promien * 0.22) / (promien * 0.78), 0, 1);
      const znak = r.gracze.indexOf(id) % 2 === 0 ? 1 : -1;
      const styczna = odlSrodka > 0.001 ? { x: (-p.y / odlSrodka) * znak, y: (p.x / odlSrodka) * znak } : { x: 0, y: 0 };
      celVx = doSrodka.x * 80 * sila + styczna.x * 14 * (1 - sila);
      celVy = doSrodka.y * 80 * sila + styczna.y * 14 * (1 - sila);
      // Unikanie bezpośredniego sąsiada, o ile nie pcha to bota za krawędź.
      if (cel && celOdl > 0.001 && celOdl < 21 && !przyKrawedzi) {
        const od = ((21 - celOdl) / 21) * 55;
        celVx += ((p.x - cel.x) / celOdl) * od;
        celVy += ((p.y - cel.y) / celOdl) * od;
      }
    }
    // Drążek jako regulator prędkości: różnica między prędkością docelową a obecną, przycięta do 1.
    let x = (celVx - p.vx) / 80, y = (celVy - p.vy) / 80;
    const dl = Math.hypot(x, y);
    if (dl > 1) { x /= dl; y /= dl; }
    // Po mocnym trafieniu bot jest oszołomiony i kontruje słabo, dopóki nie zwolni;
    // inaczej perfekcyjna kontra ratowałaby go zawsze i rundy botów nigdy by się nie kończyły.
    if (Math.hypot(p.vx, p.vy) > 120) { x *= 0.3; y *= 0.3; }
    return { x, y, szarza: !!chceSzarzowac };
  }

  return { ARENA_R, MIN_R, GRACZ_R, CEL, LADOWANIE, SZARZA_MS, START_MS, nowa, rozstaw, wejscie, szarza, promienAreny, ostrzezenie, krok, nastepna, ladunek, ranking, botRuch };
})();
if (typeof module !== 'undefined') module.exports = ZEPCHNIJ;
