// E.2 Stelling: tekst blijft alleen lokaal (engine.setNow → localStorage via progress). Opslaan bij input (debounced) en change/blur.
import { t } from '../strings.js';
import { el, heading } from './dom.js';
import { goTo } from './flow.js';

export function render(ctx) {
  const { app, engine } = ctx;
  const punt = engine.punt('eind');
  const p = engine.progress('eind');
  const done = p?.fase === 'done';
  const saved = p?.naarNu && typeof p.naarNu === 'object' ? p.naarNu : {};
  const naam = app.getGroup().naam;
  let plaats = saved.plaats === 'groep' && naam ? 'groep' : 'anoniem';

  const root = el('div', 'screen-body');
  root.append(heading(t('stelling.eyebrow'), t('stelling.titel')));

  const stelling = el('div', 'panel');
  stelling.append(el('p', 'panel__kop', t('stelling.label')), el('p', 'intro', punt?.naarNu?.vraag || ''));
  root.append(stelling);

  const field = el('div', 'field');
  const label = el('label', 'field__label', t('stelling.antwoord.label'));
  label.htmlFor = 'stelling-tekst';
  const ta = el('textarea', 'text-input');
  ta.id = 'stelling-tekst';
  ta.rows = 5;
  ta.maxLength = 600;
  ta.placeholder = t('stelling.antwoord.placeholder');
  ta.value = saved.tekst || '';
  ta.readOnly = done;
  field.append(label, ta);

  const radios = el('fieldset', 'field radio-group');
  radios.append(el('legend', 'field__label', t('stelling.plaats.label')));
  const options = [['anoniem', t('stelling.plaats.anoniem')]];
  if (naam) options.push(['groep', t('stelling.plaats.groep', { groep: naam })]);
  for (const [value, text] of options) {
    const lab = el('label', 'radio');
    const r = el('input');
    r.type = 'radio'; r.name = 'stelling-plaats'; r.value = value;
    r.checked = plaats === value;
    r.disabled = done;
    r.addEventListener('change', () => { plaats = value; save(); });
    lab.append(r, el('span', '', text));
    radios.append(lab);
  }

  const save = () => engine.setNow({ tekst: ta.value, plaats });
  if (!done) {
    let timer = null;
    ta.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(save, 300); });
    ta.addEventListener('change', () => { clearTimeout(timer); save(); });
    ta.addEventListener('blur', () => { clearTimeout(timer); save(); });
    window.addEventListener('screen:change', () => { clearTimeout(timer); }, { once: true });
    window.addEventListener('pagehide', () => { clearTimeout(timer); save(); }, { once: true });
  }
  root.append(field, radios, el('p', 'small', t('stelling.moderatie')));

  if (done) {
    const n = el('div', 'notice notice--info');
    n.setAttribute('role', 'status');
    n.append(el('p', '', t('stelling.bedankt')));
    root.append(n);
    app.setAction(null);
  } else {
    app.setAction(t('knop.achterlaten'), () => { save(); goTo(ctx, engine.next()); });
  }
  return root;
}
