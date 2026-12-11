// Tests voor js/geo.js, js/route.js en js/log.js. Draaien: node test/run.mjs
import assert from 'node:assert/strict';

const root = new URL('../js/', import.meta.url);
let ver = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── omgeving ────────────────────────────────────────────────
function makeLocalStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
    clear: () => m.clear(),
  };
}
function define(name, value) {
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
}

// Schone omgeving + verse module-instanties per test.
async function setup({ geolocation = true } = {}) {
  const win = new EventTarget();
  define('window', win);
  define('CustomEvent', class extends Event {
    constructor(type, init = {}) { super(type, init); this.detail = init.detail ?? null; }
  });
  define('localStorage', makeLocalStorage());

  const fake = { watchCalls: 0, clearCalls: 0, success: null, error: null, nextId: 1 };
  fake.geolocation = {
    watchPosition(ok, err) { fake.watchCalls++; fake.success = ok; fake.error = err; return fake.nextId++; },
    clearWatch() { fake.clearCalls++; },
  };
  define('navigator', geolocation ? { geolocation: fake.geolocation } : {});
  fake.fix = (lat, lng, accuracy, timestamp) =>
    fake.success({ coords: { latitude: lat, longitude: lng, accuracy }, timestamp });

  const events = [];
  for (const n of ['permission', 'position', 'first-fix', 'distance', 'weak', 'ok', 'arrived']) {
    win.addEventListener(`geo:${n}`, (e) => events.push({ type: `geo:${n}`, detail: e.detail }));
  }
  const of = (type) => events.filter((e) => e.type === type);

  const v = ++ver;
  const geo = await import(new URL(`geo.js?v=${v}`, root));
  const route = (await import(new URL(`route.js?v=${v}`, root)));
  const logMod = await import(new URL(`log.js?v=${v}`, root));
  const cfg = { accuracyMax: 30, weakTimeoutMs: 20000, logRoute: false };
  const r = route.normalizeRoute({
    standaardStraal: 35,
    punten: [
      { id: 1, naam: 'A', lat: 52.6, lng: 5.7, straal: 35 },
      { id: 2, naam: 'B', lat: 52.601, lng: 5.7, straal: 35 },
      { id: 3, naam: 'C', lat: null, lng: null },
    ],
  });
  return { win, fake, events, of, geo, route, log: logMod.log, cfg, r };
}
const A = { lat: 52.6, lng: 5.7 };
const B = { lat: 52.601, lng: 5.7 };
const far = { lat: 52.6008, lng: 5.7 }; // ≈ 89 m van A

// ── runner ──────────────────────────────────────────────────
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ── 1-8 geofence ────────────────────────────────────────────
test('1 twee metingen binnen straal geven precies één arrived (auto)', async () => {
  const c = await setup(); c.geo.init(c.r, c.cfg); c.geo.setTarget(0);
  c.geo.simulate({ ...A, accuracy: 5 });
  assert.equal(c.of('geo:arrived').length, 0);
  c.geo.simulate({ ...A, accuracy: 5 });
  const a = c.of('geo:arrived');
  assert.equal(a.length, 1);
  assert.equal(a[0].detail.pointId, 1);
  assert.equal(a[0].detail.mode, 'auto');
});

test('2 binnen, buiten, binnen: geen arrived; nog eens binnen: arrived', async () => {
  const c = await setup(); c.geo.init(c.r, c.cfg); c.geo.setTarget(0);
  c.geo.simulate({ ...A }); c.geo.simulate({ ...far }); c.geo.simulate({ ...A });
  assert.equal(c.of('geo:arrived').length, 0);
  c.geo.simulate({ ...A });
  assert.equal(c.of('geo:arrived').length, 1);
});

