import { t } from '../strings.js';
import { roundDistance, haversine } from '../geo.js';
import { startPoint } from './flow.js';
import { isDebug } from '../config.js';
import { el, heading, notice, secondaryButton } from './dom.js';
import * as compass from '../compass.js';

const NEAR_M = 10;   // dichterbij dan dit draait de pijl wild (GPS-ruis): dan geen pijl
const MAX_BEFORE_ARRIVAL = 0.95;   // knop is pas helemaal vol als de geofence het punt opent

// Hoe vol de "Ik ben er"-knop is: 0 bij het begin van het stuk, bijna vol aan de rand van de straal.
// `start` = lengte van het stuk (vorig punt → dit punt), of de eerste gemeten afstand als die groter is.
export function fillFraction(meters, start, straal) {
  if (!Number.isFinite(meters) || !Number.isFinite(start)) return 0;
  const r = Number.isFinite(straal) ? straal : 0;
  const span = start - r;
  if (span <= 0) return MAX_BEFORE_ARRIVAL;
  return Math.max(0, Math.min(MAX_BEFORE_ARRIVAL, (start - meters) / span));
}

export function render(ctx) {
  const { route, geo, app, go } = ctx;
  const ac = new AbortController();
  const { signal } = ac;
  const index = app.getTarget();
  const punt = route.punten[index];
  const hasCoords = punt.lat != null && punt.lng != null;

  // Opruimen bij schermwissel
  window.addEventListener('screen:change', () => ac.abort(), { once: true });

  if (geo.state().permission === 'denied' && !app.permissionDenied()) {
    queueMicrotask(() => { app.acknowledgeDenied(); go('denied'); });
  }

  const root = el('div', 'screen-body');
  root.append(heading(t('walk.eyebrow', { n: index + 1 }), punt.naam));

  // Kaart (js/map.js wordt apart geschreven; ontbreekt het, dan geen kaart)
  const mapSlot = el('div', 'map-slot');
  root.append(mapSlot);
  import('../map.js').then(({ createMap }) => {
    if (signal.aborted) return;
    // Ruimte op 393x852: kop 56 + actiebalk 80 + titel/hint/meldingen; kaart krijgt de rest (max 300).
    const maxHeight = Math.max(200, Math.min(300, window.innerHeight - 540));
    const map = createMap(route, {
      maxHeight,
      onTap: isDebug() ? (lat, lng) => geo.simulate({ lat, lng }) : undefined,
    });
    if (map.hasCoords === false) return;
    map.setCurrent(index);
    const last = geo.state().last;
    if (last) map.setPosition(last.lat, last.lng, last.accuracy);
    mapSlot.append(map.el);
    window.addEventListener('geo:position', (e) => {
      const { lat, lng, accuracy } = e.detail;
      map.setPosition(lat, lng, accuracy);
    }, { signal });
  }).catch(() => {});

  // Zoekhint + afstand
  const zoek = el('div', 'panel');
  const zoekRow = el('p', 'panel__row');
  zoekRow.append(el('b', '', t('walk.zoek')), ` ${punt.zoek || ''}`);
  const dist = el('p', 'panel__meta');
  dist.setAttribute('aria-live', 'polite');
  const showDist = (rounded) => { dist.textContent = t('walk.afstand', { m: rounded }); };
  if (!hasCoords) {
    dist.textContent = `${t('walk.afstandWacht')} · ${t('walk.geenCoords')}`;
  } else {
    const d = geo.state().distance;
    if (d != null) showDist(roundDistance(d)); else dist.textContent = t('walk.afstandWacht');
    window.addEventListener('geo:distance', (e) => {
      if (e.detail.pointId === punt.id) showDist(e.detail.rounded);
    }, { signal });
  }
  zoek.append(zoekRow, dist);
  root.append(zoek);
  if (hasCoords) root.append(compassBlock({ punt, index, geo, signal }));

  // Meldingen: icoon + tekst
  const weak = notice(t('walk.zwak'), 'warning');
  weak.hidden = !geo.state().weak;
  window.addEventListener('geo:weak', () => { weak.hidden = false; }, { signal });
  window.addEventListener('geo:ok', () => { weak.hidden = true; }, { signal });
  const tip = notice(t('walk.wakelockTip'), 'info');
  tip.hidden = !app.wake.failed;
  window.addEventListener('app:wakelock', (e) => { tip.hidden = !e.detail.failed; }, { signal });
  root.append(weak, tip);

  window.addEventListener('geo:permission', (e) => {
    if (e.detail.state === 'denied' && !app.permissionDenied()) { app.acknowledgeDenied(); go('denied'); }
  }, { signal });
  // "Ik ben er" loopt vol naarmate je dichterbij komt. Opent de geofence het punt, dan is de knop vol
  // en wordt hij "Begin de opdracht". Tik je eerder zelf op "Ik ben er", dan begin je meteen.
  let start = null;
  if (hasCoords) {
    const prev = index > 0 ? route.punten[index - 1] : null;
    if (prev && prev.lat != null && prev.lng != null) start = haversine(prev, punt);
  }
  const fill = (meters) => {
    if (!hasCoords || meters == null) return;
    if (start == null || meters > start) start = meters;
    app.setActionFill(fillFraction(meters, start, punt.straal));
  };
  const showArrived = () => {
    app.setAction(t('walk.beginOpdracht'), () => startPoint(ctx));
    app.setActionFill(1);
    if (hasCoords) dist.textContent = t('arrived.title');
  };

  if (geo.state().arrived) {
    showArrived();
  } else {
    app.setAction(t('walk.ikBenEr'), () => geo.arriveManually());
    fill(geo.state().distance);
    window.addEventListener('geo:distance', (e) => {
      if (e.detail.pointId === punt.id) fill(e.detail.meters);
    }, { signal });
  }
  window.addEventListener('geo:arrived', (e) => {
    if (e.detail.mode === 'manual') { startPoint(ctx); return; }
    navigator.vibrate?.(200);
    showArrived();
  }, { signal });
  return root;
}

