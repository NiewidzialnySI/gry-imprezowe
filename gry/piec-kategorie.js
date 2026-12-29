// Kategorie do gry „5 sekund”: 80 z dane/baza-pytan.js (BAZA.piecSekund) plus 8 własnych kart „Sześć” (6 odpowiedzi).
// Pola: tekst, kategoria, trudność (1–3), absurd (1–5 w bazie, 1–3 w kartach „Sześć”).
if (typeof require !== 'undefined' && typeof BAZA === 'undefined') globalThis.BAZA = require('../dane/baza-pytan.js');
const PIEC_KATEGORIE = [];
(() => {
  const TR = { 'łatwe': 1, 'średnie': 2, 'trudne': 3 };
  BAZA.piecSekund.forEach(x => PIEC_KATEGORIE.push({ tekst: x.prompt, kategoria: x.category, trudnosc: TR[x.difficulty] || 2, absurd: x.absurdLevel, id: x.id }));
  const K = (kategoria, tekst, trudnosc, absurd) => PIEC_KATEGORIE.push({ tekst, kategoria, trudnosc, absurd });
  // Karty z szóstką odpowiedzi
  [['Wymień 6 rzeczy kojarzących się z zimą', 1, 1], ['Wymień 6 imion, które mają w sobie literę „Ż”', 3, 2], ['Wymień 6 rzeczy, które się je na zimno', 1, 1], ['Wymień 6 miast w Polsce', 1, 1], ['Wymień 6 rzeczy, które mają okno', 2, 2], ['Wymień 6 rzeczy w kolorze czerwonym', 1, 1], ['Wymień 6 rzeczy, które stoją w kuchni', 1, 1], ['Wymień 6 zawodów, w których pracuje się w nocy', 2, 1]].forEach(([t, a, b]) => K('Sześć', t, a, b));
})();
if (typeof module !== 'undefined') module.exports = PIEC_KATEGORIE;
