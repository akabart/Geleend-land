// Service worker (fase 4.2): de hele app offline, in één versie tegelijk.
// - Installeren: alle bestanden uit PRECACHE ophalen, elk controleren op inhoudshash. Pas als
//   ALLES klopt is de nieuwe versie klaar; anders blijft de oude gewoon draaien (atomair).
// - De pagina krijgt altijd bestanden uit de cache van de versie die haar bedient: nooit half oud/half nieuw.
// - Nieuwe versie wacht tot de app daar om vraagt (SKIP_WAITING) of alle tabbladen dicht zijn.
// - Google Fonts: stale-while-revalidate in een eigen cache; zonder netwerk valt Inter terug op system-ui.
// - Er komt nooit GPS- of logdata in een cache (die staan alleen in localStorage).
// De lijst hieronder NIET met de hand aanpassen: `node tools/precache.mjs`.

// <precache> (gegenereerd door tools/precache.mjs, niet met de hand aanpassen)
const PRECACHE = {
  version: "cd8621d59ecd",
  fonts: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700&display=swap",
  files: [
    ["assets/audio/punt-1.mp3", "2240961c07b7a27d"],
    ["assets/audio/punt-2.mp3", "8c5f7eb3c96cbb0a"],
    ["assets/audio/punt-3.mp3", "d93f8a77a9c5cb0f"],
    ["assets/audio/punt-4-besluit-1859.mp3", "15cc1d50bde94f96"],
    ["assets/audio/punt-4.mp3", "e085b639cf46c2b4"],
    ["assets/audio/punt-5.mp3", "f7a3a1f22466c97e"],
    ["assets/bewijs/p1-kaart-3850.jpg", "e5665852ae9d416d"],
    ["assets/bewijs/p1-landschap.jpg", "f5164bc7da0d7b37"],
    ["assets/bewijs/p1-nederzetting.jpg", "672203b3cf772384"],
    ["assets/bewijs/p1-vondstkaart.svg", "421e502477e3b1e7"],
    ["assets/bewijs/p2-slootprofiel.jpg", "d34ddd54d60affec"],
    ["assets/bewijs/p3-kaart-1100.jpg", "e206382ca0371abe"],
    ["assets/bewijs/p3-kaart-1400.jpg", "01d199d7dedcb5a0"],
    ["assets/bewijs/p3-landschapskaart-terpen.jpg", "7011e38856c7e4b9"],
    ["assets/bewijs/p4-geboorteakte-1838.jpg", "d5cab305f0581fe6"],
    ["assets/bewijs/p4-kaart-1825.jpg", "b5a3f623237f0364"],
    ["assets/bewijs/p4-memorie-1858.jpg", "ed7f1608f83fa614"],
    ["assets/bewijs/p4-publicatie-1859.jpg", "3d45e2ee167c7f33"],
    ["assets/bewijs/p4-rapport-ortt.svg", "a0f5e7316acb6800"],
    ["assets/foto/schokland-luchtfoto.jpg", "8073e80a24783a2c"],
    ["assets/icons/arrow-left.svg", "6cfd69ecae910ccd"],
    ["assets/icons/arrow-right.svg", "d3d26839fcc48e5b"],
    ["assets/icons/check.svg", "f851cae8bc82f6c4"],
    ["assets/icons/chevron-down.svg", "b6a7d144e13daebf"],
    ["assets/icons/chevron-left.svg", "372871cc2532df93"],
    ["assets/icons/chevron-right.svg", "dd4a2d2b0f485977"],
    ["assets/icons/close.svg", "0fa1bc4630b19214"],
    ["assets/icons/menu.svg", "2e18f1df19f97d1e"],
    ["assets/icons/pause.svg", "61b5d16ca390ce9f"],
    ["assets/icons/play.svg", "644ceb0de7555647"],
    ["assets/icons/warning.svg", "f6a6ece6ddf173f1"],
    ["assets/logo.svg", "e266cbf52a7f89dd"],
    ["css/app.css", "0a756986c68c15a6"],
    ["css/components.css", "f3fdf260e0fdd13f"],
    ["css/leader.css", "d9cfd470cb467036"],
    ["css/screens.css", "55ca035a0b77ad9a"],
    ["css/tokens.css", "38e2372e1b81505a"],
    ["data/content.json", "916834193d37a3f6"],
    ["data/punten.json", "4989411c5bec14e2"],
    ["data/punten.voorbeeld.json", "dd51cc7896efc749"],
    ["data/route-demo.json", "fdf378fb615a434c"],
    ["data/route-schokland.json", "17920246fa6c6859"],
    ["data/route-test.json", "28845471258f2d59"],
    ["data/route-thuis.json", "b4512a0f8dffda11"],
    ["data/tijdkaart-punt3.json", "3bcde764f8b6c3bd"],
    ["index.html", "c3dc856ac67789e5"],
    ["js/app.js", "583a833007cdca0a"],
    ["js/compass.js", "1aef60c14a49801c"],
    ["js/components/audio.js", "d40e6aab8e2c8aa0"],
    ["js/components/dom.js", "112843a76e45e765"],
    ["js/components/evidence.js", "21427ece13f549a2"],
    ["js/components/feedback.js", "134f13075a30049e"],
    ["js/components/option.js", "8977e01fc7974733"],
    ["js/components/photo.js", "e69e42a526566816"],
    ["js/components/select.js", "f57cdad6acef87cf"],
    ["js/components/timemap.js", "e7d05ff453524736"],
    ["js/config.js", "60db07893c63481d"],
    ["js/debug.js", "ebf713e8f25647fc"],
    ["js/engine.js", "fd443660abcb0cb7"],
    ["js/geo.js", "6a69a1693d8bb7bb"],
    ["js/leader.js", "ffd0a5d5c94a61f4"],
    ["js/log.js", "0c64a52154deeb88"],
    ["js/map.js", "358d778f61a7b87a"],
    ["js/offline.js", "1155d6720bad7f2e"],
    ["js/progress.js", "2e409b0f90f02c24"],
    ["js/route.js", "0c0b5c81c0378891"],
    ["js/screens/answer.js", "d022e7891e69f3d1"],
    ["js/screens/arrived.js", "f953b4a77decde79"],
    ["js/screens/denied.js", "695f2539cb5bbcae"],
    ["js/screens/dom.js", "c20c5956f043cbde"],
    ["js/screens/dossier.js", "3fa90b8cfc2b8b89"],
    ["js/screens/evidence.js", "46b332e5759a3c4d"],
    ["js/screens/finish.js", "24b28d79d470e268"],
    ["js/screens/flow.js", "ba3f155313caa1e7"],
    ["js/screens/group.js", "f90a0d40b4664f7b"],
    ["js/screens/howto.js", "44bd4608fe332841"],
    ["js/screens/museum.js", "225fec6bcf6caa51"],
    ["js/screens/now.js", "f5fe2dc5abdc6ffe"],
    ["js/screens/resume.js", "c141b0c407d1e855"],
    ["js/screens/start.js", "ebb014ad71c82616"],
    ["js/screens/statement.js", "ee3df8880c412dad"],
    ["js/screens/story.js", "82125de701b39892"],
    ["js/screens/task.js", "05fa419daa84bd23"],
    ["js/screens/walk.js", "9bd4d41e67195ad4"],
    ["js/strings.js", "feb90c553eac1d54"],
    ["js/tasks/aantikken.js", "e2bcb6cffd025dc6"],
    ["js/tasks/fototegels.js", "86eb4db267e0e40d"],
    ["js/tasks/index.js", "d3a9c18e4012a4c7"],
    ["js/tasks/keuze.js", "3df4a4a6d918bae9"],
    ["js/tasks/kiesN.js", "37e7235bc5d77c3f"],
    ["js/tasks/koppelen.js", "bc46d4c10f775709"],
    ["js/tasks/slepen.js", "e6defb95633fc690"],
  ],
};
// </precache>

