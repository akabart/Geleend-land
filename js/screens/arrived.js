import { t } from '../strings.js';
import { el, heading } from './dom.js';
import { goTo } from './flow.js';

export function render(ctx) {
  const { route, app, go, engine } = ctx;
  const index = app.getTarget();
  const punt = route.punten[index];
  const root = el('div', 'screen-body');
  root.append(heading(t('arrived.eyebrow', { n: index + 1 }), t('arrived.title')), el('p', 'intro', punt.naam));

  // Heeft het punt inhoud (data/punten.json), dan door naar het verhaal.
  if (engine?.has(punt.id)) {
    app.setAction(t('knop.naarVerhaal'), () => {
      const s = engine.enter(punt.id);
      if (s) goTo(ctx, s); else { app.nextTarget(); go('walk'); }
    });
    return root;
  }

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
