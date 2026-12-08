import { t } from '../strings.js';
import { el, heading } from './dom.js';

// Na herladen midden in de route: één tik start locatie + wake lock (iOS vraagt dat na een tik),
// daarna door naar het herstelde scherm. params: { naar: { name, params } } (uit progress.restoreScreen).
export function render({ app, go, params }) {
  const naar = params?.naar?.name ? params.naar : { name: 'walk', params: {} };
  const root = el('div', 'screen-body');
  root.append(heading(t('hervat.eyebrow'), t('hervat.titel')), el('p', 'intro', t('hervat.tekst')));
  app.setAction(t('knop.gaVerder'), () => {
    app.startWalking();
    go(naar.name, naar.params || {});
  });
  return root;
}
