// Teksten uit data/strings-fase1.json. t(key, vars) vervangt {naam} door vars.naam.
let strings = {};

export async function loadStrings(file = 'data/strings-fase1.json') {
  const res = await fetch(new URL(`../${file}`, import.meta.url), { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${file} ontbreekt.`);
  strings = await res.json();
  return strings;
}

export function t(key, vars = {}) {
  const text = strings[key];
  if (text === undefined) return `[tekst nodig: ${key}]`;
  return text.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
}
