// Papierowe stworki graczy i kreator postaci.
// Postać to stabilne identyfikatory opcji: { ksztalt, kolor, oczy, dodatek }.
// Telefon wysyła tylko id z list poniżej, host waliduje je przez walidujPostac —
// dowolny SVG, HTML ani kolor spoza palety nie przejdzie. Te same pola i paleta
// posłużą przyszłej grze Kolory 3D do zbudowania postaci w 3D.
const POSTAC = {
  ksztalty: [
    { id: 'kropla', nazwa: 'Kropla', y: 50, gora: 8, d: 'M50 8C80 8 92 34 90 64c-2 32-18 48-40 48S12 96 10 64C8 34 20 8 50 8Z' },
    { id: 'klocek', nazwa: 'Klocek', y: 48, gora: 20, d: 'M14 20h72v92H14Z' },
    { id: 'trojkat', nazwa: 'Trójkąt', y: 70, gora: 6, d: 'M50 6 96 112H4Z' },
    { id: 'dzwon', nazwa: 'Dzwon', y: 42, gora: 2, d: 'M28 112V36C28 0 72 0 72 36v76Z' },
    { id: 'tarcza', nazwa: 'Tarcza', y: 52, gora: 6, d: 'M50 6 94 38 80 112H20L6 38Z' },
    { id: 'gwiazda', nazwa: 'Gwiazda', y: 56, gora: 4, d: 'M50 4 66 34 98 42 76 68 82 112 50 96 18 112 24 68 2 42 34 34Z' }],
  // Paleta postaci: czarna kreska i ksywka odróżniają postać od kafli w Kolorach.
  kolory: [
    { id: 'czerwony', nazwa: 'Czerwony', hex: '#ff5b45' }, { id: 'niebieski', nazwa: 'Niebieski', hex: '#3f8cff' },
    { id: 'zielony', nazwa: 'Zielony', hex: '#19b36b' }, { id: 'rozowy', nazwa: 'Różowy', hex: '#ff9ccf' },
    { id: 'bialy', nazwa: 'Biały', hex: '#fffdf5' }, { id: 'fioletowy', nazwa: 'Fioletowy', hex: '#9b6bff' },
    { id: 'pomaranczowy', nazwa: 'Pomarańczowy', hex: '#ff9a1f' }, { id: 'blekitny', nazwa: 'Błękitny', hex: '#7fe0ea' },
    { id: 'limonkowy', nazwa: 'Limonkowy', hex: '#b9e34b' }, { id: 'brazowy', nazwa: 'Brązowy', hex: '#d98a5b' }],
  oczy: [
    { id: 'zwykle', nazwa: 'Zwykłe' }, { id: 'wielkie', nazwa: 'Wielkie' }, { id: 'zez', nazwa: 'Zez' },
    { id: 'jedno', nazwa: 'Jedno oko' }, { id: 'usmiech', nazwa: 'Uśmiechnięte' }],
  dodatki: [
    { id: 'brak', nazwa: 'Bez dodatku' }, { id: 'czapka', nazwa: 'Czapka imprezowa' }, { id: 'korona', nazwa: 'Korona' },
    { id: 'kokarda', nazwa: 'Kokarda' }, { id: 'daszek', nazwa: 'Czapka z daszkiem' }, { id: 'rogi', nazwa: 'Rogi' },
    { id: 'kwiatek', nazwa: 'Kwiatek' }],
};
const MINY = ['M38 74q12 12 24 0', 'M38 76h24', 'M40 72h20q-2 14-10 14t-10-14Z', 'M38 80q12-12 24 0', 'M44 76a6 6 0 1 0 12 0a6 6 0 1 0-12 0Z'];
const opcjaPostaci = (lista, id) => lista.find(o => o.id === id);
// Zróżnicowana postać domyślna z numeru gracza: boty i stary zapis bez postaci.
function domyslnaPostac(nr = 0) {
  const i = Math.abs(Math.trunc(nr) || 0);
  return { ksztalt: POSTAC.ksztalty[i % 6].id, kolor: POSTAC.kolory[i % 10].id,
    oczy: ['zwykle', 'wielkie', 'zez', 'zwykle', 'usmiech'][i % 5],
    dodatek: ['brak', 'czapka', 'brak', 'korona', 'kokarda', 'daszek', 'rogi', 'kwiatek'][i % 8] };
}
// Czyści postać z telefonu/zapisu: każde pole spoza listy wraca do domyślnej wartości.
function walidujPostac(p, domyslna = domyslnaPostac(0)) {
  const d = domyslna && typeof domyslna === 'object' ? domyslna : domyslnaPostac(0), z = p && typeof p === 'object' ? p : {};
  const pole = (lista, wartosc, zapas) => opcjaPostaci(lista, wartosc) ? wartosc : (opcjaPostaci(lista, zapas) ? zapas : lista[0].id);
  return { ksztalt: pole(POSTAC.ksztalty, z.ksztalt, d.ksztalt), kolor: pole(POSTAC.kolory, z.kolor, d.kolor),
    oczy: pole(POSTAC.oczy, z.oczy, d.oczy), dodatek: pole(POSTAC.dodatki, z.dodatek, d.dodatek) };
}
const kolorPostaci = p => opcjaPostaci(POSTAC.kolory, walidujPostac(p).kolor).hex;
// kto: numer (dekoracja/domyślna), postać {ksztalt,…} albo gracz {kolor, postac}.
function postacGracza(kto) {
  if (typeof kto === 'number') return domyslnaPostac(kto);
  if (kto && typeof kto === 'object') {
    if (kto.postac) return walidujPostac(kto.postac, domyslnaPostac(kto.kolor ?? 0));
    if (kto.ksztalt || kto.oczy || kto.dodatek) return walidujPostac(kto);
    return domyslnaPostac(kto.kolor ?? 0);
  }
  return domyslnaPostac(0);
}
function stworek(kto = 0, stan = '') {
  const p = postacGracza(kto), ks = opcjaPostaci(POSTAC.ksztalty, p.ksztalt), y = ks.y, dy = y - 54,
    k = 'stroke="#17130f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';
  const oko = (x, r = 9, dx = 0) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="#17130f" stroke-width="4"/><circle cx="${x + dx}" cy="${y + 1}" r="${r * .45}" fill="#17130f"/>`;
  let oczy;
  if (stan === 'out') oczy = [38, 62].map(x => `<path d="M${x - 5} ${y - 5}l10 10m0-10l-10 10" ${k} fill="none"/>`).join('');
  else if (stan === 'spi') oczy = [38, 62].map(x => `<path d="M${x - 6} ${y}q6 6 12 0" ${k} fill="none"/>`).join('');
  else if (stan === 'imp') oczy = `<path d="M22 ${y - 13}h56q8 13 0 26H60l-10-8-10 8H22q-8-13 0-26Z" fill="#17130f"/><circle cx="38" cy="${y}" r="6" fill="#fff"/><circle cx="62" cy="${y}" r="6" fill="#fff"/>`;
  else if (p.oczy === 'wielkie') oczy = oko(37, 12) + oko(63, 12);
  else if (p.oczy === 'zez') oczy = oko(38, 9, 4) + oko(62, 9, -4);
  else if (p.oczy === 'jedno') oczy = oko(50, 14);
  else if (p.oczy === 'usmiech') oczy = [38, 62].map(x => `<path d="M${x - 7} ${y + 3}q7-10 14 0" ${k} fill="none"/>`).join('');
  else oczy = oko(38) + oko(62);
  const g = ks.gora; // dodatki siedzą na górze kształtu
  const dodatek = {
    brak: '',
    czapka: `<path d="M50 ${g - 22} 66 ${g + 8}H34Z" fill="#ffc700" ${k}/><circle cx="50" cy="${g - 22}" r="6" fill="#ff5b45" ${k}/>`,
    korona: `<path d="M32 ${g + 8} 30 ${g - 12}l12 9 8-14 8 14 12-9-2 20Z" fill="#ffc700" ${k}/>`,
    kokarda: `<path d="M50 ${g + 2} 30 ${g - 10}v24Z M50 ${g + 2} 70 ${g - 10}v24Z" fill="#ff5b45" ${k}/><circle cx="50" cy="${g + 2}" r="6" fill="#ffc700" ${k}/>`,
    daszek: `<path d="M28 ${g + 8}a22 16 0 0 1 44 0Z" fill="#3f8cff" ${k}/><path d="M66 ${g + 8}h24l-4 8H64Z" fill="#17130f" ${k}/>`,
    rogi: `<path d="M30 ${g + 6}q-10-14-4-24 10 4 14 16Z M70 ${g + 6}q10-14 4-24-10 4-14 16Z" fill="#fffdf5" ${k}/>`,
    kwiatek: `<g fill="#ff9ccf" ${k}>${[0, 72, 144, 216, 288].map(a => `<circle cx="${(68 + 9 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(g + 9 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="7"/>`).join('')}</g><circle cx="68" cy="${g}" r="5" fill="#ffc700" ${k}/>`,
  }[p.dodatek] || '';
  const mina = POSTAC.ksztalty.indexOf(ks) % 5;
  const s = document.createElement('span'); s.className = 'stworek' + (stan ? ' ' + stan : ''); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<svg viewBox="-4 -18 108 136"><path d="${ks.d}" fill="${kolorPostaci(p)}" ${k}/>${oczy}<path transform="translate(0 ${dy})" d="${MINY[stan === 'out' ? 3 : mina]}" fill="${mina === 2 || mina === 4 ? '#17130f' : 'none'}" ${k}/>${dodatek}</svg>`;
  return s;
}
if (typeof module !== 'undefined') module.exports = { POSTAC, domyslnaPostac, walidujPostac, postacGracza, kolorPostaci };
