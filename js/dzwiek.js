// Dźwięki z Web Audio, bez plików. Działają dopiero po pierwszym dotknięciu strony (wymóg przeglądarek).
// `wl`: dźwięki gier na hoście (ustawia gra). `muz`: muzyka i efekty gier na ekranie hosta (np. Kolory), przełącznik na ekranie, pamięta wybór.
const DZWIEK = (() => {
  let c = null, glowny = null, muz = null, krok = 0, nastepny = 0, zegar = 0, gra = false;
  const api = { wl: true, muz: true };
  try { api.muz = localStorage.getItem('gry-dzwiek') !== '0'; } catch {}
  const wlacz = () => { try { if (!c) { c = new (window.AudioContext || window.webkitAudioContext)(); glowny = c.createGain(); glowny.gain.value = 1; glowny.connect(c.destination); } c.resume?.(); } catch { c = null; } };
  const dziala = () => !!c && c.state === 'running';
  const pik = (f = 880, dl = .1, g = .15, typ = 'sine') => { try { if (!api.wl || !c || c.state !== 'running') return; const o = c.createOscillator(), v = c.createGain(); o.type = typ; o.frequency.value = f; v.gain.value = g; v.gain.exponentialRampToValueAtTime(.001, c.currentTime + dl); o.connect(v).connect(c.destination); o.start(); o.stop(c.currentTime + dl); } catch {} };

  // ---- ekran hosta: efekty ----
  const ton = (f, dl, g, typ, t0, f2) => { const o = c.createOscillator(), v = c.createGain(); o.type = typ; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dl);
    v.gain.setValueAtTime(g, t0); v.gain.exponentialRampToValueAtTime(.001, t0 + dl); o.connect(v).connect(glowny); o.start(t0); o.stop(t0 + dl + .02); };
  const szum = (dl, g, t0, fl = 1800) => { const n = Math.max(1, c.sampleRate * dl | 0), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), v = c.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = fl; v.gain.setValueAtTime(g, t0); v.gain.exponentialRampToValueAtTime(.001, t0 + dl); s.connect(f).connect(v).connect(glowny); s.start(t0); };
  const EFEKTY = {
    pchnij: t => { szum(.18, .35, t, 2400); ton(320, .16, .25, 'square', t, 90); },
    spadek: t => { ton(520, .7, .22, 'sine', t, 70); szum(.3, .12, t + .05, 900); },
    wygrana: t => [523, 659, 784, 1047].forEach((f, i) => ton(f, .22, .2, 'triangle', t + i * .1)),
    koniec: t => [392, 330, 262].forEach((f, i) => ton(f, .3, .2, 'triangle', t + i * .14)),
    mroz: t => { ton(1400, .35, .14, 'sine', t, 500); ton(1900, .25, .1, 'triangle', t + .05, 700); },
    fala: t => { ton(660, .1, .14, 'square', t); ton(990, .14, .12, 'square', t + .1); },
    start: t => [440, 440, 880].forEach((f, i) => ton(f, .12, .16, 'square', t + i * .45)),
  };
  const efekt = nazwa => { try { if (!api.muz || !dziala() || !EFEKTY[nazwa]) return; EFEKTY[nazwa](c.currentTime + .01); } catch {} };

  // ---- ekran hosta: muzyczka (pętla generowana, pentatonika C-moll, 120 uderzeń na minutę) ----
  const NUTY = [0, 3, 5, 7, 10, 12, 15, 17], C3 = 130.81;
  const cz = n => C3 * 2 ** (n / 12);
  const BAS = [0, 0, 5, 5, 3, 3, 7, 7], ARP = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 2, 3];
  const krokMuz = t => {
    const k = krok % 64, takt = Math.floor(k / 8), s16 = krok % 16;
    if (k % 4 === 0) { ton(150, .12, .22, 'sine', t, 45); }                       // stopa
    if (k % 2 === 1) szum(.04, .05, t, 7000);                                        // talerz
    if (k % 8 === 0) ton(cz(BAS[takt] - 12), .5, .12, 'triangle', t);                // bas
    if (k % 4 === 2) ton(cz(BAS[takt] - 12), .22, .07, 'triangle', t);
    const n = NUTY[ARP[s16] % NUTY.length] + BAS[takt]; ton(cz(n + 12), .16, .05, 'square', t); // arpeggio
    krok++;
  };
  const planuj = () => { try { if (!muz || !dziala()) return; const dl = 60 / 120 / 4; while (nastepny < c.currentTime + .3) { krokMuz(Math.max(nastepny, c.currentTime)); nastepny += dl; } } catch {} };
  const muzyka = wl => {
    gra = !!wl;
    try {
      if (gra && api.muz) {
        if (muz) return; wlacz(); if (!c) return;
        muz = c.createGain(); muz.gain.value = .7; muz.connect(glowny); krok = 0; nastepny = c.currentTime + .05; clearInterval(zegar); zegar = setInterval(planuj, 90); planuj();
      } else if (muz) { clearInterval(zegar); muz = null; }
    } catch {}
  };
  // Przełącznik dźwięku telefonu: zapisuje wybór i od razu włącza lub gasi muzykę.
  const przelacz = () => { api.muz = !api.muz; try { localStorage.setItem('gry-dzwiek', api.muz ? '1' : '0'); } catch {} if (api.muz) { wlacz(); if (gra) muzyka(true); } else { const g = gra; muzyka(false); gra = g; } return api.muz; };
  if (typeof addEventListener === 'function') addEventListener('pointerdown', () => { wlacz(); if (gra && api.muz && !muz) muzyka(true); }, { passive: true });
  return Object.assign(api, { wlacz, pik, efekt, muzyka, przelacz, tik: s => pik(s <= 2 ? 1000 : 700, .08), koniec() { pik(220, .6, .25, 'sawtooth'); setTimeout(() => pik(180, .6, .25, 'sawtooth'), 150); }, dobrze() { pik(660, .12); setTimeout(() => pik(990, .2), 120); } });
})();
