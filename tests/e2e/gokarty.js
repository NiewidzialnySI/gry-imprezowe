// E2E Gokartów. Uruchom: (1) w katalogu repo: python3 -m http.server 8099  (2) node tests/e2e/broker.js (aedes, websocket-stream)  (3) N=4|8 OKR=2 TOR=Fasolka SHOT=./zrzuty node tests/e2e/gokarty.js (playwright). Sprawdza pełny wyścig, odświeżenie telefonu i hosta, zmianę gry.
const { chromium } = require('playwright');
const inj = `window.__BROKERY=['ws://localhost:8081/mqtt']`;
const wyn = []; const ok = (c, t) => { wyn.push(c); console.log((c ? 'OK   ' : 'BŁĄD') + ' ' + t); };
const SZ = process.env.SHOT || '/tmp/e2e/shots'; require('fs').mkdirSync(SZ, { recursive: true });
(async () => {
  const b = await chromium.launch(), errs = [];
  const tc = await b.newContext({ viewport: { width: 1366, height: 768 } }); await tc.addInitScript(inj);
  const tv = await tc.newPage(); tv.on('pageerror', e => errs.push('TV ' + e.message)); tv.on('dialog', d => d.accept());
  await tv.goto('http://localhost:8099/'); await tv.waitForSelector('.kafel');
  const room = await tv.evaluate(() => JSON.parse(localStorage.getItem('gry-ekran')).pokoj);
  const N = +process.env.N || 4; const imiona = ['Ala', 'Ola', 'Ela', 'Ula', 'Ida', 'Ewa', 'Zuza', 'Asia'].slice(0, N), ph = [], ctxs = [];
  const dolacz = async (n, kontekst) => { const c = kontekst || await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }); if (!kontekst) await c.addInitScript(inj);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(n + ' ' + e.message)); await p.goto('http://localhost:8099/#p=' + room); await p.waitForTimeout(500); await p.fill('#imie', n); await p.keyboard.press('Enter'); return [p, c]; };
  for (const n of imiona) { const [p, c] = await dolacz(n); ph.push(p); ctxs.push(c); }
  await tv.waitForTimeout(2000);
  if (N === 4) await tv.evaluate(() => [...document.querySelectorAll('a,button')].find(x => /do 6/.test(x.textContent))?.click()); await tv.waitForTimeout(500);
  const NN = N === 4 ? 6 : N;
  ok(await tv.locator('.gracze li').count() === NN, 'na TV 6 graczy (4 telefony + 2 boty)');
  await tv.evaluate(() => document.querySelector('.kafel[data-gra=gokarty]').click()); await tv.waitForTimeout(400);
  ok(await tv.locator('h1').innerText() === 'Gokarty', 'ekran ustawień Gokartów');
  await tv.screenshot({ path: SZ + '/ustawienia.png' });
  // krótko: 1 wyścig, 2 okrążenia
  for (const t of ['2']) await tv.evaluate(t => [...document.querySelectorAll('.ust')].find(u => /Okrążenia/.test(u.textContent)).querySelectorAll('button').forEach(x => x.textContent === t && x.click()), t);
  if (process.env.TOR) await tv.evaluate(t => [...document.querySelectorAll('.ust')].find(u => /Tor/.test(u.textContent)).querySelectorAll('button').forEach(x => x.textContent === t && x.click()), process.env.TOR);
  await tv.click('#start'); await tv.waitForTimeout(800);
  ok(await tv.locator('.gk-plansza').count() === 1, 'plansza widoczna');
  ok(/Gotowy/.test(await ph[0].locator('body').innerText()), 'telefon: Gotowy?');
  await tv.screenshot({ path: SZ + '/odliczanie.png' });
  await tv.waitForTimeout(4200);
  ok(await ph[0].locator('.gk-uzyj:not([disabled])').count() === 1 && await ph[0].locator('.gk-przycisk:not([disabled])').count() === 2, 'telefon: kierownica aktywna po starcie');
  const id = n => tv.evaluate(n => { const s = JSON.parse(localStorage.getItem('gry-ekran')); return Object.entries(s.gracze).find(([, g]) => g.imie === n)[0]; }, n);
  const idA = await id('Ala');
  const press = async (p, sel) => p.locator(sel).dispatchEvent('pointerdown', { pointerId: 1, bubbles: true }, { timeout: 500 }).catch(() => {});
  const release = async (p, sel) => p.locator(sel).dispatchEvent('pointerup', { pointerId: 1, bubbles: true }, { timeout: 500 }).catch(() => {});
  let ostatni = 0; const przyciski = ['.gk-przycisk >> nth=0', '.gk-przycisk >> nth=1'];
  const t0 = Date.now(); let shot = 0, wynik = false, przeladowano = false, hostPrzeladowany = false, uzycia = 0;
  while (Date.now() - t0 < 170000) {
    const st = await tv.evaluate(idA => { const r = window.__gokartyRunda?.(); if (!r) return null; return { faza: r.faza, kier: r.faza === 'gra' ? GOKARTY.autopilot(r, idA).kier : 0, czas: r.czas, k: r.karty[idA]?.meta, wszystkie: r.gracze.map(i => r.karty[i].total | 0) }; }, idA);
    if (!st) { await tv.waitForTimeout(200); continue; }
    if (st.faza === 'wynik' || st.faza === 'koniec') { wynik = true; break; }
    const kier = st.kier > 0.25 ? 1 : st.kier < -0.25 ? -1 : 0;
    if (kier !== ostatni) { if (ostatni) await release(ph[0], przyciski[ostatni > 0 ? 1 : 0]); if (kier) await press(ph[0], przyciski[kier > 0 ? 1 : 0]); ostatni = kier; }
    if (st.czas > 3 && st.czas < 3.3) { await press(ph[2], '.gk-uzyj'); await release(ph[2], '.gk-uzyj'); }
    if (st.czas > 1 && st.czas < 1.3) await press(ph[1], '.gk-przycisk >> nth=1'); // Ola trzyma prawo (wjedzie w trawę)
    if (st.czas > 10 && !shot) { shot = 1; await tv.screenshot({ path: SZ + '/wyscig.png' }); await ph[0].screenshot({ path: SZ + '/tel.png' }); }
    if (st.czas > 12 && !przeladowano) { przeladowano = true; await ph[3].reload(); await ph[3].waitForTimeout(1500); ok(await ph[3].locator('.gk-przycisk:not([disabled])').count() === 2, 'telefon Ula po odświeżeniu wraca do kierownicy (ta sama nazwa)'); }
    if (st.czas > 18 && !hostPrzeladowany) { hostPrzeladowany = true; const c0 = st.czas; await tv.reload(); await tv.waitForSelector('.gk-plansza', { timeout: 8000 }); await tv.waitForTimeout(1500);
      const c1 = await tv.evaluate(() => window.__gokartyRunda?.().czas); ok(c1 != null && c1 > c0 - 4, `po odświeżeniu hosta wyścig trwa (czas ${c0.toFixed(1)} → ${c1?.toFixed?.(1)})`); }
    await tv.waitForTimeout(100);
  }
  ok(wynik, 'wyścig zakończył się');
  await tv.waitForTimeout(1500);
  ok(await tv.locator('.ranking li').count() === NN, 'ekran wyników: wiersze');
  await tv.screenshot({ path: SZ + '/wynik.png' }); await ph[0].screenshot({ path: SZ + '/tel-wynik.png' });
  console.log('Telefon Ala:', (await ph[0].locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 120));
  console.log('Telefon Ola:', (await ph[1].locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 120));
  for (const [w, h] of [[1300, 800], [1920, 1080], [1024, 640]]) { await tv.setViewportSize({ width: w, height: h }); await tv.waitForTimeout(300); const o = await tv.evaluate(() => ({ h: document.documentElement.scrollHeight - innerHeight, w: document.documentElement.scrollWidth - innerWidth })); ok(o.h <= 2 && o.w <= 2, `wyniki ${w}x${h} bez przewijania`); await tv.screenshot({ path: SZ + `/wynik-${w}.png` }); }
  await tv.setViewportSize({ width: 1366, height: 768 });
  // następna: zmiana gry
  await tv.evaluate(() => [...document.querySelectorAll('button')].find(x => /Podium|Następny wyścig/.test(x.textContent))?.click()); await tv.waitForTimeout(800);
  ok(/Mistrz gokartów|Remis/.test(await tv.locator('h1').innerText()), 'podium: ' + await tv.locator('h1').innerText());
  await tv.screenshot({ path: SZ + '/podium.png' });
  await tv.evaluate(() => [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Menu gier').click()); await tv.waitForTimeout(500);
  await tv.evaluate(() => document.querySelector('.kafel[data-gra=weze]').click()); await tv.waitForTimeout(500);
  ok(/Węże/.test(await ph[0].locator('body').innerText()), 'telefon przełączył się na Węże po zmianie gry');
  await tv.evaluate(() => [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Menu gier').click()); await tv.waitForTimeout(500);
  await tv.evaluate(() => document.querySelector('.kafel[data-gra=gokarty]').click()); await tv.waitForTimeout(300);
  // drugi wyścig z innymi ustawieniami: 3 wyścigi na wszystkich torach, ale z maruderami
  await tv.click('#start'); await tv.waitForTimeout(5200);
  ok(await tv.locator('.gk-plansza').count() === 1, 'po powrocie z Węży nowy wyścig rusza');
  await tv.waitForTimeout(3000); await tv.screenshot({ path: SZ + '/wyscig2.png' });
  await tv.evaluate(() => [...document.querySelectorAll('button')].find(x => /Zakończ wyścig/.test(x.textContent))?.click()); await tv.waitForTimeout(800);
  ok(await tv.locator('.ranking li').count() === NN, 'Zakończ wyścig daje wyniki');
  console.log('BŁĘDY STRONY:', JSON.stringify(errs));
  console.log(wyn.every(Boolean) && !errs.length ? 'WSZYSTKO OK' : 'SĄ BŁĘDY');
  await b.close();
})();
