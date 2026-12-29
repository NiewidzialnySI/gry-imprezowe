// Kolory 3D: podłoga z kolorowych kafli widziana z góry pod kątem (Three.js tylko na hoście),
// postacie graczy zbudowane z wyborów kreatora (gry/kolory-model.js), złe kafle zapadają się.
// Symulacja tylko na hoście (stały krok 60/s, logika gry/kolory-logika.js). Telefon wysyła
// kierunek drążka przy zmianie i co 200 ms podczas trzymania oraz zdarzenia „Pchnij”
// i zamrożenia; host wysyła widoki tylko przy zmianie fali, spadnięciu, zamrożeniu i końcu rundy.
// Telefon nie pobiera Three.js: plik vendor/three.module.min.js ładuje leniwie tylko ekran gry.
(() => {
  const K = KOLORY_GRA;
  let A = null, raf = 0, ostatni = 0, akumulator = 0, biezacy = null, ladowaniePchniecia = 0;
  let dzwFala = '', dzwZywi = {}; // dźwięki z ekranu hosta: poprzednie wartości do wykrywania zdarzeń
  const botAkcja = {}; // id -> czas ostatniej próby pchnięcia/zamrożenia bota
  const pchniecia = {}; // id -> czas pchnięcia (animacja pierścienia na TV)
  let THREE = null, ladowanieThree = null, scena = null, pudelkoSceny = null;

  function zdarzenia(S, lista) {
    const r = S.runda;
    for (const z of lista) {
      if (z.typ === 'runda') { r.rundaOd = Date.now(); if (z.id) A?.punkty(z.id, 'kolory', 5); DZWIEK.efekt(z.id ? 'wygrana' : 'koniec'); }
      if (z.typ === 'koniec') { A?.punkty(z.id, 'kolory', 10); DZWIEK.efekt('wygrana'); }
    }
    if (lista.length) A?.zmiana();
  }

  // Pętla hosta: fizyka stałym krokiem, rysowanie 3D co klatkę, widoki do telefonów tylko na zdarzeniach.
  function petla(teraz) {
    raf = requestAnimationFrame(petla);
    const S = biezacy, r = S?.runda;
    DZWIEK.muzyka(!!r && (r.faza === 'fala' || r.faza === 'spad') && !!scena);
    if (!r || (r.faza !== 'fala' && r.faza !== 'spad')) { ostatni = teraz; return; }
    if (scena && !scena.pudelko.isConnected && !document.getElementById('kol-scena')) { sprzatajScene(); biezacy = null; ostatni = teraz; return; }
    akumulator += Math.min(100, teraz - (ostatni || teraz)); ostatni = teraz;
    const krokMs = 1000 / 60;
    while (akumulator >= krokMs) {
      akumulator -= krokMs;
      const t = Date.now();
      for (const id of r.gracze) {
        if (!S.gracze[id]?.dev?.startsWith('bot')) continue;
        const w = K.botWejscie(r, id, t); K.wejscie(r, id, w.x, w.y, t);
        if (t - (botAkcja[id] || 0) > 700) {
          botAkcja[id] = t;
          if (K.botPchnij(r, id, t)) { K.pchnij(r, id, t); pchniecia[id] = t; DZWIEK.efekt('pchnij'); }
          if (!r.stan[id].zywy && !r.stan[id].mrozUzyte) { const cel = K.zamroz(r, id, null, t); if (cel) { DZWIEK.efekt('mroz'); A?.zmiana(); } }
        }
      }
      zdarzenia(S, K.krok(r, krokMs, t));
      if (r.faza !== 'fala' && r.faza !== 'spad') break;
    }
    rysujScene(S, teraz);
    const pasek = document.getElementById('kol-pasek');
    if (pasek && r.faza === 'fala') pasek.style.width = Math.max(0, Math.min(100, (r.koniecFali - Date.now()) / r.czasMs * 100)) + '%';
  }
  const startPetli = S => { biezacy = S; if (!raf) { ostatni = 0; raf = requestAnimationFrame(petla); } };

  // ---------- Scena 3D (tylko host) ----------
  const TUSZ = 0x17130f, PAPIER = 0xfffdf5;
  function wczytajThree() {
    if (!ladowanieThree) ladowanieThree = import(new URL('vendor/three.module.min.js', document.baseURI).href).then(m => (THREE = m));
    return ladowanieThree;
  }
  function sprzatajScene() {
    DZWIEK.muzyka(false);
    if (!scena) return;
    scena.renderer.dispose();
    scena.renderer.forceContextLoss?.();
    scena = null;
  }
  const material = (kolor, opcje = {}) => new THREE.MeshLambertMaterial({ color: kolor, ...opcje });

  function etykieta(imie) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
    const g = cv.getContext('2d');
    g.fillStyle = '#fffdf5'; g.fillRect(0, 0, 256, 64);
    g.strokeStyle = '#17130f'; g.lineWidth = 8; g.strokeRect(4, 4, 248, 56);
    g.fillStyle = '#17130f'; g.font = '700 34px Onest, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(imie, 128, 34, 230);
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
    s.scale.set(0.82, 0.205, 1); s.renderOrder = 5;
    return s;
  }

  // Postać 3D z kreatora: ciało z prostej bryły, czarna obrysówka, oczy, mina i dodatek.
  function zbudujPostac(model) {
    const grupa = new THREE.Group();
    const { cialo } = model, h = cialo.sy;
    let geo;
    if (cialo.bryla === 'kula') geo = new THREE.SphereGeometry(1, 20, 14);
    else if (cialo.bryla === 'szescian') geo = new THREE.BoxGeometry(1, 1, 1);
    else if (cialo.bryla === 'stozek') geo = new THREE.ConeGeometry(1, 1, cialo.boki || 20);
    else if (cialo.bryla === 'walec') geo = new THREE.CylinderGeometry(cialo.gora || 1, 1, 1, cialo.boki || 20);
    else geo = new THREE.ConeGeometry(1, 1, 5); // gwiazda: dwa stożki wierzchołkami na zewnątrz
    const matCiala = material(model.kolor);
    const czesci = [];
    if (cialo.bryla === 'gwiazda') {
      const gora = new THREE.Mesh(geo, matCiala); gora.scale.set(cialo.sx, h * 0.62, cialo.sz); gora.position.y = h * 0.69;
      const dol = new THREE.Mesh(geo, matCiala); dol.scale.set(cialo.sx, h * 0.62, cialo.sz); dol.rotation.x = Math.PI; dol.position.y = h * 0.31;
      czesci.push(gora, dol);
    } else {
      const cialoMesh = new THREE.Mesh(geo, matCiala);
      cialoMesh.scale.set(cialo.sx, h, cialo.sz); cialoMesh.position.y = h / 2;
      if (cialo.bryla === 'stozek') cialoMesh.rotation.y = Math.PI / 4;
      czesci.push(cialoMesh);
      if (cialo.czubek) { // kropla: mały czubek na górze kuli
        const czubek = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.3, 14), matCiala);
        czubek.position.y = h + 0.08; czesci.push(czubek);
      }
    }
    for (const czesc of czesci) {
      const obrys = new THREE.Mesh(czesc.geometry, new THREE.MeshBasicMaterial({ color: TUSZ, side: THREE.BackSide }));
      obrys.scale.copy(czesc.scale).multiplyScalar(1.07); obrys.position.copy(czesc.position); obrys.rotation.copy(czesc.rotation);
      grupa.add(obrys, czesc);
    }
    // Oczy i mina z przodu postaci (strona kamery, +z).
    const twarz = new THREE.Group(), yOczu = h * 0.62, zTwarzy = cialo.sz * 0.92;
    const bialy = material(PAPIER), czarny = material(TUSZ);
    const oko = (x, promien, dx) => {
      const bialko = new THREE.Mesh(new THREE.SphereGeometry(promien, 14, 10), bialy);
      bialko.scale.z = 0.45; bialko.position.set(x, yOczu, zTwarzy);
      const zrenica = new THREE.Mesh(new THREE.SphereGeometry(promien * 0.48, 10, 8), czarny);
      zrenica.scale.z = 0.4; zrenica.position.set(x + dx, yOczu, zTwarzy + promien * 0.4);
      twarz.add(bialko, zrenica);
    };
    const op = model.oczyPar;
    if (op.luki) for (const x of [-0.15, 0.15]) {
      const luk = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.022, 6, 14, Math.PI), czarny);
      luk.position.set(x, yOczu - 0.02, zTwarzy + 0.02); twarz.add(luk);
    } else if (op.liczba === 1) oko(0, op.promien, 0);
    else { oko(-0.15, op.promien, op.zrenica); oko(0.15, op.promien, -op.zrenica); }
    const mina = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 16, Math.PI), czarny);
    mina.rotation.z = Math.PI; mina.position.set(0, h * 0.42, zTwarzy + 0.02); twarz.add(mina);
    grupa.add(twarz);
    // Dodatek na górze ciała.
    const dod = new THREE.Group(), yGory = h + (cialo.czubek ? 0.16 : 0.02);
    const zolty = material(0xffc700), czerwony = material(0xff5b45);
    if (model.dodatek === 'czapka') {
      const stozek = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.5, 16), zolty); stozek.position.y = yGory + 0.22; stozek.rotation.z = 0.16;
      const pompon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), czerwony); pompon.position.set(-0.08, yGory + 0.48, 0);
      dod.add(stozek, pompon);
    } else if (model.dodatek === 'korona') {
      const obrecz = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.18, 16, 1, true), zolty); obrecz.position.y = yGory + 0.08;
      dod.add(obrecz);
      for (let i = 0; i < 5; i++) {
        const zab = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 6), zolty);
        const kat = i / 5 * Math.PI * 2;
        zab.position.set(Math.cos(kat) * 0.26, yGory + 0.26, Math.sin(kat) * 0.26); dod.add(zab);
      }
    } else if (model.dodatek === 'kokarda') {
      for (const znak of [-1, 1]) {
        const skrzydlo = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 10), czerwony);
        skrzydlo.rotation.z = znak * Math.PI / 2.3; skrzydlo.position.set(znak * 0.18, yGory + 0.1, 0); dod.add(skrzydlo);
      }
      const srodek = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), zolty); srodek.position.y = yGory + 0.1; dod.add(srodek);
    } else if (model.dodatek === 'daszek') {
      const kopula = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), material(0x3f8cff));
      kopula.position.y = yGory - 0.04;
      const daszek = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.3), material(TUSZ));
      daszek.position.set(0, yGory - 0.02, 0.38); dod.add(kopula, daszek);
    } else if (model.dodatek === 'rogi') {
      for (const znak of [-1, 1]) {
        const rog = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.42, 10), material(PAPIER));
        rog.rotation.z = -znak * 0.45; rog.position.set(znak * 0.26, yGory + 0.14, 0); dod.add(rog);
      }
    } else if (model.dodatek === 'kwiatek') {
      const kwiat = new THREE.Group(); kwiat.position.set(0.3, yGory + 0.08, 0.12);
      for (let i = 0; i < 5; i++) {
        const platek = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), material(0xff9ccf));
        const kat = i / 5 * Math.PI * 2;
        platek.position.set(Math.cos(kat) * 0.13, Math.sin(kat) * 0.13, 0); kwiat.add(platek);
      }
      const srodek = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), zolty); srodek.position.z = 0.05; kwiat.add(srodek);
      dod.add(kwiat);
    }
    grupa.add(dod);
    return grupa;
  }

  // Trzy wyglądy sceny do wyboru (?styl=a|b|c w adresie albo localStorage „gry-kolory-styl”).
  // a: papierowa makieta, b: neonowa arena, c: płaski widok z góry z grubym obrysem.
  const STYLE = {
    a: { kamY: 1.12, kamZ: .98, tilt: -.62, kafel: .92, rim: 1.0, rimKol: PAPIER, plyta: 0x241d16, tlo: 'rgba(23,19,15,.28)', basic: false, hemi: [0xfffdf5, 0x7a6a58, 1.5], slonce: 1.35 },
    b: { kamY: 1.35, kamZ: .78, tilt: -.85, kafel: .84, rim: .86, rimKol: 0x000000, plyta: 0x07041a, tlo: '#150b3a', basic: true, hemi: [0xffffff, 0x8888ff, 1.4], slonce: 1.0 },
    c: { kamY: 1.7, kamZ: .22, tilt: -1.28, kafel: .94, rim: 1.04, rimKol: TUSZ, plyta: 0xfffdf5, tlo: '#fffdf5', basic: false, hemi: [0xffffff, 0xcfc6b4, 1.9], slonce: .5 },
  };
  const stylSceny = () => { let k = 'a'; try { k = new URLSearchParams(location.search).get('styl') || localStorage.getItem('gry-kolory-styl') || 'a'; } catch {} return STYLE[k] || STYLE.a; };

  function initSceny(pudelko, S) {
    if (scena?.pudelko === pudelko && scena.kolumny === S.runda.kolumny && scena.wiersze === S.runda.wiersze) return;
    sprzatajScene();
    wczytajThree().then(() => {
      if (!pudelko.isConnected || scena?.pudelko === pudelko) return;
      const r = S.runda;
      const stl = stylSceny(); pudelko.style.background = stl.tlo;
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setClearColor(0x000000, 0);
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.25));
      renderer.domElement.className = 'kol-canvas3d';
      renderer.domElement.setAttribute('role', 'img');
      renderer.domElement.setAttribute('aria-label', 'Podłoga z kolorowych kafli w 3D');
      pudelko.replaceChildren(renderer.domElement);
      const scene = new THREE.Scene();
            scene.add(new THREE.HemisphereLight(...stl.hemi));
      const slonce = new THREE.DirectionalLight(0xffffff, stl.slonce);
      slonce.position.set(4, 10, 6); scene.add(slonce);
      const camera = new THREE.PerspectiveCamera(42, 16 / 10, 0.1, 100);
      // Podłoga pod kafami: ciemna płyta z czarną kreską, dziury po zapadniętych kaflach widać na jej tle.
      const plyta = new THREE.Mesh(new THREE.BoxGeometry(r.kolumny + 0.7, 0.24, r.wiersze + 0.7), material(stl.plyta));
      plyta.position.set(r.kolumny / 2, -0.32, r.wiersze / 2); scene.add(plyta);
      const geoKaf = new THREE.BoxGeometry(stl.kafel, 0.2, stl.kafel);
      const geoKraw = new THREE.EdgesGeometry(geoKaf);
      const geoRamka = new THREE.BoxGeometry(stl.rim, 0.17, stl.rim), matRamka = new THREE.MeshBasicMaterial({ color: stl.rimKol });
      const matKraw = new THREE.LineBasicMaterial({ color: TUSZ });
      const kafle = [], matKafli = new Map();
      for (let i = 0; i < r.kolumny * r.wiersze; i++) {
        const mesh = new THREE.Mesh(geoKaf, material(0x888888));
        mesh.position.set(i % r.kolumny + 0.5, 0, Math.floor(i / r.kolumny) + 0.5);
        const ramka = new THREE.Mesh(geoRamka, matRamka); ramka.position.y = -0.012; mesh.add(ramka, new THREE.LineSegments(geoKraw, matKraw));
        scene.add(mesh);
        kafle.push({ mesh, y: -1.4, cel: 0, opoznienie: (i % r.kolumny + Math.floor(i / r.kolumny)) * 35 });
      }
      scena = { stl, pudelko, renderer, scene, camera, kafle, matKafli, postacie: new Map(), falaKlucz: '', ostatniRender: 0, szer: 0, wys: 0, kolumny: r.kolumny, wiersze: r.wiersze, jakosc: Math.min(devicePixelRatio || 1, 1.25), klatki: 0, sumaKlatek: 0 };
      window.__kolory3d = scena; // pomiar FPS i wywołań rysowania w teście przeglądarkowym
    }).catch(() => {
      if (!pudelko.isConnected) return;
      pudelko.replaceChildren(el('div', { class: 'kol-blad' },
        el('h2', {}, 'Nie udało się uruchomić widoku 3D'),
        el('p', {}, 'Gra dalej działa na telefonach, ale telewizor nie pokazuje podłogi. Sprawdź, czy przeglądarka obsługuje WebGL, albo zmień grę w menu.')));
    });
  }

  function rysujScene(S, teraz) {
    if (!scena || !THREE || !scena.pudelko.isConnected) return;
    const r = S.runda, { renderer, scene, camera, pudelko } = scena;
    const szer = pudelko.clientWidth, wys = pudelko.clientHeight;
    if (!szer || !wys) return;
    if (szer !== scena.szer || wys !== scena.wys) {
      scena.szer = szer; scena.wys = wys;
      renderer.setSize(szer, wys, false);
      camera.aspect = szer / wys;
      const roz = Math.max(r.kolumny / camera.aspect, r.wiersze) * 1.12;
      camera.position.set(r.kolumny / 2, roz * scena.stl.kamY, r.wiersze / 2 + roz * scena.stl.kamZ);
      camera.lookAt(r.kolumny / 2, 0, r.wiersze / 2 - 0.2);
      camera.updateProjectionMatrix();
    }
    const dt = Math.min(0.05, (teraz - (scena.ostatniRender || teraz)) / 1000); scena.ostatniRender = teraz;
    // Adaptacyjna rozdzielczość: słabszy laptop schodzi z pixel ratio zamiast gubić klatki.
    scena.klatki++; scena.sumaKlatek += dt;
    if (scena.klatki >= 90) {
      const srednia = scena.sumaKlatek / scena.klatki; scena.klatki = 0; scena.sumaKlatek = 0;
      if (srednia > 0.028 && scena.jakosc > 0.7) { scena.jakosc = Math.max(0.7, scena.jakosc - 0.25); renderer.setPixelRatio(scena.jakosc); scena.szer = 0; }
    }
    const klucz = r.runda + '/' + r.fala;
    const nowaFala = klucz !== scena.falaKlucz;
    if (nowaFala) { scena.falaKlucz = klucz; scena.falaOd = teraz; if (r.faza === 'fala') DZWIEK.efekt('fala'); }
    // Kafle: kolor z logiki, złe zapadają się w fazie spad, po tasowaniu wracają z opóźnieniem.
    r.kafle.forEach((hex, i) => {
      const k = scena.kafle[i]; if (!k) return;
      if (!scena.matKafli.has(hex)) scena.matKafli.set(hex, scena.stl.basic ? new THREE.MeshBasicMaterial({ color: hex }) : material(hex));
      k.mesh.material = scena.matKafli.get(hex);
      const dobry = hex === r.cel.hex;
      k.cel = r.faza === 'spad' && !dobry ? -3.2 : 0;
      if (nowaFala && k.y < -0.05) k.y = Math.min(k.y, -1.4);
      const rusza = teraz - (scena.falaOd || 0) >= k.opoznienie || k.cel < 0;
      if (rusza) k.y += (k.cel - k.y) * Math.min(1, dt * (k.cel < 0 ? 5.5 : 7));
      k.mesh.position.y = k.y;
      k.mesh.visible = k.y > -3.1;
    });
    // Postacie: budowane z kreatora, przebudowa tylko przy zmianie wyboru w lobby.
    const t = Date.now();
    for (const id of r.gracze) {
      const gracz = S.gracze[id], postac = postacGracza(gracz);
      const model = KOLORY_MODEL.modelPostaci(postac, kolorPostaci(postac));
      let wpis = scena.postacie.get(id);
      if (!wpis || wpis.podpis !== model.podpis || wpis.imie !== (A?.im(id) || '?')) {
        if (wpis) scene.remove(wpis.grupa);
        const korpus = zbudujPostac(model); korpus.rotation.x = scena.stl.tilt;
        const grupa = new THREE.Group(); grupa.add(korpus);
        const cien = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20),
          new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }));
        cien.rotation.x = -Math.PI / 2; cien.position.y = 0.115;
        const lod = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.95),
          new THREE.MeshLambertMaterial({ color: 0xa0e1ff, transparent: true, opacity: 0.45 }));
        lod.position.y = 0.68; lod.visible = false;
        const pierscien = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.54, 28),
          new THREE.MeshBasicMaterial({ color: PAPIER, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
        pierscien.rotation.x = -Math.PI / 2; pierscien.position.y = 0.13;
        const nazwa = etykieta(A?.im(id) || '?');
        nazwa.position.y = model.wysokosc + 0.38;
        grupa.add(cien, lod, pierscien, nazwa);
        scene.add(grupa);
        wpis = { grupa, cien, lod, pierscien, podpis: model.podpis, imie: A?.im(id) || '?' };
        scena.postacie.set(id, wpis);
      }
      const s = r.stan[id];
      if (dzwZywi[id] && !s.zywy) DZWIEK.efekt('spadek');
      dzwZywi[id] = s.zywy;
      wpis.grupa.visible = s.zywy || s.spada < 1;
      wpis.grupa.position.set(s.x, s.zywy ? 0.1 : 0.1 - s.spada * 3.4, s.y);
      wpis.grupa.rotation.set(s.zywy ? s.vy * 0.07 : s.spada * 1.3, 0, s.zywy ? -s.vx * 0.07 : 0);
      const podskok = s.zywy && Math.hypot(s.vx, s.vy) > 0.4 ? Math.abs(Math.sin(teraz / 90)) * 0.07 : 0;
      wpis.grupa.position.y += podskok;
      wpis.cien.material.opacity = s.zywy ? 0.32 : Math.max(0, 0.32 * (1 - s.spada));
      wpis.lod.visible = s.mrozDo > t;
      const odPchniecia = t - (pchniecia[id] || -1e9);
      if (odPchniecia < 450) {
        const postep = odPchniecia / 450;
        wpis.pierscien.scale.setScalar(1 + postep * 2.2);
        wpis.pierscien.material.opacity = 0.85 * (1 - postep);
      } else wpis.pierscien.material.opacity = 0;
    }
    renderer.render(scene, camera);
  }

  const probka = (hex, nazwa, duza) => el('div', { class: 'kol-probka' + (duza ? ' duza' : ''), role: 'img', 'aria-label': 'Kolor docelowy' + (nazwa ? ': ' + nazwa : '') },
    el('span', { class: 'kol-kwadrat', style: `background:${hex}` }), el('b', {}, nazwa || 'Ten kolor!'));

  // Telefon tylko wibruje; muzyka i efekty lecą z ekranu hosta (Web Audio w js/dzwiek.js).
  const sl = { zywy: true };
  function wibracje(v) {
    if (v.faza === 'fala' || v.faza === 'spad') { if (sl.zywy && v.zywy === false) navigator.vibrate?.([60, 40, 90]); sl.zywy = v.zywy !== false; }
    else sl.zywy = true;
  }

  // Dotyk drążka żyje poza ekranem gry: telefon przerysowuje się co falę i podmienia element, a palec
  // trzymany na starym przestałby sterować. Stan i nasłuch na oknie przeżywają przerysowanie.
  const ster = { id: null, ox: 0, oy: 0, R: 90, x: 0, y: 0, pad: null, galka: null, baza: null, a: null, meta: null, ostatnia: 0, timer: 0 };
  const wyslijRuch = sila => {
    const t = Date.now();
    if (!sila && t - ster.ostatnia < 40) return;
    ster.ostatnia = t;
    if (ster.a && ster.meta) ster.a.wyslij({ typ: 'ruch', x: +ster.x.toFixed(2), y: +ster.y.toFixed(2), ...ster.meta });
  };
  const rysujDrazek = () => {
    const { pad, baza, galka } = ster; if (!pad || !baza) return;
    const trzyma = ster.id != null;
    baza.classList.toggle('on', trzyma); pad.classList.toggle('trzyma', trzyma);
    if (trzyma) { baza.style.left = ster.ox + 'px'; baza.style.top = ster.oy + 'px'; baza.style.setProperty('--r', ster.R * 2 + 'px'); }
    galka.style.transform = `translate(calc(-50% + ${ster.x * ster.R}px), calc(-50% + ${ster.y * ster.R}px))`;
  };
  const ustawDrazek = e => {
    const prost = ster.pad.getBoundingClientRect();
    let dx = (e.clientX - prost.left - ster.ox) / ster.R, dy = (e.clientY - prost.top - ster.oy) / ster.R;
    const d = Math.hypot(dx, dy); if (d > 1) { dx /= d; dy /= d; }
    const m = Math.min(1, d * 1.12);
    if (d < 0.08) { dx = 0; dy = 0; } else { dx = dx / d * m; dy = dy / d * m; }
    ster.x = dx; ster.y = dy; rysujDrazek(); wyslijRuch(false);
  };
  const koniecDrazka = () => { ster.id = null; ster.x = 0; ster.y = 0; clearInterval(ster.timer); rysujDrazek(); wyslijRuch(true); };
  const startDrazka = e => {
    const prost = ster.pad.getBoundingClientRect();
    ster.id = e.pointerId; ster.R = Math.max(60, Math.min(prost.width, prost.height) * 0.3);
    ster.ox = Math.max(ster.R * .6, Math.min(prost.width - ster.R * .6, e.clientX - prost.left)); ster.oy = Math.max(ster.R * .6, Math.min(prost.height - ster.R * .6, e.clientY - prost.top));
    ustawDrazek(e); wyslijRuch(true);
    clearInterval(ster.timer); ster.timer = setInterval(() => { if (ster.id != null) wyslijRuch(true); else clearInterval(ster.timer); }, 200);
  };
  addEventListener('pointermove', e => { if (e.pointerId === ster.id && ster.pad) { e.preventDefault(); ustawDrazek(e); } }, { passive: false });
  addEventListener('pointerup', e => { if (e.pointerId === ster.id) koniecDrazka(); });
  addEventListener('pointercancel', e => { if (e.pointerId === ster.id) koniecDrazka(); });

  GRY.kolory = {
    nazwa: 'Kolory', opis: 'Stań na dobrym kaflu, zanim reszta się zapadnie!', min: MIN,
    jak: ['Na telewizorze i telefonie pojawia się próbka koloru. Biegnij drążkiem na kafel w tym kolorze.',
      'Po odliczaniu inne kafle zapadają się. Kto nie stoi na dobrym, spada. Przycisk „Pchnij” odpycha sąsiadów.',
      'Fale są coraz szybsze, dobrych kafli coraz mniej, a odcienie coraz bardziej podobne. Bez nazwy koloru na wyższych poziomach.',
      'Ostatni na podłodze wygrywa rundę. Gramy do 3 wygranych rund. Po odpadnięciu możesz raz na rundę kogoś zamrozić.'],
    rycina: () => [el('span', { class: 'kol-ryc', style: 'background:#e8352b' }), stworek(1), el('span', { class: 'kol-ryc', style: 'background:#d81b60' }), stworek(3), el('span', { class: 'kol-ryc', style: 'background:#7a1020' })],
    nowy: () => ({ nr: 0, runda: null, doWygranych: 3, przeszkadzanie: true }),
    ustawienia: (S, a) => (A = a, [
      a.wybor(S, 'doWygranych', 'Wygrane rundy do zwycięstwa', [[2, '2'], [3, '3'], [5, '5']]),
      a.wybor(S, 'przeszkadzanie', 'Zamrażanie po odpadnięciu', [[true, 'Tak'], [false, 'Nie']]),
      el('p', { class: 'mini' }, '3–8 graczy. Reszta kibicuje do następnej gry.'),
    ]),
    start(S, ids, a) {
      A = a || A;
      const wybrani = [...ids].sort((x, y) => (a.zywy(y) ? 1 : 0) - (a.zywy(x) ? 1 : 0)).slice(0, 8);
      S.nr++;
      S.runda = K.nowa(wybrani, Date.now(), { doWygranych: S.doWygranych, przeszkadzanie: S.przeszkadzanie, ziarno: (Math.random() * 2 ** 32) >>> 0 });
    },
    odbierz(S, id, m, a) {
      A = a || A; const r = S.runda, t = Date.now();
      if (!r.gracze.includes(id)) return false;
      // Ruch i pchnięcie nie zmieniają widoków, więc nie wywołują rozsyłania do telefonów.
      if (m.typ === 'ruch') { K.wejscie(r, id, Number(m.x) || 0, Number(m.y) || 0, t); return false; }
      if (m.typ === 'pchnij') { if (K.pchnij(r, id, t)) { pchniecia[id] = t; DZWIEK.efekt('pchnij'); } return false; }
      if (m.typ === 'mroz') { const ok = !!K.zamroz(r, id, null, t); if (ok) DZWIEK.efekt('mroz'); return ok; }
      return false;
    },
    tik(S, a) {
      A = a || A; const r = S.runda;
      if (r.faza === 'runda' && Date.now() - (r.rundaOd || 0) > 6000) { K.rozpocznijRunde(r, Date.now()); return true; }
      return false;
    },
    status(S, id) {
      const r = S.runda; if (!r.gracze.includes(id)) return 'kibicuje';
      const w = r.wygrane[id] ? `wygrane: ${r.wygrane[id]}` : '';
      if (r.faza === 'koniec') return w;
      return r.stan[id].zywy ? w : 'spadł' + (w ? ' · ' + w : '');
    },
    naglowek: S => el('span', { class: 'bilans' }, 'Runda ', el('b', {}, S.runda.runda), ' · do ', el('b', {}, S.runda.doWygranych), ' wygranych'),
    widok(S, id) {
      const r = S.runda; if (!r) return { faza: 'lobby', nr: S.nr };
      if (!r.gracze.includes(id)) return { faza: 'czekaj', nr: S.nr };
      const s = r.stan[id], t = Date.now();
      return {
        nr: S.nr, kol: r.runda, faza: r.faza, fala: r.fala, poziom: r.poziom,
        cel: r.cel.hex, nazwa: r.cel.pokazNazwe ? r.cel.nazwa : null, czasMs: r.czasMs,
        zostalo: r.faza === 'fala' ? Math.max(0, (r.koniecFali - t) / 1000) : 0,
        zywy: s.zywy, wygrane: r.wygrane[id], doWygranych: r.doWygranych,
        mroz: r.przeszkadzanie && !s.zywy && !s.mrozUzyte, zamrozony: s.mrozDo > t,
        zwyciezca: r.zwyciezcaRundy === id, remis: r.remis, mistrz: r.mistrz === id,
      };
    },
    ekran(S, a) {
      A = a; const r = S.runda, im = a.im;
      if (r.faza === 'koniec' || r.faza === 'runda') {
        sprzatajScene();
        const rank = K.ranking(r);
        const tytul = r.faza === 'koniec' ? `Mistrz kolorów: ${im(r.mistrz)}`
          : r.remis ? 'Remis! Wszyscy spadli naraz' : `Rundę wygrywa ${im(r.zwyciezcaRundy)}`;
        return [el('div', { class: 'glowa' }, el('h1', {}, tytul),
          el('p', { class: 'lead' }, r.faza === 'koniec' ? 'Podium gry Kolory.' : `Wygrane rundy: ${rank.map(i => `${im(i)} ${r.wygrane[i]}`).join(' · ')}. Następna runda za chwilę.`)),
          el('ol', { class: 'ranking' }, rank.map((i, j) => el('li', {}, el('b', {}, `${j + 1}. ${im(i)}`), el('span', {}, wygrane(r.wygrane[i]))))),
          el('div', { class: 'dol' }, r.faza === 'koniec'
            ? [a.duzy('Jeszcze raz', a.start), a.link('Ustawienia', () => { S.runda = null; a.zmiana(); })]
            : a.duzy('Następna runda', () => { K.rozpocznijRunde(r, Date.now()); a.zmiana(); }))];
      }
      startPetli(S);
      // To samo pudełko sceny wraca przy każdym przerysowaniu ekranu, żeby kontekst WebGL
      // nie powstawał od nowa co falę; po wyjściu do menu pętla zwalnia renderer.
      if (!pudelkoSceny) pudelkoSceny = el('div', { class: 'kol-scena', id: 'kol-scena' },
        el('div', { class: 'kol-ladowanie' }, 'Ładuję podłogę 3D…'));
      const pudelko = pudelkoSceny;
      requestAnimationFrame(() => initSceny(pudelko, S));
      const zywi = K.zywi(r);
      return [el('div', { class: 'kol-uklad' }, pudelko,
        el('aside', { class: 'kol-bok' },
          probka(r.cel.hex, r.cel.pokazNazwe ? r.cel.nazwa : null, true),
          el('div', { class: 'kol-pasek-tlo' }, el('div', { id: 'kol-pasek', class: 'kol-pasek' })),
          el('p', { class: 'kol-info' }, `Poziom ${r.poziom + 1} · fala ${r.fala + 1} · na podłodze: ${zywi.length}`),
          el('ul', { class: 'kol-wyniki' }, K.ranking(r).map(i => el('li', { class: r.stan[i].zywy ? '' : 'out' },
            stworek(S.gracze[i], r.stan[i].zywy ? '' : 'out'), el('b', {}, im(i)), el('span', {}, '★'.repeat(r.wygrane[i]) || '—')))),
          el('button', { class: 'link kol-muzyka', type: 'button', 'aria-pressed': String(DZWIEK.muz), onclick: e => { const w = DZWIEK.przelacz(); e.currentTarget.setAttribute('aria-pressed', String(w)); e.currentTarget.textContent = w ? '♪ Muzyka: wł.' : '♪ Muzyka: wył.'; } }, DZWIEK.muz ? '♪ Muzyka: wł.' : '♪ Muzyka: wył.'),
          el('p', { class: 'mini' }, 'Stań na kaflu w kolorze próbki. Inne kafle się zapadną!')))];
    },
    telefon(v, a) {
      wibracje(v);
      if (v.faza === 'koniec') return [el('h1', {}, v.mistrz ? 'Wygrywasz grę!' : 'Koniec gry'), el('p', {}, `Twoje wygrane rundy: ${v.wygrane} z ${v.doWygranych}.`), a.nastepna()];
      if (v.faza === 'runda') return [el('h1', {}, v.remis ? 'Remis!' : v.zwyciezca ? 'Wygrywasz rundę!' : 'Runda skończona'),
        el('p', {}, `Twoje wygrane rundy: ${v.wygrane} z ${v.doWygranych}. Następna runda za chwilę.`)];
      const pasek = el('div', { class: 'kol-pasek-tlo' }, el('div', { class: 'kol-pasek' }));
      const wypelnienie = pasek.firstChild;
      const animuj = () => {
        if (!wypelnienie.isConnected) return;
        const zostalo = Math.max(0, a.koniecCzasu - Date.now());
        wypelnienie.style.width = (v.czasMs ? Math.min(100, zostalo / v.czasMs * 100) : 0) + '%';
        if (zostalo > 0) requestAnimationFrame(animuj);
      };
      requestAnimationFrame(animuj);
      const naglowek = [probka(v.cel, v.nazwa), pasek,
        el('p', { class: 'kol-info' }, `Poziom ${v.poziom + 1} · wygrane rundy: ${v.wygrane}/${v.doWygranych}` + (v.zamrozony ? ' · ZAMROŻONY!' : ''))];
      if (!v.zywy) {
        const b = el('button', { class: 'duzy kol-mroz', type: 'button', disabled: !v.mroz },
          v.mroz ? 'Zamroź kogoś!' : 'Zamrożenie wykorzystane');
        b.addEventListener('pointerdown', e => {
          e.preventDefault(); if (b.disabled) return;
          b.disabled = true; b.textContent = 'Zamrożone!';
          navigator.vibrate?.(80);
          a.pewnie({ typ: 'mroz' }, x => !x.mroz || x.faza !== v.faza || x.fala !== v.fala);
        });
        return [...naglowek, el('h1', { class: 'mniejszy' }, 'Spadłeś!'), el('p', {}, 'Kibicuj i przeszkadzaj: raz na rundę możesz zamrozić losowego gracza na chwilę. Nie działa w ostatniej sekundzie fali.'), b];
      }
      // Drążek pływający: baza pojawia się pod kciukiem, pełna prędkość po przesunięciu o ok. 30% krótszego boku.
      const galka = el('div', { class: 'kol-galka' }), baza = el('div', { class: 'kol-baza' }, galka);
      const pad = el('div', { class: 'kol-pad', role: 'application', 'aria-label': 'Drążek ruchu' }, baza, el('span', { class: 'kol-podp' }, 'Przeciągnij kciukiem'));
      ster.pad = pad; ster.baza = baza; ster.galka = galka; ster.a = a; ster.meta = { gra: v.gra, nr: v.nr, kol: v.kol };
      pad.addEventListener('pointerdown', e => { e.preventDefault(); if (ster.id == null) startDrazka(e); });
      rysujDrazek();
      const pchnij = el('button', { class: 'kol-pchnij', type: 'button' }, 'Pchnij');
      let ladowanieDo = ladowaniePchniecia;
      pchnij.addEventListener('pointerdown', e => {
        e.preventDefault();
        const t = Date.now(); if (t < ladowanieDo) return;
        ladowanieDo = ladowaniePchniecia = t + K.LADOWANIE_PCHNIECIA;
        navigator.vibrate?.(40);
        a.wyslij({ typ: 'pchnij', gra: v.gra, nr: v.nr, kol: v.kol });
        pchnij.disabled = true;
        const odlicz = () => {
          const zostalo = Math.ceil((ladowanieDo - Date.now()) / 1000);
          if (!pchnij.isConnected) return;
          if (zostalo <= 0) { pchnij.disabled = false; pchnij.textContent = 'Pchnij'; return; }
          pchnij.textContent = 'Pchnij ' + zostalo; setTimeout(odlicz, 200);
        };
        odlicz();
      });
      return [el('div', { class: 'kol-tel' }, el('div', { class: 'kol-gora' }, ...naglowek), el('div', { class: 'kol-ster' }, pad, pchnij))];
    },
    bot(S, id) {
      const r = S.runda;
      if (!r.gracze.includes(id) || r.stan[id].zywy || r.stan[id].mrozUzyte || r.faza !== 'fala') return null;
      if (r.koniecFali - Date.now() < 1500) return null;
      return { typ: 'mroz', kol: r.runda };
    },
  };
})();
