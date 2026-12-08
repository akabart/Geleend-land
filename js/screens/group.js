// 0.2 Groep: naam + aantal, direct bewaard via app.setGroup (zie docs/contracten.md).
import { t } from '../strings.js';
import { el, heading } from './dom.js';

export function render({ app, go }) {
  const g = app.getGroup();
  let aantal = g.aantal ?? null;
  const root = el('div', 'screen-body');
  root.append(heading(t('groep.eyebrow'), t('groep.titel')));

  const nameField = el('div', 'field');
  const label = el('label', 'field__label', t('groep.naam.label'));
  label.htmlFor = 'groep-naam';
  const input = el('input', 'text-input');
  input.id = 'groep-naam';
  input.type = 'text';
  input.maxLength = 60;
  input.autocomplete = 'off';
  input.placeholder = t('groep.naam.placeholder');
  input.value = g.naam || '';
  input.addEventListener('input', () => app.setGroup({ naam: input.value, aantal }));
  nameField.append(label, input);

  const countField = el('div', 'field');
  countField.setAttribute('role', 'group');
  countField.setAttribute('aria-labelledby', 'groep-aantal-label');
  const countLabel = el('p', 'field__label', t('groep.aantal.label'));
  countLabel.id = 'groep-aantal-label';
  const pills = el('div', 'pills');
  const buttons = [1, 2, 3, 4].map((n) => {
    const b = el('button', 'pill', t(`groep.aantal.${n}`));
    b.type = 'button';
    b.addEventListener('click', () => {
      aantal = aantal === n ? null : n;
      sync();
      app.setGroup({ naam: input.value, aantal });
    });
    return b;
  });
  const sync = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(aantal === i + 1)));
  sync();
  pills.append(...buttons);
  countField.append(countLabel, pills);

  const tip = el('div', 'panel');
  tip.append(el('p', 'panel__kop', t('groep.tip.label')), el('p', 'panel__row', t('groep.tip.tekst')));

  root.append(nameField, countField, tip);
  app.setAction(t('knop.groepVerder'), () => go('howto'));
  return root;
}
