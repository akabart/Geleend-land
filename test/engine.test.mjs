// Tests voor js/engine.js en de check() van js/tasks/keuze.js en koppelen.js.
// Draaien: node test/engine.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createEngine, validatePunt, SCORE } from '../js/engine.js';
import * as keuze from '../js/tasks/keuze.js';
import * as koppelen from '../js/tasks/koppelen.js';

const voorbeeld = JSON.parse(readFileSync(new URL('../data/punten.voorbeeld.json', import.meta.url), 'utf8'));
const checks = { keuze: keuze.check, koppelen: koppelen.check };
const P4 = voorbeeld.punten[0];
const GOED_KOPPEL = { A: ['r1'], B: ['r2'], C: ['r3'], D: ['r4'] };

function setup({ punten = voorbeeld.punten, state } = {}) {
  const events = [];
  let clock = 1000;
  const engine = createEngine({ punten, checks, state, emit: (type, detail) => events.push({ type, detail }), now: () => clock });
  const of = (type) => events.filter((e) => e.type === type);
  return { engine, events, of, tick: (ms) => { clock += ms; } };
}
// Loop punt 4 tot aan de laatste (gescoorde) stap.
function toLastStep(c) {
  c.engine.enter(4);
  c.engine.next();                                 // story → dossier
  c.engine.next();                                 // dossier → task stap 0
  c.engine.answer(GOED_KOPPEL);
  return c.engine.next();                          // → task stap 1
}

// ── runner (zelfde stijl als test/run.mjs) ──────────────────
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// ── bouwstenen ──────────────────────────────────────────────
test('keuze: goed, fout met uitleg, leeg = onvolledig, meerdere juist', () => {
  const step = { opties: [{ id: 'A', fout: 'Nee, want …' }, { id: 'D' }], juist: 'D' };
  assert.equal(keuze.check(step, 'D').correct, true);
  const f = keuze.check(step, 'A');
  assert.equal(f.correct, false);
  assert.equal(f.details.uitleg, 'Nee, want …');
  assert.equal(keuze.check(step, null).details.compleet, false);
  assert.equal(keuze.check({ ...step, juist: ['A', 'D'] }, 'A').correct, true);
});

test('koppelen: gedeeltelijk goed (3 van 4), perItem, onvolledig', () => {
  const step = P4.opdracht.stappen[0];
  const r = koppelen.check(step, { ...GOED_KOPPEL, C: ['r1'] });
  assert.equal(r.correct, false);
  assert.equal(r.details.compleet, true);
  assert.equal(r.details.goed, 3);
  assert.equal(r.details.totaal, 4);
  assert.equal(r.details.perItem.C, false);
  assert.equal(r.details.perItem.A, true);
  assert.equal(koppelen.check(step, { A: 'r1', B: 'r2', C: 'r3', D: 'r4' }).correct, true, 'kale id bij één kolom');
  const o = koppelen.check(step, { A: ['r1'] });
  assert.equal(o.details.compleet, false);
  assert.equal(o.correct, false);
});

test('koppelen: twee kolommen (tijdlijn), "allebei" als meerdere juiste labels', () => {
  const step = {
    items: [{ id: 'p2' }, { id: 'p3' }],
    kolommen: [{ id: 'gebeurde', labels: [{ id: 'zee' }, { id: 'land' }, { id: 'beide' }] },
               { id: 'oorzaak', labels: [{ id: 'natuur' }, { id: 'mens' }, { id: 'beide' }] }],
    juist: { p2: ['zee', 'natuur'], p3: [['land', 'beide'], 'mens'] },
  };
  const r = koppelen.check(step, { p2: ['zee', 'natuur'], p3: ['beide', 'natuur'] });
  assert.equal(r.correct, false);
  assert.equal(r.details.goed, 1);
  assert.deepEqual(r.details.cellen, { goed: 3, totaal: 4 });
  assert.equal(koppelen.check(step, { p2: ['zee', 'natuur'], p3: ['land', 'mens'] }).correct, true);
});

// ── stroom ──────────────────────────────────────────────────
test('stroom punt 4: story → dossier → task 0 → task 1 → answer → now → walk', () => {
  const c = setup();
  assert.deepEqual(c.engine.enter(4), { name: 'story', params: { punt: 4 } });
  assert.equal(c.engine.next().name, 'dossier');
  const t0 = c.engine.next();
  assert.deepEqual(t0, { name: 'task', params: { punt: 4, stap: 0 } });
  assert.deepEqual(c.engine.next(), t0, 'stap niet klaar: blijft staan');
  c.engine.answer(GOED_KOPPEL);
  assert.deepEqual(c.engine.next(), { name: 'task', params: { punt: 4, stap: 1 } });
  c.engine.answer('D');
  assert.equal(c.engine.next().name, 'answer');
  assert.equal(c.engine.next().name, 'now');
  assert.deepEqual(c.engine.next(), { name: 'walk', params: { klaar: 4 } });
  assert.equal(c.engine.has(1), false);
  assert.equal(c.engine.enter(1), null, 'punt zonder inhoud: null (fase-1-gedrag)');
});