test('3 twee metingen binnen met accuracy 40: geen arrived, één geo:weak accuracy', async () => {
  const c = await setup(); c.geo.init(c.r, c.cfg); c.geo.setTarget(0);
  c.geo.simulate({ ...A, accuracy: 40 }); c.geo.simulate({ ...A, accuracy: 40 });
  assert.equal(c.of('geo:arrived').length, 0);
  const w = c.of('geo:weak');
  assert.equal(w.length, 1);
  assert.equal(w[0].detail.reason, 'accuracy');
});

test('4 binnen(5), binnen(40), binnen(5): teller gereset, geen arrived', async () => {
  const c = await setup(); c.geo.init(c.r, c.cfg); c.geo.setTarget(0);
  c.geo.simulate({ ...A, accuracy: 5 }); c.geo.simulate({ ...A, accuracy: 40 }); c.geo.simulate({ ...A, accuracy: 5 });
  assert.equal(c.of('geo:arrived').length, 0);
});

test('5 doel punt 1, metingen op punt 0: geen arrived, wel distance van punt 1', async () => {
  const c = await setup(); c.geo.init(c.r, c.cfg); c.geo.setTarget(1);
  c.geo.simulate({ ...A }); c.geo.simulate({ ...A });
  assert.equal(c.of('geo:arrived').length, 0);
  const d = c.of('geo:distance');
  assert.ok(d.length >= 1);
  assert.ok(d.every((e) => e.detail.pointId === 2));
  assert.ok(Math.abs(d[0].detail.meters - 111.19) < 0.5);
});

test('6 na arrived geen tweede; setTarget(1) en 2x op punt 1 geeft arrived pointId 2', async () => {
  const c = await setup(); c.geo.init(c.r, c.cfg); c.geo.setTarget(0);
  c.geo.simulate({ ...A }); c.geo.simulate({ ...A });
  c.geo.simulate({ ...A }); c.geo.simulate({ ...A });
  assert.equal(c.of('geo:arrived').length, 1);
  c.geo.setTarget(1);
  c.geo.simulate({ ...B }); c.geo.simulate({ ...B });
  const a = c.of('geo:arrived');
  assert.equal(a.length, 2);
  assert.equal(a[1].detail.pointId, 2);
});

test('7 doel zonder coördinaten: geen distance/auto-arrived; arriveManually manual, daarna false', async () => {
  const c = await setup(); c.geo.init(c.r, c.cfg); c.geo.setTarget(2);
  c.geo.simulate({ ...A }); c.geo.simulate({ ...A }); c.geo.simulate({ ...A });
  assert.equal(c.of('geo:distance').length, 0);
  assert.equal(c.of('geo:arrived').length, 0);
  assert.equal(c.geo.arriveManually(), true);
  const a = c.of('geo:arrived');
  assert.equal(a.length, 1);
  assert.equal(a[0].detail.mode, 'manual');
  assert.equal(a[0].detail.meters, null);
  assert.equal(c.geo.arriveManually(), false);
});

test('8 dubbele callback met zelfde timestamp telt één keer; nieuwe timestamp geeft arrived', async () => {
  const c = await setup(); c.geo.init(c.r, c.cfg); c.geo.setTarget(0); c.geo.start();
  c.fake.fix(A.lat, A.lng, 5, 1000); c.fake.fix(A.lat, A.lng, 5, 1000);
  assert.equal(c.geo.state().readings, 1);
  assert.equal(c.of('geo:arrived').length, 0);
  c.fake.fix(A.lat, A.lng, 5, 2000);
  assert.equal(c.of('geo:arrived').length, 1);
  c.geo.stop();
});

// ── 9-11 permissie, timeout, zonder geolocation ─────────────
test('9a eerste echte meting: één permission granted en één first-fix', async () => {
  const c = await setup(); c.geo.init(c.r, c.cfg); c.geo.start();
  c.fake.fix(A.lat, A.lng, 5, 1000); c.fake.fix(A.lat, A.lng, 5, 2000);
  const p = c.of('geo:permission');
  assert.equal(p.length, 1);
  assert.equal(p[0].detail.state, 'granted');
  const f = c.of('geo:first-fix');
  assert.equal(f.length, 1);
  assert.equal(typeof f[0].detail.ms, 'number');
  assert.notEqual(c.geo.state().firstFixMs, null);
  c.geo.stop();
});

