// Testmodus (?debug=1). Wordt door app.js alleen bij debug geladen.
// Testleider-gereedschap: teksten staan bewust hier, geen content.
import { routeName } from './config.js';

const M_LAT = 110540;
const M_LNG = 111320;

const CSS = `
.dbg { position: fixed; left: 0; right: 0; z-index: 50; pointer-events: none; font-size: var(--type-small-size); line-height: var(--type-small-line); color: var(--ink); }
.dbg > * { pointer-events: auto; }
.dbg__toggle { display: block; min-height: 44px; min-width: 64px; margin: 0 0 var(--space-1) var(--page-margin); padding: 0 var(--space-2); background: var(--surface); color: var(--ink); border: 2px solid var(--ink); border-radius: var(--radius-secondary); font: inherit; font-weight: var(--type-emphasis-weight); cursor: pointer; }
.dbg__body { max-height: 55vh; overflow-y: auto; padding: var(--space-2) var(--page-margin); background: var(--surface); border-top: 2px solid var(--ink); }
.dbg__body[hidden] { display: none; }
.dbg dl { display: grid; grid-template-columns: auto 1fr; gap: 2px var(--space-2); margin: 0 0 var(--space-2); }
.dbg dt { color: var(--ink-muted); }
.dbg dd { margin: 0; font-weight: var(--type-emphasis-weight); font-variant-numeric: tabular-nums; }
.dbg h2 { margin: var(--space-2) 0 var(--space-1); font-size: var(--type-small-size); font-weight: var(--type-emphasis-weight); }
.dbg__row { display: flex; flex-wrap: wrap; gap: var(--space-1); margin-bottom: var(--space-1); }
.dbg__btn { min-height: 48px; padding: 0 var(--space-2); background: var(--surface); color: var(--ink); border: 1px solid var(--ink); border-radius: var(--radius-secondary); font: inherit; cursor: pointer; display: inline-flex; align-items: center; text-decoration: none; }
.dbg__btn[aria-current="true"] { background: var(--surface-brand); color: var(--on-brand); }
.dbg label { display: block; margin-bottom: var(--space-1); }
.dbg input[type=range] { display: block; width: 100%; min-height: 44px; margin: 0; accent-color: var(--surface-brand); }
`;

const fmt = (v, d = 1) => (v == null || Number.isNaN(v) ? '–' : Number(v).toFixed(d));

