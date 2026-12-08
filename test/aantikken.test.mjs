// Tests voor de check() van js/tasks/aantikken.js. Draaien: node test/aantikken.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check } from '../js/tasks/aantikken.js';
import { validatePunt } from '../js/engine.js';

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const step = { type: 'aantikken', zones: [{ id: 'A' }, { id: 'B' }, { id: 'C' }], n: 1, juist: ['B'] };
const step2 = { ...step, n: 2, juist: ['A', 'B'] };

test('goede zone is correct en compleet', () => {
  const r = check(step, ['B']);
  assert.equal(r.correct, true);
  assert.equal(r.details.compleet, true);
});
test('foute zone is compleet maar niet correct', () => {
  const r = check(step, ['A']);
  assert.equal(r.correct, false);
  assert.equal(r.details.compleet, true);
});
test('geen antwoord of leeg is niet compleet', () => {
  for (const a of [null, undefined, [], 'B']) {
    const r = check(step, a);
    assert.equal(r.correct, false);
    assert.equal(r.details.compleet, false);
  }
});
test('te veel zones is niet compleet', () => assert.equal(check(step, ['A', 'B']).details.compleet, false));
test('n=2: set telt, volgorde niet', () => {
  assert.equal(check(step2, ['B', 'A']).correct, true);
  assert.equal(check(step2, ['A', 'C']).correct, false);
  assert.equal(check(step2, ['A']).details.compleet, false);
});
test('dubbele ids tellen één keer', () => assert.equal(check(step2, ['A', 'A']).details.compleet, false));
test('punt 1 in punten.json: zones geldig en juist valt erin', () => {
  const d = JSON.parse(readFileSync(new URL('../data/punten.json', import.meta.url), 'utf8'));
  const s = d.punten.find((p) => p.id === 1).opdracht.stappen[0];
  assert.equal(s.type, 'aantikken');
  assert.ok(s.afbeelding.src && s.afbeelding.alt);
  for (const z of s.zones) for (const k of ['x', 'y', 'w', 'h']) assert.equal(typeof z[k], 'number');
  assert.equal(check(s, s.juist).correct, true);
  assert.deepEqual(validatePunt(d.punten.find((p) => p.id === 1)).filter((e) => e.includes('aantikken')), []);
});

let pass = 0, fail = 0;
for (const t of tests) {
  try { await t.fn(); pass++; console.log(`  ok   ${t.name}`); }
  catch (e) { fail++; console.log(`  FAIL ${t.name}\n       ${String(e.message).split('\n').slice(0, 3).join('\n       ')}`); }
}
console.log(`\n${pass} geslaagd, ${fail} gefaald`);
process.exit(fail ? 1 : 0);
