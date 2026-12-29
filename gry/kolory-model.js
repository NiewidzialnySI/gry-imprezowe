// Kolory 3D: czyste mapowanie postaci z kreatora (js/stworki.js) na parametry modelu 3D.
// Bez Three.js i WebGL — testy w tests/kolory.test.js. Rendering jest w gry/kolory.js.
const KOLORY_MODEL = (() => {
  // Bryła ciała i proporcje dla każdego kształtu z kreatora.
  const KSZTALTY = {
    kropla: { bryla: 'kula', sx: 0.34, sy: 0.46, sz: 0.34, czubek: true },
    klocek: { bryla: 'szescian', sx: 0.58, sy: 0.74, sz: 0.58 },
    trojkat: { bryla: 'stozek', sx: 0.46, sy: 0.92, sz: 0.46, boki: 4 },
    dzwon: { bryla: 'walec', sx: 0.38, sy: 0.8, sz: 0.38, gora: 0.6 },
    tarcza: { bryla: 'walec', sx: 0.42, sy: 0.8, sz: 0.42, gora: 1.15, boki: 6 },
    gwiazda: { bryla: 'gwiazda', sx: 0.46, sy: 0.9, sz: 0.46 },
  };
  // Oczy: liczba, promień i przesunięcie źrenic (zez patrzy do środka).
  const OCZY = {
    zwykle: { liczba: 2, promien: 0.085, zrenica: 0 },
    wielkie: { liczba: 2, promien: 0.125, zrenica: 0 },
    zez: { liczba: 2, promien: 0.085, zrenica: 0.045 },
    jedno: { liczba: 1, promien: 0.15, zrenica: 0 },
    usmiech: { liczba: 2, promien: 0.085, zrenica: 0, luki: true },
  };
  const DODATKI = ['brak', 'czapka', 'korona', 'kokarda', 'daszek', 'rogi', 'kwiatek'];
  // postac: { ksztalt, kolor, oczy, dodatek } z kreatora; hex: kolor z palety POSTAC.
  // Nieznane id wracają do bezpiecznych domyślnych, tak jak walidujPostac po stronie hosta.
  function modelPostaci(postac, hex) {
    const p = postac && typeof postac === 'object' ? postac : {};
    const ksztalt = KSZTALTY[p.ksztalt] ? p.ksztalt : 'kropla';
    const oczy = OCZY[p.oczy] ? p.oczy : 'zwykle';
    const dodatek = DODATKI.includes(p.dodatek) ? p.dodatek : 'brak';
    return {
      ksztalt, oczy, dodatek,
      kolor: /^#[0-9a-f]{6}$/i.test(hex || '') ? hex : '#ff5b45',
      cialo: { ...KSZTALTY[ksztalt] },
      oczyPar: { ...OCZY[oczy] },
      wysokosc: KSZTALTY[ksztalt].sy,
      podpis: [ksztalt, p.kolor || '', oczy, dodatek].join('|'),
    };
  }
  return { KSZTALTY, OCZY, DODATKI, modelPostaci };
})();
if (typeof module !== 'undefined') module.exports = KOLORY_MODEL;
