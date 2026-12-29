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
if (/^#p=/.test(location.hash)) telefon();
else if (matchMedia('(pointer:coarse) and (max-width:760px)').matches) wyborRoli();
else ekran();
