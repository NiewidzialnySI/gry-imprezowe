// Zamienia dane/baza-pytan.json na dane/baza-pytan.js (zmienna BAZA), żeby strona ładowała bazę zwykłym <script> bez fetch i bez wyścigów.
// Uruchom po zmianie JSON-a: node dane/zbuduj.js
const fs = require('fs'), d = __dirname;
const baza = JSON.parse(fs.readFileSync(d + '/baza-pytan.json', 'utf8'));
fs.writeFileSync(d + '/baza-pytan.js', '// Wygenerowane z baza-pytan.json (node dane/zbuduj.js). Nie edytuj ręcznie.\nconst BAZA = ' + JSON.stringify(baza) + ';\nif (typeof module !== \'undefined\') module.exports = BAZA;\n');
console.log('OK', Object.keys(baza).join(', '));
