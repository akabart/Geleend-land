import { t } from '../strings.js';
import { el, heading, notice } from './dom.js';
import { getAutoplay, setAutoplay, unlockAudio } from '../components/audio.js';

export function render({ route, geo, app, go }) {
  const root = el('div', 'screen-body');

  const foto = el('div', 'fotovak');
  const img = document.createElement('img');
  img.className = 'fotovak__img';
  img.src = t('start.foto.src');
  img.alt = t('start.foto');
  foto.append(img);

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
  // Automatisch afspelen: keuze van de groep, onthouden. De tik op "Start de route" ontgrendelt het geluid.
  const sw = el('label', 'switch-row');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.setAttribute('role', 'switch');
  box.checked = getAutoplay();
  box.addEventListener('change', () => setAutoplay(box.checked));
  const txt = el('span', 'switch-row__text');
  txt.append(el('span', 'switch-row__label', t('start.autoplay')), el('span', 'small', t('start.autoplay.uitleg')));
  sw.append(box, txt);
  root.append(sw);
  if (route.missingCoords) root.append(notice(t('start.missingCoords'), 'warning'));

  app.setAction(t('start.actie'), () => { unlockAudio(); go('group'); });   // toestemming/wake lock volgen op howto
  return root;
}
