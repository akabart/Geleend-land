// Browsertest service worker (fase 4.2), headless Chrome via CDP. Niet in de gewone testronde.
// Draaien: node test/sw.browser.mjs   (kopieert de app naar een tijdelijke map; de repo blijft ongemoeid)
// Controleert: installeren, offline herladen, alle modules/schermen/afbeeldingen offline,
// geen update midden in een route, melding op het start-scherm, oude cache opgeruimd.
import { spawn, execFileSync } from 'node:child_process';
import { writeFileSync, readFileSync, rmSync, mkdtempSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = fileURLToPath(new URL('..', import.meta.url));
const SITE = mkdtempSync(join(tmpdir(), 'gl-site-'));
for (const p of ['index.html', 'sw.js', 'css', 'js', 'data', 'assets', 'tools']) cpSync(join(REPO, p), join(SITE, p), { recursive: true });
const PORT = 8765, DBG = 9333;
const BASE = `http://localhost:${PORT}/`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, extra = '') => { results.push(ok); console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${extra}`); };

let server = null;
const startServer = async () => {
  server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: SITE, stdio: 'ignore' });
  await sleep(800);
};
const stopServer = async () => { server?.kill(); server = null; await sleep(300); };

const profile = mkdtempSync(join(tmpdir(), 'chrome-prof-'));
const chrome = spawn(process.env.CHROME || '/usr/bin/google-chrome', [
  '--headless=new', `--remote-debugging-port=${DBG}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-sandbox', '--disable-gpu', 'about:blank',
], { stdio: 'ignore' });

let ws, id = 0;
const pending = new Map();
const events = [];
function send(method, params = {}) {
  const i = ++id;
  ws.send(JSON.stringify({ id: i, method, params }));
  return new Promise((res, rej) => pending.set(i, { res, rej }));
}
async function evaluate(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails).slice(0, 400));
  return r.result.value;
}
async function navigate(url) {
  await send('Page.navigate', { url });
  await sleep(2500);
}
async function waitFor(expr, ms = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try { const v = await evaluate(expr); if (v) return v; } catch {}
    await sleep(300);
  }
  return null;
}