test('9b fout code 1: denied, clearWatch, start() daarna geen nieuwe watchPosition', async () => {
  const c = await setup(); c.geo.init(c.r, c.cfg); c.geo.start();
  assert.equal(c.fake.watchCalls, 1);
  c.fake.error({ code: 1 });
  assert.equal(c.of('geo:permission').at(-1).detail.state, 'denied');
  assert.ok(c.fake.clearCalls >= 1);
  c.geo.start();
  assert.equal(c.fake.watchCalls, 1);
});

test('10a fout code 3: weak timeout, geen denied, watch loopt door', async () => {
  const c = await setup(); c.geo.init(c.r, c.cfg); c.geo.start();
  c.fake.error({ code: 3 });
  assert.equal(c.of('geo:weak').at(-1).detail.reason, 'timeout');
  assert.ok(!c.of('geo:permission').some((e) => e.detail.state === 'denied'));
  assert.equal(c.fake.clearCalls, 0);
  c.geo.stop();
});

test('10b weakTimeoutMs 50 zonder meting: weak timeout na ±50 ms; goede meting: geo:ok', async () => {
  const c = await setup(); c.cfg.weakTimeoutMs = 50; c.geo.init(c.r, c.cfg);
  const t0 = Date.now(); c.geo.start();
  await sleep(20);
  assert.equal(c.of('geo:weak').length, 0);
  await sleep(100);
  const w = c.of('geo:weak');
  assert.equal(w.length, 1);
  assert.equal(w[0].detail.reason, 'timeout');
  assert.ok(Date.now() - t0 >= 45);
  c.fake.fix(A.lat, A.lng, 5, 1000);
  assert.equal(c.of('geo:ok').length, 1);
  c.geo.stop();
});

test('11a zonder navigator.geolocation: start() geeft permission unavailable', async () => {
  const c = await setup({ geolocation: false }); c.geo.init(c.r, c.cfg); c.geo.start();
  assert.equal(c.of('geo:permission').at(-1).detail.state, 'unavailable');
});

test('11b simulate() zonder start(): position simulated, geen timeout, geen first-fix', async () => {
  const c = await setup(); c.cfg.weakTimeoutMs = 30; c.geo.init(c.r, c.cfg);
  c.geo.simulate({ ...A });
  assert.equal(c.of('geo:position').at(-1).detail.simulated, true);
  await sleep(80);
  assert.equal(c.of('geo:weak').length, 0);
  assert.equal(c.of('geo:first-fix').length, 0);
});

// ── 12 helpers en route ─────────────────────────────────────
test('12a roundDistance', async () => {
  const { geo } = await setup();
  const cases = [[-3, 0], [97, 95], [98, 100], [100, 100], [102, 100], [156, 160], [NaN, 0]];
  for (const [i, o] of cases) assert.equal(geo.roundDistance(i), o, `roundDistance(${i})`);
});

test('12b haversine (52.6,5.7)->(52.601,5.7) ≈ 111,19 m', async () => {
  const { geo } = await setup();
  const d = geo.haversine({ lat: 52.6, lng: 5.7 }, { lat: 52.601, lng: 5.7 });
  assert.ok(Math.abs(d - 111.19) < 0.1, `was ${d}`);
});

