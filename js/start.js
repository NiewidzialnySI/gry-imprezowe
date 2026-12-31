let instalacja = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instalacja = e; document.querySelectorAll('.instaluj').forEach(b => b.hidden = false); });
const przyciskInstaluj = () => el('button', { class: 'link instaluj', hidden: !instalacja, onclick: async e => { const p = instalacja; if (!p) return; instalacja = null; e.target.hidden = true; p.prompt(); } }, 'Zainstaluj jako aplikację');
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
addEventListener('hashchange', () => location.reload());
function wyborRoli() {
  document.body.className = 'telefon';
  const ost = pamiec.get('gry-pokoj');
  document.getElementById('app').replaceChildren(el('section', {}, el('h1', {}, 'Gry imprezowe'), el('p', {}, 'Otwórz tę stronę na laptopie lub telewizorze i zeskanuj kod aparatem w telefonie.'),
    ost && el('button', { class: 'duzy', onclick: () => { location.hash = 'p=' + ost; } }, 'Wróć do ostatniej gry'),
    el('button', { class: ost ? 'duzy drugi' : 'duzy', onclick: () => ekran() }, 'Użyj tego urządzenia jako ekranu'), przyciskInstaluj()));
}
// Moduły gier ładujemy po kolei stąd, a nie z index.html, żeby telefon z kodem QR (#p=…)
// nie pobierał plików z odpowiedziami (oznaczone dane: true) — telefon dostaje tylko widoki od ekranu.
// Pliki i tak są publiczne na hostingu, to tylko podnosi poprzeczkę. Nowa gra = wpis na tej liście.
const PLIKI = [
  ['gry/impostor-hasla.js', true], ['gry/impostor-logika.js'], ['gry/impostor.js'],
  ['gry/glucho-hasla.js', true], ['gry/glucho-logika.js'], ['gry/glucho.js'],
  ['gry/pixel-obrazy.js', true], ['gry/pixel-logika.js'], ['gry/pixel.js'],
  ['dane/baza-pytan.js', true],
  ['gry/pytania.js', true], ['gry/quiz-logika.js'], ['gry/quiz.js'],
  ['gry/piec-kategorie.js', true], ['gry/piec-logika.js'], ['gry/piec.js'],
  ['gry/teleturniej-logika.js'], ['gry/teleturniej.js'],
  ['gry/para-pytania.js', true], ['gry/para-logika.js'], ['gry/para.js'],
  ['gry/podloga-logika.js'], ['gry/podloga.js'],
  ['gry/weze-logika.js'], ['gry/weze.js'],
  ['gry/zepchnij-logika.js'], ['gry/zepchnij.js'],
  ['gry/kolory-logika.js'], ['gry/kolory-model.js'], ['gry/kolory.js'],
  ['gry/bijatyka-logika.js'], ['gry/bijatyka.js'],
  ['gry/panstwa-logika.js'], ['gry/panstwa.js'],
  ['gry/wyscig-logika.js'], ['gry/wyscig-grafika.js'], ['gry/wyscig.js'],
  ['gry/gokarty-logika.js'], ['gry/gokarty.js'],
  ['js/tablica.js'], ['js/zegar.js'], ['js/odliczanie.js'], ['js/ekran.js'], ['js/telefon.js'],
];
const czyTelefon = /^#p=/.test(location.hash);
if (czyTelefon) {
  // Puste zastępstwa stałych z plików danych: moduły gier odwołują się do nich przy ładowaniu
  // (np. piec.js bierze PIEC_KATEGORIE), ale na telefonie ich nie używają — widoki przychodzą od ekranu.
  Object.assign(globalThis, { HASLA: {}, HASLA_GLUCHO: [], PIXEL_OBRAZY: [], BAZA: {}, PYTANIA: [], PACZKI: [], PIEC_KATEGORIE: [], PARA_PYTANIA: [] });
}
const wczytaj = src => new Promise(gotowe => {
  const s = document.createElement('script');
  s.src = src; s.onload = gotowe; s.onerror = gotowe; // błąd jednego pliku nie blokuje reszty, jak przy zwykłych <script>
  document.body.append(s);
});
(async () => {
  for (const [src, dane] of PLIKI) if (!czyTelefon || !dane) await wczytaj(src);
  if (typeof ekran !== 'function' || typeof telefon !== 'function')
    return document.getElementById('app').replaceChildren(el('section', {}, el('h1', {}, 'Nie udało się wczytać gry'), el('p', {}, 'Sprawdź połączenie i odśwież stronę.')));
  if (czyTelefon) telefon();
  else if (matchMedia('(pointer:coarse) and (max-width:760px)').matches) wyborRoli();
  else ekran();
})();
