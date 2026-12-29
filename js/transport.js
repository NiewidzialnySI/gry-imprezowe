// Transport telefon <-> duży ekran. Domyślnie WebRTC DataChannel (bezpośrednio, niski ping),
// a publiczne brokery MQTT służą do sygnalizacji i jako zapas, gdy WebRTC się nie uda albo zerwie.
// Dwa kanały: „szybki” (ordered:false, maxRetransmits:0) dla sterowania ciągłego, gdzie liczy się
// świeżość, a nie kompletność, oraz „pewny” (niezawodny, uporządkowany) dla głosów, odpowiedzi,
// akcji jednorazowych i widoków. Bez płatnych usług: tylko darmowe STUN, bez TURN — gdy NAT nie
// pozwoli na połączenie bezpośrednie, ruch idzie przez broker i host pokazuje to przy graczu.

// Klasyfikacja akcji: sterowanie ciągłe (przyciski Węży, drążki Zepchnij/Kolorów) idzie kanałem
// szybkim z numerem sekwencji, host odrzuca spóźnione pakiety. Wszystko inne (głosy, odpowiedzi,
// szarża, pchnięcie, zamrożenie, falstart, klik) jest jednorazowe i idzie kanałem pewnym.
const TYPY_SZYBKIE = new Set(['ster', 'ruch']);
const szybka = typ => TYPY_SZYBKIE.has(typ);
const kanalAkcji = m => szybka(m?.typ) ? 'szybki' : 'pewny';
// Akcja szybka jest świeża tylko z rosnącym numerem sekwencji; brak numeru = stary klient, przyjmujemy.
const czySwiezySeq = (ostatni, seq) => !Number.isInteger(seq) || ostatni == null || seq > ostatni;
// Ponowne łączenie WebRTC: 1 s, 2 s, 4 s, … maks. 30 s. Deterministyczne, żeby dało się testować.
const backoffMs = proba => Math.min(30000, 1000 * 2 ** Math.min(Math.max(proba, 0), 5));
// Ping wygładzamy średnią ruchomą, żeby napis przy graczu nie skakał co próbkę.
const wygladzPing = (poprzedni, probka) => poprzedni == null ? probka : poprzedni * 0.7 + probka * 0.3;
const mediana = a => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), i = Math.floor(s.length / 2); return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };
// Deduplikacja akcji jednorazowych po _aid: ta sama akcja może dojść WebRTC i MQTT (telefon wysyła
// jednorazowe obiema drogami, wygrywa szybsza), a „pewnie” ponawia wysyłkę — host wykonuje ją raz.
class WidzianeAkcje {
  constructor(limit = 1000) { this.limit = limit; this.zbior = new Set(); }
  czyNowa(id) {
    if (!id) return true;
    if (this.zbior.has(id)) return false;
    this.zbior.add(id);
    if (this.zbior.size > this.limit) this.zbior.delete(this.zbior.values().next().value);
    return true;
  }
}
const etykietaDrogi = (droga, ping) => droga === 'bezposrednio' ? `${ping == null ? '…' : Math.round(ping) + ' ms'} · bezpośrednio`
  : droga === 'laczy' ? (ping == null ? 'łączę bezpośrednio…' : Math.round(ping) + ' ms · połączony (broker)') : `${ping == null ? '…' : Math.round(ping) + ' ms'} · przez broker`;

const RTC_DOSTEPNE = typeof window !== 'undefined' && !window.__BEZ_RTC && typeof RTCPeerConnection !== 'undefined';
// Darmowe publiczne STUN. window.__STUN pozwala podmienić listę (testy lokalne: pusta lista,
// kandydaci host wystarczą na tej samej maszynie). Bez TURN celowo: to płatna usługa.
const STUN = typeof window !== 'undefined' && Array.isArray(window.__STUN) ? window.__STUN
  : ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'];
// window.__ICE podmienia całą listę serwerów ICE (testy z lokalnym TURN, własny TURN hosta).
const ICE = typeof window !== 'undefined' && Array.isArray(window.__ICE) ? window.__ICE : STUN.map(urls => ({ urls }));
const nowyPc = () => RTC_DOSTEPNE ? new RTCPeerConnection({ iceServers: ICE }) : null;
const losSid = () => Math.random().toString(36).slice(2, 10);

