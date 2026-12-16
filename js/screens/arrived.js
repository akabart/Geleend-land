import { t } from '../strings.js';
import { el, heading } from './dom.js';
import { startPoint } from './flow.js';

export function render(ctx) {
  const { route, app, go, engine } = ctx;
  const index = app.getTarget();
  const punt = route.punten[index];
  // Met inhoud is er geen tussenscherm meer: direct het punt in (bv. na herstel of testleider-sprong).
  if (engine?.has(punt.id)) { queueMicrotask(() => startPoint(ctx)); return el('div', 'screen-body'); }

  const root = el('div', 'screen-body');
  root.append(heading(t('arrived.eyebrow', { n: index + 1 }), t('arrived.title')), el('p', 'intro', punt.naam));

  const last = index + 1 >= route.punten.length;
  if (!last) {
    // Fase 1: het verhaal bestaat nog niet; "Verder" gaat naar het volgende punt.
    app.setAction(t('arrived.verder'), () => { app.nextTarget(); go('walk'); });
  } else {
    root.append(el('h2', 'subhead', t('arrived.einde.title')), el('p', '', t('arrived.einde.tekst')));
    app.setAction(t('arrived.einde.actie'), () => { app.resetRoute(); go('walk'); });
  }
  return root;
}
