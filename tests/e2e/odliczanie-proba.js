// E2E próby generalnej odliczania. Uruchom: (1) w katalogu repo: python3 -m http.server 8080  (2) node tests/e2e/broker.js (wymaga pakietów aedes i websocket-stream)  (3) node tests/e2e/odliczanie-proba.js (wymaga playwright). Zrzuty trafiają do bieżącego katalogu.
// Próba generalna: pełne 5 minut i północ na podstawionym zegarze (Playwright clock), 4 telefony, gra w toku.
const { chromium } = require('playwright');
const T0 = Date.parse('2026-12-31T22:54:00Z'); // 23:54 czasu polskiego
const toS = c => { const m = String(c).match(/^(\d+):(\d\d)$/); return m ? +m[1] * 60 + +m[2] : +c; }; const tvc0 = async p => p.locator('#odl-czas').innerText();
const wynik = []; const ok = (c, opis) => { wynik.push([c, opis]); console.log((c ? 'OK   ' : 'BŁĄD') + ' ' + opis); };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=document-user-activation-required'] }), errs = [];
  const ctxs = [];
  const mkCtx = async (vp, touch, przesun = 0) => { const c = await b.newContext({ viewport: vp, hasTouch: !!touch, isMobile: !!touch }); await c.addInitScript(() => { window.__BROKERY = ['ws://localhost:8081/mqtt']; }); await c.clock.install({ time: T0 + przesun }); ctxs.push(c); return c; };
  const TV_BLAD = -180000; const tvC = await mkCtx({ width: 1280, height: 720 }, false, TV_BLAD); const tv = await tvC.newPage();
  // serwer „widzi” prawdziwy czas, więc podstawiamy nagłówek Date zgodny z zegarem testu, ale laptop ma zegar przesunięty o −3 min i musi to wykryć
  let fakeNow = async () => tv.evaluate(() => Date.now());
  tv.on('pageerror', e => errs.push('tv: ' + e.message)); tv.on('console', m => m.type() === 'error' && !/WebSocket|net::ERR|Failed to load resource/.test(m.text()) && errs.push('tv console: ' + m.text()));
  await tv.route('**/*?z=*', async r => { const t = (await fakeNow()) - TV_BLAD; await r.fulfill({ status: 200, headers: { date: new Date(t).toUTCString() }, body: '' }); });
  await tv.goto('http://localhost:8080/'); await tv.waitForSelector('.kafle');
  const room = await tv.evaluate(() => JSON.parse(localStorage.getItem('gry-ekran')).pokoj);
  const imiona = ['Ola', 'Kuba', 'Ania', 'Piotr'], ph = [];
  for (let i = 0; i < 4; i++) { const c = await mkCtx({ width: 360, height: 640 }, true, i === 1 ? 7 * 60000 : 0); const p = await c.newPage(); p.on('pageerror', e => errs.push('tel' + i + ': ' + e.message)); await p.goto('http://localhost:8080/#p=' + room); await p.fill('#imie', imiona[i]); await p.click('form .duzy'); ph.push(p); }
  const krok = async (ms, porcja = 500) => { for (let t = 0; t < ms; t += porcja) { await Promise.all(ctxs.map(c => c.clock.runFor(Math.min(porcja, ms - t)))); await tv.waitForTimeout(25); } };
  await krok(3000);
  // gra w toku
  await tv.click('text=do 5').catch(() => {}); await tv.click('.kafel[data-gra=quiz]'); await tv.click('#start'); await krok(2000);
  ok(await tv.locator('.odl').count() === 0, 'o 23:54 nie ma jeszcze odliczania, trwa quiz');
  // zegar laptopa spóźnia się o 3 minuty: sprawdź, czy host to wykrył (ZEGAR)
  await krok(6000); const info = await tv.evaluate(() => ZEGAR.info()); console.log('ZEGAR', JSON.stringify(info)); ok(info.zrodlo === 'serwer' && Math.abs(info.offset - 180000) < 1500, `host wykrył błędny zegar laptopa (korekta ${Math.round(info.offset / 1000)} s, błąd ±${Math.round(info.blad)} ms)`);
  // Teraz „prawdziwa” godzina hosta: laptop ma zegar −3 min względem serwera. Serwerowy czas = fake + 180 s. Przewiń do 23:54:59 serwerowych.
  const serwerNow = async () => (await fakeNow()) + info.offset; let sn = await serwerNow(); const do_5 = Date.parse('2026-12-31T22:55:00Z') - sn;
  await krok(do_5 - 4000); ok(await tv.locator('.odl').count() === 0, 'tuż przed 23:55 (czas serwera) nadal nie ma odliczania'); await krok(5000);
  await tv.waitForSelector('.odl', { timeout: 5000 }).catch(() => {}); ok(await tv.locator('.odl').count() === 1, 'odliczanie włączyło się samo o 23:55, w trakcie quizu');
  await krok(1500); const txt = async p => (await p.locator('body').innerText()).replace(/\s+/g, ' ');
  const tvt = await txt(tv); ok(/Za 5 minut Nowy Rok/.test(tvt) && /Odliczanie do Nowego Roku 2027/.test(tvt), 'TV pokazuje „Za 5 minut Nowy Rok!” i rok 2027'); ok(/\b4:5\d\b/.test(await tv.locator('#odl-czas').innerText()), 'TV: czas ' + await tv.locator('#odl-czas').innerText());
  for (let i = 0; i < 4; i++) { const t = await ph[i].locator('#odl-czas').innerText().catch(() => '?'); ok(/^4:5\d$/.test(t), `telefon ${imiona[i]}${i === 1 ? ' (zegar +7 min)' : ''}: czas ${t}`); }
  await tv.screenshot({ path: 'od1-tv-4m50.png' }); await ph[0].screenshot({ path: 'od1-tel-4m50.png' });
  
  // odświeżenie hosta w 3. minucie
  await krok(70000); await tv.reload(); await tv.waitForSelector('.odl', { timeout: 8000 }); await krok(2000);
  ok(/Za 5 minut|Jeszcze 4|3 minuty/.test(await txt(tv)) && await tv.locator('.odl').count() === 1, 'po odświeżeniu hosta odliczanie wraca od razu: ' + (await tv.locator('#odl-czas').innerText()));
  await tv.mouse.click(600, 300); await krok(1000); ok(!(await tv.locator('.odl-dz').isVisible()), 'po kliknięciu baner znika, dźwięk odblokowany');
  // uśpiona karta: skok o 20 s naraz
  await krok(20000, 20000); const cz1 = await tv.locator('#odl-czas').innerText(); ok(/^[23]:\d\d$/.test(cz1), 'po „uśpieniu” karty (skok 20 s) czas jest właściwy: ' + cz1);
  // host zamrożony (uśpiona karta) na 20 s: telefony liczą same i pokazują ostrzeżenie, po wybudzeniu host nadrabia
  const cdp = await tvC.newCDPSession(tv); await cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
  const telCtx = ctxs.filter(c => c !== tvC); for (let t = 0; t < 20000; t += 1000) { await Promise.all(telCtx.map(c => c.clock.runFor(1000))); await ph[0].waitForTimeout(20); }
  const brak = await ph[2].locator('.odlt-brak').isVisible(); await ph[2].screenshot({ path: 'od-tel-brak-kontaktu.png' }); const pc = await ph[2].locator('#odl-czas').innerText();
  await cdp.send('Page.setWebLifecycleState', { state: 'active' }); await tvC.clock.runFor(20000); await krok(7000); const tcz = await tvc0(tv);
  ok(brak, 'host uśpiony: telefon pokazuje „Brak kontaktu z ekranem” i liczy dalej (' + pc + ')'); ok(!(await ph[2].locator('.odlt-brak').isVisible()), 'po wybudzeniu hosta komunikat znika');
  const pa = await ph[2].locator('#odl-czas').innerText(); ok(Math.abs(toS(tcz) - toS(pa)) <= 1, `po wybudzeniu TV (${tcz}) i telefon (${pa}) znów pokazują ten sam czas`);
  await tv.screenshot({ path: 'od2-tv-2m.png' }); await ph[1].screenshot({ path: 'od2-tel-2m.png' });
  const cues = []; const przeczytaj = async () => { const h = await tv.locator('#odl-hasl').innerText(); if (h && !cues.includes(h)) cues.push(h); };
  const tvc = async () => tv.locator('#odl-czas').innerText();
  await tv.evaluate(() => { window.__rerender = 0; new MutationObserver(m => { for (const x of m) for (const n of x.addedNodes) if (n.classList?.contains('odl')) window.__rerender++; }).observe(document.getElementById('app'), { childList: true }); });
  // do 1:30
  for (let i = 0; i < 600; i++) { const c = await tvc(); const m = c.match(/^(\d+):(\d\d)$/); const s = m ? +m[1] * 60 + +m[2] : (/^\d+$/.test(c) ? +c : 999); await przeczytaj(); if (s <= 90) break; await krok(500); }
  await tv.screenshot({ path: 'od3-tv-1m30.png' });
  for (let i = 0; i < 600; i++) { const c = await tvc(); const s = /^\d+$/.test(c) ? +c : 999; await przeczytaj(); if (s <= 8) break; await krok(500); }
  await tv.screenshot({ path: 'od4-tv-8s.png' }); await ph[0].screenshot({ path: 'od4-tel-8s.png' });
  console.log('komunikaty', cues); ok(['2 minuty!', 'Ostatnia minuta', '30 sekund'].every(x => cues.includes(x)), 'program: ' + cues.join(' | '));
  const dz0 = await tv.evaluate(() => ({ ...window.__odlDz })); console.log('dźwięki do 8 s', JSON.stringify(dz0)); ok(dz0.dzwonek >= 3 && dz0.gwizd >= 2, 'dźwięk gra: dzwonki programu i gwizd rakiet');
  // sprawdź jednoczesny czas TV i telefonów w ostatnich sekundach
  await krok(3000); const a = await tvc(), p0 = await ph[0].locator('#odl-czas').innerText(), p1 = await ph[1].locator('#odl-czas').innerText(); ok(Math.abs(+a - +p0) <= 1 && Math.abs(+a - +p1) <= 1, `cyfry TV ${a} / tel ${p0} / tel (zły zegar) ${p1}`);
  await tv.screenshot({ path: 'od5-tv-cyfry.png' });
  // przejście północy
  for (let i = 0; i < 100; i++) { const f = await tv.locator('.odl').getAttribute('data-f'); if (f === 'polnoc') break; await krok(100, 100); }
  await krok(400); await tv.screenshot({ path: 'od6-tv-polnoc-blysk.png' }); await krok(2500); await tv.screenshot({ path: 'od7-tv-2027.png' }); await ph[0].screenshot({ path: 'od7-tel-polnoc.png' });
  const dz1 = await tv.evaluate(() => ({ ...window.__odlDz })); console.log('przerysowań ekranu odliczania od 2 min:', await tv.evaluate(() => window.__rerender)); console.log('dźwięki po północy', JSON.stringify(dz1)); ok(dz1.fanfara === 1 && dz1.pik >= 8 && dz1.pyk >= 3, 'o północy: fanfara, tiki 10..1, wybuchy');
  ok(/Szczęśliwego Nowego Roku 2027!/.test(await txt(tv)), 'TV: „Szczęśliwego Nowego Roku 2027!”'); ok(/NOWY ROK 2027/.test(await txt(ph[3])), 'telefon: „NOWY ROK 2027”');
  const gw0 = (await tv.evaluate(() => window.__odlDz.gwizd)); await ph[0].locator('.odlt-pad').click({ position: { x: 60, y: 80 } }); await krok(800); await ph[2].locator('.odlt-pad').click({ position: { x: 200, y: 50 } }); await krok(800);
  ok((await tv.evaluate(() => window.__odlDz.gwizd)) >= gw0 + 2, 'dotknięcia telefonów odpalają fajerwerki na TV'); await krok(4000); await tv.screenshot({ path: 'od8-tv-ksywki.png' });
  // po 3,5 min odliczanie kończy się samo i nie wraca
  await krok(210000, 2000); ok(await tv.locator('.odl').count() === 0, 'po oknie fajerwerków odliczanie zamyka się samo'); await krok(10000, 2000); ok(await tv.locator('.odl').count() === 0, 'i nie włącza się ponownie');
  console.log('błędy strony:', errs); ok(errs.length === 0, 'brak błędów w konsoli i wyjątków');
  const zle = wynik.filter(w => !w[0]); console.log(`\nWYNIK: ${wynik.length - zle.length}/${wynik.length}`); await b.close(); process.exit(zle.length ? 1 : 0);
})().catch(e => { console.error('FAIL', e.message.slice(0, 600)); process.exit(2); });
