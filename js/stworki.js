// Papierowe stworki graczy. Kształt, kolor i mina zależą od numeru gracza, stan rundy zmienia oczy i dodatki.
const KSZTALTY = [
  'M50 8C80 8 92 34 90 64c-2 32-18 48-40 48S12 96 10 64C8 34 20 8 50 8Z',
  'M14 20h72v92H14Z',
  'M50 6 96 112H4Z',
  'M24 44C10 20 40 2 52 18 70 0 98 22 82 44c18 10 14 34 2 38 8 26-26 40-36 24-14 16-46 2-34-24C0 74 4 48 24 44Z',
  'M28 112V36C28 0 72 0 72 36v76Z',
  'M50 6 94 38 80 112H20L6 38Z',
  'M10 112V54C10 0 90 0 90 54v58L74 98 62 112 50 98 38 112 26 98Z',
  'M50 4 66 34 98 42 76 68 82 112 50 96 18 112 24 68 2 42 34 34Z',
  'M8 34h26V8h32v26h26v78H8Z',
  'M20 12C40 0 48 26 50 26S60 0 80 12c26 18 8 62-30 100C12 74-6 30 20 12Z'];
const MINY = ['M38 74q12 12 24 0', 'M38 76h24', 'M40 72h20q-2 14-10 14t-10-14Z', 'M38 80q12-12 24 0', 'M44 76a6 6 0 1 0 12 0a6 6 0 1 0-12 0Z'];
const OCZY_Y = [50, 48, 70, 52, 42, 52, 48, 56, 58, 42];
function stworek(nr = 0, stan = '') {
  const i = ((nr % 10) + 10) % 10, y = OCZY_Y[i], dy = y - 54, k = 'stroke="#17130f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';
  const oko = x => stan === 'out' ? `<path d="M${x - 5} ${y - 5}l10 10m0-10l-10 10" ${k} fill="none"/>` : stan === 'spi' ? `<path d="M${x - 6} ${y}q6 6 12 0" ${k} fill="none"/>` : `<circle cx="${x}" cy="${y}" r="9" fill="#fff" stroke="#17130f" stroke-width="4"/><circle cx="${x + (i % 3) * 2 - 2}" cy="${y + 1}" r="4" fill="#17130f"/>`;
  const maska = stan === 'imp' ? `<path d="M22 ${y - 13}h56q8 13 0 26H60l-10-8-10 8H22q-8-13 0-26Z" fill="#17130f"/><circle cx="38" cy="${y}" r="6" fill="#fff"/><circle cx="62" cy="${y}" r="6" fill="#fff"/>` : oko(38) + oko(62);
  const s = document.createElement('span'); s.className = 'stworek' + (stan ? ' ' + stan : ''); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<svg viewBox="-4 -2 108 120"><path d="${KSZTALTY[i]}" fill="${KOLORY[i]}" ${k}/>${maska}<path transform="translate(0 ${dy})" d="${MINY[stan === 'out' ? 3 : i % 5]}" fill="${i % 5 === 2 || i % 5 === 4 ? '#17130f' : 'none'}" ${k}/></svg>`;
  return s;
}
