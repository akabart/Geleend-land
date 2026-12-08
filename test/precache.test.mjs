// Tests voor tools/precache.mjs en de precache-lijst in sw.js. Draaien: node test/precache.test.mjs
// Faalt ook als iemand na een wijziging `node tools/precache.mjs` is vergeten.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { ROOT, listFiles, hashContent, buildManifest, renderBlock, injectBlock, run, fontsUrl } from '../tools/precache.mjs';

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const files = listFiles();
const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');

test('sw.js is bijgewerkt (anders: node tools/precache.mjs)', () => {
  const r = run({ check: true });
  assert.equal(r.ok, true, `sw.js loopt achter op de bestanden; draai \`node tools/precache.mjs\` (versie ${r.version})`);
});

test('lijst bevat de app: index, css, alle js (ook schermen/tasks/debug), data, assets', () => {
  for (const f of ['index.html', 'css/tokens.css', 'js/app.js', 'js/offline.js', 'js/debug.js', 'data/content.json', 'data/punten.json', 'assets/logo.svg']) {
    assert.ok(files.includes(f), `${f} ontbreekt`);
  }
  for (const dir of ['js/screens', 'js/tasks', 'js/components', 'assets/bewijs', 'assets/icons', 'data']) {
    for (const name of readdirSync(join(ROOT, dir)).filter((n) => !n.startsWith('.'))) {
      assert.ok(files.includes(`${dir}/${name}`), `${dir}/${name} ontbreekt`);
    }
  }
});

test('lijst bevat geen docs, test, tools, sw.js, plan of verborgen bestanden', () => {
  for (const f of files) {
    assert.ok(!/^(docs|test|tools)\//.test(f), f);
    assert.ok(!['sw.js', 'plan.md', 'CLAUDE.md', 'werkverdeling.md', 'CHANGELOG.md'].includes(f), f);
    assert.ok(!f.split('/').some((p) => p.startsWith('.')), f);
  }
});

test('alles waar index.html naar verwijst (relatief) staat in de lijst', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !/^[a-z]+:/i.test(u));
  assert.ok(refs.length >= 5);
  for (const r of refs) assert.ok(files.includes(r), `${r} ontbreekt`);
});

test('afbeeldingen uit data/punten.json staan in de lijst', () => {
  const text = readFileSync(join(ROOT, 'data/punten.json'), 'utf8');
  const refs = [...new Set([...text.matchAll(/"(assets\/[^"]+)"/g)].map((m) => m[1]))];
  for (const r of refs) assert.ok(files.includes(r), `${r} ontbreekt`);
});

test('hash: CRLF = LF voor tekst, niet voor binair; BOM telt mee', () => {
  const lf = Buffer.from('a\nb\n'), crlf = Buffer.from('a\r\nb\r\n');
  assert.equal(hashContent(crlf, 'x.js'), hashContent(lf, 'x.js'));
  assert.notEqual(hashContent(crlf, 'x.jpg'), hashContent(lf, 'x.jpg'));
  assert.notEqual(hashContent(Buffer.from('﻿a'), 'x.css'), hashContent(Buffer.from('a'), 'x.css'));
  assert.match(hashContent(lf, 'x.js'), /^[0-9a-f]{16}$/);
});

test('versie verandert bij een inhoudswijziging, niet zonder', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gl-precache-'));
  try {
    mkdirSync(join(dir, 'js'));
    mkdirSync(join(dir, 'docs'));
    writeFileSync(join(dir, 'index.html'), '<link href="https://fonts.googleapis.com/css2?family=Inter&amp;display=swap">');
    writeFileSync(join(dir, 'js/a.js'), 'export {};\n');
    writeFileSync(join(dir, 'js/.gitkeep'), '');
    writeFileSync(join(dir, 'docs/x.md'), 'x');
    writeFileSync(join(dir, 'sw.js'), '// kop\n// <precache> (gegenereerd door tools/precache.mjs, niet met de hand aanpassen)\n// </precache>\nrest();\n');
    const m1 = buildManifest(dir);
    assert.deepEqual(m1.files.map(([p]) => p), ['index.html', 'js/a.js']);
    assert.equal(m1.fonts, 'https://fonts.googleapis.com/css2?family=Inter&display=swap');
    assert.equal(run({ root: dir, check: true }).ok, false);
    assert.equal(run({ root: dir }).changed, true);
    assert.equal(run({ root: dir, check: true }).ok, true);
    const out = readFileSync(join(dir, 'sw.js'), 'utf8');
    assert.ok(out.startsWith('// kop\n') && out.endsWith('rest();\n'));
    assert.equal(buildManifest(dir).version, m1.version);
    writeFileSync(join(dir, 'js/a.js'), 'export const x = 1;\n');
    assert.notEqual(buildManifest(dir).version, m1.version);
    assert.equal(run({ root: dir, check: true }).ok, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('injectBlock zonder markers geeft een fout', () => {
  assert.throws(() => injectBlock('geen markers', renderBlock({ version: 'x', fonts: null, files: [] })), /markers/);
});

test('fontsUrl leest de Google Fonts-link', () => {
  assert.equal(fontsUrl('<link href="https://fonts.googleapis.com/css2?a=1&amp;b=2">'), 'https://fonts.googleapis.com/css2?a=1&b=2');
  assert.equal(fontsUrl('<p>niets</p>'), null);
});

test('sw.js rekent dezelfde hash als het script (tekst, CRLF, binair)', async () => {
  const ctx = {
    self: { addEventListener() {}, registration: { scope: 'http://localhost/' }, location: { origin: 'http://localhost' } },
    crypto: globalThis.crypto, TextDecoder, TextEncoder, URL, Response,
  };
  vm.createContext(ctx);
  new vm.Script(sw).runInContext(ctx);
  const samples = [
    [readFileSync(join(ROOT, 'js/app.js')), 'js/app.js'],
    [Buffer.from('x\r\ny\r\n'), 'data/a.json'],
    [readFileSync(join(ROOT, files.find((f) => f.endsWith('.jpg')))), 'a.jpg'],
  ];
  for (const [buf, p] of samples) {
    assert.equal(await ctx.hashOf(new Response(buf), p), hashContent(buf, p), p);
  }
  assert.equal(vm.runInContext('PRECACHE.files.length', ctx), files.length);
});

let pass = 0, fail = 0;
for (const t of tests) {
  try { await t.fn(); pass++; console.log(`  ok   ${t.name}`); }
  catch (e) { fail++; console.log(`  FAIL ${t.name}\n       ${String(e.message).split('\n').slice(0, 3).join('\n       ')}`); }
}
console.log(`\n${pass} geslaagd, ${fail} gefaald`);
process.exit(fail ? 1 : 0);
