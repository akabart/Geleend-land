// Tests voor de check() van js/tasks/kiesN.js en fototegels.js. Draaien: node test/tasks.test.mjs
import assert from 'node:assert/strict';
import * as kiesN from '../js/tasks/kiesN.js';
import * as fototegels from '../js/tasks/fototegels.js';

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

const K = { n: 2, juist: ['a', 'b'], opties: [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }] };
const F = { n: 3, juist: ['sloot', 'stuw', 'gemaal', 'dijk'], tegels: [] };

test('kiesN: onvolledig (null, 1, te veel) telt niet als poging', () => {
  assert.equal(kiesN.check(K, null).details.compleet, false);
  assert.equal(kiesN.check(K, ['a']).details.compleet, false);
  assert.equal(kiesN.check(K, ['a']).correct, false);
  assert.equal(kiesN.check(K, ['a', 'b', 'c']).details.compleet, false);
  assert.equal(kiesN.check(K, ['a', 'a']).details.compleet, false, 'dubbel telt één keer');
});
test('kiesN: goed, volgorde maakt niet uit', () => {
  assert.equal(kiesN.check(K, ['b', 'a']).correct, true);
  assert.deepEqual(kiesN.check(K, ['a', 'b']).details.perOptie, { a: true, b: true });
});
test('kiesN: deels fout met perOptie', () => {
  const r = kiesN.check(K, ['a', 'c']);
  assert.equal(r.correct, false);
  assert.equal(r.details.compleet, true);
  assert.deepEqual(r.details.perOptie, { a: true, c: false });
});
test('fototegels: onvolledig', () => {
  assert.equal(fototegels.check(F, ['sloot', 'stuw']).details.compleet, false);
  assert.equal(fototegels.check(F, null).correct, false);
});
test('fototegels: goed, ook met meer juiste ids dan n', () => {
  assert.equal(fototegels.check(F, ['sloot', 'stuw', 'gemaal']).correct, true);
  assert.equal(fototegels.check(F, ['dijk', 'sloot', 'stuw']).correct, true);
});
test('fototegels: deels fout', () => {
  const r = fototegels.check(F, ['sloot', 'bos', 'dijk']);
  assert.equal(r.correct, false);
  assert.equal(r.details.compleet, true);
  assert.deepEqual(r.details.perTegel, { sloot: true, bos: false, dijk: true });
});

let pass = 0, fail = 0;
for (const t of tests) {
  try { await t.fn(); pass++; console.log(`  ok   ${t.name}`); }
  catch (e) { fail++; console.log(`  FAIL ${t.name}\n       ${String(e.message).split('\n').slice(0, 3).join('\n       ')}`); }
}
console.log(`\n${pass} geslaagd, ${fail} gefaald`);
process.exit(fail ? 1 : 0);