const PREFIX = 'geleend-land:';
const CACHE = `${PREFIX}precache:${PRECACHE.version}`;
const FONTS = `${PREFIX}fonts`;
const FONT_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);
const FONT_TIMEOUT_MS = 3000;
const TEXT = /\.(html|css|js|mjs|json|svg|md|txt)$/i;

const scope = () => self.registration.scope;
const abs = (path) => new URL(path, scope()).href;
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

// Zelfde hash als tools/precache.mjs (SHA-256, tekst CRLF → LF, 16 hex).
async function hashOf(res, path) {
  let bytes = await res.clone().arrayBuffer();
  if (TEXT.test(path)) {
    const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes).replace(/\r\n/g, '\n');
    bytes = new TextEncoder().encode(text);
  }
  return hex(await crypto.subtle.digest('SHA-256', bytes)).slice(0, 16);
}

// ── Installeren: alles of niets ─────────────────────────────
async function precache() {
  const cache = await caches.open(CACHE);
  await Promise.all(PRECACHE.files.map(async ([path, hash]) => {
    const url = abs(path);
    // Een eerdere, afgebroken poging (slecht bereik) hoeft goede bestanden niet opnieuw te halen.
    const have = await cache.match(url);
    if (have && (await hashOf(have, path)) === hash) return;
    // ?v=hash + reload: langs browser- en CDN-cache, zodat we echt deze inhoud krijgen.
    const res = await fetch(`${url}?v=${hash}`, { cache: 'reload' });
    if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
    const got = await hashOf(res, path);
    if (got !== hash) throw new Error(`${path}: inhoud wijkt af (${got} ≠ ${hash}); deploy nog bezig?`);
    // Zonder ?v= in response.url: anders krijgen modules een afwijkende import.meta.url.
    await cache.put(url, new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: res.headers }));
  }));
}

