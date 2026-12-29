// Wiadomości idą naraz przez trzy publiczne brokery (ostatni na porcie 443, który przepuszczają też sieci firmowe) MQTT, zaszyfrowane kluczem z kodu QR (AES-GCM).
const BROKERY = (typeof window !== 'undefined' && window.__BROKERY) || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt'];
const b64 = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
const zb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const losId = n => b64(crypto.getRandomValues(new Uint8Array(n)));
const pamiec = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
// Status paska łączenia: krótka przerwa to „Łączę…”, dopiero ~15 s bez żadnego brokera to brak połączenia.
const statusLacza = (polaczony, od, teraz, prog = 15000) => polaczony ? 'ok' : teraz - od >= prog ? 'brak' : 'laczy';

async function polacz(pokoj, kanal, naWiadomosc) {
  const surowy = zb64(pokoj);
  const klucz = await crypto.subtle.importKey('raw', surowy, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const skrot = new Uint8Array(await crypto.subtle.digest('SHA-256', surowy));
  const baza = 'gry-imprezowe/' + b64(skrot.slice(0, 12)) + '/', widziane = new Set();
  const net = document.getElementById('net');
  let od = Date.now(), pokazany = '';
  const ponow = () => { od = Date.now(); pokazany = ''; kl.forEach(k => { if (!k.connected) try { k.reconnect(); } catch {} }); stan(); api.start && api.start(); };
  const stan = () => {
    const s = statusLacza(kl.some(k => k.connected), od, Date.now());
    if (s === 'ok') od = Date.now();
    if (s === pokazany) return; pokazany = s;
    net.className = s === 'ok' ? '' : 'on';
    net.removeAttribute('style');
    if (s === 'ok') net.textContent = '';
    else if (s === 'laczy') net.textContent = 'Łączę z internetem…';
    else {
      // Komunikat awarii w stylu etykiety; style inline, bo pasek #net ma w styl.css nowrap.
      net.style.cssText = 'white-space:normal;max-width:min(92vw,560px);text-align:center;border:4px solid var(--papier)' + (kanal === 'ekran' ? ';left:auto;right:14px;transform:none;max-width:340px;font-size:15px;text-align:left' : '');
      const b = el('button', { class: 'duzy', onclick: ponow }, 'Spróbuj ponownie');
      b.style.cssText = 'display:block;margin:10px auto 2px;background:var(--tlo);color:var(--tusz)';
      net.replaceChildren(el('span', {}, kanal === 'ekran'
        ? 'Brak połączenia z internetem. Telefony mogą się nie połączyć z tym ekranem — sprawdź sieć.'
        : 'Brak połączenia z internetem. Telefon może się nie połączyć z ekranem gry — sprawdź sieć.'), b);
    }
  };
  const kl = BROKERY.map(url => {
    const k = mqtt.connect(url, { clientId: 'gi' + losId(9), clean: true, reconnectPeriod: 2000, connectTimeout: 8000, keepalive: 30 });
    k.on('connect', () => { k.subscribe(baza + kanal); stan(); api.start && api.start(); });
    k.on('close', () => stan()); k.on('offline', () => stan()); k.on('error', () => stan());
    k.on('message', async (_, dane) => {
      try {
        const d = new Uint8Array(dane), jawne = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12) }, klucz, d.slice(12));
        const m = JSON.parse(new TextDecoder().decode(jawne));
        if (widziane.has(m._)) return; widziane.add(m._); if (widziane.size > 500) widziane.delete(widziane.values().next().value);
        naWiadomosc(m);
      } catch {}
    });
    return k;
  });
  const api = { async wyslij(do_, tresc) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, klucz, new TextEncoder().encode(JSON.stringify({ ...tresc, _: losId(6) }))));
    const p = new Uint8Array(12 + c.length); p.set(iv); p.set(c, 12);
    kl.forEach(k => k.connected && k.publish(baza + do_, p));
  } };
  stan(); setInterval(stan, 1000);
  addEventListener('online', ponow); addEventListener('offline', () => stan());
  addEventListener('visibilitychange', () => { if (!document.hidden) { kl.forEach(k => k.connected || k.reconnect()); api.start && api.start(); } });
  return api;
}
const el = (t, a = {}, ...d) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : v === true ? e.setAttribute(k, '') : v !== false && v != null && e.setAttribute(k, v); e.append(...d.flat().filter(x => x != null && x !== false)); return e; };
// Blokada wygaszania ekranu: trzymamy uchwyt, żeby wiedzieć, czy działa, i zakładamy ją od nowa po zwolnieniu (np. po uśpieniu karty).
let blokadaEkranu = null;
async function nieGas() { try { if (blokadaEkranu && !blokadaEkranu.released) return; blokadaEkranu = await navigator.wakeLock.request('screen'); blokadaEkranu.addEventListener('release', () => { blokadaEkranu = null; }); } catch {} }
const ekranNieGasnie = () => !!blokadaEkranu && !blokadaEkranu.released;
const minuty = koniec => { const s = Math.max(0, Math.ceil((koniec - Date.now()) / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
if (typeof module !== 'undefined') module.exports = { statusLacza };

// Ekran „czekaj” ze stworkami, po 12 s z przyciskiem odświeżenia (telefon czeka na ekran gry).
function ladowanie(tytul, tekst) {
  const wiecej = el('div', { class: 'laduj-dluzej', hidden: true }, el('p', {}, 'Trwa dłużej niż zwykle. Sprawdź internet i otwarty duży ekran.'), el('button', { class: 'duzy', type: 'button', onclick: () => location.reload() }, 'Odśwież'));
  setTimeout(() => { wiecej.hidden = false; }, 12000);
  return [el('div', { class: 'laduj-ryc', 'aria-hidden': 'true' }, stworek(0), stworek(1), stworek(2)), el('h1', {}, tytul), el('p', {}, tekst), wiecej];
}
