// Offline (fase 4.2): service worker registreren, update-melding op een veilig moment, swInfo().
// Zie docs/contracten.md "Fase 4 · Offline". app.js roept alleen registerSW() aan.
import { t } from './strings.js';
import { log } from './log.js';
import { currentScreen } from './app.js';
import { el, secondaryButton } from './screens/dom.js';

// Alleen hier mag de update-melding verschijnen: niet midden in een route.
export const SAFE_SCREENS = new Set(['start', 'finish']);
const UPDATE_CHECK_MS = 10 * 60 * 1000;

let reg = null;
let waiting = null;          // geïnstalleerde nieuwe versie die wacht
let reloading = false;
let lastCheck = 0;

export const supported = () =>
  typeof navigator !== 'undefined' && 'serviceWorker' in navigator &&
  (location.protocol === 'https:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname));

/** Eén keer aanroepen na de opstart. Doet niets zonder https/localhost of zonder sw-ondersteuning. */
export async function registerSW() {
  if (!supported() || reg) return;
  try {
    reg = await navigator.serviceWorker.register(new URL('../sw.js', import.meta.url), { updateViaCache: 'none' });
  } catch (e) {
    console.error('Service worker niet geregistreerd', e);
    return;
  }
  if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
  reg.addEventListener('updatefound', () => {
    const sw = reg.installing;
    sw?.addEventListener('statechange', () => {
      // Alleen een UPDATE melden; de allereerste installatie neemt de pagina gewoon over (claim).
      if (sw.state === 'installed' && navigator.serviceWorker.controller) setWaiting(sw);
    });
  });
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) location.reload();
  });
  window.addEventListener('screen:change', (e) => {
    if (!SAFE_SCREENS.has(e.detail?.name)) return;
    if (waiting) setTimeout(showNotice, 0);   // na showScreen() van het nieuwe scherm
    else checkForUpdate();
  });
  swInfo().then((i) => log.event('sw:status', { versie: i.version, offline: i.offlineReady }));
}

function setWaiting(sw) {
  if (waiting === sw) return;
  waiting = sw;
  log.event('sw:update', {});
  if (SAFE_SCREENS.has(currentScreen())) showNotice();
}

// Bij elk veilig scherm hooguit eens per 10 min kijken of er een nieuwe versie is.
function checkForUpdate() {
  if (!reg || Date.now() - lastCheck < UPDATE_CHECK_MS) return;
  lastCheck = Date.now();
  reg.update().catch(() => {});   // zonder netwerk: niets aan de hand
}

/** Nieuwe versie activeren en herladen. Alleen vanuit een tik op een veilig moment. */
export function applyUpdate() {
  if (!waiting) { location.reload(); return; }
  reloading = true;
  log.event('sw:apply', {});
  waiting.postMessage({ type: 'SKIP_WAITING' });
}

export const updateWaiting = () => !!waiting;

function showNotice() {
  const screen = document.getElementById('screen');
  if (!waiting || !screen || screen.querySelector('.update-notice')) return;
  const n = el('div', 'notice update-notice');
  n.setAttribute('role', 'status');
  const body = el('div', 'update-notice__body');
  body.append(el('p', '', t('update.titel')), el('p', 'update-notice__text', t('update.tekst')),
    secondaryButton(t('update.knop'), applyUpdate));
  n.append(body);
  screen.prepend(n);
}

/**
 * Status voor het testleider-menu. Nooit een exception.
 * → { supported, controlled, version, files, cached, fonts, offlineReady, updateWaiting }
 */
export async function swInfo() {
  const base = {
    supported: supported(), controlled: false, version: null, files: 0, cached: 0, fonts: 0,
    offlineReady: false, updateWaiting: !!waiting,
  };
  if (!base.supported) return base;
  try {
    const controller = navigator.serviceWorker.controller;
    const r = reg || await navigator.serviceWorker.getRegistration();
    const sw = controller || r?.active;
    if (!sw) return base;
    const i = await new Promise((resolve, reject) => {
      const ch = new MessageChannel();
      const timer = setTimeout(() => reject(new Error('timeout')), 2000);
      ch.port1.onmessage = (e) => { clearTimeout(timer); resolve(e.data); };
      sw.postMessage({ type: 'INFO' }, [ch.port2]);
    });
    const controlled = !!controller;
    return { ...base, ...i, controlled, offlineReady: controlled && i.files > 0 && i.cached === i.files };
  } catch {
    return base;
  }
}