// Kompaspijl naar het volgende punt. Zonder (bruikbaar) kompas verdwijnt het blok: kaart + afstand blijven.
function compassBlock({ punt, index, geo, signal }) {
  const box = el('div', 'compass');
  const dial = el('div', 'compass__dial');
  dial.setAttribute('role', 'img');
  dial.setAttribute('aria-label', t('kompas.label', { n: index + 1 }));
  dial.innerHTML = '<svg viewBox="-32 -32 64 64" aria-hidden="true"><path d="M0 -26 L16 18 L0 9 L-16 18 Z"/></svg>';
  const arrow = dial.firstChild;
  const text = el('p', 'compass__text');
  const btn = secondaryButton(t('kompas.aanzetten'), async () => { await compass.enable(); update(); });
  box.append(dial, text, btn);

  let shown = null;   // getoonde hoek, doorlopend (geen sprong van 359 naar 0)
  function update() {
    const st = compass.getStatus();
    box.hidden = st === 'geen' || st === 'uit';
    btn.hidden = st !== 'vraag';
    const pos = geo.state().last;
    const meters = geo.state().distance;
    const h = compass.getHeading();
    let msg = '';
    let showArrow = false;
    if (st === 'vraag') msg = t('kompas.uitleg');
    else if (st === 'geweigerd') msg = t('kompas.geweigerd');
    else if (st === 'zoeken' || h == null) msg = t('kompas.zoeken');
    else if (!pos) msg = t('kompas.wachtLocatie');
    else if (meters != null && meters < NEAR_M) msg = t('kompas.bijna');
    else {
      showArrow = true;
      msg = t('kompas.volg');
      const want = compass.angleDiff(0, compass.bearing(pos, punt) - h);
      shown = shown == null ? want : shown + compass.angleDiff(shown, want);
      arrow.style.transform = `rotate(${shown.toFixed(1)}deg)`;
    }
    dial.hidden = !showArrow;
    if (text.textContent !== msg) text.textContent = msg;
  }

  compass.prepare();
  update();
  for (const type of ['compass:heading', 'compass:status', 'geo:position', 'geo:distance']) {
    window.addEventListener(type, update, { signal });
  }
  return box;
}
