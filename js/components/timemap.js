// Tijdkaart: land en water in twee kleuren, met een schuif door de tijd.
// Tijdens het schuiven vloeit de kustlijn van de ene stand in de volgende: per stand een
// afstandsveld (positief = land), tussen twee standen gemengd, en de nullijn gevuld.
//
// timeMap({ src }) → HTMLElement      src = data/tijdkaart-*.json (zie data/tijdkaart-punt3.json)
//   data = { breed, hoog, bron, alt, legenda{land,water,polder}, slider{label,jaar,afspelen,stoppen,onderweg},
//            standen:[{ jaar, label?, tekst, land: SVG-pad }], noordoostpolder: SVG-pad,
//            plaatsen:[{ naam, x, y, punt, kant:'links'|'midden'|'rechts' }] }
import { h, icon } from './dom.js';

const CELL = 2;                 // rastermaat in viewBox-eenheden
const cache = new Map();        // src → Promise<model>
const lastYear = new Map();     // src → laatst gekozen jaar (blijft staan als het scherm opnieuw tekent)
const SVGNS = 'http://www.w3.org/2000/svg';

export function timeMap({ src }) {
  const root = h('figure', 'timemap');
  root.setAttribute('aria-busy', 'true');
  const stage = h('div', 'timemap__stage');
  root.append(stage);
  load(src).then((m) => build(root, stage, m, src)).catch(() => {
    root.removeAttribute('aria-busy');
    stage.remove();
  });
  return root;
}

function load(src) {
  if (!cache.has(src)) {
    cache.set(src, fetch(src).then((r) => { if (!r.ok) throw new Error(src); return r.json(); }).then(prepare));
  }
  return cache.get(src);
}

// ── Model: per stand een afstandsveld op het raster ─────────────────────────
function prepare(data) {
  const gw = Math.ceil(data.breed / CELL) + 1;
  const gh = Math.ceil(data.hoog / CELL) + 1;
  const fields = data.standen.map((s) => signedField(s.land, gw, gh));
  return { data, gw, gh, fields, years: data.standen.map((s) => s.jaar) };
}

function signedField(d, gw, gh) {
  const c = document.createElement('canvas');
  c.width = gw; c.height = gh;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.setTransform(1 / CELL, 0, 0, 1 / CELL, 0.5, 0.5);   // pixelmidden i+½ ↔ rasterpunt i·CELL
  g.fill(new Path2D(d), 'evenodd');
  const px = g.getImageData(0, 0, gw, gh).data;
  const n = gw * gh;
  const inside = new Uint8Array(n);
  for (let i = 0; i < n; i++) inside[i] = px[i * 4 + 3] > 127 ? 1 : 0;
  const dIn = edt(inside, gw, gh, 0);   // afstand tot water (voor landcellen)
  const dOut = edt(inside, gw, gh, 1);  // afstand tot land (voor watercellen)
  const f = new Float32Array(n);
  for (let i = 0; i < n; i++) f[i] = inside[i] ? Math.sqrt(dIn[i]) - 0.5 : 0.5 - Math.sqrt(dOut[i]);
  return smooth(smooth(f, gw, gh), gw, gh);   // trapjes van het raster wegpoetsen
}

// 3×3-gemiddelde (randen blijven staan): zachtere kustlijn zonder de vorm te verschuiven.
function smooth(f, w, h) {
  const o = Float32Array.from(f);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      o[i] = (f[i - w - 1] + f[i - w] + f[i - w + 1] + f[i - 1] + f[i] + f[i + 1] + f[i + w - 1] + f[i + w] + f[i + w + 1]) / 9;
    }
  }
  return o;
}

// Exacte euclidische afstand (Felzenszwalb & Huttenlocher), gekwadrateerd.
// Afstand van elke cel tot de dichtstbijzijnde cel met mask === target.
function edt(mask, w, h, target) {
  const INF = 1e20;
  const out = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = mask[i] === target ? 0 : INF;
  const len = Math.max(w, h);
  const f = new Float64Array(len), d = new Float64Array(len), v = new Int32Array(len), z = new Float64Array(len + 1);
  const pass = (n) => {
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < n; q++) {
      let s;
      while (true) {
        s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
        if (s <= z[k]) { k--; if (k < 0) { k = 0; break; } } else break;
      }
      k++; v[k] = q; z[k] = s; z[k + 1] = INF;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
    }
  };
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = out[y * w + x];
    pass(h);
    for (let y = 0; y < h; y++) out[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = out[y * w + x];
    pass(w);
    for (let x = 0; x < w; x++) out[y * w + x] = d[x];
  }
  return out;
}

// Veld voor een jaar: lineair tussen de twee omliggende standen.
function fieldAt(m, year, buf) {
  const ys = m.years;
  if (year <= ys[0]) return m.fields[0];
  if (year >= ys.at(-1)) return m.fields.at(-1);
  let i = 0;
  while (year > ys[i + 1]) i++;
  const e = (year - ys[i]) / (ys[i + 1] - ys[i]);
  const a = m.fields[i], b = m.fields[i + 1];
  for (let k = 0; k < buf.length; k++) buf[k] = a[k] + (b[k] - a[k]) * e;
  return buf;
}

