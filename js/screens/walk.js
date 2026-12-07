import { t } from '../strings.js';
import { roundDistance } from '../geo.js';
import { isDebug } from '../config.js';
import { el, heading, notice } from './dom.js';

export function render({ route, geo, app, go }) {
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
  window.addEventListener('geo:arrived', () => {
    navigator.vibrate?.(200);
    go('arrived');
  }, { signal });

  app.setAction(t('walk.ikBenEr'), () => geo.arriveManually());
  return root;
}
