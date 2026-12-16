// App-schil: voortgang, primaire actie, schermwissel en opstart (zie docs/contracten.md).
import { config, routeName, isDebug, isTestRoute, forgetRoute } from './config.js';
import { loadRoute } from './route.js';
import { loadStrings, t } from './strings.js';
import { log } from './log.js';
import * as geo from './geo.js';
import { createEngine } from './engine.js';
import { checks } from './tasks/index.js';
import { createProgress, contentVersion, restoreScreen, INTRO_SCREENS } from './progress.js';
import { END_ID } from './screens/flow.js';
import { initLeader } from './leader.js';
import { installUnlock } from './components/audio.js';

const progressEl = document.getElementById('progress');
const barEl = document.getElementById('action-bar');
const actionEl = document.getElementById('action');
const labelEl = actionEl.querySelector('.btn-primary__label');
const scoreEl = document.getElementById('score');
const screenEl = document.getElementById('screen');

let onAction = null;
actionEl.addEventListener('click', () => { if (onAction) onAction(); });

// setProgress(n, total) → "Punt n/total"; setProgress('Eindvraagstuk') → vaste kop; setProgress(null) verbergt.
export function setProgress(n, total) {
  if (n == null) { progressEl.hidden = true; return; }
  progressEl.hidden = false;
  progressEl.innerHTML = '';
  if (typeof n === 'string') { progressEl.textContent = n; return; }
  const b = document.createElement('b');
  b.textContent = `Punt ${n}`;
  progressEl.append(b, `/${total}`);
}

export function setAction(label, onClick) {
  setActionFill(null);
  if (label == null) { barEl.hidden = true; onAction = null; return; }
  barEl.hidden = false;
  labelEl.textContent = label;
  onAction = onClick || null;
}

// Vulling van de primaire knop (0..1) als voortgangsbalk, bv. "Ik ben er" loopt vol naarmate je dichterbij komt.
// null haalt de vulling weg. setAction() zet hem steeds terug op null.
export function setActionFill(fraction) {
  if (fraction == null || !Number.isFinite(fraction)) {
    actionEl.classList.remove('btn-primary--fill');
    actionEl.style.removeProperty('--fill');
    return;
  }
  const f = Math.max(0, Math.min(1, fraction));
  actionEl.classList.add('btn-primary--fill');
  actionEl.style.setProperty('--fill', `${(f * 100).toFixed(1)}%`);
}

