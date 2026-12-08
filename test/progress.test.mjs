// Tests voor js/progress.js (voortgang bewaren). Draaien: node test/progress.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createProgress, restoreScreen, contentVersion, hashString, PROGRESS_KEY, PROGRESS_VERSION } from '../js/progress.js';
import { createEngine } from '../js/engine.js';
import { endScreen } from '../js/screens/flow.js';
import * as keuze from '../js/tasks/keuze.js';
import * as koppelen from '../js/tasks/koppelen.js';

const voorbeeldText = readFileSync(new URL('../data/punten.voorbeeld.json', import.meta.url), 'utf8');
const voorbeeld = JSON.parse(voorbeeldText);
const checks = { keuze: keuze.check, koppelen: koppelen.check };
const GOED_KOPPEL = { A: ['r1'], B: ['r2'], C: ['r3'], D: ['r4'] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function makeStorage() {
  const m = new Map();
  return {
    m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: (k) => { m.delete(k); },
  };
}
const engineOf = (state) => createEngine({ punten: voorbeeld, checks, state, emit: () => {} });
const CONTENT = contentVersion(voorbeeldText);

// ── runner ──────────────────────────────────────────────────
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test('opslaan (debounced) en herstellen: motor, doelpunt, scherm, groep', async () => {
  const storage = makeStorage();
  const p = createProgress({ route: 'test', content: CONTENT, storage, delay: 5 });
  const e = engineOf();
  e.enter(4); e.next(); e.next();          // story → dossier → task stap 0
  e.answer(GOED_KOPPEL);
  p.save({ engine: e.state(), target: 3, screen: { name: 'task', params: { punt: 4, stap: 0 } }, group: { naam: 'De Schokkers', aantal: 2 }, score: e.score() });
  p.save({ engine: e.state(), target: 3, screen: { name: 'task', params: { punt: 4, stap: 0 } }, group: { naam: 'De Schokkers', aantal: 2 }, score: e.score() });
  assert.equal(storage.m.size, 0, 'nog niet geschreven (debounce)');
  await sleep(20);
  const raw = JSON.parse(storage.getItem(PROGRESS_KEY));
  assert.equal(raw.v, PROGRESS_VERSION);
  assert.equal(raw.route, 'test');
  assert.equal(raw.content, CONTENT);

  const again = createProgress({ route: 'test', content: CONTENT, storage });
  const res = again.load();
  assert.equal(res.status, 'ok');
  assert.equal(res.data.target, 3);
  assert.equal(res.data.group.naam, 'De Schokkers');
  const e2 = engineOf(res.data.engine);
  assert.deepEqual(e2.current(), { name: 'task', params: { punt: 4, stap: 0 } });
  assert.equal(e2.step().opgelost, true, 'antwoord van stap 0 is bewaard');
  // Veilig scherm: de motor bepaalt het, niet de bewaarde params.
  assert.deepEqual(restoreScreen(res.data.screen, e2), { name: 'task', params: { punt: 4, stap: 0 } });
});

test('flush schrijft meteen; zonder wachtende wijziging niets', () => {
  const storage = makeStorage();
  const p = createProgress({ route: 'test', content: CONTENT, storage, delay: 10000 });
  assert.equal(p.flush(), false);
  p.save({ engine: engineOf().state(), target: 0, screen: { name: 'walk' }, group: null, score: 0 });
  assert.equal(p.flush(), true);
  assert.equal(p.load().status, 'ok');
});

test('andere route → geen herstel, oude opslag gewist', () => {
  const storage = makeStorage();
  const a = createProgress({ route: 'schokland', content: CONTENT, storage, delay: 0 });
  a.save({ engine: engineOf().state(), target: 1, screen: { name: 'walk' } });
  a.flush();
  const b = createProgress({ route: 'test', content: CONTENT, storage });
  assert.deepEqual(b.load(), { status: 'route' });
  assert.equal(storage.getItem(PROGRESS_KEY), null);
});

test('andere opbouw van punten.json → geen herstel; tekstcorrectie → wel', () => {
  const storage = makeStorage();
  const a = createProgress({ route: 'test', content: CONTENT, storage });
  a.save({ engine: engineOf().state(), target: 1, screen: { name: 'walk' } });
  a.flush();
  const d = JSON.parse(voorbeeldText);
  // tekstcorrectie: zelfde structuur → zelfde versie
  const tekst = JSON.parse(voorbeeldText); tekst.punten[0].titel = 'Andere titel';
  assert.equal(contentVersion(JSON.stringify(tekst)), CONTENT);
  // andere opbouw: een stap erbij → andere versie
  d.punten[0].opdracht.stappen.push({ id: 'nieuw', type: 'keuze' });
  const changed = contentVersion(JSON.stringify(d));
  assert.notEqual(changed, CONTENT);
  assert.deepEqual(createProgress({ route: 'test', content: changed, storage }).load(), { status: 'inhoud' });
});

test('versie-mismatch van de opslag → geen herstel', () => {
  const storage = makeStorage();
  storage.setItem(PROGRESS_KEY, JSON.stringify({ v: 99, route: 'test', content: CONTENT, engine: {}, target: 0 }));
  assert.deepEqual(createProgress({ route: 'test', content: CONTENT, storage }).load(), { status: 'versie' });
  assert.equal(storage.getItem(PROGRESS_KEY), null);
});

test('kapotte opslag → negeren, nooit gooien', () => {
  for (const bad of ['{kapot', 'null', '[]', '42', JSON.stringify({ v: PROGRESS_VERSION, route: 'test', content: CONTENT, target: -1, engine: {} }),
    JSON.stringify({ v: PROGRESS_VERSION, route: 'test', content: CONTENT, target: 0 })]) {
    const storage = makeStorage();
    storage.setItem(PROGRESS_KEY, bad);
    assert.deepEqual(createProgress({ route: 'test', content: CONTENT, storage }).load(), { status: 'kapot' }, bad);
  }
  const throwing = { getItem() { throw new Error('privé'); }, setItem() { throw new Error('vol'); }, removeItem() { throw new Error('x'); } };
  const p = createProgress({ route: 'test', content: CONTENT, storage: throwing });
  assert.deepEqual(p.load(), { status: 'geen' });
  p.save({ engine: {}, target: 0 });
  assert.equal(p.flush(), false);
  p.reset();
  assert.deepEqual(createProgress({ route: 'test', content: CONTENT, storage: null }).load(), { status: 'geen' });
});

test('reset wist opslag en een wachtende save', async () => {
  const storage = makeStorage();
  const p = createProgress({ route: 'test', content: CONTENT, storage, delay: 5 });
  p.save({ engine: engineOf().state(), target: 2, screen: { name: 'walk' } });
  p.flush();
  p.save({ engine: engineOf().state(), target: 3, screen: { name: 'walk' } });
  p.reset();
  await sleep(20);
  assert.equal(storage.getItem(PROGRESS_KEY), null);
  assert.deepEqual(p.load(), { status: 'geen' });
});

test('restoreScreen: veilige schermen', () => {
  const e = engineOf();
  assert.deepEqual(restoreScreen({ name: 'walk' }, e), { name: 'walk', params: {} });
  assert.deepEqual(restoreScreen({ name: 'museum' }, e), { name: 'museum', params: {} });
  assert.deepEqual(restoreScreen({ name: 'denied' }, e), { name: 'walk', params: {} });
  assert.deepEqual(restoreScreen({ name: 'resume' }, e), { name: 'walk', params: {} });
  assert.deepEqual(restoreScreen(null, e), { name: 'walk', params: {} });
  assert.deepEqual(restoreScreen({ name: 'task' }, e), { name: 'walk', params: {} }, 'motor zonder actief punt → lopen');
  // Bewijsstuk vanuit de opdracht → terug naar het begin van de opdrachtstap.
  e.enter(4); e.next(); e.next();
  e.openEvidence('A');
  assert.deepEqual(restoreScreen({ name: 'evidence', params: { punt: 4, stuk: 'A', terug: 'task' } }, e), { name: 'task', params: { punt: 4, stap: 0 } });
  // Punt al af (doelpunt is al opgehoogd) → lopen.
  e.answer(GOED_KOPPEL); e.next(); e.answer('D'); e.next(); e.next(); e.next();
  assert.equal(e.current().name, 'walk');
  assert.deepEqual(restoreScreen({ name: 'now' }, e), { name: 'walk', params: {} });
});

test('eindvraagstuk: now van "eind" wordt finish', () => {
  assert.deepEqual(endScreen({ name: 'now', params: { punt: 'eind' } }), { name: 'finish', params: { punt: 'eind' } });
  assert.deepEqual(endScreen({ name: 'now', params: { punt: 4 } }), { name: 'now', params: { punt: 4 } });
  const eind = { id: 'eind', status: 'concept', opdracht: { stappen: [{ type: 'keuze', vraag: 'v', opties: [{ id: 'A' }], juist: 'A' }], antwoord: { titel: 'x' } },
    naarNu: { kop: 'k', vraag: 'v', invoer: 'tekst' } };
  const e = createEngine({ punten: [eind], checks, emit: () => {} });
  e.enter('eind'); e.answer('A'); e.next(); e.next();
  assert.deepEqual(restoreScreen({ name: 'now' }, e), { name: 'finish', params: { punt: 'eind' } });
});

test('hashString is stabiel en gevoelig', () => {
  assert.equal(hashString('abc'), hashString('abc'));
  assert.notEqual(hashString('abc'), hashString('abd'));
  assert.match(contentVersion('{"versie":3}'), /^3:/);
  assert.match(contentVersion('kapot'), /^null:/);
});

// ── uitvoeren ───────────────────────────────────────────────
let pass = 0, fail = 0;
for (const t of tests) {
  try { await t.fn(); pass++; console.log(`  ok   ${t.name}`); }
  catch (e) { fail++; console.log(`  FAIL ${t.name}\n       ${String(e.message).split('\n').slice(0, 3).join('\n       ')}`); }
}
console.log(`\n${pass} geslaagd, ${fail} gefaald`);
process.exit(fail ? 1 : 0);
