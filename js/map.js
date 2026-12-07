// Schematische SVG-kaart. Zie docs/contracten.md, sectie "Kaart".
// createMap(route, {onTap, maxHeight}) -> { el, hasCoords, setPosition(lat,lng,accuracy), setCurrent(index) }

const NS = 'http://www.w3.org/2000/svg';
const W = 360;
const M_LAT = 110540;   // meter per graad breedte
const M_LNG = 111320;   // meter per graad lengte op de evenaar
const R = 15;           // puntstraal in viewBox-eenheden (~16px op 393 breed)

function s(name, attrs = {}, parent) {
  const n = document.createElementNS(NS, name);
  for (const k in attrs) {
    const v = attrs[k];
    // var() via style: werkt overal, ook waar presentatie-attributen geen var() kennen
    if (typeof v === 'string' && v.startsWith('var(')) n.style.setProperty(k, v);
    else n.setAttribute(k, v);
  }
  if (parent) parent.appendChild(n);
  return n;
}

function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (p.length < 3) return p;
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [];
  for (const q of p) { while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  const up = [];
  for (const q of [...p].reverse()) { while (up.length > 1 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

// Gladde gesloten vorm door middens van de hoekpunten (afgeronde rand).
function smoothPath(h) {
  const n = h.length;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = h[i], b = h[(i + 1) % n];
    const m0 = mid(h[(i + n - 1) % n], a), m1 = mid(a, b);
    if (i === 0) d += `M${m0[0].toFixed(1)} ${m0[1].toFixed(1)}`;
    d += `Q${a[0].toFixed(1)} ${a[1].toFixed(1)} ${m1[0].toFixed(1)} ${m1[1].toFixed(1)}`;
  }
  return d + 'Z';
}

export function createMap(route, { onTap, maxHeight } = {}) {
  const punten = (route && route.punten) || [];
  const idx = [];
  punten.forEach((p, i) => { if (p && typeof p.lat === 'number' && typeof p.lng === 'number') idx.push(i); });
  const hasCoords = idx.length >= 2;

  const svg = s('svg', { role: 'img', 'aria-label': 'Kaart van de route', preserveAspectRatio: 'xMidYMid meet' });
  svg.style.cssText = 'width:100%;height:auto;display:block;background:var(--surface);';
  if (maxHeight > 0) svg.style.maxHeight = `${maxHeight}px`;

  if (!hasCoords) {
    svg.setAttribute('viewBox', `0 0 ${W} ${W}`);
    s('rect', { x: 0.5, y: 0.5, width: W - 1, height: W - 1, fill: 'var(--surface-alt)', stroke: 'var(--line)' }, svg);
    return { el: svg, hasCoords, setPosition() {}, setCurrent() {} };
  }

  // Projectie in meters rond lat0, noorden boven.
  const lat0 = idx.reduce((a, i) => a + punten[i].lat, 0) / idx.length;
  const kx = M_LNG * Math.cos(lat0 * Math.PI / 180);
  const toM = (lat, lng) => [lng * kx, -lat * M_LAT];
  const m = idx.map(i => toM(punten[i].lat, punten[i].lng));
  let x0 = Math.min(...m.map(q => q[0])), x1 = Math.max(...m.map(q => q[0]));
  let y0 = Math.min(...m.map(q => q[1])), y1 = Math.max(...m.map(q => q[1]));
  const MIN = 40; // meter, voorkomt deling door ~0
  if (x1 - x0 < MIN) { const c = (x0 + x1) / 2; x0 = c - MIN / 2; x1 = c + MIN / 2; }
  if (y1 - y0 < MIN) { const c = (y0 + y1) / 2; y0 = c - MIN / 2; y1 = c + MIN / 2; }
  const mx = (x1 - x0) * 0.2, my = (y1 - y0) * 0.2;
  x0 -= mx; x1 += mx; y0 -= my; y1 += my;
  const spanX = x1 - x0, spanY = y1 - y0;
  const H = Math.round(Math.min(Math.max(W * spanY / spanX, W * 0.6), W * 1.8));
  const scale = Math.min(W / spanX, H / spanY);          // SVG-eenheden per meter
  const offX = (W - spanX * scale) / 2, offY = (H - spanY * scale) / 2;
  const proj = (lat, lng) => { const q = toM(lat, lng); return [offX + (q[0] - x0) * scale, offY + (q[1] - y0) * scale]; };
  const unproj = (x, y) => [-(( y - offY) / scale + y0) / M_LAT, ((x - offX) / scale + x0) / kx];

  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  s('rect', { x: 0, y: 0, width: W, height: H, fill: 'var(--surface)' }, svg);

  const xy = idx.map(i => proj(punten[i].lat, punten[i].lng));

  // Eiland: omhulsel van punten opgeblazen met een ring, afgerond.
  const ring = [];
  const rr = Math.max(R * 2.2, Math.min(W, H) * 0.12);
  xy.forEach(([x, y]) => { for (let a = 0; a < 8; a++) ring.push([x + rr * Math.cos(a * Math.PI / 4), y + rr * Math.sin(a * Math.PI / 4)]); });
  s('path', { d: smoothPath(hull(ring)), fill: 'var(--surface-alt)', stroke: 'var(--line)', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);

  // Stippellijn
  s('polyline', { points: xy.map(q => q.join(',')).join(' '), fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-dasharray': '2 6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, svg);

  // Punten
  const marks = idx.map((pi, k) => {
    const g = s('g', { transform: `translate(${xy[k][0].toFixed(1)} ${xy[k][1].toFixed(1)})` }, svg);
    const c = s('circle', { r: R }, g);
    const t = s('text', { 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-family': 'var(--font)', 'font-size': 14, 'font-weight': 700 }, g);
    const chk = s('path', { d: 'M-6 0 L-2 4.5 L6.5 -5', fill: 'none', 'stroke-width': 2.5, 'stroke-linecap': 'square', stroke: 'var(--on-brand)' }, g);
    t.textContent = String(punten[pi].id != null ? punten[pi].id : pi + 1);
    return { c, t, chk, pi };
  });

  let current = 0;
  function setCurrent(i) {
    current = i;
    marks.forEach(({ c, t, chk, pi }) => {
      const done = pi < i, now = pi === i;
      c.style.setProperty('fill', done ? 'var(--surface-brand)' : 'var(--surface)');
      c.style.setProperty('stroke', done || now ? 'var(--surface-brand)' : 'var(--ink-muted)');
      c.setAttribute('stroke-width', now ? 5 : 2);
      c.setAttribute('r', now ? R + 2 : R);
      t.style.setProperty('fill', 'var(--ink)');
      t.style.display = done ? 'none' : '';
      chk.style.display = done ? '' : 'none';
    });
  }
  setCurrent(0);

  // "Jij"-stip
  const you = s('g', { visibility: 'hidden', 'pointer-events': 'none' }, svg);
  const acc = s('circle', { fill: 'var(--focus)', 'fill-opacity': 0.15, stroke: 'var(--focus)', 'stroke-opacity': 0.5, 'stroke-width': 1 }, you);
  const dot = s('circle', { r: 8, fill: 'var(--focus)', stroke: 'var(--on-brand)', 'stroke-width': 3 }, you);
  const arrow = s('path', { d: 'M0 -12 L10 8 L0 3 L-10 8 Z', fill: 'var(--focus)', stroke: 'var(--on-brand)', 'stroke-width': 2, 'stroke-linejoin': 'round' }, you);
  const edgeRing = s('circle', { r: 15, fill: 'none', stroke: 'var(--focus)', 'stroke-width': 2, 'stroke-dasharray': '4 3' }, you);
  arrow.style.display = edgeRing.style.display = 'none';

  function setPosition(lat, lng, accuracy = 0) {
    if (typeof lat !== 'number' || typeof lng !== 'number') return;
    let [x, y] = proj(lat, lng);
    const pad = 20;
    const outside = x < 0 || x > W || y < 0 || y > H;
    const cx = Math.min(W - pad, Math.max(pad, x)), cy = Math.min(H - pad, Math.max(pad, y));
    you.setAttribute('visibility', 'visible');
    if (outside) {
      const ang = Math.atan2(y - H / 2, x - W / 2) * 180 / Math.PI + 90;
      you.setAttribute('transform', `translate(${cx.toFixed(1)} ${cy.toFixed(1)})`);
      acc.style.display = dot.style.display = 'none';
      arrow.style.display = edgeRing.style.display = '';
      arrow.setAttribute('transform', `rotate(${ang.toFixed(0)})`);
    } else {
      you.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
      acc.style.display = dot.style.display = '';
      arrow.style.display = edgeRing.style.display = 'none';
      acc.setAttribute('r', Math.max(0, accuracy * scale).toFixed(1));
    }
    svg.dataset.outside = outside ? '1' : '0';
  }

  if (typeof onTap === 'function') {
    svg.style.cursor = 'crosshair';
    svg.addEventListener('click', (e) => {
      const ctm = svg.getScreenCTM();
      if (!ctm) return;
      const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
      const [lat, lng] = unproj(pt.x, pt.y);
      onTap(lat, lng);
    });
  }

  return { el: svg, hasCoords, setPosition, setCurrent };
}