test('fases zonder inhoud worden overgeslagen; één bewijsstuk → evidence', () => {
  const p = { id: 'eind', status: 'concept', bewijsstukken: [{ id: 'X', titel: 'x', afbeelding: null }],
    opdracht: { stappen: [{ type: 'keuze', vraag: 'v', opties: [{ id: 'A' }], juist: 'A' }] }, naarNu: null };
  const c = setup({ punten: [p] });
  assert.deepEqual(c.engine.enter('eind'), { name: 'evidence', params: { punt: 'eind', stuk: 'X' } });
  assert.deepEqual(c.engine.progress('eind').gelezen, ['X'], 'enkel stuk telt meteen als gelezen');
  c.engine.next();
  c.engine.answer('A');
  assert.equal(c.engine.next().name, 'answer');
  assert.equal(c.engine.next().name, 'walk');
});

test('dossier: openEvidence telt gelezen één keer, onthulling na answer in dossier', () => {
  const c = setup();
  c.engine.enter(4); c.engine.next();
  c.engine.openEvidence('A'); c.engine.openEvidence('A'); c.engine.openEvidence('C');
  assert.equal(c.engine.openEvidence('Z'), null);
  assert.deepEqual(c.engine.progress(4).gelezen, ['A', 'C']);
  assert.equal(c.of('evidence:open').length, 3);
  c.engine.next(); c.engine.answer(GOED_KOPPEL); c.engine.next(); c.engine.answer('D');
  c.engine.next(); c.engine.next();
  assert.deepEqual(c.engine.dossier().map((d) => d.id), ['A', 'C', 'besluit-1859']);
});

// ── score ───────────────────────────────────────────────────
test('alleen de laatste stap geeft +10; denkstap 0 en zonder aftrek', () => {
  const c = setup();
  c.engine.enter(4); c.engine.next(); c.engine.next();
  const f = c.engine.answer({ ...GOED_KOPPEL, C: ['r1'] });
  assert.equal(f.status, 'fout');
  assert.equal(f.delta, 0, 'koppelen kost geen punten');
  const g = c.engine.answer(GOED_KOPPEL);
  assert.equal(g.delta, 0);
  assert.equal(c.engine.taskScore(4), null);
  c.engine.next();
  assert.equal(c.engine.answer('D').delta, SCORE.goed);
  assert.equal(c.engine.taskScore(4), 10);
  assert.equal(c.engine.score(), 10);
  assert.equal(c.engine.maxScore(), 10);
});

test('foutpad: elke fout −2 (fout, fout, goed = 6)', () => {
  const c = setup(); toLastStep(c);
  const a = c.engine.answer('A');
  assert.equal(a.delta, -2);
  assert.equal(a.feedback, 'Kies opnieuw, kijk terug in het dossier of neem een hint.');
  assert.equal(a.oplossing, null);
  c.engine.answer('B');
  assert.equal(c.engine.answer('D').status, 'goed');
  assert.equal(c.engine.taskScore(4), 6);
});

test('hints −2 en −3, daarna geen hint meer (goed na 2 hints = 5)', () => {
  const c = setup(); toLastStep(c);
  assert.equal(c.engine.step().nextHintCost, 2);
  const h1 = c.engine.hint();
  assert.deepEqual(h1, { nummer: 1, tekst: 'Na de storm van 1825 bleven de Schokkers nog 34 jaar op het eiland.', kosten: 2 });
  assert.equal(c.engine.hint().kosten, 3);
  assert.equal(c.engine.hint(), null);
  assert.equal(c.engine.step().shownHints.length, 2);
  c.engine.answer('D');
  assert.equal(c.engine.taskScore(4), 5);
  assert.equal(c.of('task:hint').length, 2);
});

test('hint op denkstap kost niets', () => {
  const step0 = { ...P4.opdracht.stappen[0], hints: ['kijk naar de data'] };
  const p = { ...P4, opdracht: { ...P4.opdracht, stappen: [step0, P4.opdracht.stappen[1]] } };
  const c = setup({ punten: [p] });
  c.engine.enter(4); c.engine.next(); c.engine.next();
  assert.equal(c.engine.hint().kosten, 0);
});

