// Laadt en controleert data/route-<naam>.json.
const DEFAULT_RADIUS = 35;

const isCoord = (v, max) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= max;

export async function loadRoute(name = 'test') {
  if (!/^[a-z0-9-]+$/.test(name)) throw new Error(`Ongeldige routenaam "${name}".`);
  const file = `data/route-${name}.json`;
  const url = new URL(`../${file}`, import.meta.url);

  let res;
  try {
    res = await fetch(url, { cache: 'no-cache' });
  } catch {
    throw new Error(`Kan de route "${name}" niet laden. Controleer je internetverbinding.`);
  }
  if (!res.ok) throw new Error(`Route "${name}" bestaat niet (${file} ontbreekt).`);

  let route;
  try {
    route = await res.json();
  } catch {
    throw new Error(`Het routebestand ${file} is geen geldige JSON.`);
  }
  return normalizeRoute(route, file);
}

// Los geëxporteerd zodat het zonder fetch te testen is.
export function normalizeRoute(route, file = 'route') {
  const fail = (msg) => { throw new Error(`Fout in ${file}: ${msg}`); };
  if (!route || !Array.isArray(route.punten) || route.punten.length === 0) fail('"punten" ontbreekt of is leeg.');

  const fallback = route.standaardStraal > 0 ? route.standaardStraal : DEFAULT_RADIUS;
  route.standaardStraal = fallback;
  const ids = new Set();
  route.missingCoords = false;

  route.punten.forEach((p, i) => {
    if (!p || p.id === undefined || p.id === null || p.id === '') fail(`punt ${i + 1} heeft geen id.`);
    if (ids.has(p.id)) fail(`id ${p.id} komt dubbel voor.`);
    ids.add(p.id);

    p.lat = p.lat ?? null;
    p.lng = p.lng ?? null;
    if (p.lat === null && p.lng === null) {
      route.missingCoords = true;
    } else if (!isCoord(p.lat, 90) || !isCoord(p.lng, 180)) {
      fail(`punt ${p.id} heeft ongeldige coördinaten (lat en lng allebei een getal, of allebei null).`);
    }
    if (!(typeof p.straal === 'number' && p.straal > 0)) p.straal = fallback;
  });
  return route;
}
