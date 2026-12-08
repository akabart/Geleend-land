// E.1 Route klaar: score, vergelijking (voorlopig nepgetal uit content), schematische waterstandgrafiek.
import { t } from '../strings.js';
import { el, heading } from './dom.js';

const NS = 'http://www.w3.org/2000/svg';
const sv = (name, attrs = {}, parent) => {
  const n = document.createElementNS(NS, name);
  for (const k in attrs) {
    const v = attrs[k];
    if (typeof v === 'string' && v.startsWith('var(')) n.style.setProperty(k, v); else n.setAttribute(k, v);
  }
  parent?.appendChild(n);
  return n;
};

// Schematisch: zee stijgt, land zakt; punt 1–5 op de tijdas, vak 2100 met "?". Geen echte getallen.
function chart() {
  const W = 360, H = 196, L = 16, R = 16, top = 28, base = 168;
  const svg = sv('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${t('einde.grafiek.titel')}. ${t('einde.grafiek.noot')}` });
  svg.style.cssText = 'width:100%;height:auto;display:block;background:var(--surface-alt);';
  const boxX = 276, plotR = boxX - 8;
  const xs = [1, 2, 3, 4, 5].map((n) => L + 14 + (n - 1) * ((plotR - L - 28) / 4));
  const font = { 'font-family': 'var(--font)', fill: 'var(--ink)' };
  // vak 2100
  sv('rect', { x: boxX, y: top, width: W - R - boxX, height: base - top, fill: 'var(--surface)', stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-dasharray': '4 4' }, svg);
  const q = sv('text', { ...font, x: (boxX + W - R) / 2, y: (top + base) / 2, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 32, 'font-weight': 700 }, svg);
  q.textContent = t('einde.grafiek.onbekend');
  // as
  sv('line', { x1: L, y1: base, x2: W - R, y2: base, stroke: 'var(--ink)', 'stroke-width': 2 }, svg);
  // zee stijgt (doorgetrokken), land zakt (gestippeld): verschillen ook zonder kleur
  const seaY = [150, 138, 124, 108, 90];
  const landY = [60, 70, 84, 98, 112];
  const pts = (ys) => xs.map((x, i) => `${x.toFixed(1)},${ys[i]}`).join(' ');
  sv('polyline', { points: pts(seaY), fill: 'none', stroke: 'var(--surface-brand)', 'stroke-width': 4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg);
  sv('polyline', { points: pts(landY), fill: 'none', stroke: 'var(--ink)', 'stroke-width': 3, 'stroke-dasharray': '6 5', 'stroke-linejoin': 'round' }, svg);
  xs.forEach((x, i) => {
    sv('circle', { cx: x, cy: seaY[i], r: 5, fill: 'var(--surface-brand)' }, svg);
    sv('circle', { cx: x, cy: landY[i], r: 5, fill: 'var(--surface)', stroke: 'var(--ink)', 'stroke-width': 2 }, svg);
    sv('line', { x1: x, y1: base, x2: x, y2: base + 5, stroke: 'var(--ink)', 'stroke-width': 2 }, svg);
    const lab = sv('text', { ...font, x, y: base + 22, 'text-anchor': 'middle', 'font-size': 11 }, svg);
    lab.textContent = t('einde.grafiek.punt', { n: i + 1 });
  });
  const yr = sv('text', { ...font, x: (boxX + W - R) / 2, y: base + 22, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700 }, svg);
  yr.textContent = t('einde.grafiek.jaar');
  // labels bij de lijnen
  const zee = sv('text', { ...font, x: xs[4] + 6, y: seaY[4] - 8, 'text-anchor': 'end', 'font-size': 13, 'font-weight': 700 }, svg);
  zee.textContent = t('einde.grafiek.zee');
  const land = sv('text', { ...font, x: xs[0], y: landY[0] - 10, 'text-anchor': 'start', 'font-size': 13, 'font-weight': 700 }, svg);
  land.textContent = t('einde.grafiek.land');
  return svg;
}

export function render(ctx) {
  const { app, go, engine } = ctx;
  const root = el('div', 'screen-body');
  root.append(heading(t('einde.titel'), t('einde.punten', { punten: engine.score() })));
  root.append(el('p', 'intro', t('einde.vergelijking', { pct: t('einde.pct') })));

  const fig = el('figure', 'chart');
  fig.append(el('figcaption', 'emphasis', t('einde.grafiek.titel')), chart(), el('p', 'small', t('einde.grafiek.noot')));
  root.append(fig, el('p', '', t('einde.tekst')));

  if (engine.punt('eind')?.naarNu) app.setAction(t('knop.naarStelling'), () => go('statement', { punt: 'eind' }));
  else app.setAction(null);
  return root;
}
