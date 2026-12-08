// M.1 Terug naar het museum: zoals walk, zonder geofence/afstand. "Ik ben binnen" start het eindvraagstuk.
import { t } from '../strings.js';
import { el, heading, secondaryButton } from './dom.js';
import { goTo } from './flow.js';

export function render(ctx) {
  const { route, app, engine } = ctx;
  const ac = new AbortController();
  window.addEventListener('screen:change', () => ac.abort(), { once: true });
  const eind = engine?.punt('eind');

  const root = el('div', 'screen-body');
  root.append(heading(t('museum.eyebrow'), t('museum.titel')));

  const mapSlot = el('div', 'map-slot');
  root.append(mapSlot);
  import('../map.js').then(({ createMap }) => {
    if (ac.signal.aborted) return;
    const map = createMap(route, { maxHeight: Math.max(200, Math.min(300, window.innerHeight - 540)) });
    if (map.hasCoords === false) return;
    map.setCurrent(route.punten.length);   // alles afgevinkt
    mapSlot.append(map.el);
  }).catch(() => {});

  const zoek = el('div', 'panel');
  const row = el('p', 'panel__row');
  row.append(el('b', '', t('walk.zoek')), ` ${eind?.lopen?.zoek || ''}`);
  zoek.append(row);
  root.append(zoek, el('p', 'small', t('museum.noot')));

  const uitleg = el('p', 'notice-text', t('museum.nietGevonden.tekst'));
  uitleg.id = 'museum-niet-gevonden';
  uitleg.hidden = true;
  const knop = secondaryButton(t('museum.nietGevonden'), () => {
    uitleg.hidden = !uitleg.hidden;
    knop.setAttribute('aria-expanded', String(!uitleg.hidden));
  });
  knop.setAttribute('aria-expanded', 'false');
  knop.setAttribute('aria-controls', uitleg.id);
  root.append(knop, uitleg);

  app.setAction(t('knop.ikBenBinnen'), () => {
    const s = engine?.enter('eind');
    if (s) goTo(ctx, s);
  });
  return root;
}