test('3 fouten → antwoord onthuld, score 0 (nooit onder 0), stap klaar', () => {
  const c = setup(); toLastStep(c);
  c.engine.hint();
  c.engine.answer('A'); c.engine.answer('B');
  const r = c.engine.answer('C');
  assert.equal(r.status, 'onthuld');
  assert.equal(r.oplossing, 'D');
  assert.equal(c.engine.taskScore(4), 0);
  assert.equal(c.engine.answer('D').status, 'klaar', 'na onthullen geen antwoorden meer');
  assert.equal(c.engine.hint(), null);
  assert.equal(c.engine.next().name, 'answer');
  assert.equal(c.of('task:reveal').length, 1);
});

test('3 fouten op denkstap → onthuld, verder mogelijk', () => {
  const c = setup();
  c.engine.enter(4); c.engine.next(); c.engine.next();
  const fout = { ...GOED_KOPPEL, C: ['r1'] };
  c.engine.answer(fout); c.engine.answer(fout);
  const r = c.engine.answer(fout);
  assert.equal(r.status, 'onthuld');
  assert.deepEqual(r.oplossing, GOED_KOPPEL);
  assert.equal(c.engine.next().params.stap, 1);
});

test('onvolledig antwoord telt niet als fout', () => {
  const c = setup(); c.engine.enter(4); c.engine.next(); c.engine.next();
  const r = c.engine.answer({ A: ['r1'] });
  assert.equal(r.status, 'onvolledig');
  assert.equal(c.engine.step().fouten, 0);
  assert.equal(c.of('task:answer').length, 0);
});

// ── log-events en toestand ──────────────────────────────────
test('task:done met fouten/hints per stap, score en tijd', () => {
  const c = setup();
  c.engine.enter(4); c.engine.next(); c.engine.next();
  c.engine.answer({ ...GOED_KOPPEL, B: ['r1'] }); c.engine.answer(GOED_KOPPEL); c.engine.next();
  c.engine.hint(); c.engine.answer('A'); c.tick(5000); c.engine.answer('D');
  const done = c.of('task:done');
  assert.equal(done.length, 1);
  assert.deepEqual(done[0].detail, {
    punt: 4, score: 6, fouten: 2, hints: 1, foutenPerStap: [1, 1], hintsPerStap: [0, 1],
    onthuld: [false, false], ms: 5000,
  });
  const ans = c.of('task:answer');
  assert.equal(ans.length, 4);
  assert.deepEqual(ans[0].detail, { punt: 4, stap: 0, type: 'koppelen', correct: false, poging: 1, fouten: 1, delta: 0, goed: 3, totaal: 4 });
});

test('toestand is serialiseerbaar en hervat op hetzelfde scherm', () => {
  const c = setup(); toLastStep(c); c.engine.answer('A'); c.engine.hint();
  const saved = JSON.parse(JSON.stringify(c.engine.state()));
  const d = setup({ state: saved });
  assert.deepEqual(d.engine.current(), { name: 'task', params: { punt: 4, stap: 1 } });
  assert.equal(d.engine.step().fouten, 1);
  assert.equal(d.engine.step().hints, 1);
  d.engine.answer('D');
  assert.equal(d.engine.taskScore(4), 6);
  const e = setup({ state: { v: 999 } });
  assert.equal(e.engine.current(), null, 'onbekende versie: schone toestand');
});

test('validatePunt: voorbeeld is geldig; fouten worden gemeld', () => {
  assert.deepEqual(validatePunt(P4), []);
  const bad = { id: 9, opdracht: { stappen: [{ type: 'raden', vraag: 'x', juist: 'A' },
    { type: 'keuze', vraag: 'x', opties: [{ id: 'A' }], juist: 'Z' }] } };
  const err = validatePunt(bad);
  assert.ok(err.some((e) => e.includes('status')));
  assert.ok(err.some((e) => e.includes('onbekend type')));
  assert.ok(err.some((e) => e.includes('"Z" bestaat niet')));
});

// ── uitvoeren ───────────────────────────────────────────────
let pass = 0, fail = 0;
for (const t of tests) {
  try { await t.fn(); pass++; console.log(`  ok   ${t.name}`); }
  catch (e) { fail++; console.log(`  FAIL ${t.name}\n       ${String(e.message).split('\n').slice(0, 3).join('\n       ')}`); }
}
console.log(`\n${pass} geslaagd, ${fail} gefaald`);
process.exit(fail ? 1 : 0);
