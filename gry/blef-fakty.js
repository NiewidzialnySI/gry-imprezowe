// Fakty do gry Blef pochodzą z dane/baza-pytan.js (BAZA.blef): [zdanie z luką ____, poprawna odpowiedź, aliasy, wyjaśnienie, trudność].
if (typeof require !== 'undefined' && typeof BAZA === 'undefined') globalThis.BAZA = require('../dane/baza-pytan.js');
const BLEF_FAKTY = BAZA.blef.map(f => [f.factWithBlank.replace(/_{3,}/, '____'), f.correctAnswer, f.aliases || [], f.explanation || '', f.difficulty]);
if (typeof module !== 'undefined') module.exports = BLEF_FAKTY;