self.addEventListener('install', (e) => { e.waitUntil(precache()); });

// ── Activeren: oude versies weg, pagina's overnemen ─────────
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(`${PREFIX}precache:`) && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
    warmFonts().catch(() => {});
  })());
});

// Lettertype alvast ophalen (best effort): bij de allereerste opstart liep dat nog buiten de sw om.
async function warmFonts() {
  if (!PRECACHE.fonts) return;
  const cache = await caches.open(FONTS);
  if (await cache.match(PRECACHE.fonts)) return;
  const css = await fetch(PRECACHE.fonts, { mode: 'cors' });
  if (!css.ok) return;
  const text = await css.clone().text();
  const urls = [...text.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map((m) => m[1]);
  await Promise.all(urls.map(async (u) => {
    if (await cache.match(u)) return;
    const r = await fetch(u, { mode: 'cors' });
    if (r.ok) await cache.put(u, r);
  }));
  await cache.put(PRECACHE.fonts, css);
}

// ── Ophalen ─────────────────────────────────────────────────
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    if (url.href.startsWith(scope())) e.respondWith(fromPrecache(req, url));
  } else if (FONT_HOSTS.has(url.hostname)) {
    e.respondWith(fromFonts(e, url));
  }
});

// App-bestanden: cache-first uit de eigen versie. Navigatie naar de app (ook ?route=…&debug=1) → index.html.
async function fromPrecache(req, url) {
  const root = new URL(scope()).pathname;
  const isApp = req.mode === 'navigate' && (url.pathname === root || url.pathname === `${root}index.html`);
  const key = isApp ? abs('index.html') : url.origin + url.pathname;
  const cache = await caches.open(CACHE);
  const hit = await cache.match(key);
  if (!hit) return fetch(req);        // niet in de lijst (bijv. test/): gewoon netwerk, niets bewaren
  const range = req.headers.get('range');
  return range ? rangeOf(hit, range) : hit;
}

// Audio: Safari vraagt media op in stukjes (Range) en speelt een volledig 200-antwoord dan niet af.
// Daarom uit de cache een 206 met precies het gevraagde stuk.
async function rangeOf(res, header) {
  const blob = await res.blob();
  const size = blob.size;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  let start = m && m[1] !== '' ? Number(m[1]) : NaN;
  let end = m && m[2] !== '' ? Number(m[2]) : size - 1;
  if (m && m[1] === '' && m[2] !== '') { start = Math.max(0, size - Number(m[2])); end = size - 1; }
  if (!Number.isFinite(start) || start >= size || end < start) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  }
  end = Math.min(end, size - 1);
  const headers = new Headers(res.headers);
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  headers.set('Accept-Ranges', 'bytes');
  return new Response(blob.slice(start, end + 1), { status: 206, statusText: 'Partial Content', headers });
}

// Fonts: stale-while-revalidate; zonder cache en zonder (snel) netwerk geen blokkade.
async function fromFonts(e, url) {
  const cache = await caches.open(FONTS);
  const hit = await cache.match(e.request);
  const net = fetch(e.request).then(async (res) => {
    if (res.ok || res.type === 'opaque') await cache.put(e.request, res.clone());
    return res;
  });
  e.waitUntil(net.then(() => {}, () => {}));
  if (hit) return hit;
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), FONT_TIMEOUT_MS));
  try {
    return await Promise.race([net, timeout]);
  } catch {
    // Lege stylesheet: de pagina rendert meteen met system-ui.
    if (url.hostname === 'fonts.googleapis.com') return new Response('', { headers: { 'Content-Type': 'text/css' } });
    return Response.error();
  }
}

// ── Berichten van de app (js/offline.js) ────────────────────
self.addEventListener('message', (e) => {
  const type = e.data?.type;
  if (type === 'SKIP_WAITING') self.skipWaiting();
  else if (type === 'INFO' && e.ports[0]) e.waitUntil(info().then((i) => e.ports[0].postMessage(i)));
});

async function info() {
  const have = new Set();
  if (await caches.has(CACHE)) for (const r of await (await caches.open(CACHE)).keys()) have.add(r.url);
  const fonts = (await caches.has(FONTS)) ? (await (await caches.open(FONTS)).keys()).length : 0;
  return {
    version: PRECACHE.version,
    files: PRECACHE.files.length,
    cached: PRECACHE.files.filter(([p]) => have.has(abs(p))).length,
    fonts,
  };
}
