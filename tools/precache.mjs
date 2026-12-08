#!/usr/bin/env node
// Precache-lijst voor de service worker (fase 4.2). Geen npm, alleen Node.
//
//   node tools/precache.mjs           schrijft de lijst + versie in sw.js (tussen de markers)
//   node tools/precache.mjs --check   controleert alleen; exit 1 als sw.js niet klopt
//
// Waarom in sw.js en niet in een los precache.json: de browser ziet een nieuwe versie alleen
// als de BYTES van sw.js veranderen. Staat de versie in sw.js, dan geeft elke inhoudswijziging
// vanzelf een update; een los bestand zou nooit een update laten zien.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
// Wat de app nodig heeft. Alles daarbuiten (docs, test, tools, plan.md, sw.js zelf) blijft eruit.
export const INCLUDE = ['index.html', 'css', 'js', 'data', 'assets'];
const TEXT = /\.(html|css|js|mjs|json|svg|md|txt)$/i;
const BEGIN = '// <precache> (gegenereerd door tools/precache.mjs, niet met de hand aanpassen)';
const END = '// </precache>';

const skip = (name) => name.startsWith('.') || name.endsWith('.log');

/** Alle app-bestanden, als relatieve paden met '/' (gesorteerd). */
export function listFiles(root = ROOT) {
  const out = [];
  const walk = (abs) => {
    const st = statSync(abs, { throwIfNoEntry: false });
    if (!st) return;
    if (st.isDirectory()) {
      for (const name of readdirSync(abs)) if (!skip(name)) walk(join(abs, name));
    } else if (st.isFile()) out.push(relative(root, abs).split(sep).join('/'));
  };
  for (const entry of INCLUDE) walk(join(root, entry));
  return out.sort();
}

/**
 * Inhoudshash per bestand: SHA-256 (16 hex). Tekstbestanden eerst CRLF → LF, zodat een
 * Windows-checkout dezelfde hash geeft als wat GitHub Pages serveert. sw.js rekent precies zo.
 */
export function hashContent(buf, path) {
  let bytes = buf;
  if (TEXT.test(path)) {
    const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(buf).replace(/\r\n/g, '\n');
    bytes = new TextEncoder().encode(text);
  }
  return createHash('sha256').update(bytes).digest('hex').slice(0, 16);
}

/** Google Fonts-stylesheet uit index.html (om het lettertype alvast op te halen), of null. */
export function fontsUrl(html) {
  const m = /href="(https:\/\/fonts\.googleapis\.com\/[^"]+)"/.exec(html);
  return m ? m[1].replace(/&amp;/g, '&') : null;
}

/** { version, fonts, files: [[pad, hash], …] } */
export function buildManifest(root = ROOT) {
  const files = listFiles(root).map((p) => [p, hashContent(readFileSync(join(root, p)), p)]);
  const version = createHash('sha256').update(files.map(([p, h]) => `${p} ${h}\n`).join('')).digest('hex').slice(0, 12);
  return { version, fonts: fontsUrl(readFileSync(join(root, 'index.html'), 'utf8')), files };
}

export function renderBlock(m) {
  const lines = m.files.map(([p, h]) => `    [${JSON.stringify(p)}, ${JSON.stringify(h)}],`);
  return [
    BEGIN,
    'const PRECACHE = {',
    `  version: ${JSON.stringify(m.version)},`,
    `  fonts: ${JSON.stringify(m.fonts)},`,
    '  files: [',
    ...lines,
    '  ],',
    '};',
    END,
  ].join('\n');
}

/** Vervangt het blok tussen de markers. Gooit een fout als de markers ontbreken. */
export function injectBlock(sw, block) {
  const a = sw.indexOf(BEGIN);
  const b = sw.indexOf(END);
  if (a < 0 || b < a) throw new Error('sw.js mist de markers // <precache> … // </precache>');
  return sw.slice(0, a) + block + sw.slice(b + END.length);
}

/** Schrijft (of controleert bij check) sw.js. → { ok, changed, version, count } */
export function run({ root = ROOT, check = false } = {}) {
  const swPath = join(root, 'sw.js');
  const sw = readFileSync(swPath, 'utf8');
  const m = buildManifest(root);
  const next = injectBlock(sw, renderBlock(m));
  const changed = next !== sw;
  if (changed && !check) writeFileSync(swPath, next);
  return { ok: !changed || !check, changed, version: m.version, count: m.files.length };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const check = process.argv.includes('--check');
  const r = run({ check });
  if (check && !r.ok) {
    console.error(`sw.js is verouderd: draai \`node tools/precache.mjs\` (nieuwe versie ${r.version}, ${r.count} bestanden).`);
    process.exit(1);
  }
  console.log(`${check ? 'klopt' : r.changed ? 'bijgewerkt' : 'ongewijzigd'}: versie ${r.version}, ${r.count} bestanden`);
}