// Gevulde marching squares: per cel het deel met veld ≥ 0, als één pad (geen naden).
function landPath(f, gw, gh) {
  const p = new Path2D();
  const poly = [];
  for (let y = 0; y < gh - 1; y++) {
    let run = -1;
    for (let x = 0; x < gw - 1; x++) {
      const i = y * gw + x;
      const a = f[i], b = f[i + 1], c = f[i + gw + 1], d = f[i + gw];
      const full = a >= 0 && b >= 0 && c >= 0 && d >= 0;
      if (full) { if (run < 0) run = x; continue; }
      if (run >= 0) { p.rect(run * CELL, y * CELL, (x - run) * CELL, CELL); run = -1; }
      if (a < 0 && b < 0 && c < 0 && d < 0) continue;
      // hoeken met de klok mee: linksboven, rechtsboven, rechtsonder, linksonder
      const X0 = x * CELL, X1 = X0 + CELL, Y0 = y * CELL, Y1 = Y0 + CELL;
      const pts = [[X0, Y0, a], [X1, Y0, b], [X1, Y1, c], [X0, Y1, d]];
      poly.length = 0;
      for (let k = 0; k < 4; k++) {
        const P = pts[k], Q = pts[(k + 1) % 4];
        if (P[2] >= 0) poly.push(P[0], P[1]);
        if ((P[2] >= 0) !== (Q[2] >= 0)) {
          const t = P[2] / (P[2] - Q[2]);
          poly.push(P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t);
        }
      }
      p.moveTo(poly[0], poly[1]);
      for (let k = 2; k < poly.length; k += 2) p.lineTo(poly[k], poly[k + 1]);
      p.closePath();
    }
    if (run >= 0) p.rect(run * CELL, y * CELL, (gw - 1 - run) * CELL, CELL);
  }
  return p;
}

