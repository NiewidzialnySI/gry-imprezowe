// Wspólne narzędzia i logowanie graczy, bez sieci i ekranu.
const MIN = 3;
const los = n => { const m = Math.floor(2**32 / n) * n, a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= m); return a[0] % n; };
const tasuj = t => { t = [...t]; for (let i = t.length - 1; i > 0; i--) { const j = los(i + 1); [t[i], t[j]] = [t[j], t[i]]; } return t; };
const norm = s => String(s).trim().toLocaleLowerCase('pl').replace(/\s+/g, ' ');

const GRY = {};
const KOLORY = ['#ff5b45', '#3f8cff', '#19b36b', '#ff9ccf', '#fffdf5', '#9b6bff', '#ff9a1f', '#7fe0ea', '#b9e34b', '#d98a5b'];
const wolnyKolor = gra => { const z = Object.values(gra.gracze).map(g => g.kolor); return KOLORY.map((_, i) => i).sort((a, b) => z.filter(x => x === a).length - z.filter(x => x === b).length || a - b)[0]; };
// Logowanie nazwą. Ta sama nazwa z innego telefonu przejmuje gracza, gdy poprzedni telefon zamilkł.
function zaloguj(gra, dev, imie, zywy) {
  const jest = Object.entries(gra.gracze).find(([, g]) => norm(g.imie) === norm(imie));
  if (jest && jest[1].dev !== dev && jest[1].dev && zywy(jest[1].dev)) return { zajete: true };
  if (jest && jest[1].dev === dev) return { id: jest[0] };
  if (!jest && Object.keys(gra.gracze).length >= 20) return { pelno: true };
  for (const g of Object.values(gra.gracze)) if (g.dev === dev) g.dev = null;
  const id = jest ? jest[0] : 'g' + ++gra.licznik;
  if (jest) jest[1].dev = dev; else gra.gracze[id] = { imie, wyg: 0, dev, kolor: wolnyKolor(gra) };
  return { id, zmiana: true };
}