test('12c normalizeRoute: standaardStraal, missingCoords, fouten', async () => {
  const { route } = await setup();
  const r = route.normalizeRoute({ standaardStraal: 40, punten: [{ id: 1, lat: 52, lng: 5 }, { id: 2, lat: null, lng: null, straal: 20 }] });
  assert.equal(r.punten[0].straal, 40);
  assert.equal(r.punten[1].straal, 20);
  assert.equal(r.missingCoords, true);
  const ok = route.normalizeRoute({ punten: [{ id: 1, lat: 52, lng: 5 }] });
  assert.equal(ok.missingCoords, false);
  assert.throws(() => route.normalizeRoute({ punten: [{ id: 1 }, { id: 1 }] }), Error);
  assert.throws(() => route.normalizeRoute({ punten: [] }), Error);
});

// ── 13 log ──────────────────────────────────────────────────
test('13a log: na first-fix precies één entry first-fix', async () => {
  const c = await setup(); c.log.init(c.cfg); c.geo.init(c.r, c.cfg); c.geo.start();
  c.fake.fix(A.lat, A.lng, 5, 1000); c.fake.fix(A.lat, A.lng, 5, 2000);
  assert.equal(c.log.entries().filter((e) => e.type === 'first-fix').length, 1);
  c.geo.stop();
});

test('13b log: position alleen bij logRoute true', async () => {
  let c = await setup(); c.log.init({ ...c.cfg, logRoute: false }); c.geo.init(c.r, c.cfg);
  c.geo.simulate({ ...A });
  assert.equal(c.log.entries().filter((e) => e.type === 'position').length, 0);
  c = await setup(); c.log.init({ ...c.cfg, logRoute: true }); c.geo.init(c.r, c.cfg);
  c.geo.simulate({ ...A });
  assert.equal(c.log.entries().filter((e) => e.type === 'position').length, 1);
});

test('log: opslag in localStorage, screen/arrived/reset/CSV', async () => {
  const c = await setup(); c.log.init(c.cfg); c.geo.init(c.r, c.cfg); c.geo.setTarget(2);
  c.win.dispatchEvent(new CustomEvent('screen:change', { detail: { name: 'walk' } }));
  c.geo.arriveManually();
  const types = c.log.entries().map((e) => e.type);
  assert.deepEqual(types, ['screen', 'arrived']);
  const saved = JSON.parse(localStorage.getItem('gl.log.v1'));
  assert.equal(saved.entries.length, 2);
  assert.equal(typeof saved.sessionId, 'string');
  assert.match(c.log.toCSV(), /^sessionId,t,type,data\r\n/);
  const old = saved.sessionId;
  c.log.reset();
  assert.equal(c.log.entries().length, 0);
  assert.notEqual(JSON.parse(localStorage.getItem('gl.log.v1')).sessionId, old);
});

// ── routekeuze (config.routeName) en thuisroute ─────────────
test('route: standaard schokland, ?route wint en wordt onthouden, forgetRoute', async () => {
  define('localStorage', makeLocalStorage());
  define('location', { search: '' });
  const cfg = await import(new URL(`config.js?v=${++ver}`, root));
  assert.equal(cfg.routeName(), 'schokland');
  assert.equal(cfg.isTestRoute(), false);
  location.search = '?route=Thuis';
  assert.equal(cfg.routeName(), 'thuis');
  location.search = '';
  assert.equal(cfg.routeName(), 'thuis', 'keuze onthouden zonder parameter');
  assert.equal(cfg.isTestRoute(), true);
  location.search = '?route=../x';
  assert.equal(cfg.routeName(), 'thuis', 'ongeldige naam genegeerd');
  location.search = '?route=schokland';
  assert.equal(cfg.routeName(), 'schokland');
  location.search = '';
  assert.equal(cfg.routeName(), 'schokland');
  localStorage.setItem(cfg.ROUTE_KEY, 'thuis');
  cfg.forgetRoute();
  assert.equal(cfg.routeName(), 'schokland');
  define('localStorage', undefined);
  assert.equal(cfg.routeName(), 'schokland', 'zonder opslag geen fout');
});