// ── Opbouw ─────────────────────────────────────────────────────────────
function build(root, stage, m, src) {
  const { data } = m;
  const ys = m.years;
  const min = ys[0], max = ys.at(-1);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let year = lastYear.get(src) ?? min;
  const buf = new Float32Array(m.gw * m.gh);

  stage.style.aspectRatio = `${data.breed} / ${data.hoog}`;
  const canvas = h('canvas', 'timemap__canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', data.alt || '');
  const overlay = document.createElementNS(SVGNS, 'svg');
  overlay.setAttribute('class', 'timemap__overlay');
  overlay.setAttribute('viewBox', `0 0 ${data.breed} ${data.hoog}`);
  overlay.setAttribute('aria-hidden', 'true');
  const nop = document.createElementNS(SVGNS, 'path');
  nop.setAttribute('d', data.noordoostpolder || '');
  nop.setAttribute('class', 'timemap__polder');
  overlay.append(nop);
  for (const pl of data.plaatsen || []) {
    if (pl.punt) {
      const dot = document.createElementNS(SVGNS, 'circle');
      dot.setAttribute('cx', pl.x); dot.setAttribute('cy', pl.y); dot.setAttribute('r', 6);
      dot.setAttribute('class', 'timemap__dot');
      overlay.append(dot);
    }
    const tx = document.createElementNS(SVGNS, 'text');
    const dx = pl.kant === 'rechts' ? 12 : pl.kant === 'links' ? -12 : 0;
    tx.setAttribute('x', pl.x + dx); tx.setAttribute('y', pl.y);
    tx.setAttribute('text-anchor', pl.kant === 'rechts' ? 'start' : pl.kant === 'links' ? 'end' : 'middle');
    tx.setAttribute('dominant-baseline', 'middle');
    tx.setAttribute('class', `timemap__label${pl.punt ? ' timemap__label--punt' : ''}`);
    tx.textContent = pl.naam;
    overlay.append(tx);
  }
  stage.append(canvas, overlay);

  // Jaar en uitleg
  const now = h('div', 'timemap__now');
  now.setAttribute('aria-live', 'polite');
  const yearEl = h('p', 'timemap__year');
  const textEl = h('p', 'timemap__text');
  now.append(yearEl, textEl);

  // Schuif
  const ctrl = h('div', 'timemap__control');
  const range = h('input', 'timemap__range');
  range.type = 'range';
  range.min = String(min); range.max = String(max); range.step = '1';
  range.value = String(year);
  range.setAttribute('aria-label', data.slider?.label || 'Jaar');
  const ticks = h('div', 'timemap__ticks');
  const pos = (y) => ((y - min) / (max - min)) * 100;
  ys.forEach((y, i) => {
    const b = h('button', 'timemap__tick', String(y));
    b.type = 'button';
    b.style.left = `${pos(y)}%`;
    if (i === 0) b.classList.add('timemap__tick--start');
    if (i === ys.length - 1) b.classList.add('timemap__tick--end');
    b.addEventListener('click', () => { stop(); animateTo(y); });
    ticks.append(b);
  });
  ctrl.append(range, ticks);

  const play = h('button', 'btn-secondary timemap__play');
  play.type = 'button';
  const playLabel = h('span', 'btn-secondary__label');
  const playCircle = h('span', 'btn-secondary__circle');
  playCircle.setAttribute('aria-hidden', 'true');
  play.append(playLabel, playCircle);

  const legend = h('ul', 'timemap__legend');
  for (const [k, label] of [['land', data.legenda?.land], ['water', data.legenda?.water], ['polder', data.legenda?.polder]]) {
    if (!label) continue;
    const li = h('li', `timemap__key timemap__key--${k}`);
    const sw = h('span', 'timemap__swatch');
    sw.setAttribute('aria-hidden', 'true');
    li.append(sw, h('span', '', label));
    legend.append(li);
  }
  const source = h('figcaption', 'timemap__source', data.bron || '');

  root.append(now, ctrl, play, legend, source);
  root.removeAttribute('aria-busy');

  // Tekenen
  const css = getComputedStyle(root);
  const colLand = css.getPropertyValue('--map-land').trim() || '#E9DFC6';
  const colWater = css.getPropertyValue('--map-water').trim() || '#B3D8E0';
  let raf = 0;
  function draw() {
    raf = 0;
    const w = stage.clientWidth;
    if (!w) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const W = Math.round(w * dpr), H = Math.round(w * (data.hoog / data.breed) * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const g = canvas.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = colWater;
    g.fillRect(0, 0, W, H);
    const s = W / data.breed;
    // het raster loopt tot (gw-1)·CELL; schaal zo dat het precies de breedte vult
    g.setTransform(s, 0, 0, s, 0, 0);
    g.fillStyle = colLand;
    g.fill(landPath(fieldAt(m, year, buf), m.gw, m.gh));
  }
  const schedule = () => { if (!raf) raf = requestAnimationFrame(draw); };

  // Tekst van een stand alleen vlak bij die stand; daartussen een neutrale zin.
  function standText(y) {
    const i = ys.findIndex((v) => Math.abs(v - y) <= 15);
    return i >= 0 ? data.standen[i].tekst || '' : data.slider?.onderweg || '';
  }
  function setYear(y, { announce = true } = {}) {
    year = Math.max(min, Math.min(max, y));
    lastYear.set(src, year);
    range.value = String(Math.round(year));
    const at = ys.indexOf(Math.round(year));
    const shown = at >= 0 ? ys[at] : Math.round(year / 10) * 10;
    const label = (at >= 0 && data.standen[at].label) || (data.slider?.jaar || 'rond {jaar}').replace('{jaar}', shown);
    range.setAttribute('aria-valuetext', label);
    if (announce) {
      yearEl.textContent = label;
      textEl.textContent = standText(year);
    }
    for (const b of ticks.children) b.setAttribute('aria-pressed', String(Number(b.textContent) === Math.round(year)));
    schedule();
  }

  // Afspelen: van stand naar stand, met een korte pauze op elke stand.
  let anim = null;
  const DUR = 2600, HOLD = 900;
  function setPlaying(on) {
    playLabel.textContent = on ? (data.slider?.stoppen || 'Stop') : (data.slider?.afspelen || 'Speel af');
    playCircle.replaceChildren(icon(on ? 'pause' : 'play'));
    play.setAttribute('aria-pressed', String(on));
    now.setAttribute('aria-live', on ? 'off' : 'polite');   // tijdens afspelen niet elk jaartal voorlezen
  }
  function stop() { if (anim) { cancelAnimationFrame(anim.raf); clearTimeout(anim.timer); anim = null; } setPlaying(false); }
  function animateTo(target, done) {
    const from = year;
    if (reduce || from === target) { setYear(target); done?.(); return; }
    const dur = DUR * Math.min(1, Math.abs(target - from) / 300);
    const t0 = performance.now();
    anim = anim || {};
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      setYear(from + (target - from) * e);
      if (k < 1) anim.raf = requestAnimationFrame(step);
      else { const fin = done; if (!fin) anim = null; fin?.(); }
    };
    anim.raf = requestAnimationFrame(step);
  }
  function playAll() {
    let i = ys.findIndex((y) => y > year + 0.5);
    if (i < 0) { setYear(min); i = 1; }
    setPlaying(true);
    anim = {};
    const next = () => {
      if (!anim) return;
      if (i >= ys.length) { stop(); return; }
      const target = ys[i++];
      animateTo(target, () => { if (anim) anim.timer = setTimeout(next, reduce ? HOLD * 2 : HOLD); });
    };
    next();
  }
  play.addEventListener('click', () => (anim ? stop() : playAll()));
  range.addEventListener('input', () => { stop(); setYear(Number(range.value)); });
  range.addEventListener('pointerdown', stop);

  setPlaying(false);
  setYear(year);
  if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(stage);
  window.addEventListener('screen:change', stop, { once: true });
}
