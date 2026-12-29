// Wspólne narzędzia i logowanie graczy, bez sieci i ekranu.
const MIN = 3;
const los = n => { const m = Math.floor(2**32 / n) * n, a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= m); return a[0] % n; };
const tasuj = t => { t = [...t]; for (let i = t.length - 1; i > 0; i--) { const j = los(i + 1); [t[i], t[j]] = [t[j], t[i]]; } return t; };
const norm = s => String(s).trim().toLocaleLowerCase('pl').replace(/\s+/g, ' ');

const GRY = {};
const KOLORY = ['#ff5b45', '#3f8cff', '#19b36b', '#ff9ccf', '#fffdf5', '#9b6bff', '#ff9a1f', '#7fe0ea', '#b9e34b', '#d98a5b'];
const wolnyKolor = gra => { const z = Object.values(gra.gracze).map(g => g.kolor); return KOLORY.map((_, i) => i).sort((a, b) => z.filter(x => x === a).length - z.filter(x => x === b).length || a - b)[0]; };
// Widok z dużego ekranu przyjmujemy tylko z rosnącą wersją i bez wielkiego skoku:
// podrobiony widok z wersją z kosmosu zamroziłby telefon, bo prawdziwe widoki miałyby niższą wersję.
// Pierwszy widok (obecna = null) może mieć dużą wersję po długim wieczorze, więc tu tylko sanity-cap.
const czyPrzyjacWer = (obecna, nowa) => Number.isInteger(nowa) && nowa >= 0 &&
  (obecna == null ? nowa <= 1000000 : nowa > obecna && nowa - obecna <= 1000);
// Logowanie nazwą. Ten sam telefon (ten sam dev, też po „pa”) wraca od razu.
// Inny telefon z tą samą nazwą: gdy poprzedni żyje — zajęte, gdy milczy — przejęcie
// dopiero po zgodzie hosta na dużym ekranie (zatwierdzone), nie automatycznie po ciszy.
// postac: już zwalidowana przez hosta (walidujPostac) albo undefined — wtedy domyślna z numeru koloru.
function zaloguj(gra, dev, imie, zywy, zatwierdzone, postac) {
  const jest = Object.entries(gra.gracze).find(([, g]) => norm(g.imie) === norm(imie));
  const popDev = jest && (jest[1].popDev ?? jest[1].dev);
  if (jest && popDev && popDev !== dev && !zatwierdzone)
    return zywy(jest[1].dev) ? { zajete: true } : { przejecie: true, id: jest[0] };
  if (jest && jest[1].dev === dev) return { id: jest[0] };
  // Urządzenie przypisane do innego gracza nie przełącza się na inną nazwę, dopóki tamten ślad żyje.
  // Prawdziwa zmiana nazwy najpierw wysyła „pa” (odpina dev), a zgubione „pa” odblokowuje się po ciszy.
  const inny = Object.values(gra.gracze).find(g => g.dev === dev && (!jest || g !== jest[1]));
  if (inny && zywy(dev)) return { zajete: true };
  if (!jest && Object.keys(gra.gracze).length >= 20) return { pelno: true };
  for (const g of Object.values(gra.gracze)) if (g.dev === dev) g.dev = null;
  const id = jest ? jest[0] : 'g' + ++gra.licznik;
  if (jest) { jest[1].dev = dev; jest[1].popDev = dev; }
  else { const kolor = wolnyKolor(gra); gra.gracze[id] = { imie, wyg: 0, dev, popDev: dev, kolor, postac: postac || (typeof domyslnaPostac === 'function' ? domyslnaPostac(kolor) : undefined) }; }
  return { id, zmiana: true };
}
if (typeof module !== 'undefined') module.exports = { MIN, norm, GRY, KOLORY, czyPrzyjacWer, zaloguj };