// --- Strona dużego ekranu: osobne połączenie WebRTC do każdego telefonu. ---
// sygnal(dev, m) wysyła sygnalizację MQTT na kanał telefonu, wyslijMqtt(dev, m) dowolną wiadomość
// MQTT do telefonu (ping zapasowy), naAkcje(dev, m) dostaje akcję z dev wziętym z połączenia,
// nie z treści wiadomości, naZywy(dev) odświeża ślad gracza, naStan() odświeża napisy pingów.
function transportEkranu({ sygnal, wyslijMqtt, naAkcje, naZywy, naStan }) {
  const peery = new Map(); // dev -> { pc, kanaly, sid, proby, nastepna, ping, probki, seq }
  const widziane = new WidzianeAkcje();
  let licznikPing = 0;
  const peer = dev => {
    if (!peery.has(dev)) peery.set(dev, { pc: null, kanaly: {}, sid: null, proby: 0, nastepna: 0,
      ping: { pewny: null, szybki: null, broker: null }, probki: { pewny: [], szybki: [], broker: [] }, seq: null, kolejkaIce: [], sygnaly: {}, akcje: {} });
    return peery.get(dev);
  };
  const otwarty = (p, kanal) => p.kanaly[kanal]?.readyState === 'open';
  const zapiszPing = (p, kanal, rtt) => {
    p.ping[kanal] = wygladzPing(p.ping[kanal], rtt);
    p.probki[kanal].push(rtt); if (p.probki[kanal].length > 200) p.probki[kanal].shift();
  };
  function zamknijPeer(dev, zBackoffem) {
    const p = peery.get(dev); if (!p) return;
    const byl = !!p.pc;
    try { p.pc?.close(); } catch {}
    p.pc = null; p.kanaly = {}; p.sid = null; p.kolejkaIce = [];
    if (zBackoffem && byl) { p.nastepna = Date.now() + backoffMs(p.proby); p.proby++; }
    naStan?.();
  }
  function podepnijKanal(dev, p, kanal) {
    kanal.onopen = () => { p.proby = 0; ping(dev, kanal.label); naStan?.(); };
    kanal.onclose = () => naStan?.();
    kanal.onmessage = e => {
      let d; try { d = JSON.parse(e.data); } catch { return; }
      if (d.k === 'ping') { try { kanal.send(JSON.stringify({ k: 'pong', id: d.id, t: d.t })); } catch {} return; }
      if (d.k === 'pong') { zapiszPing(p, kanal.label, Date.now() - d.t); naZywy?.(dev); naStan?.(); return; }
      if (d.k === 'akcja' && d.m && typeof d.m === 'object') {
        // dev bierzemy z połączenia, nie z treści: telefon nie podszyje się pod innego gracza
        // samym polem w wiadomości. Treść akcji i tak przechodzi zwykłą walidację ekranu.
        const m = { ...d.m }; delete m.dev;
        // Szybkie sterowanie: bramka sekwencji tutaj, bo ekran odrzuca akcje spoza rundy przed
        // przyjmij. Akcje pewne bramkuje ekran (jedna bramka dla WebRTC i MQTT, bez dublowania).
        if (!szybka(m.typ) || przyjmij(dev, m)) naAkcje(dev, m, true);
      }
    };
  }
  // Wspólna bramka akcji z obu dróg: deduplikacja jednorazowych i świeżość sterowania ciągłego.
  function przyjmij(dev, m) {
    const p = peer(dev); p.akcje[m.typ] = (p.akcje[m.typ] || 0) + 1;
    if (kanalAkcji(m) === 'szybki') {
      if (!czySwiezySeq(p.seq, m._seq)) return false;
      if (Number.isInteger(m._seq)) p.seq = m._seq;
      return true;
    }
    return widziane.czyNowa(m._aid);
  }
  async function polacz(dev, wymus) {
    if (!dev || dev.startsWith('bot')) return;
    const p = peer(dev);
    if (p.pc && ['new', 'connecting', 'connected'].includes(p.pc.connectionState)) return;
    if (!wymus && Date.now() < p.nastepna) return;
    const pc = nowyPc(); if (!pc) return;
    zamknijPeer(dev, false);
    p.pc = pc; p.sid = losSid();
    const sid = p.sid;
    p.kanaly.pewny = pc.createDataChannel('pewny');
    p.kanaly.szybki = pc.createDataChannel('szybki', { ordered: false, maxRetransmits: 0 });
    podepnijKanal(dev, p, p.kanaly.pewny); podepnijKanal(dev, p, p.kanaly.szybki);
    pc.onicecandidate = e => { if (e.candidate && p.sid === sid) sygnal(dev, { rtc: 'ice', sid, kand: e.candidate.toJSON() }); };
    setTimeout(() => { // ICE wisi w checking (np. UDP zablokowane): zamknij i spróbuj później
      if (p.pc === pc && !otwarty(p, 'pewny')) zamknijPeer(dev, true);
    }, 10000);
    pc.onconnectionstatechange = () => {
      if (p.pc !== pc) return;
      if (['failed', 'closed'].includes(pc.connectionState)) zamknijPeer(dev, true);
      else if (pc.connectionState === 'disconnected') setTimeout(() => { if (p.pc === pc && pc.connectionState === 'disconnected') zamknijPeer(dev, true); }, 4000);
      naStan?.();
    };
    try {
      const oferta = await pc.createOffer();
      if (p.pc !== pc) return;
      await pc.setLocalDescription(oferta);
      sygnal(dev, { rtc: 'oferta', sid, sdp: pc.localDescription.sdp });
    } catch { zamknijPeer(dev, true); }
    naStan?.();
  }
  async function sygnalizacja(m) {
    const dev = m.dev; if (dev) { const p0 = peer(dev); p0.sygnaly[m.rtc] = (p0.sygnaly[m.rtc] || 0) + 1; } if (!dev || dev.startsWith('bot')) return;
    const p = peer(dev);
    if (m.rtc === 'prosba') { // telefon wrócił (reload, odblokowanie): nie czekaj końca backoffu,
      if (Date.now() - (p.ostatniaProsba || 0) < 2000) return; // ale nie częściej niż co 2 s
      p.ostatniaProsba = Date.now(); return polacz(dev, true); }
    if (!p.pc || m.sid !== p.sid) return;
    try {
      if (m.rtc === 'odpowiedz') { await p.pc.setRemoteDescription({ type: 'answer', sdp: m.sdp });
        for (const k of p.kolejkaIce.splice(0)) try { await p.pc.addIceCandidate(k); } catch {} }
      else if (m.rtc === 'ice' && m.kand) {
        // Kandydaci mogą dojść przed odpowiedzią; bez kolejki addIceCandidate by je odrzucił.
        if (p.pc.remoteDescription) await p.pc.addIceCandidate(m.kand); else p.kolejkaIce.push(m.kand);
      }
    } catch {}
  }
  function ping(dev, kanal = 'pewny') {
    const p = peer(dev), id = ++licznikPing, t = Date.now();
    if (otwarty(p, kanal)) { try { p.kanaly[kanal].send(JSON.stringify({ k: 'ping', id, t })); return true; } catch { return false; } }
    if (kanal === 'pewny') { wyslijMqtt(dev, { typ: 'ping', id, t }); return true; }
    return false;
  }
  const pingWszystkich = () => { for (const dev of peery.keys()) { ping(dev, 'pewny'); ping(dev, 'szybki'); } };
  const timer = setInterval(pingWszystkich, 3000);
  return {
    polacz, sygnalizacja, przyjmij, szybka,
    // Widok tylko do właściciela kanału; false = ekran wysyła zapasowo przez MQTT.
    wyslijWidok(dev, widok) {
      const p = peery.get(dev);
      if (!p || !otwarty(p, 'pewny')) return false;
      try { p.kanaly.pewny.send(JSON.stringify({ k: 'widok', m: widok })); return true; } catch { return false; }
    },
    pongMqtt(m) { const p = peery.get(m.dev); if (p && Number.isFinite(m.t)) { zapiszPing(p, 'broker', Date.now() - m.t); naZywy?.(m.dev); naStan?.(); } },
    stan(dev) {
      if (!dev || dev.startsWith('bot')) return null;
      const p = peer(dev);
      if (otwarty(p, 'pewny')) return { droga: 'bezposrednio', ping: p.ping.pewny ?? p.ping.szybki };
      if (p.pc) return { droga: 'laczy', ping: p.ping.broker };
      return { droga: 'broker', ping: p.ping.broker };
    },
    etykieta(dev) { const s = this.stan(dev); return s ? etykietaDrogi(s.droga, s.ping) : ''; },
    zamknij(dev) { zamknijPeer(dev, false); peery.delete(dev); },
    zamknijWszystkie() { for (const dev of [...peery.keys()]) this.zamknij(dev); },
    // Do pomiarów i testów: seria pingów wybranym kanałem oraz surowe próbki.
    pingSeria(dev, n = 40, kanal = 'pewny') { let i = 0; const f = () => { if (i++ < n) { ping(dev, kanal); setTimeout(f, 20); } }; f(); },
    statystyki() { return Object.fromEntries([...peery.entries()].map(([dev, p]) => [dev, {
      droga: this.stan(dev)?.droga, ping: { ...p.ping }, seq: p.seq, pc: p.pc?.connectionState || null, ice: p.pc?.iceConnectionState || null, sygnaly: p.sygnaly, kolejkaIce: p.kolejkaIce.length, akcje: p.akcje,
      probki: Object.fromEntries(Object.entries(p.probki).map(([k, a]) => [k, { n: a.length, mediana: mediana(a), min: a.length ? Math.min(...a) : null, maks: a.length ? Math.max(...a) : null }])) }])); },
    zerujStatystyki() { for (const p of peery.values()) { p.probki = { pewny: [], szybki: [], broker: [] }; } },
    wymusZerwanie(dev, blokadaMs = 0) { zamknijPeer(dev, true); const p = peery.get(dev); if (p && blokadaMs) p.nastepna = Date.now() + blokadaMs; },
    stop() { clearInterval(timer); this.zamknijWszystkie(); },
  };
}

