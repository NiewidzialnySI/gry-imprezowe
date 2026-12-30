// Grafika gry „Wyścig stworków”: wszystkie zasoby rysowane osobno i prerenderowane
// do sprite'ów (canvas poza ekranem), a gra tylko je wkleja (drawImage) — dzięki temu
// scena jest bogata (gradienty, cienie, paralaksa), a płynna. Styl: etykieta zapałczana
// (gruba czarna kreska, papierowe kolory), ale z głębią sylwestrowej nocy na dachach.
// Zasoby: niebo, fajerwerki, dwie warstwy budynków, platformy, przeszkody, dodatki,
// brama mety, efekty i stworki z kreatora w pozach biegu/skoku/ślizgu/upadku/mety.
const WYSCIG_GRAFIKA = (() => {
  const TUSZ = '#17130f', PAPIER = '#fffdf5', ZOLTY = '#ffc700', ROZ = '#ff2e88', CYJAN = '#00c2d9';
  const cache = {};
  const plotno = (w, h, rysuj) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    rysuj(c.getContext('2d'), w, h); return c;
  };
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const mieszaj = (a, b, t) => {
    const A = rgb(a), B = rgb(b);
    return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
  };
  const jasniej = (hex, t) => mieszaj(hex, '#ffffff', t);
  const ciemniej = (hex, t) => mieszaj(hex, '#17130f', t);
  function kreska(g, szer = 6) { g.strokeStyle = TUSZ; g.lineWidth = szer; g.lineCap = 'round'; g.lineJoin = 'round'; }
  function prost(g, x, y, w, h, wyp, szerKreski = 6) {
    g.beginPath(); g.rect(x, y, w, h);
    if (wyp) { g.fillStyle = wyp; g.fill(); }
    if (szerKreski) { kreska(g, szerKreski); g.stroke(); }
  }
  function kolo(g, x, y, r, wyp, szerKreski = 5) {
    g.beginPath(); g.arc(x, y, r, 0, 7);
    if (wyp) { g.fillStyle = wyp; g.fill(); }
    if (szerKreski) { kreska(g, szerKreski); g.stroke(); }
  }
  // Deterministyczne „losowanie” do dekoracji, żeby sprite wyglądał tak samo po odświeżeniu.
  const losZ = ziarno => { let a = ziarno; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; };

  // --- tło: niebo, fajerwerki, budynki (warstwy paralaksy) ---
  const niebo = () => cache.niebo ||= plotno(1280, 640, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0d0630'); grad.addColorStop(0.45, '#2a1160');
    grad.addColorStop(0.78, '#6a2a7a'); grad.addColorStop(1, '#c94b7a');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    const los = losZ(42);
    for (let i = 0; i < 220; i++) {
      const x = los() * w, y = los() * h * 0.75, r = los() * 1.9 + 0.5;
      g.globalAlpha = 0.35 + los() * 0.65; g.fillStyle = los() < 0.2 ? ZOLTY : PAPIER;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
    // Księżyc z poświatą i kraterami.
    const mg = g.createRadialGradient(1090, 118, 30, 1090, 118, 170);
    mg.addColorStop(0, 'rgba(255,240,190,.85)'); mg.addColorStop(0.35, 'rgba(255,220,150,.28)'); mg.addColorStop(1, 'rgba(255,220,150,0)');
    g.fillStyle = mg; g.fillRect(900, 0, 380, 320);
    kolo(g, 1090, 118, 58, '#fff3cf', 6);
    for (const [x, y, r] of [[1070, 100, 11], [1112, 132, 8], [1086, 148, 6], [1118, 92, 5]])
      kolo(g, x, y, r, '#ecd9a8', 0);
    // Papierowe chmury.
    g.fillStyle = 'rgba(255,253,245,.16)';
    for (const [x, y, s] of [[180, 110, 1], [560, 70, 0.7], [820, 170, 0.85], [330, 210, 0.55]]) {
      g.beginPath();
      g.ellipse(x, y, 95 * s, 26 * s, 0, 0, 7); g.ellipse(x - 55 * s, y + 8 * s, 60 * s, 20 * s, 0, 0, 7);
      g.ellipse(x + 60 * s, y + 6 * s, 66 * s, 21 * s, 0, 0, 7); g.fill();
    }
  });
  const fajerwerk = i => cache['fajer' + i] ||= plotno(320, 320, g => {
    const kolory = [[ZOLTY, ROZ], [CYJAN, PAPIER], ['#7fe07a', ZOLTY], [ROZ, '#9b6bff']][i % 4];
    const los = losZ(100 + i * 37);
    for (let p = 0; p < 3; p++) {
      const promien = 55 + p * 42, n = 16 + p * 6;
      for (let k = 0; k < n; k++) {
        const kat = k / n * Math.PI * 2 + p * 0.2, d = promien * (0.85 + los() * 0.3);
        const x = 160 + Math.cos(kat) * d, y = 160 + Math.sin(kat) * d;
        g.strokeStyle = kolory[p % 2]; g.globalAlpha = 0.95 - p * 0.22; g.lineWidth = 5 - p;
        g.lineCap = 'round';
        g.beginPath(); g.moveTo(160 + Math.cos(kat) * d * 0.55, 160 + Math.sin(kat) * d * 0.55); g.lineTo(x, y); g.stroke();
        g.fillStyle = PAPIER; g.beginPath(); g.arc(x, y, 4.5 - p, 0, 7); g.fill();
      }
    }
    g.globalAlpha = 1; kolo(g, 160, 160, 10, PAPIER, 0);
  });
  function budynki(ziarno, kolor, kolorDachu, okna) {
    return plotno(1280, 420, (g, w, h) => {
      const los = losZ(ziarno);
      let x = -20;
      while (x < w + 40) {
        const bw = 110 + los() * 150, bh = 150 + los() * 250, y = h - bh;
        const grad = g.createLinearGradient(x, y, x + bw, y);
        grad.addColorStop(0, jasniej(kolor, 0.1)); grad.addColorStop(1, ciemniej(kolor, 0.25));
        prost(g, x, y, bw, bh + 4, grad, 5);
        // Dach: skośny albo płaski z kominem i anteną.
        if (los() < 0.55) {
          g.beginPath(); g.moveTo(x - 8, y); g.lineTo(x + bw / 2, y - 42 - los() * 30); g.lineTo(x + bw + 8, y); g.closePath();
          g.fillStyle = kolorDachu; g.fill(); kreska(g, 5); g.stroke();
        } else {
          prost(g, x - 6, y - 12, bw + 12, 14, kolorDachu, 5);
          if (los() < 0.7) prost(g, x + bw * (0.15 + los() * 0.6), y - 46, 24, 36, ciemniej(kolor, 0.1), 4);
          if (los() < 0.6) {
            const ax = x + bw * (0.2 + los() * 0.6);
            kreska(g, 4); g.beginPath(); g.moveTo(ax, y - 10); g.lineTo(ax, y - 78); g.stroke();
            g.beginPath(); g.moveTo(ax - 22, y - 62); g.lineTo(ax + 22, y - 62);
            g.moveTo(ax - 15, y - 44); g.lineTo(ax + 15, y - 44); g.stroke();
            kolo(g, ax, y - 82, 5, ROZ, 3);
          }
        }
        // Okna: część świeci sylwestrowo.
        for (let wy = y + 26; wy < h - 30; wy += 42)
          for (let wx = x + 16; wx < x + bw - 24; wx += 38) {
            const swieci = los() < okna;
            prost(g, wx, wy, 20, 26, swieci ? (los() < 0.75 ? '#ffd76a' : CYJAN) : 'rgba(13,6,48,.55)', 3);
            if (swieci) { g.fillStyle = 'rgba(255,215,106,.22)'; g.fillRect(wx - 5, wy - 5, 30, 36); }
          }
        x += bw + 6 + los() * 26;
      }
    });
  }
  const budynkiDal = () => cache.dal ||= budynki(7, '#3a2a72', '#2a1c56', 0.42);
  const dachyBlisko = () => cache.blisko ||= budynki(23, '#1d1445', '#120b30', 0.3);

  // --- tor: platformy i przeszkody ---
  function platforma(typ) {
    return cache['plat-' + typ] ||= plotno(256, 160, (g, w, h) => {
      if (typ === 'deski') {
        const grad = g.createLinearGradient(0, 0, 0, 44);
        grad.addColorStop(0, '#c98a4b'); grad.addColorStop(1, '#9a6228');
        prost(g, 0, 0, w, 40, grad, 6);
        kreska(g, 4);
        for (let x = 42; x < w; x += 42) { g.beginPath(); g.moveTo(x, 3); g.lineTo(x, 37); g.stroke(); }
        g.fillStyle = 'rgba(23,19,15,.25)';
        for (const x of [20, 84, 148, 212]) { g.beginPath(); g.arc(x, 20, 4, 0, 7); g.fill(); }
        // Wsporniki pod deskami.
        kreska(g, 9);
        for (const x of [36, 128, 220]) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x - 22, 96); g.stroke(); }
        return;
      }
      if (typ === 'ruchoma') {
        const grad = g.createLinearGradient(0, 0, 0, 46);
        grad.addColorStop(0, '#8fd8e8'); grad.addColorStop(0.5, '#3f8cff'); grad.addColorStop(1, '#1d4e9e');
        prost(g, 0, 8, w, 38, grad, 6);
        for (let x = 8; x < w - 20; x += 36) { // pasy ostrzegawcze
          g.beginPath(); g.moveTo(x, 44); g.lineTo(x + 18, 10); g.lineTo(x + 30, 10); g.lineTo(x + 12, 44); g.closePath();
          g.fillStyle = ZOLTY; g.fill();
        }
        kreska(g, 5); g.strokeRect(0, 8, w, 38);
        // Łańcuchy w górę.
        g.strokeStyle = TUSZ; g.lineWidth = 5; g.setLineDash([10, 8]);
        for (const x of [30, w - 30]) { g.beginPath(); g.moveTo(x, 8); g.lineTo(x, -60); g.stroke(); }
        g.setLineDash([]);
        kolo(g, 30, 24, 7, PAPIER, 4); kolo(g, w - 30, 24, 7, PAPIER, 4);
        return;
      }
      // Dach / start / meta / taśma: bryła budynku z dachówkami na wierzchu.
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#5a3a8f'); grad.addColorStop(0.35, '#3d2768'); grad.addColorStop(1, '#241647');
      prost(g, 0, 26, w, h - 26, grad, 6);
      const gradDach = g.createLinearGradient(0, 0, 0, 34);
      if (typ === 'tasma') { gradDach.addColorStop(0, '#4a4a55'); gradDach.addColorStop(1, '#23232c'); }
      else if (typ === 'meta' || typ === 'start') { gradDach.addColorStop(0, '#f2e7c8'); gradDach.addColorStop(1, '#cbbd8f'); }
      else { gradDach.addColorStop(0, '#e86a4e'); gradDach.addColorStop(1, '#b33a26'); }
      prost(g, -2, 0, w + 4, 32, gradDach, 6);
      if (typ === 'tasma') {
        for (let x = 14; x < w; x += 52) { // strzałki taśmy
          g.beginPath(); g.moveTo(x, 6); g.lineTo(x + 24, 16); g.lineTo(x, 26); g.lineTo(x + 9, 16); g.closePath();
          g.fillStyle = ZOLTY; g.fill(); kreska(g, 3); g.stroke();
        }
        for (let x = 26; x < w; x += 52) kolo(g, x, 52, 11, '#8a8a96', 4);
      } else if (typ === 'meta' || typ === 'start') {
        for (let x = 0; x < w; x += 32) for (let y = 0; y < 32; y += 16)
          if ((x / 32 + y / 16) % 2 === 0) { g.fillStyle = TUSZ; g.fillRect(x, y, 32, 16); }
        kreska(g, 6); g.strokeRect(-2, 0, w + 4, 32);
      } else {
        kreska(g, 4); // dachówki: łuki w dwóch rzędach
        for (let x = -16; x < w + 16; x += 42) {
          g.beginPath(); g.arc(x + 21, 4, 21, 0.15, Math.PI - 0.15); g.stroke();
          g.beginPath(); g.arc(x, 20, 21, 0.15, Math.PI - 0.15); g.stroke();
        }
      }
      // Okna w ścianie pod dachem.
      const los = losZ(typ.length * 31 + 5);
      for (let wy = 58; wy < h - 34; wy += 52)
        for (let wx = 22; wx < w - 30; wx += 62)
          prost(g, wx, wy, 30, 36, los() < 0.5 ? '#ffd76a' : 'rgba(13,6,48,.6)', 4);
    });
  }
  const skrzynka = () => cache.skrzynka ||= plotno(160, 160, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#d99a55'); grad.addColorStop(1, '#a96f30');
    prost(g, 6, 6, w - 12, h - 12, grad, 7);
    prost(g, 26, 26, w - 52, h - 52, null, 6);
    kreska(g, 6);
    g.beginPath(); g.moveTo(6, 6); g.lineTo(w - 6, h - 6); g.moveTo(w - 6, 6); g.lineTo(6, h - 6); g.stroke();
    g.fillStyle = 'rgba(255,253,245,.35)'; g.fillRect(12, 12, w - 24, 14);
    for (const [x, y] of [[20, 20], [w - 20, 20], [20, h - 20], [w - 20, h - 20]]) kolo(g, x, y, 5, TUSZ, 0);
  });
  const beczka = () => cache.beczka ||= plotno(140, 180, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#8a5a2b'); grad.addColorStop(0.35, '#c98a4b'); grad.addColorStop(0.65, '#a96f30'); grad.addColorStop(1, '#6e451e');
    g.beginPath();
    g.moveTo(22, 8); g.quadraticCurveTo(2, h / 2, 22, h - 8); g.lineTo(w - 22, h - 8);
    g.quadraticCurveTo(w - 2, h / 2, w - 22, 8); g.closePath();
    g.fillStyle = grad; g.fill(); kreska(g, 7); g.stroke();
    kreska(g, 4); // klepki
    for (const t of [0.3, 0.5, 0.7]) { g.beginPath(); g.moveTo(w * t, 10); g.quadraticCurveTo(w * (t + (t - 0.5) * 0.16), h / 2, w * t, h - 10); g.stroke(); }
    for (const y of [34, h / 2, h - 34]) { // obręcze
      g.beginPath(); g.moveTo(10, y); g.quadraticCurveTo(w / 2, y + 12, w - 10, y);
      g.strokeStyle = '#3a3a44'; g.lineWidth = 13; g.stroke();
      g.strokeStyle = TUSZ; g.lineWidth = 3;
      g.beginPath(); g.moveTo(10, y - 7); g.quadraticCurveTo(w / 2, y + 5, w - 10, y - 7); g.stroke();
    }
    g.beginPath(); g.ellipse(w / 2, 10, w / 2 - 22, 10, 0, 0, 7); g.fillStyle = '#e0aa66'; g.fill(); kreska(g, 5); g.stroke();
  });
  const bariera = () => cache.bariera ||= plotno(120, 280, (g, w, h) => {
    // Słupki i pasiasta deska na wysokości głowy: pod nią tylko ślizg.
    for (const x of [14, w - 30]) prost(g, x, 60, 16, h - 60, '#6e451e', 5);
    const grad = g.createLinearGradient(0, 0, 0, 92);
    grad.addColorStop(0, PAPIER); grad.addColorStop(1, '#e8ddc0');
    prost(g, 2, 4, w - 4, 92, grad, 7);
    g.save(); g.beginPath(); g.rect(2, 4, w - 4, 92); g.clip();
    g.fillStyle = '#e8352b';
    for (let x = -60; x < w + 40; x += 52) {
      g.beginPath(); g.moveTo(x, 96); g.lineTo(x + 34, 4); g.lineTo(x + 60, 4); g.lineTo(x + 26, 96); g.closePath(); g.fill();
    }
    g.restore(); kreska(g, 7); g.strokeRect(2, 4, w - 4, 92);
    kolo(g, w / 2, 50, 17, ZOLTY, 5);
    g.fillStyle = TUSZ; g.font = '400 30px Dela,Onest,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('!', w / 2, 52);
  });
  const trampolina = () => cache.trampolina ||= plotno(200, 110, (g, w, h) => {
    kreska(g, 9); // nogi
    for (const x of [34, w - 34]) { g.beginPath(); g.moveTo(x, 52); g.lineTo(x - 12, h - 6); g.stroke(); }
    g.beginPath(); g.ellipse(w / 2, 42, w / 2 - 8, 34, 0, 0, 7);
    const grad = g.createRadialGradient(w / 2, 34, 10, w / 2, 42, w / 2);
    grad.addColorStop(0, '#ff8fb8'); grad.addColorStop(0.7, ROZ); grad.addColorStop(1, '#b3125c');
    g.fillStyle = grad; g.fill(); kreska(g, 7); g.stroke();
    g.beginPath(); g.ellipse(w / 2, 40, w / 2 - 34, 20, 0, 0, 7);
    g.fillStyle = '#2a1160'; g.fill(); kreska(g, 5); g.stroke();
    g.fillStyle = PAPIER; g.font = '400 26px Dela,Onest,sans-serif'; g.textAlign = 'center';
    g.fillText('▲▲', w / 2, 50);
  });
  const boost = () => cache.boost ||= plotno(200, 90, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, 'rgba(0,194,217,.15)'); grad.addColorStop(1, 'rgba(0,194,217,.75)');
    prost(g, 4, 18, w - 8, 54, grad, 6);
    for (let i = 0; i < 3; i++) {
      const x = 26 + i * 56;
      g.beginPath(); g.moveTo(x, 26); g.lineTo(x + 34, 45); g.lineTo(x, 64); g.lineTo(x + 13, 45); g.closePath();
      g.fillStyle = i === 2 ? ZOLTY : PAPIER; g.fill(); kreska(g, 4); g.stroke();
    }
    g.fillStyle = 'rgba(255,253,245,.8)';
    for (const [x, y] of [[16, 12], [70, 8], [140, 12], [180, 6]]) { g.beginPath(); g.arc(x, y, 3.5, 0, 7); g.fill(); }
  });
  const mlotGlowa = () => cache.mlot ||= plotno(190, 190, (g, w, h) => {
    const grad = g.createRadialGradient(70, 62, 12, 95, 95, 92);
    grad.addColorStop(0, '#f2f2f7'); grad.addColorStop(0.55, '#9a9aa8'); grad.addColorStop(1, '#55555f');
    kolo(g, 95, 95, 84, grad, 8);
    // Pasy ostrzegawcze na kuli.
    g.save(); g.beginPath(); g.arc(95, 95, 80, 0, 7); g.clip();
    g.fillStyle = ZOLTY; g.fillRect(8, 78, w - 16, 34);
    g.fillStyle = TUSZ;
    for (let x = -10; x < w; x += 44) {
      g.beginPath(); g.moveTo(x, 112); g.lineTo(x + 22, 78); g.lineTo(x + 40, 78); g.lineTo(x + 18, 112); g.closePath(); g.fill();
    }
    g.restore(); kolo(g, 95, 95, 84, null, 8);
    kolo(g, 62, 56, 17, 'rgba(255,255,255,.75)', 0);
    for (let i = 0; i < 8; i++) { // nity
      const a = i / 8 * Math.PI * 2;
      kolo(g, 95 + Math.cos(a) * 66, 95 + Math.sin(a) * 66, 6, '#3a3a44', 3);
    }
  });
  const brama = () => cache.brama ||= plotno(420, 520, (g, w, h) => {
    for (const x of [26, w - 66]) { // słupy w szachownicę
      for (let y = 90; y < h; y += 40) {
        prost(g, x, y, 40, 40, (y / 40) % 2 ? TUSZ : PAPIER, 4);
      }
    }
    const grad = g.createLinearGradient(0, 0, 0, 110);
    grad.addColorStop(0, '#ffd76a'); grad.addColorStop(1, '#e8a00c');
    prost(g, 4, 6, w - 8, 104, grad, 8);
    g.fillStyle = TUSZ; g.font = '400 64px Dela,Onest,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('META', w / 2, 60);
    // Girlanda chorągiewek pod belką.
    const kolory = ['#ff5b45', ZOLTY, '#19b36b', '#3f8cff', ROZ, CYJAN];
    kreska(g, 4); g.beginPath(); g.moveTo(50, 112); g.quadraticCurveTo(w / 2, 168, w - 50, 112); g.stroke();
    for (let i = 0; i < 9; i++) {
      const t = (i + 0.5) / 9, x = 50 + (w - 100) * t, y = 112 + Math.sin(t * Math.PI) * 40;
      g.beginPath(); g.moveTo(x - 17, y); g.lineTo(x + 17, y); g.lineTo(x, y + 38); g.closePath();
      g.fillStyle = kolory[i % kolory.length]; g.fill(); kreska(g, 4); g.stroke();
    }
    kolo(g, 46, 26, 15, ROZ, 5); kolo(g, w - 46, 26, 15, CYJAN, 5);
  });
  const lampki = () => cache.lampki ||= plotno(512, 110, (g, w) => {
    const kolory = ['#ff5b45', ZOLTY, '#19b36b', '#3f8cff', ROZ, CYJAN];
    kreska(g, 4);
    g.beginPath(); g.moveTo(0, 6); g.quadraticCurveTo(w / 4, 62, w / 2, 10);
    g.quadraticCurveTo(w * 0.75, 62, w, 6); g.stroke();
    for (let i = 0; i < 12; i++) {
      const t = (i + 0.5) / 12, x = w * t;
      const y = 8 + Math.abs(Math.sin(t * Math.PI * 2)) * 34;
      const grad = g.createRadialGradient(x, y + 14, 2, x, y + 14, 26);
      grad.addColorStop(0, kolory[i % 6]); grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.globalAlpha = 0.55; g.fillStyle = grad; g.fillRect(x - 26, y - 12, 52, 52); g.globalAlpha = 1;
      kolo(g, x, y + 14, 10, kolory[i % 6], 4);
      kolo(g, x - 3, y + 10, 3.5, 'rgba(255,255,255,.85)', 0);
    }
  });
  // --- efekty ---
  const kurz = () => cache.kurz ||= plotno(140, 90, g => {
    const los = losZ(9);
    for (let i = 0; i < 9; i++) {
      const x = 24 + los() * 92, y = 34 + los() * 34, r = 13 + los() * 20;
      const grad = g.createRadialGradient(x, y, 2, x, y, r);
      grad.addColorStop(0, 'rgba(255,253,245,.75)'); grad.addColorStop(1, 'rgba(255,253,245,0)');
      g.fillStyle = grad; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  });
  const blysk = () => cache.blysk ||= plotno(140, 140, g => {
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2, r = i % 2 ? 26 : 64;
      const x = 70 + Math.cos(a) * r, y = 70 + Math.sin(a) * r;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath(); g.fillStyle = ZOLTY; g.fill(); kreska(g, 6); g.stroke();
    kolo(g, 70, 70, 17, PAPIER, 5);
  });
  const konfetti = i => cache['konf' + i] ||= plotno(36, 22, g => {
    const kolory = ['#ff5b45', ZOLTY, '#19b36b', '#3f8cff', ROZ, CYJAN];
    prost(g, 3, 3, 30, 16, kolory[i % 6], 4);
  });
  const cien = () => cache.cien ||= plotno(160, 44, g => {
    const grad = g.createRadialGradient(80, 22, 4, 80, 22, 78);
    grad.addColorStop(0, 'rgba(10,5,30,.55)'); grad.addColorStop(1, 'rgba(10,5,30,0)');
    g.fillStyle = grad; g.beginPath(); g.ellipse(80, 22, 78, 20, 0, 0, 7); g.fill();
  });

  // --- stworek z kreatora w pozach wyścigu ---
  // poza: 'bieg' (klatka 0–3), 'skok', 'spadanie', 'slizg', 'potkniety', 'meta', 'stoi'.
  function stworek(postac, poza = 'bieg', klatka = 0) {
    const p = typeof postacGracza === 'function' ? postacGracza(postac) : postac;
    const klucz = ['stw', p.ksztalt, p.kolor, p.oczy, p.dodatek, poza, klatka].join('-');
    return cache[klucz] ||= plotno(220, 220, g => {
      const ks = POSTAC.ksztalty.find(k => k.id === p.ksztalt) || POSTAC.ksztalty[0];
      const kolor = kolorPostaci(p);
      const slizg = poza === 'slizg';
      const cx = 112, grunt = 204;
      const wysCiala = slizg ? 74 : 118, szerCiala = slizg ? 128 : 96;
      const dol = grunt - (poza === 'skok' || poza === 'spadanie' ? 26 : 34);
      const gora = dol - wysCiala;
      g.save();
      if (poza === 'potkniety') { g.translate(cx, grunt - 40); g.rotate(-0.5); g.translate(-cx, -(grunt - 40)); }
      if (slizg) { g.translate(cx, grunt); g.rotate(-0.1); g.translate(-cx, -grunt); }
      // Szalik powiewający za plecami (kolor dopełniający).
      const szalik = { czerwony: CYJAN, niebieski: ROZ, zielony: ZOLTY, rozowy: '#3f8cff', bialy: ROZ,
        fioletowy: ZOLTY, pomaranczowy: '#3f8cff', blekitny: ROZ, limonkowy: '#9b6bff', brazowy: CYJAN }[p.kolor] || ROZ;
      const fala = poza === 'bieg' ? Math.sin(klatka * 1.7) * 9 : 0;
      g.beginPath();
      g.moveTo(cx - szerCiala * 0.32, gora + wysCiala * 0.3);
      g.quadraticCurveTo(cx - szerCiala * 0.85, gora + wysCiala * 0.22 + fala, cx - szerCiala * 1.05, gora + wysCiala * 0.42 + fala);
      g.quadraticCurveTo(cx - szerCiala * 0.8, gora + wysCiala * 0.52 + fala, cx - szerCiala * 0.3, gora + wysCiala * 0.46);
      g.closePath(); g.fillStyle = szalik; g.fill(); kreska(g, 6); g.stroke();
      // Nogi z butami: bieg ma 4 klatki, skok podkurczone, ślizg wyprostowane w przód.
      const noga = (biodroX, stopaX, stopaY, kolanoX, kolanoY) => {
        kreska(g, 15);
        g.beginPath(); g.moveTo(biodroX, dol - 8); g.lineTo(kolanoX, kolanoY); g.lineTo(stopaX, stopaY); g.stroke();
        g.beginPath(); g.ellipse(stopaX + 8, stopaY + 3, 17, 9, 0, 0, 7);
        g.fillStyle = PAPIER; g.fill(); kreska(g, 5); g.stroke();
        g.fillStyle = ROZ; g.fillRect(stopaX - 6, stopaY + 6, 30, 6);
      };
      const faza = klatka / 4 * Math.PI * 2;
      if (poza === 'bieg') {
        for (const s of [0, Math.PI]) {
          const dx = Math.sin(faza + s) * 42, dy = Math.max(0, Math.cos(faza + s)) * -26;
          noga(cx + (s ? -12 : 12), cx + dx, grunt - 6 + dy, cx + dx * 0.55 + 12, grunt - 34 + dy * 0.5);
        }
      } else if (poza === 'skok') {
        noga(cx - 14, cx - 34, grunt - 18, cx - 6, grunt - 40);
        noga(cx + 16, cx + 40, grunt - 30, cx + 34, grunt - 52);
      } else if (poza === 'spadanie') {
        noga(cx - 14, cx - 30, grunt - 2, cx - 22, grunt - 30);
        noga(cx + 16, cx + 38, grunt - 8, cx + 28, grunt - 36);
      } else if (slizg) {
        noga(cx + 18, cx + 78, grunt - 8, cx + 52, grunt - 14);
        noga(cx - 2, cx + 56, grunt - 2, cx + 30, grunt - 6);
      } else if (poza === 'meta') {
        noga(cx - 14, cx - 26, grunt - 6, cx - 18, grunt - 32);
        noga(cx + 16, cx + 30, grunt - 6, cx + 22, grunt - 32);
      } else {
        noga(cx - 14, cx - 24, grunt - 6, cx - 18, grunt - 32);
        noga(cx + 16, cx + 28, grunt - 6, cx + 22, grunt - 32);
      }
      // Tułów: kształt z kreatora, gradient i jasny brzuszek.
      g.save();
      g.translate(cx - szerCiala / 2, gora); g.scale(szerCiala / 100, wysCiala / 112);
      const sciezka = typeof Path2D === 'function' ? new Path2D(ks.d) : null;
      const grad = g.createLinearGradient(0, 0, 0, 112);
      grad.addColorStop(0, jasniej(kolor, 0.32)); grad.addColorStop(0.55, kolor); grad.addColorStop(1, ciemniej(kolor, 0.22));
      if (sciezka) {
        g.fillStyle = grad; g.fill(sciezka);
        g.save(); g.clip(sciezka);
        g.beginPath(); g.ellipse(56, 86, 30, 26, 0, 0, 7);
        g.fillStyle = 'rgba(255,253,245,.5)'; g.fill();
        g.beginPath(); g.ellipse(34, 26, 20, 13, -0.5, 0, 7);
        g.fillStyle = 'rgba(255,255,255,.55)'; g.fill();
        g.restore();
        kreska(g, 7); g.stroke(sciezka);
      }
      g.restore();
      // Ręce.
      const reka = (x1, y1, x2, y2) => {
        kreska(g, 13); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        kolo(g, x2, y2, 11, PAPIER, 5);
      };
      const ramieY = gora + wysCiala * 0.52;
      if (poza === 'bieg') {
        reka(cx - szerCiala * 0.3, ramieY, cx - szerCiala * 0.3 + Math.sin(faza + Math.PI) * 34, ramieY + 30);
        reka(cx + szerCiala * 0.34, ramieY, cx + szerCiala * 0.34 + Math.sin(faza) * 34, ramieY + 30);
      } else if (poza === 'meta') {
        reka(cx - szerCiala * 0.3, ramieY, cx - szerCiala * 0.72, gora - 34);
        reka(cx + szerCiala * 0.34, ramieY, cx + szerCiala * 0.78, gora - 38);
      } else if (poza === 'skok' || poza === 'spadanie') {
        reka(cx - szerCiala * 0.3, ramieY, cx - szerCiala * 0.75, ramieY - 34);
        reka(cx + szerCiala * 0.34, ramieY, cx + szerCiala * 0.8, ramieY - 26);
      } else if (slizg) {
        reka(cx - szerCiala * 0.2, ramieY, cx - szerCiala * 0.62, ramieY + 26);
        reka(cx + szerCiala * 0.3, ramieY, cx + szerCiala * 0.55, ramieY + 30);
      } else {
        reka(cx - szerCiala * 0.3, ramieY, cx - szerCiala * 0.55, ramieY + 34);
        reka(cx + szerCiala * 0.34, ramieY, cx + szerCiala * 0.6, ramieY + 34);
      }
      // Oczy patrzą w prawo (kierunek biegu), mina zależna od pozy.
      const ey = gora + (ks.y / 112) * wysCiala;
      const oko = (x, r) => {
        kolo(g, x, ey, r, '#fff', 5);
        kolo(g, x + r * 0.42, ey + 1, r * 0.46, TUSZ, 0);
        kolo(g, x + r * 0.58, ey - r * 0.2, r * 0.16, '#fff', 0);
      };
      if (poza === 'potkniety') {
        kreska(g, 6);
        for (const x of [cx - 13, cx + 17]) {
          g.beginPath(); g.moveTo(x - 8, ey - 8); g.lineTo(x + 8, ey + 8);
          g.moveTo(x + 8, ey - 8); g.lineTo(x - 8, ey + 8); g.stroke();
        }
      } else if (p.oczy === 'jedno') oko(cx + 6, 19);
      else if (p.oczy === 'usmiech' && poza !== 'bieg') {
        kreska(g, 7);
        for (const x of [cx - 14, cx + 18]) { g.beginPath(); g.arc(x, ey + 4, 11, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); }
      } else if (p.oczy === 'wielkie') { oko(cx - 14, 16); oko(cx + 19, 16); }
      else if (p.oczy === 'zez') { oko(cx - 12, 12); oko(cx + 17, 12); }
      else { oko(cx - 13, 12.5); oko(cx + 18, 12.5); }
      // Rumieńce i mina.
      g.fillStyle = 'rgba(255,90,120,.5)';
      g.beginPath(); g.ellipse(cx - 30, ey + 24, 11, 7, 0, 0, 7); g.fill();
      g.beginPath(); g.ellipse(cx + 36, ey + 24, 11, 7, 0, 0, 7); g.fill();
      kreska(g, 6); g.beginPath();
      if (poza === 'meta' || poza === 'skok') { g.arc(cx + 4, ey + 24, 15, 0.15, Math.PI - 0.15); }
      else if (poza === 'potkniety') { g.arc(cx + 4, ey + 40, 11, Math.PI * 1.15, Math.PI * 1.85); }
      else if (poza === 'bieg') { g.ellipse(cx + 6, ey + 28, 9, 12, 0, 0, 7); }
      else { g.arc(cx + 4, ey + 22, 13, 0.2, Math.PI - 0.2); }
      g.stroke();
      // Dodatek z kreatora na górze kształtu.
      const gy = gora + (ks.gora / 112) * wysCiala, gx = cx;
      if (p.dodatek === 'czapka') {
        g.beginPath(); g.moveTo(gx + 4, gy - 52); g.lineTo(gx + 30, gy + 8); g.lineTo(gx - 24, gy + 8); g.closePath();
        g.fillStyle = ZOLTY; g.fill(); kreska(g, 6); g.stroke();
        kolo(g, gx + 4, gy - 54, 10, ROZ, 5);
      } else if (p.dodatek === 'korona') {
        g.beginPath();
        g.moveTo(gx - 30, gy + 10); g.lineTo(gx - 34, gy - 24); g.lineTo(gx - 12, gy - 6);
        g.lineTo(gx, gy - 32); g.lineTo(gx + 14, gy - 6); g.lineTo(gx + 34, gy - 24); g.lineTo(gx + 30, gy + 10);
        g.closePath(); g.fillStyle = ZOLTY; g.fill(); kreska(g, 6); g.stroke();
        kolo(g, gx, gy - 2, 6, ROZ, 4);
      } else if (p.dodatek === 'kokarda') {
        for (const s of [-1, 1]) {
          g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx + s * 38, gy - 20); g.lineTo(gx + s * 38, gy + 18); g.closePath();
          g.fillStyle = ROZ; g.fill(); kreska(g, 6); g.stroke();
        }
        kolo(g, gx, gy, 10, ZOLTY, 5);
      } else if (p.dodatek === 'daszek') {
        g.beginPath(); g.arc(gx, gy + 10, 38, Math.PI, 0); g.closePath();
        g.fillStyle = '#3f8cff'; g.fill(); kreska(g, 6); g.stroke();
        g.beginPath(); g.ellipse(gx + 48, gy + 12, 30, 9, 0.12, 0, 7);
        g.fillStyle = TUSZ; g.fill(); kreska(g, 5); g.stroke();
      } else if (p.dodatek === 'rogi') {
        for (const s of [-1, 1]) {
          g.beginPath(); g.moveTo(gx + s * 24, gy + 8);
          g.quadraticCurveTo(gx + s * 46, gy - 18, gx + s * 36, gy - 40);
          g.quadraticCurveTo(gx + s * 20, gy - 22, gx + s * 12, gy + 2); g.closePath();
          g.fillStyle = PAPIER; g.fill(); kreska(g, 6); g.stroke();
        }
      } else if (p.dodatek === 'kwiatek') {
        for (let i = 0; i < 5; i++) {
          const a = i / 5 * Math.PI * 2;
          kolo(g, gx + 30 + Math.cos(a) * 15, gy - 6 + Math.sin(a) * 15, 12, '#ff9ccf', 5);
        }
        kolo(g, gx + 30, gy - 6, 9, ZOLTY, 5);
      }
      g.restore();
    });
  }

  // Katalog zasobów: arkusz do obejrzenia grafiki osobno (zrzut w raporcie / podgląd).
  function arkusz(g, w, h) {
    g.fillStyle = '#241647'; g.fillRect(0, 0, w, h);
    g.drawImage(niebo(), 0, 0, w, h * 0.42);
    g.drawImage(budynkiDal(), 0, h * 0.42 - 150, w, 150);
    g.drawImage(dachyBlisko(), 0, h * 0.42 - 110, w, 110);
    g.drawImage(fajerwerk(0), w * 0.08, 8, 150, 150);
    g.drawImage(fajerwerk(1), w * 0.72, 2, 170, 170);
    g.drawImage(lampki(), w * 0.3, 6, 420, 90);
    const opis = (tekst, x, y) => {
      g.font = '700 17px Onest,sans-serif'; g.textAlign = 'center';
      g.strokeStyle = TUSZ; g.lineWidth = 4; g.strokeText(tekst, x, y);
      g.fillStyle = PAPIER; g.fillText(tekst, x, y);
    };
    opis('niebo + fajerwerki + budynki (paralaksa)', w / 2, h * 0.42 + 24);
    const y1 = h * 0.42 + 40;
    const zasoby = [
      ['dach', platforma('dach'), 176, 96], ['deski', platforma('deski'), 176, 96],
      ['taśma', platforma('tasma'), 176, 96], ['ruchoma', platforma('ruchoma'), 176, 96],
      ['skrzynka', skrzynka(), 92, 92], ['beczka', beczka(), 74, 96],
      ['bariera', bariera(), 52, 110], ['trampolina', trampolina(), 150, 82],
      ['boost', boost(), 150, 68], ['młot', mlotGlowa(), 96, 96],
    ];
    let x = 18;
    for (const [nazwa, img, iw, ih] of zasoby) {
      if (x + iw > w - 10) break;
      g.drawImage(img, x, y1 + 110 - ih, iw, ih);
      opis(nazwa, x + iw / 2, y1 + 132);
      x += iw + 16;
    }
    const y2 = y1 + 150;
    g.drawImage(brama(), 24, y2, 150, 186); opis('brama mety', 99, y2 + 206);
    const pozy = [['bieg', 0], ['bieg', 1], ['bieg', 2], ['bieg', 3], ['skok', 0], ['slizg', 0], ['potkniety', 0], ['meta', 0]];
    pozy.forEach(([poza, kl], i) => {
      const postac = { ksztalt: POSTAC.ksztalty[i % 6].id, kolor: POSTAC.kolory[i % 10].id,
        oczy: POSTAC.oczy[i % 5].id, dodatek: POSTAC.dodatki[i % 7].id };
      const px = 210 + i * ((w - 230) / 8);
      g.drawImage(cieni(), px + 6, y2 + 168, 92, 25);
      g.drawImage(stworek(postac, poza, kl), px, y2, 104, 104);
      opis(poza + (poza === 'bieg' ? ' ' + (kl + 1) : ''), px + 52, y2 + 122);
      // Druga postać w tej samej pozie, inny kształt/kolor — widać kreator.
      const inna = { ksztalt: POSTAC.ksztalty[(i + 3) % 6].id, kolor: POSTAC.kolory[(i + 5) % 10].id,
        oczy: 'zwykle', dodatek: 'brak' };
      g.drawImage(stworek(inna, poza, kl), px, y2 + 128, 78, 78);
    });
    g.drawImage(kurz(), w - 190, y2 + 150, 120, 77); opis('kurz', w - 130, y2 + 246);
    g.drawImage(blysk(), w - 300, y2 + 140, 86, 86); opis('błysk', w - 257, y2 + 246);
  }
  const cieni = cien;
  function przygotuj() {
    niebo(); budynkiDal(); dachyBlisko(); lampki(); brama(); skrzynka(); beczka(); bariera();
    trampolina(); boost(); mlotGlowa(); kurz(); blysk(); cien();
    for (let i = 0; i < 4; i++) fajerwerk(i);
    for (const t of ['dach', 'deski', 'tasma', 'ruchoma', 'start', 'meta']) platforma(t);
    return true;
  }
  return { przygotuj, arkusz, niebo, fajerwerk, budynkiDal, dachyBlisko, platforma,
    skrzynka, beczka, bariera, trampolina, boost, mlotGlowa, brama, lampki,
    kurz, blysk, konfetti, cien, stworek };
})();
if (typeof module !== 'undefined') module.exports = WYSCIG_GRAFIKA;
