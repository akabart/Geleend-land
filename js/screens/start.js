import { t } from '../strings.js';
import { el, heading, notice } from './dom.js';

export function render({ route, geo, app, go }) {
  const root = el('div', 'screen-body');

  const foto = el('div', 'fotovak');
  foto.append(el('p', 'fotovak__caption', t('start.foto')));

  root.append(
    foto,
    heading(t('start.eyebrow'), t('start.title')),
    el('p', 'intro', t('start.intro')),
  );

  const info = el('dl', 'info');
  for (const k of ['duur', 'route', 'kosten', 'nodig']) {
    const row = el('div', 'info__row');
    row.append(el('dt', '', t(`start.${k}.label`)), el('dd', '', t(`start.${k}`)));
    info.append(row);
  }
  root.append(info, el('p', 'small', t('start.browser')), el('p', 'emphasis', t('start.toestemming')));
  if (route.missingCoords) root.append(notice(t('start.missingCoords'), 'warning'));

  app.setAction(t('start.actie'), () => {
    geo.start();            // gebruikerstik: toestemming vragen
    app.keepAwake();        // Wake Lock na dezelfde tik
    geo.setTarget(0);
    go('walk');
  });
  return root;
}
