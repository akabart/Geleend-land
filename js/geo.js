// Locatie: volgen, afstand, zwak signaal en geofence. Eén instantie, geen DOM.
// Alle metingen (echt en gesimuleerd) lopen door process().
import { config as defaultConfig } from './config.js';

const R = 6371008.8; // gemiddelde aardstraal in meters
const WATCH_TIMEOUT_MS = 30000; // per poging; de watch loopt daarna gewoon door

let route = null;
let cfg = defaultConfig;
let s; // interne toestand
reset();

function reset() {
  s = {
    permission: 'unknown',  // 'unknown'|'granted'|'denied'|'unavailable'
    last: null,             // {lat, lng, accuracy, t, simulated}
    distance: null,         // meters tot doelpunt, of null
    weak: null,             // null|'accuracy'|'timeout'
    readings: 0,
    firstFixMs: null,
    startedAt: null,
    watchId: null,
    timer: null,
    target: null,           // index in route.punten
    inside: 0,              // opeenvolgende geldige metingen binnen straal
    arrived: false,
  };
}

// ── pure helpers ────────────────────────────────────────────
export function haversine(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function roundDistance(m) {
  if (!Number.isFinite(m) || m <= 0) return 0;
  return m > 100 ? Math.round(m / 10) * 10 : Math.round(m / 5) * 5;
}

// ── events ──────────────────────────────────────────────────
function emit(type, detail) {
  window.dispatchEvent(new CustomEvent(type, { detail }));
}

function setPermission(state) {
  if (s.permission === state) return;
  s.permission = state;
  emit('geo:permission', { state });
}

// Alleen bij wisseling een event.
function setWeak(reason) {
  if (s.weak === reason) return;
  s.weak = reason;
  if (reason) emit('geo:weak', { reason });
  else emit('geo:ok', {});
}

function armTimer() {
  clearTimeout(s.timer);
  s.timer = setTimeout(() => setWeak('timeout'), cfg.weakTimeoutMs);
}

const hasCoords = (p) => p && p.lat !== null && p.lng !== null;
const targetPoint = () => (route && s.target !== null ? route.punten[s.target] : null);

// ── verwerking ──────────────────────────────────────────────
function process({ lat, lng, accuracy, t }, simulated) {
  if (![lat, lng, accuracy, t].every(Number.isFinite)) return;
  const prev = s.last;
  if (prev) {
    if (t < prev.t) return; // verouderde meting
    // iOS levert soms dezelfde meting twee keer: niet dubbel tellen
    if (t === prev.t && lat === prev.lat && lng === prev.lng && accuracy === prev.accuracy) return;
  }

  s.readings++;
  s.last = { lat, lng, accuracy, t, simulated };
  if (!simulated) {
    if (s.firstFixMs === null && s.startedAt !== null) {
      s.firstFixMs = Date.now() - s.startedAt;
      emit('geo:first-fix', { ms: s.firstFixMs });
    }
    setPermission('granted');
    armTimer();
  }
  emit('geo:position', { ...s.last });
  setWeak(accuracy > cfg.accuracyMax ? 'accuracy' : null);

  const p = targetPoint();
  if (s.arrived || !hasCoords(p)) return;

  const meters = haversine({ lat, lng }, p);
  s.distance = meters;
  emit('geo:distance', { pointId: p.id, meters, rounded: roundDistance(meters) });

  const valid = meters <= p.straal && accuracy <= cfg.accuracyMax;
  s.inside = valid ? s.inside + 1 : 0;
  if (s.inside >= 2) {
    s.arrived = true;
    emit('geo:arrived', { pointId: p.id, mode: 'auto', meters, accuracy });
  }
}

function onError(err) {
  if (err.code === 1) { // PERMISSION_DENIED: stoppen en niet opnieuw vragen
    stop();
    setPermission('denied');
    return;
  }
  // POSITION_UNAVAILABLE / TIMEOUT: geen weigering, blijven kijken
  setWeak('timeout');
}

// ── API ─────────────────────────────────────────────────────
export function init(r, c = defaultConfig) {
  stop();
  reset();
  route = r;
  cfg = c;
}

// Alleen aanroepen vanuit een tik-handler (iOS vraagt dan toestemming).
export function start() {
  if (s.watchId !== null) return;
  const g = typeof navigator !== 'undefined' ? navigator.geolocation : undefined;
  if (!g) { setPermission('unavailable'); return; }
  if (s.permission === 'denied') { emit('geo:permission', { state: 'denied' }); return; }

  if (s.firstFixMs === null) s.startedAt = Date.now();
  s.watchId = g.watchPosition(
    (pos) => process({
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      accuracy: pos.coords.accuracy,
      t: pos.timestamp,
    }, false),
    onError,
    { enableHighAccuracy: true, maximumAge: 0, timeout: WATCH_TIMEOUT_MS },
  );
  armTimer();

  // Extra signaal waar beschikbaar; alleen 'granted' overnemen (Safari is hier onbetrouwbaar).
  navigator.permissions?.query?.({ name: 'geolocation' })
    .then((p) => { if (p.state === 'granted' && s.watchId !== null) setPermission('granted'); })
    .catch(() => {});
}

export function stop() {
  if (s.watchId !== null) navigator.geolocation?.clearWatch(s.watchId);
  s.watchId = null;
  clearTimeout(s.timer);
  s.timer = null;
}

export function setTarget(index) {
  if (!route || !Number.isInteger(index) || index < 0 || index >= route.punten.length) {
    throw new RangeError(`setTarget: ongeldige index ${index}`);
  }
  s.target = index;
  s.inside = 0;
  s.arrived = false;
  s.distance = null;
  // Direct een afstand tonen met de laatste meting (telt niet mee voor de geofence).
  const p = route.punten[index];
  if (s.last && hasCoords(p)) {
    s.distance = haversine(s.last, p);
    emit('geo:distance', { pointId: p.id, meters: s.distance, rounded: roundDistance(s.distance) });
  }
}

// "Ik ben er". Geeft false als er geen doel is of het punt al open is.
export function arriveManually() {
  const p = targetPoint();
  if (!p || s.arrived) return false;
  s.arrived = true;
  emit('geo:arrived', {
    pointId: p.id,
    mode: 'manual',
    meters: hasCoords(p) && s.last ? haversine(s.last, p) : null,
    accuracy: s.last ? s.last.accuracy : null,
  });
  return true;
}

// Nep-meting (debug/kaarttik). Werkt ook zonder start(); geen timeout-melding.
export function simulate({ lat, lng, accuracy = 5 }) {
  const t = Math.max(Date.now(), s.last ? s.last.t + 1 : 0); // altijd uniek, nooit als duplicaat gezien
  process({ lat, lng, accuracy, t }, true);
}

export function state() {
  const { permission, last, distance, weak, readings, firstFixMs, arrived } = s;
  return { permission, last: last && { ...last }, distance, weak, readings, firstFixMs, arrived };
}