// Totaalscore links in de actiebalk ("30 punten"); null verbergt. Zichtbaar zolang de actiebalk dat is.
export function setScore(n) {
  if (n == null) { scoreEl.hidden = true; scoreEl.textContent = ''; return; }
  scoreEl.hidden = false;
  scoreEl.textContent = t('actie.score', { punten: n });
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
export const isLastTarget = () => !!route && target + 1 >= route.punten.length;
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

// Locatie + scherm aan: alleen aanroepen vanuit een tik (iOS).
export function startWalking() {
  geo.start();
  keepAwake();
  geo.setTarget(target);
}

// ── Groep (0.2) en voortgang (fase 3) ───────────────────────
let group = { naam: '', aantal: null };
let progress = null;
export const getGroup = () => ({ ...group });
export function setGroup({ naam = group.naam, aantal = group.aantal } = {}) {
  group = { naam: String(naam ?? '').trim().slice(0, 60), aantal: aantal ?? null };
  persist();
}

function persist() {
  if (!progress || !engine || !currentName || currentName === 'resume') return;
  progress.save({
    engine: engine.state(),
    target,
    screen: { name: currentName, params: currentParams },
    group,
    score: engine.score(),
  });
}

/** Testleider: alles terug naar het begin (voortgang, motor, doelpunt, groep). Het logboek blijft. */
export function resetProgress() {
  progress?.reset();
  engine?.reset();
  group = { naam: '', aantal: null };
  geo.stop();
  resetRoute();
  log.event('progress:reset', {});
  go('start');
}

const app = {
  setProgress, setAction, setActionFill, setScore, showScreen, getTarget, nextTarget, resetRoute, isLastTarget,
  keepAwake, startWalking, wake, acknowledgeDenied, permissionDenied,
  getGroup, setGroup, resetProgress,
};

// ── Schermwissel ────────────────────────────────────────────
// Kop en score per scherm (midfi): puntschermen "Punt n/5" + score; eindvraagstuk "Eindvraagstuk" + score.
const POINT_SCREENS = new Set(['walk', 'arrived', 'story', 'dossier', 'evidence', 'task', 'answer', 'now']);
const HEADER_KEYS = { group: 'kop.groep', howto: 'kop.uitleg', museum: 'kop.eindvraagstuk', finish: 'kop.routeKlaar', statement: 'kop.totSlot' };
const SCORE_SCREENS = new Set([...POINT_SCREENS, 'museum']);
let currentName = null;
let currentParams = {};
let goToken = 0;

function applyChrome(name, params) {
  const end = String(params?.punt) === END_ID;
  if (POINT_SCREENS.has(name) && end) setProgress(t('kop.eindvraagstuk'));
  else if (POINT_SCREENS.has(name) && route) setProgress(target + 1, route.punten.length);
  else if (HEADER_KEYS[name]) setProgress(t(HEADER_KEYS[name]));
  else setProgress(null);
  setScore(engine && SCORE_SCREENS.has(name) ? engine.score() : null);
}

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
  currentParams = params && typeof params === 'object' ? params : {};
  applyChrome(name, currentParams);
  setAction(null);
  // Eerst het event: het vorige scherm ruimt zijn listeners op (AbortController), daarna bouwt het nieuwe.
  window.dispatchEvent(new CustomEvent('screen:change', { detail: { name } }));
  const ctx = { route, geo, app, config, params, go, engine };
  showScreen(mod.render(ctx));
  persist();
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

// Testroute (bv. ?route=thuis): altijd zichtbaar label, zodat niemand per ongeluk thuis-coördinaten gebruikt.
function showTestRoute() {
  const badge = document.getElementById('test-route');
  if (!badge) return;
  badge.hidden = !isTestRoute();
  if (!badge.hidden) badge.textContent = t('testroute.label', { naam: route.naam || routeName() });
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
    forgetRoute();                     // onthouden testroute laadt niet: volgende start weer de standaardroute
    return showError(t('fout.route', { fout: e.message }));
  }
  showTestRoute();
  let punten = [];
  let version = 'geen';
  try {
    const res = await fetch(new URL('../data/punten.json', import.meta.url), { cache: 'no-cache' });
    if (!res.ok) throw new Error('punten.json ontbreekt');
    const text = await res.text();
    punten = JSON.parse(text);
    version = contentVersion(text);
  } catch (e) {
    console.error('Inhoud niet geladen; punten werken als in fase 1', e);
  }
  log.init(config);

  // Voortgang: zelfde route en zelfde punten.json → verder waar je was; anders schoon beginnen.
  progress = createProgress({ route: routeName(), content: version });
  const saved = progress.load();
  const data = saved.status === 'ok' ? saved.data : null;
  engine = createEngine({ punten, checks, state: data?.engine });
  if (data) {
    target = Math.min(data.target, route.punten.length - 1);
    if (data.group && typeof data.group === 'object') group = { naam: String(data.group.naam ?? ''), aantal: data.group.aantal ?? null };
  }
  geo.init(route, config);
  geo.setTarget(target);
  const resume = data ? restoreScreen(data.screen, engine) : null;
  log.event('progress:restore', {
    status: saved.status,
    scherm: data?.screen?.name ?? null,
    naar: resume?.name ?? 'start',
    doel: data ? target : null,
    score: data ? engine.score() : null,
  });
  window.addEventListener('pagehide', () => progress.flush());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') progress.flush(); });
  for (const type of ['point:enter', 'evidence:open', 'task:answer', 'task:hint', 'task:reveal', 'task:done', 'now:answer']) {
    window.addEventListener(type, () => persist());
  }
  window.addEventListener('task:done', () => { if (!scoreEl.hidden) setScore(engine.score()); });

  initLeader({ route, geo, app, config, log, go, engine });

  if (isDebug()) {
    try { (await import('./debug.js')).initDebug({ route, geo, app, config, log, go, engine }); }
    catch (e) { console.error('Testmodus niet geladen', e); }
  }
  if (!resume) go('start');
  else if (INTRO_SCREENS.has(resume.name)) go(resume.name, resume.params);
  else go('resume', { naar: resume });     // één tik: locatie + wake lock, dan verder
}

// Geluid: de eerste tik ontgrendelt de gedeelde speler, zodat verhalen daarna vanzelf mogen afspelen.
installUnlock();
boot();

// Offline (fase 4.2): service worker + update-melding op een veilig moment; zie js/offline.js.
import('./offline.js').then((m) => m.registerSW()).catch((e) => console.error('Offline niet geladen', e));
