const test = require('node:test'), assert = require('node:assert'), T = require('../js/tekst.js');
test('normalizacja', () => { assert.equal(T.czysty('  Łuczniczka!!  '), 'luczniczka'); assert.equal(T.czysty('Żółć,  GĘŚLĄ'), 'zolc gesla'); });
test('tolerancja literówek: 4 litery brak, od 5 jedna, od 9 dwie', () => { assert.equal([4, 5, 8, 9, 14].map(T.tolerancja).join(), '0,1,1,2,2'); });
test('ocena odpowiedzi', () => {
  assert.equal(T.ocen('luczniczka', ['Łuczniczka']), 'ok'); assert.equal(T.ocen(' CHOINKA ', ['choinka']), 'ok');
  assert.equal(T.ocen('choinca', ['choinka']), 'ok');            // 1 literówka w 7 literach
  assert.equal(T.ocen('kot!', ['kot']), 'ok'); assert.equal(T.ocen('kit', ['kot']), 'zle'); // 3 litery: bez tolerancji
  assert.equal(T.ocen('pies', ['pies', 'piesek']), 'ok'); assert.equal(T.ocen('pias', ['pies']), 'blisko');
  assert.equal(T.ocen('fajerwreki', ['fajerwerki']), 'ok'); assert.equal(T.ocen('fajerwrkei', ['fajerwerki']), 'ok'); // 2 w 10 literach
  assert.equal(T.ocen('szampan', ['szampan', 'butelka szampana']), 'ok'); assert.equal(T.ocen('szampa', ['szampan']), 'ok');
  assert.equal(T.ocen('drzewko', ['choinka', 'drzewko']), 'ok'); assert.equal(T.ocen('zielone drzewo', ['choinka']), 'zle');
  assert.equal(T.ocen('choinki', ['choinka']), 'ok'); assert.equal(T.ocen('chojnka', ['choinka']), 'ok'); assert.equal(T.ocen('chinka', ['choinka']), 'ok'); assert.equal(T.ocen('', ['kot']), 'zle');
});
test('blisko', () => { assert.equal(T.ocen('choinka bozonarodzeniowa', ['choinka']), 'blisko'); assert.equal(T.ocen('butelka', ['butelka szampana']), 'blisko'); });