// --- Strona telefonu: jedno połączenie do dużego ekranu. ---
// sygnal(m) wysyła sygnalizację MQTT na kanał ekranu, naWidok(m) dostaje widok tego gracza.
function transportTelefonu({ sygnal, naWidok }) {
  let pc = null, kanaly = {}, sid = null, seq = 0, ostatniaProsba = 0, kolejkaIce = [];
  function prosba() {
    if (otwarty('pewny') || Date.now() - ostatniaProsba < 2000) return;
    ostatniaProsba = Date.now();
    sygnal({ rtc: 'prosba' });
  }
  const otwarty = kanal => kanaly[kanal]?.readyState === 'open';
  function zamknij() { try { pc?.close(); } catch {} pc = null; kanaly = {}; sid = null; kolejkaIce = []; }
  function podepnijKanal(kanal) {
    kanaly[kanal.label] = kanal;
    kanal.onmessage = e => {
      let d; try { d = JSON.parse(e.data); } catch { return; }
      if (d.k === 'ping') { try { kanal.send(JSON.stringify({ k: 'pong', id: d.id, t: d.t })); } catch {} }
      else if (d.k === 'widok' && d.m) naWidok(d.m);
    };
    kanal.onclose = () => { if (kanaly[kanal.label] === kanal) delete kanaly[kanal.label]; };
  }
  async function sygnalizacja(m) {
    if (m.rtc === 'oferta') {
      const nowy = nowyPc(); if (!nowy) return;
      zamknij(); pc = nowy; sid = m.sid;
      const mojSid = sid;
      pc.ondatachannel = e => podepnijKanal(e.channel);
      pc.onicecandidate = e => { if (e.candidate && sid === mojSid) sygnal({ rtc: 'ice', sid: mojSid, kand: e.candidate.toJSON() }); };
      setTimeout(() => { // ICE wisi w checking: zamknij i poproś ekran o nową ofertę
        if (pc === nowy && !otwarty('pewny')) { zamknij(); prosba(); }
      }, 10000);
      pc.onconnectionstatechange = () => { if (pc === nowy && ['failed', 'closed'].includes(pc.connectionState)) zamknij(); };
      try {
        await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp });
        for (const k of kolejkaIce.splice(0)) try { await pc.addIceCandidate(k); } catch {}
        const odpowiedz = await pc.createAnswer();
        if (pc !== nowy) return;
        await pc.setLocalDescription(odpowiedz);
        sygnal({ rtc: 'odpowiedz', sid: mojSid, sdp: pc.localDescription.sdp });
      } catch { zamknij(); }
    } else if (m.rtc === 'ice' && m.kand) {
      if (pc && m.sid === sid && pc.remoteDescription) { try { await pc.addIceCandidate(m.kand); } catch {} }
      else kolejkaIce.push(m.kand);
    }
  }
  return {
    sygnalizacja, zamknij,
    // true = akcja poszła WebRTC. Jednorazowe telefon wysyła też MQTT (deduplikacja po _aid na
    // ekranie), sterowanie ciągłe tylko jedną drogą, żeby nie zalewać brokera.
    wyslijAkcje(m) {
      const kanal = kanalAkcji(m);
      const tresc = kanal === 'szybki' ? { ...m, _seq: ++seq } : m;
      if (!otwarty(kanal)) return false;
      if (kanal === 'szybki' && kanaly.szybki.bufferedAmount > 65536) return true; // stary pakiet sterowania nie ma wartości
      try { kanaly[kanal].send(JSON.stringify({ k: 'akcja', m: tresc })); return true; } catch { return false; }
    },
    // Po powrocie z zablokowanego ekranu / zmianie sieci: poproś ekran o nową ofertę.
    wznow: prosba,
    stan() { return { droga: otwarty('pewny') ? 'bezposrednio' : pc ? 'laczy' : 'broker', pc: pc?.connectionState || null, ice: pc?.iceConnectionState || null, kanaly: Object.fromEntries(Object.entries(kanaly).map(([k, c]) => [k, c.readyState])) }; },
    wymusZerwanie() { zamknij(); },
  };
}

const TRANSPORT = { kanalAkcji, czySwiezySeq, backoffMs, wygladzPing, mediana, WidzianeAkcje, etykietaDrogi,
  ekran: transportEkranu, telefon: transportTelefonu };
if (typeof module !== 'undefined') module.exports = TRANSPORT;
