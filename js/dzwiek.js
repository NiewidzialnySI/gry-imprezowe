// Dźwięki z Web Audio, bez plików. Domyślnie działają dopiero po pierwszym dotknięciu strony (wymóg przeglądarek).
const DZWIEK = (() => {
  let c = null; const api = { wl: true };
  const wlacz = () => { try { c ||= new (window.AudioContext || window.webkitAudioContext)(); c.resume?.(); } catch { c = null; } };
  const pik = (f = 880, dl = .1, g = .15, typ = 'sine') => { try { if (!api.wl || !c || c.state !== 'running') return; const o = c.createOscillator(), v = c.createGain(); o.type = typ; o.frequency.value = f; v.gain.value = g; v.gain.exponentialRampToValueAtTime(.001, c.currentTime + dl); o.connect(v).connect(c.destination); o.start(); o.stop(c.currentTime + dl); } catch {} };
  if (typeof addEventListener === 'function') addEventListener('pointerdown', wlacz, { passive: true });
  return Object.assign(api, { wlacz, pik, tik: s => pik(s <= 2 ? 1000 : 700, .08), koniec() { pik(220, .6, .25, 'sawtooth'); setTimeout(() => pik(180, .6, .25, 'sawtooth'), 150); }, dobrze() { pik(660, .12); setTimeout(() => pik(990, .2), 120); } });
})();