export function initDebug({ route, geo, app, config, log, go, engine }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);

  const root = document.createElement('div');
  root.className = 'dbg';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'dbg__toggle';
  toggle.textContent = 'Test';
  toggle.setAttribute('aria-expanded', 'false');
  const body = document.createElement('div');
  body.className = 'dbg__body';
  body.hidden = true;
  root.append(toggle, body);
  document.body.append(root);

  const target = () => route.punten[app.getTarget()];
  const hasCoords = (p) => p && p.lat != null && p.lng != null;

  // ── Live gegevens ──
  const dl = document.createElement('dl');
  const vals = {};
  for (const [k, label] of [
    ['pos', 'Positie'], ['acc', 'Nauwkeurigheid'], ['dist', 'Afstand tot punt'], ['n', 'Metingen'],
    ['first', 'Eerste meting'], ['weak', 'Signaal'], ['perm', 'Toestemming'], ['punt', 'Doelpunt'],
  ]) {
    const dt = document.createElement('dt'); dt.textContent = label;
    const dd = document.createElement('dd'); vals[k] = dd;
    dl.append(dt, dd);
  }

  function refresh() {
    const st = geo.state();
    const p = target();
    vals.pos.textContent = st.last ? `${st.last.lat.toFixed(5)}, ${st.last.lng.toFixed(5)}` : '–';
    vals.acc.textContent = st.last ? `${fmt(st.last.accuracy, 0)} m` : '–';
    vals.dist.textContent = st.distance != null ? `${fmt(st.distance, 0)} m` : '–';
    vals.n.textContent = String(st.readings ?? 0);
    vals.first.textContent = st.firstFixMs != null ? `${(st.firstFixMs / 1000).toFixed(1)} s` : '–';
    vals.weak.textContent = st.weak ? 'zwak' : 'ok';
    vals.perm.textContent = st.permission ?? '–';
    vals.punt.textContent = p ? `${p.id} · ${p.naam}${hasCoords(p) ? '' : ' (geen coördinaten)'}` : '–';
    syncSliders();
  }

  // ── Simuleren ──
  const simTitle = document.createElement('h2'); simTitle.textContent = 'Simuleren (of tik op de kaart)';
  const jumpRow = document.createElement('div'); jumpRow.className = 'dbg__row';
  route.punten.forEach((p, i) => {
    if (!hasCoords(p)) return;
    jumpRow.append(button(`Spring naar punt ${i + 1}`, () => {
      geo.simulate({ lat: p.lat, lng: p.lng, accuracy: 5 });
      geo.simulate({ lat: p.lat, lng: p.lng, accuracy: 5 });
    }));
  });
  const contentRow = document.createElement('div'); contentRow.className = 'dbg__row';
  if (engine) {
    route.punten.forEach((p, i) => {
      if (!engine.has(p.id)) return;
      contentRow.append(button(`Spring naar punt ${i + 1} (inhoud)`, () => {
        engine.reset();
        app.resetRoute();
        for (let k = 0; k < i; k++) app.nextTarget();
        go('arrived');
      }));
    });
  }
  const stepRow = document.createElement('div'); stepRow.className = 'dbg__row';
  stepRow.append(button('Loop 10 m dichterbij', () => {
    const p = target();
    if (!hasCoords(p)) return;
    const last = geo.state().last;
    if (!last) { geo.simulate({ lat: p.lat - 150 / M_LAT, lng: p.lng, accuracy: 5 }); return; }
    const dN = (p.lat - last.lat) * M_LAT;
    const dE = (p.lng - last.lng) * M_LNG * Math.cos(p.lat * Math.PI / 180);
    const d = Math.hypot(dN, dE);
    const f = d <= 10 ? 1 : 10 / d;
    geo.simulate({ lat: last.lat + (p.lat - last.lat) * f, lng: last.lng + (p.lng - last.lng) * f, accuracy: 5 });
  }));

  // ── Schuiven ──
  const tuneTitle = document.createElement('h2'); tuneTitle.textContent = 'Instellingen (live)';
  const radius = slider('Straal huidig punt', 5, 100, (v) => { const p = target(); if (p) p.straal = v; });
  const accMax = slider('Nauwkeurigheidsgrens (accuracyMax)', 10, 60, (v) => { config.accuracyMax = v; });
  function syncSliders() {
    const p = target();
    if (p && document.activeElement !== radius.input) radius.set(p.straal);
    if (document.activeElement !== accMax.input) accMax.set(config.accuracyMax);
  }

  // ── Testleider ──
  const leadTitle = document.createElement('h2'); leadTitle.textContent = 'Testleider';
  const leadRow = document.createElement('div'); leadRow.className = 'dbg__row';
  leadRow.append(
    button('Exporteer CSV', () => log.exportCSV()),
    button('Exporteer JSON', () => log.exportJSON()),
    button('Reset sessie', () => { log.reset(); location.reload(); }),
    button('Voortgang wissen', () => app.resetProgress?.()),
  );
  const routeRow = document.createElement('div'); routeRow.className = 'dbg__row';
  const current = routeName();
  for (const name of ['schokland', 'thuis', 'test', 'demo']) {
    const a = document.createElement('a');
    a.className = 'dbg__btn';
    a.href = `?route=${name}&debug=1`;
    a.textContent = `Route ${name}`;
    if (name === current) a.setAttribute('aria-current', 'true');
    routeRow.append(a);
  }

  body.append(dl, simTitle, jumpRow, contentRow, stepRow, tuneTitle, radius.wrap, accMax.wrap, leadTitle, leadRow, routeRow);

  function button(label, onClick) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'dbg__btn'; b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }
  function slider(label, min, max, onInput) {
    const wrap = document.createElement('label');
    const text = document.createElement('span');
    const input = document.createElement('input');
    input.type = 'range'; input.min = min; input.max = max; input.step = 1;
    const set = (v) => { input.value = v; text.textContent = `${label}: ${v} m`; };
    input.addEventListener('input', () => { const v = Number(input.value); set(v); onInput(v); });
    wrap.append(text, input);
    return { wrap, input, set };
  }

  // ── Positie van het paneel: boven de actiebalk ──
  const bar = document.getElementById('action-bar');
  function place() {
    const r = bar && !bar.hidden ? bar.getBoundingClientRect() : null;
    root.style.bottom = r ? `${Math.max(0, window.innerHeight - r.top)}px` : '0px';
  }
  toggle.addEventListener('click', () => {
    body.hidden = !body.hidden;
    toggle.setAttribute('aria-expanded', String(!body.hidden));
    toggle.textContent = body.hidden ? 'Test' : 'Test sluiten';
    place(); refresh();
  });

  for (const ev of ['geo:position', 'geo:first-fix', 'geo:distance', 'geo:weak', 'geo:ok', 'geo:permission', 'geo:arrived']) {
    window.addEventListener(ev, refresh);
  }
  window.addEventListener('screen:change', () => { setTimeout(() => { place(); refresh(); }, 0); });
  window.addEventListener('resize', place);
  place(); refresh();
}
