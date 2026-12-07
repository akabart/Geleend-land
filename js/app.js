// App-schil: voortgang, primaire actie, schermwissel en opstart (zie docs/contracten.md).
import { config, routeName, isDebug } from './config.js';
import { loadRoute } from './route.js';
import { loadStrings, t } from './strings.js';
import { log } from './log.js';
import * as geo from './geo.js';
import { createEngine } from './engine.js';
import { checks } from './tasks/index.js';

const progressEl = document.getElementById('progress');
const barEl = document.getElementById('action-bar');
const actionEl = document.getElementById('action');
const labelEl = actionEl.querySelector('.btn-primary__label');
const screenEl = document.getElementById('screen');

let onAction = null;
actionEl.addEventListener('click', () => { if (onAction) onAction(); });

export function setProgress(n, total) {
  if (n == null) { progressEl.hidden = true; return; }
  progressEl.hidden = false;
  progressEl.innerHTML = '';
  const b = document.createElement('b');
  b.textContent = `Punt ${n}`;
  progressEl.append(b, `/${total}`);
}

export function setAction(label, onClick) {
  if (label == null) { barEl.hidden = true; onAction = null; return; }
  barEl.hidden = false;
  labelEl.textContent = label;
  onAction = onClick || null;
}

export function showScreen(el) {
  screenEl.replaceChildren(el);
  screenEl.scrollTop = 0;
}

// ── Toestand fase 1 ─────────────────────────────────────────
let route = null;
let engine = null;
let target = 0;
let deniedSeen = false;           // na het denied-scherm niet opnieuw doorsturen
let wakeLock = null;
export const wake = { active: false, failed: false };

export const getTarget = () => target;
export const nextTarget = () => {
  if (!route || target + 1 >= route.punten.length) return false;
  target += 1;
  geo.setTarget(target);
  return true;
};
export const resetRoute = () => { target = 0; geo.setTarget(0); };
export const permissionDenied = () => deniedSeen;
export const acknowledgeDenied = () => { deniedSeen = true; };

function wakeChanged() {
  window.dispatchEvent(new CustomEvent('app:wakelock', { detail: { ...wake } }));
}

export async function requestWakeLock() {
  try {
    if (!navigator.wakeLock) throw new Error('niet ondersteund');
    wakeLock = await navigator.wakeLock.request('screen');
    wake.active = true; wake.failed = false;
    wakeLock.addEventListener('release', () => { wake.active = false; wakeChanged(); });
  } catch {
    wake.active = false; wake.failed = true;
  }
  wakeChanged();
}

let wantWake = false;
export function keepAwake() { wantWake = true; return requestWakeLock(); }
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && wantWake && !wake.active) requestWakeLock();
});

const app = {
  setProgress, setAction, showScreen, getTarget, nextTarget, resetRoute,
  keepAwake, wake, acknowledgeDenied, permissionDenied,
};

// ── Schermwissel ────────────────────────────────────────────
const PROGRESS_SCREENS = new Set(['walk', 'arrived', 'story', 'dossier', 'evidence', 'task', 'answer', 'now']);
let currentName = null;
let goToken = 0;

export async function go(name, params = {}) {
  if (!/^[a-z-]+$/.test(name)) return;
  const token = ++goToken;
  let mod;
  try {
    mod = await import(`./screens/${name}.js`);
  } catch {
    return showError(t('fout.scherm'));
  }
  if (token !== goToken) return;
  currentName = name;
  if (route && PROGRESS_SCREENS.has(name)) setProgress(target + 1, route.punten.length);
  else setProgress(null);
  setAction(null);
  // Eerst het event: het vorige scherm ruimt zijn listeners op (AbortController), daarna bouwt het nieuwe.
  window.dispatchEvent(new CustomEvent('screen:change', { detail: { name } }));
  const ctx = { route, geo, app, config, params, go, engine };
  showScreen(mod.render(ctx));
}
export const currentScreen = () => currentName;

function showError(msg) {
  const el = document.createElement('div');
  el.className = 'notice notice--error';
  el.setAttribute('role', 'alert');
  el.innerHTML = '<span class="icon icon--warning" aria-hidden="true"></span>';
  const p = document.createElement('p');
  p.textContent = msg;
  el.append(p);
  setProgress(null);
  setAction(null);
  showScreen(el);
}

// ── Opstart ─────────────────────────────────────────────────
async function boot() {
  try {
    await loadStrings('data/content.json');
  } catch {
    return showError('De teksten kunnen niet worden geladen.');
  }
  try {
    route = await loadRoute(routeName());
  } catch (e) {
    return showError(t('fout.route', { fout: e.message }));
  }
  try {
    const res = await fetch(new URL('../data/punten.json', import.meta.url), { cache: 'no-cache' });
    if (!res.ok) throw new Error('punten.json ontbreekt');
    engine = createEngine({ punten: await res.json(), checks });
  } catch (e) {
    console.error('Inhoud niet geladen; punten werken als in fase 1', e);
    engine = createEngine({ punten: [], checks });
  }
  log.init(config);
  geo.init(route, config);
  geo.setTarget(0);
  if (isDebug()) {
    try { (await import('./debug.js')).initDebug({ route, geo, app, config, log, go, engine }); }
    catch (e) { console.error('Testmodus niet geladen', e); }
  }
  go('start');
}

boot();
