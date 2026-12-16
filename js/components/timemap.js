// Schuifkaart: twee standen van dezelfde kaart over elkaar (land en water in twee kleuren).
// Bij openen staat de schuif links en zie je de eerste stand (1100). Schuif je naar rechts, dan
// schuift de tweede stand (1400) er van links overheen: je ziet het land verdwijnen.
//
// timeMap({ src }) → HTMLElement      src = data/tijdkaart-*.json (zie data/tijdkaart-punt3.json)
//   data = { breed, hoog, bron, alt, legenda{veen,nat,land,water,polder}, slider{label,jaar},
//            standen:[{ jaar, land: SVG-pad, veen?: SVG-pad, nat?: SVG-pad }, { … }], noordoostpolder: SVG-pad,
//            plaatsen:[{ naam, x, y, punt, kant:'links'|'midden'|'rechts' }] }
import { h } from './dom.js';

const SVGNS = 'http://www.w3.org/2000/svg';
const cache = new Map();        // src → Promise<data>
const lastPos = new Map();      // src → laatste stand van de schuif (0–100), blijft bij opnieuw tekenen

export function timeMap({ src }) {
  const root = h('figure', 'timemap');
  root.setAttribute('aria-busy', 'true');
  if (!cache.has(src)) cache.set(src, fetch(src).then((r) => { if (!r.ok) throw new Error(src); return r.json(); }));
  cache.get(src).then((d) => build(root, d, src)).catch(() => root.removeAttribute('aria-busy'));
  return root;
}

function svg(tag, attrs = {}) {
  const e = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

let uid = 0;
function layer(data, stand, cls) {
  const s = svg('svg', { viewBox: `0 0 ${data.breed} ${data.hoog}`, class: `timemap__layer ${cls}`, 'aria-hidden': 'true' });
  s.append(svg('rect', { width: data.breed, height: data.hoog, class: 'timemap__water' }));
  if (stand.nat) {
    // verdronken veen: schuine bruine arcering over het water (veen onder water)
    const id = `timemap-nat-${++uid}`;
    const defs = svg('defs');
    const pat = svg('pattern', { id, width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
    pat.append(svg('rect', { width: 7, height: 7, class: 'timemap__water' }), svg('rect', { width: 3, height: 7, class: 'timemap__nat-streep' }));
    defs.append(pat);
    s.append(defs, svg('path', { d: stand.nat, 'fill-rule': 'evenodd', fill: `url(#${id})` }));
  }
  s.append(svg('path', { d: stand.land, 'fill-rule': 'evenodd', class: 'timemap__land' }));
  if (stand.veen) s.append(svg('path', { d: stand.veen, 'fill-rule': 'evenodd', class: 'timemap__veen' }));
  return s;
}

function build(root, data, src) {
  const [a, b] = data.standen;
  const fmt = (y) => (data.slider?.jaar || 'rond {jaar}').replace('{jaar}', y);
  let pos = lastPos.get(src) ?? 0;

  const stage = h('div', 'timemap__stage');
  stage.style.aspectRatio = `${data.breed} / ${data.hoog}`;
  const base = layer(data, a, 'timemap__layer--a');   // 1100, helemaal
  const top = layer(data, b, 'timemap__layer--b');    // 1400, links van de lijn

  // Bovenlaag: Noordoostpolder en plaatsnamen, voor beide standen gelijk
  const over = svg('svg', { viewBox: `0 0 ${data.breed} ${data.hoog}`, class: 'timemap__layer timemap__overlay', 'aria-hidden': 'true' });
  over.append(svg('path', { d: data.noordoostpolder || '', class: 'timemap__polder' }));
  for (const pl of data.plaatsen || []) {
    if (pl.punt) over.append(svg('circle', { cx: pl.x, cy: pl.y, r: 6, class: 'timemap__dot' }));
    const dx = pl.kant === 'rechts' ? 12 : pl.kant === 'links' ? -12 : 0;
    const tx = svg('text', {
      x: pl.x + dx, y: pl.y, 'dominant-baseline': 'middle',
      'text-anchor': pl.kant === 'rechts' ? 'start' : pl.kant === 'links' ? 'end' : 'middle',
      class: `timemap__label${pl.punt ? ' timemap__label--punt' : ''}`,
    });
    tx.textContent = pl.naam;
    over.append(tx);
  }

  const tagB = h('span', 'timemap__tag timemap__tag--left', fmt(b.jaar));
  const tagA = h('span', 'timemap__tag timemap__tag--right', fmt(a.jaar));
  const divider = h('div', 'timemap__divider');
  const knob = h('span', 'timemap__knob');
  knob.setAttribute('aria-hidden', 'true');
  knob.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/></svg>';

  // Toegankelijk en met toetsen te bedienen: een onzichtbare schuif over de kaart
  const range = h('input', 'timemap__range');
  range.type = 'range'; range.min = '0'; range.max = '100'; range.step = '1';
  range.setAttribute('aria-label', `${data.slider?.label || ''}. ${data.alt || ''}`.trim());

  stage.append(base, top, over, tagB, tagA, divider, knob, range);

  const legend = h('ul', 'timemap__legend');
  for (const [k, label] of [['veen', data.legenda?.veen], ['nat', data.legenda?.nat], ['land', data.legenda?.land], ['water', data.legenda?.water], ['polder', data.legenda?.polder]]) {
    if (!label) continue;
    const li = h('li', `timemap__key timemap__key--${k}`);
    const sw = h('span', 'timemap__swatch');
    sw.setAttribute('aria-hidden', 'true');
    li.append(sw, h('span', '', label));
    legend.append(li);
  }
  root.append(stage, legend, h('figcaption', 'timemap__source', data.bron || ''));
  root.removeAttribute('aria-busy');

  function set(p) {
    pos = Math.max(0, Math.min(100, p));
    lastPos.set(src, pos);
    top.style.clipPath = `inset(0 ${100 - pos}% 0 0)`;
    top.style.webkitClipPath = top.style.clipPath;
    divider.style.left = `${pos}%`;
    knob.style.left = `clamp(24px, ${pos}%, calc(100% - 24px))`;   // knop blijft heel zichtbaar aan de rand
    range.value = String(Math.round(pos));
    range.setAttribute('aria-valuetext', pos <= 5 ? fmt(a.jaar) : pos >= 95 ? fmt(b.jaar) : `${fmt(b.jaar)} links, ${fmt(a.jaar)} rechts`);
    tagB.hidden = pos < 22;
    tagA.hidden = pos > 78;
  }
  range.addEventListener('input', () => set(Number(range.value)));

  // Slepen of tikken op de kaart. Alleen horizontaal: verticaal vegen blijft scrollen (touch-action).
  const fromEvent = (e) => {
    const r = stage.getBoundingClientRect();
    return ((e.clientX - r.left) / r.width) * 100;
  };
  let dragging = false;
  stage.addEventListener('pointerdown', (e) => {
    dragging = true;
    stage.setPointerCapture?.(e.pointerId);
    set(fromEvent(e));
  });
  stage.addEventListener('pointermove', (e) => { if (dragging) set(fromEvent(e)); });
  const end = () => { dragging = false; };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);

  set(pos);
}