test('route: thuis en schokland hebben dezelfde punten (id, naam), thuis straal 8', async () => {
  const fs = await import('node:fs');
  const read = (n) => JSON.parse(fs.readFileSync(new URL(`../data/route-${n}.json`, import.meta.url)));
  const c = await setup();
  const thuis = c.route.normalizeRoute(read('thuis'));
  const sk = c.route.normalizeRoute(read('schokland'));
  assert.deepEqual(thuis.punten.map((p) => [p.id, p.naam]), sk.punten.map((p) => [p.id, p.naam]));
  assert.equal(thuis.missingCoords, false);
  assert.ok(thuis.punten.every((p) => p.straal === 8));
  // Stops liggen verder uit elkaar dan twee keer de straal: cirkels overlappen niet.
  for (let i = 1; i < thuis.punten.length; i++) {
    assert.ok(c.geo.haversine(thuis.punten[i - 1], thuis.punten[i]) > 2 * 8 + 1);
  }
});

test('route: thuis, op stop 2 staan opent stop 3 niet; op stop 3 wel', async () => {
  const fs = await import('node:fs');
  const c = await setup();
  const thuis = c.route.normalizeRoute(JSON.parse(fs.readFileSync(new URL('../data/route-thuis.json', import.meta.url))));
  c.geo.init(thuis, c.cfg);
  c.geo.setTarget(2);
  const [p2, p3] = [thuis.punten[1], thuis.punten[2]];
  for (let i = 0; i < 5; i++) c.geo.simulate({ ...p2, accuracy: 10 });
  assert.equal(c.of('geo:arrived').length, 0);
  c.geo.simulate({ ...p3, accuracy: 8 });
  c.geo.simulate({ ...p3, accuracy: 8 });
  assert.equal(c.of('geo:arrived').length, 1);
  assert.equal(c.of('geo:arrived')[0].detail.pointId, 3);
});

// ── kompas ──────────────────────────────────────────────────
test('kompas: peiling, hoekverschil, gladstrijken, richting uit event', async () => {
  await setup();
  const k = await import(new URL(`compass.js?v=${++ver}`, root));
  const near = (a, b) => assert.ok(Math.abs(a - b) < 0.5, `${a} ≈ ${b}`);
  near(k.bearing({ lat: 52.6, lng: 5.7 }, { lat: 52.601, lng: 5.7 }), 0);
  near(k.bearing({ lat: 52.6, lng: 5.7 }, { lat: 52.6, lng: 5.701 }), 90);
  near(k.bearing({ lat: 52.6, lng: 5.7 }, { lat: 52.599, lng: 5.7 }), 180);
  near(k.bearing({ lat: 52.6, lng: 5.7 }, { lat: 52.6, lng: 5.699 }), 270);
  assert.equal(k.angleDiff(350, 10), 20);
  assert.equal(k.angleDiff(10, 350), -20);
  near(k.smoothAngle(350, 10, 0.5), 0);
  assert.equal(k.smoothAngle(null, 370), 10);
  assert.equal(k.headingFromEvent({ webkitCompassHeading: 45 }), 45);
  assert.equal(k.headingFromEvent({ absolute: true, alpha: 90 }), 270);
  assert.equal(k.headingFromEvent({ absolute: false, alpha: 90 }), null, 'relatieve alpha is onbruikbaar');
  assert.equal(k.headingFromEvent({ webkitCompassHeading: 350 }, 90), 80, 'liggend scherm');
  // zonder DeviceOrientationEvent: geen kompas, geen fout
  assert.equal(k.prepare(), 'geen');
});

// ── uitvoeren ───────────────────────────────────────────────
let pass = 0, fail = 0;
for (const t of tests) {
  try { await t.fn(); pass++; console.log(`  ok   ${t.name}`); }
  catch (e) { fail++; console.log(`  FAIL ${t.name}\n       ${String(e.message).split('\n').slice(0, 3).join('\n       ')}`); }
}
console.log(`\n${pass} geslaagd, ${fail} gefaald`);
process.exit(fail ? 1 : 0);