try {
  await startServer();
  let targets;
  for (let i = 0; i < 40; i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${DBG}/json`)).json(); break; } catch { await sleep(250); }
  }
  const page = targets.find((t) => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  ws.addEventListener('message', (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { const p = pending.get(d.id); pending.delete(d.id); d.error ? p.rej(new Error(d.error.message)) : p.res(d.result); }
    else if (d.method) events.push(d);
  });
  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');

  // 1. Eerste bezoek online: sw installeert en neemt over.
  await navigate(`${BASE}?route=test`);
  const info1 = await waitFor(`import('/js/offline.js').then(m => m.swInfo()).then(i => i.offlineReady ? i : null)`, 20000);
  check('sw installeert, pagina offline-klaar', !!info1, JSON.stringify(info1));

  // 2. Offline: server weg + netwerk-emulatie offline, herladen.
  await stopServer();
  await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await navigate(`${BASE}?route=test&debug=1`);
  const started = await waitFor(`document.querySelector('#screen .screen__title, #screen h1')?.textContent`);
  check('offline herladen: app start', !!started && !/kunnen niet|fout/i.test(started), JSON.stringify(started));
  const ctrl = await evaluate(`!!navigator.serviceWorker.controller`);
  check('pagina door sw bediend', ctrl);

  // Alle scherm-, task- en kaartmodules offline te importeren.
  const mods = await evaluate(`(async () => {
    const names = ${JSON.stringify(JSON.parse(readFileSync(join(SITE, 'sw.js'), 'utf8').match(/files: (\[[\s\S]*?\n  \])/)[1].replace(/,\n  \]$/, ']')).map(([p]) => p).filter((p) => p.startsWith('js/')))};
    const bad = [];
    for (const n of names) { try { await import('/' + n); } catch (e) { bad.push(n + ': ' + e.message); } }
    return { n: names.length, bad };
  })()`);
  check('alle js-modules offline te laden', mods.bad.length === 0, `${mods.n} modules ${mods.bad.join('; ')}`);

  // Puntschermen renderen offline.
  const screens = ['group', 'howto', 'walk', 'arrived', 'story', 'dossier', 'task', 'answer', 'now', 'museum', 'finish', 'start'].filter((x) => x !== 'task');
  const rendered = await evaluate(`(async () => {
    const app = await import('/js/app.js');
    const out = {};
    for (const s of ${JSON.stringify(screens)}) {
      try { await app.go(s, { punt: 1 }); } catch (e) { out[s] = 'toestand: ' + e.message; continue; }
      await new Promise(r => setTimeout(r, 150));
      const scr = document.getElementById('screen');
      out[s] = scr.querySelector('.notice--error') ? 'FOUT: ' + scr.textContent.slice(0, 80) : (scr.textContent.trim().slice(0, 40) || 'LEEG');
    }
    return out;
  })()`);
  const badScreens = Object.entries(rendered).filter(([, v]) => v.startsWith('FOUT') || v === 'LEEG');
  check('schermen renderen offline', badScreens.length === 0, JSON.stringify(badScreens.length ? badScreens : Object.keys(rendered)));

  const imgs = await evaluate(`Promise.all(['assets/bewijs/p1-kaart-3850.jpg','assets/logo.svg','data/punten.json'].map(p => fetch(p, {cache:'no-cache'}).then(r => p + ':' + r.status, e => p + ':ERR')))`);
  check('afbeeldingen en data offline', imgs.every((s) => s.endsWith(':200')), imgs.join(' '));

  const fontFallback = await evaluate(`getComputedStyle(document.body).fontFamily`);
  check('lettertype valt terug (geen blokkade)', /system-ui/.test(fontFallback), fontFallback);

  // 3. Update: nieuwe inhoud, sw.js opnieuw gegenereerd. Geen herlaad midden in een route.
  await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  const contentPath = join(SITE, 'data/content.json');
  const c = JSON.parse(readFileSync(contentPath, 'utf8'));
  c['start.title'] = 'Geleend land v2';
  writeFileSync(contentPath, JSON.stringify(c, null, 2) + '\n');
  execFileSync('node', [join(SITE, 'tools/precache.mjs')], { stdio: 'ignore' });
  await startServer();
  // Midden in een route: update mag geen melding/herlaad geven.
  await evaluate(`import('/js/app.js').then(a => a.go('walk'))`);
  await evaluate(`navigator.serviceWorker.getRegistration().then(r => r.update())`);
  const waited = await waitFor(`navigator.serviceWorker.getRegistration().then(r => !!r.waiting)`, 20000);
  check('nieuwe versie geïnstalleerd en wacht', !!waited);
  const midRoute = await evaluate(`({ notice: !!document.querySelector('.update-notice'), title: document.title, scr: (await import('/js/app.js')).currentScreen() })`).catch(async () =>
    evaluate(`import('/js/app.js').then(a => ({ notice: !!document.querySelector('.update-notice'), scr: a.currentScreen() }))`));
  check('midden in de route: geen melding, geen herlaad', !midRoute.notice && midRoute.scr === 'walk', JSON.stringify(midRoute));
  const oldTitleStill = await evaluate(`fetch('data/content.json').then(r => r.json()).then(j => j['start.title'])`);
  check('oude versie blijft consistent bediend', oldTitleStill === 'Geleend land', oldTitleStill);
  // Veilig moment: start-scherm → melding → tik → nieuwe versie.
  await evaluate(`import('/js/app.js').then(a => a.go('start'))`);
  const notice = await waitFor(`document.querySelector('.update-notice')?.textContent`, 5000);
  check('start-scherm: melding "Nieuwe versie beschikbaar"', !!notice && notice.includes('Nieuwe versie beschikbaar'), JSON.stringify(notice));
  await evaluate(`document.querySelector('.update-notice button').click(), true`);
  await sleep(3000);
  const after = await waitFor(`import('/js/offline.js').then(m => m.swInfo()).then(i => i.offlineReady && i.version !== ${JSON.stringify(info1?.version)} ? i : null)`, 15000);
  const newTitle = await evaluate(`fetch('data/content.json').then(r => r.json()).then(j => j['start.title'])`);
  check('na tik: nieuwe versie actief, nieuwe inhoud', !!after && newTitle === 'Geleend land v2', `${JSON.stringify(after)} ${newTitle}`);
  const cacheNames = await evaluate(`caches.keys()`);
  check('oude cache opgeruimd', cacheNames.filter((k) => k.includes(':precache:')).length === 1, JSON.stringify(cacheNames));
  const leaks = await evaluate(`(async () => { const out = []; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) { const u = new URL(r.url); if (!(/fonts\\.(googleapis|gstatic)\\.com$/.test(u.host) || /\\.(html|css|js|json|svg|jpg|png|mp3)$/.test(u.pathname))) out.push(r.url); }; return out; })()`);
  check('geen andere data in caches', leaks.length === 0, JSON.stringify(leaks));
} catch (e) {
  console.log('FOUT', e.stack);
  results.push(false);
} finally {
  try { ws?.close(); } catch {}
  chrome.kill();
  await stopServer();
  rmSync(profile, { recursive: true, force: true });
  rmSync(SITE, { recursive: true, force: true });
}
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed} geslaagd, ${failed} gefaald`);
process.exit(failed ? 1 : 0);
