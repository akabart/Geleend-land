import { t } from '../strings.js';
import { el, heading, notice } from './dom.js';

export function render({ app, go }) {
  const root = el('div', 'screen-body');
  root.append(
    heading('', t('denied.title')),
    notice(t('denied.uitleg'), 'warning'),
    el('p', '', t('denied.alternatief')),
  );
  app.setAction(t('denied.actie'), () => go('walk'));
  return root;
}
