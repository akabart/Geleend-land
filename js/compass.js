// Kompas: richting van de telefoon (DeviceOrientation) en peiling naar een punt. Geen DOM.
// iOS: webkitCompassHeading, toestemming alleen vanuit een tik (enable()).
// Android: deviceorientationabsolute (alpha t.o.v. het noorden), geen toestemming nodig.
// Events op window: compass:heading {heading} (gladgestreken, 0–360, 0 = noord), compass:status {status}.

const SMOOTH = 0.25;        // laagdoorlaatfilter: hoe snel de pijl een nieuwe richting volgt
const NO_DATA_MS = 3000;    // geen meting binnen deze tijd → dit toestel heeft geen (bruikbaar) kompas

// ── pure helpers ────────────────────────────────────────────
const rad = Math.PI / 180;
const norm = (a) => ((a % 360) + 360) % 360;

/** Peiling van a naar b in graden (0 = noord, 90 = oost). */
export function bearing(a, b) {
  const y = Math.sin((b.lng - a.lng) * rad) * Math.cos(b.lat * rad);
  const x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad) -
    Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((b.lng - a.lng) * rad);
  return norm(Math.atan2(y, x) / rad);
}

/** Kortste hoekverschil b − a, tussen −180 en 180. */
export function angleDiff(a, b) {
  const d = norm(b - a);
  return d > 180 ? d - 360 : d;
}

/** Glad naar een nieuwe hoek toe, over de korte kant (359 → 1 gaat via 0). */
export function smoothAngle(prev, next, k = SMOOTH) {
  if (prev == null) return norm(next);
  return norm(prev + angleDiff(prev, next) * k);
}

/** Kompasrichting uit een DeviceOrientationEvent, of null als hij niet bruikbaar is. */
export function headingFromEvent(e, screenAngle = 0) {
  let h = null;
  if (typeof e.webkitCompassHeading === 'number' && Number.isFinite(e.webkitCompassHeading)) h = e.webkitCompassHeading;
  else if (e.absolute && typeof e.alpha === 'number') h = 360 - e.alpha;
  return h == null ? null : norm(h + screenAngle);
}

// ── toestand ────────────────────────────────────────────────
// 'uit' (nog niet gestart) | 'vraag' (iOS: tik nodig) | 'zoeken' | 'aan' | 'geweigerd' | 'geen'
let status = 'uit';
let heading = null;
let listening = false;
let timer = null;

const win = () => (typeof window !== 'undefined' ? window : null);
const DOE = () => win()?.DeviceOrientationEvent;

function setStatus(s) {
  if (status === s) return;
  status = s;
  win()?.dispatchEvent(new CustomEvent('compass:status', { detail: { status } }));
}

export const supported = () => !!DOE();
export const needsPermission = () => typeof DOE()?.requestPermission === 'function';
export const getStatus = () => status;
export const getHeading = () => heading;

function onOrientation(e) {
  const angle = win()?.screen?.orientation?.angle || 0;
  const h = headingFromEvent(e, angle);
  if (h == null) return;
  clearTimeout(timer);
  heading = smoothAngle(heading, h);
  setStatus('aan');
  win().dispatchEvent(new CustomEvent('compass:heading', { detail: { heading } }));
}

function listen() {
  if (listening) return;
  listening = true;
  const w = win();
  // Beide luisteren: iOS levert webkitCompassHeading op 'deviceorientation', Android het noorden op
  // 'deviceorientationabsolute'. Relatieve metingen (absolute=false) negeert headingFromEvent.
  w.addEventListener('deviceorientation', onOrientation);
  w.addEventListener('deviceorientationabsolute', onOrientation);
  setStatus('zoeken');
  clearTimeout(timer);
  timer = setTimeout(() => { if (status === 'zoeken') setStatus('geen'); }, NO_DATA_MS);
}

/**
 * Kompas aanzetten. Zonder toestemmingsvraag (Android) mag dit altijd; op iOS alleen vanuit een tik.
 * → Promise<status>
 */
export async function enable() {
  if (!supported()) { setStatus('geen'); return status; }
  if (status === 'aan' || status === 'zoeken') return status;
  if (needsPermission()) {
    try {
      const r = await DOE().requestPermission();
      if (r !== 'granted') { setStatus('geweigerd'); return status; }
    } catch {
      setStatus('vraag');          // niet vanuit een tik aangeroepen: wacht op de knop
      return status;
    }
  }
  listen();
  return status;
}

/** Bij het openen van het loopscherm: Android start meteen, iOS wacht op de knop. */
export function prepare() {
  if (status !== 'uit') return status;
  if (!supported()) setStatus('geen');
  else if (needsPermission()) setStatus('vraag');
  else enable();
  return status;
}
