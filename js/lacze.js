// Wiadomości idą naraz przez trzy publiczne brokery (ostatni na porcie 443, który przepuszczają też sieci firmowe) MQTT, zaszyfrowane kluczem z kodu QR (AES-GCM).
const BROKERY = window.__BROKERY || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://mqtt.eclipseprojects.io:443/mqtt'];
const b64 = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
const zb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const losId = n => b64(crypto.getRandomValues(new Uint8Array(n)));
const pamiec = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

async function polacz(pokoj, kanal, naWiadomosc) {
  const surowy = zb64(pokoj);
  const klucz = await crypto.subtle.importKey('raw', surowy, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const skrot = new Uint8Array(await crypto.subtle.digest('SHA-256', surowy));
  const baza = 'gry-imprezowe/' + b64(skrot.slice(0, 12)) + '/', widziane = new Set();
  const net = document.getElementById('net');
  const stan = () => { const ok = kl.some(k => k.connected); net.textContent = ok ? '' : 'Łączę z internetem…'; net.className = ok ? '' : 'on'; };
  const kl = BROKERY.map(url => {
    const k = mqtt.connect(url, { clientId: 'gi' + losId(9), clean: true, reconnectPeriod: 2000, connectTimeout: 8000, keepalive: 30 });
    k.on('connect', () => { k.subscribe(baza + kanal); stan(); api.start && api.start(); });
    k.on('close', () => stan()); k.on('error', () => {});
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
  setTimeout(stan, 1500);
  addEventListener('visibilitychange', () => { if (!document.hidden) { kl.forEach(k => k.connected || k.reconnect()); api.start && api.start(); } });
  return api;
}
const el = (t, a = {}, ...d) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) k.startsWith('on') ? e.addEventListener(k.slice(2), v) : v === true ? e.setAttribute(k, '') : v !== false && v != null && e.setAttribute(k, v); e.append(...d.flat().filter(x => x != null && x !== false)); return e; };
async function nieGas() { try { await navigator.wakeLock.request('screen'); } catch {} }
const minuty = koniec => { const s = Math.max(0, Math.ceil((koniec - Date.now()) / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
