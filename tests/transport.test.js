// Transport WebRTC/MQTT: klasyfikacja akcji, sekwencje, deduplikacja, backoff, ping.
// Prawdziwego RTCPeerConnection tu nie ma (Node) — kanał jest mockowany, połączenie
// weryfikuje próba w przeglądarce. Fabryka ekranu działa bez WebRTC: ping idzie MQTT.
const test = require('node:test'), assert = require('node:assert');
const T = require('../js/transport.js');

test('klasyfikacja: sterowanie ciągłe kanałem szybkim, reszta pewnym', () => {
  for (const typ of ['ster', 'ruch']) assert.equal(T.kanalAkcji({ typ }), 'szybki', typ);
  for (const typ of ['glos', 'odp', 'pisz', 'slowo', 'strzal', 'szarza', 'pchnij', 'mroz', 'falstart', 'klik', 'start', 'cel', 'wybierz', 'zabierz', 'pole', 'wybor', 'zgaduj', 'haslo', 'etap', 'nastepna', 'fw', 'postac'])
    assert.equal(T.kanalAkcji({ typ }), 'pewny', typ);
  assert.equal(T.kanalAkcji(null), 'pewny');
  assert.equal(T.kanalAkcji({}), 'pewny');
});

test('sekwencje sterowania: spóźnione pakiety odrzucane, brak numeru przyjmowany', () => {
  assert.ok(T.czySwiezySeq(null, 1));
  assert.ok(T.czySwiezySeq(5, 6));
  assert.ok(!T.czySwiezySeq(5, 5));
  assert.ok(!T.czySwiezySeq(5, 3));
  assert.ok(T.czySwiezySeq(5, undefined));
});

test('deduplikacja akcji jednorazowych po _aid, z limitem pamięci', () => {
  const w = new T.WidzianeAkcje(3);
  assert.ok(w.czyNowa('a')); assert.ok(!w.czyNowa('a'));
  assert.ok(w.czyNowa(null)); assert.ok(w.czyNowa(undefined));
  w.czyNowa('b'); w.czyNowa('c'); w.czyNowa('d');
  assert.ok(w.czyNowa('a')); // najstarsza wypadła z limitu
});

test('backoff ponownego łączenia rośnie i ma sufit 30 s', () => {
  assert.equal(T.backoffMs(0), 1000);
  assert.equal(T.backoffMs(1), 2000);
  assert.equal(T.backoffMs(4), 16000);
  assert.equal(T.backoffMs(5), 30000);
  assert.equal(T.backoffMs(20), 30000);
});

test('ping: wygładzanie i mediana próbek', () => {
  assert.equal(T.wygladzPing(null, 40), 40);
  assert.equal(T.wygladzPing(40, 10), 31);
  assert.equal(T.mediana([]), null);
  assert.equal(T.mediana([30, 10, 20]), 20);
  assert.equal(T.mediana([10, 20, 30, 40]), 25);
});

test('etykieta drogi przy graczu', () => {
  assert.equal(T.etykietaDrogi('bezposrednio', 12.4), '12 ms · bezpośrednio');
  assert.equal(T.etykietaDrogi('broker', 87.6), '88 ms · przez broker');
  assert.equal(T.etykietaDrogi('laczy', null), 'łączę bezpośrednio…');
  assert.equal(T.etykietaDrogi('broker', null), '… · przez broker');
});

const ekranMock = () => {
  const wyslane = [], akcje = [];
  const tr = T.ekran({ sygnal: () => {}, wyslijMqtt: (dev, m) => wyslane.push([dev, m]),
    naAkcje: (dev, m) => akcje.push([dev, m]), naZywy: () => {}, naStan: () => {} });
  return { tr, wyslane, akcje };
};

test('ekran bez WebRTC: droga przez broker, ping MQTT i statystyki', () => {
  const { tr, wyslane } = ekranMock();
  assert.equal(tr.stan('telefon12345').droga, 'broker');
  tr.pingSeria('telefon12345', 3);
  assert.equal(wyslane.length, 1); // seria jest rozłożona w czasie, pierwsza od razu
  assert.equal(wyslane[0][1].typ, 'ping');
  tr.pongMqtt({ dev: 'telefon12345', t: Date.now() - 50 });
  const st = tr.statystyki()['telefon12345'];
  assert.equal(st.probki.broker.n, 1);
  assert.ok(st.probki.broker.mediana >= 50);
  assert.match(tr.etykieta('telefon12345'), /ms · przez broker/);
  tr.stop();
});

test('ekran: przyjmij deduplikuje jednorazowe i odrzuca spóźnione sterowanie', () => {
  const { tr } = ekranMock();
  assert.ok(tr.przyjmij('telefon12345', { typ: 'glos', _aid: 'x1' }));
  assert.ok(!tr.przyjmij('telefon12345', { typ: 'glos', _aid: 'x1' })); // ta sama akcja drugą drogą
  assert.ok(tr.przyjmij('telefon12345', { typ: 'glos', _aid: 'x2' }));
  assert.ok(tr.przyjmij('telefon12345', { typ: 'ster', _seq: 7 }));
  assert.ok(!tr.przyjmij('telefon12345', { typ: 'ster', _seq: 6 }));
  assert.ok(!tr.przyjmij('telefon12345', { typ: 'ruch', _seq: 7 }));
  assert.ok(tr.przyjmij('telefon12345', { typ: 'ruch', _seq: 8 }));
  // Sekwencje są osobne dla każdego telefonu.
  assert.ok(tr.przyjmij('innytelefon1', { typ: 'ster', _seq: 1 }));
  tr.stop();
});

test('ekran: boty bez połączenia i bez pingu, widok bez kanału wraca do MQTT', () => {
  const { tr } = ekranMock();
  assert.equal(tr.stan('bot000000001'), null);
  assert.equal(tr.etykieta('bot000000001'), '');
  tr.polacz('bot000000001'); // nie wybucha, nic nie robi
  assert.equal(tr.wyslijWidok('telefon12345', { faza: 'menu' }), false);
  tr.stop();
});

test('telefon bez WebRTC: akcje nie idą kanałem, wznow prosi o ofertę z ograniczeniem częstości', () => {
  const sygnaly = [];
  const tel = T.telefon({ sygnal: m => sygnaly.push(m), naWidok: () => {} });
  assert.equal(tel.wyslijAkcje({ typ: 'glos' }), false);
  assert.equal(tel.wyslijAkcje({ typ: 'ster' }), false);
  assert.equal(tel.stan().droga, 'broker');
  tel.wznow(); tel.wznow();
  assert.deepEqual(sygnaly, [{ rtc: 'prosba' }]);
});
