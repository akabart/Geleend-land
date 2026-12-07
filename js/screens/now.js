import { t } from '../strings.js';
import { option, setState } from '../components/option.js';
import { el, heading } from './dom.js';
import { goTo, currentPunt } from './flow.js';

export function render(ctx) {
  const { engine, app } = ctx;
  const punt = currentPunt(ctx);
  const nu = punt?.naarNu;
  const root = el('div', 'screen-body');
  const screen = document.getElementById('screen');
  screen?.classList.add('screen--brand');
  window.addEventListener('screen:change', () => screen?.classList.remove('screen--brand'), { once: true });

  if (!nu) { root.append(el('p', '', t('melding.geenInhoud'))); } else {
    root.append(heading(t('now.eyebrow'), nu.kop));
    if (nu.vraag) root.append(el('p', 'intro', nu.vraag));
    if (nu.tekst) root.append(el('p', '', nu.tekst));
    if (nu.invoer === 'keuzes' && nu.keuzes?.length) {
      const opts = nu.keuzes.map((k, i) => ({ id: typeof k === 'string' ? k : k.id ?? String(i), tekst: typeof k === 'string' ? k : k.tekst }));
      const els = opts.map((o) => {
        const e = option({ label: o.tekst });
        e.addEventListener('click', () => { els.forEach((x) => setState(x, 'default')); setState(e, 'selected'); engine.setNow(o.id); });
        return e;
      });
      root.append(...els);
    } else if (nu.invoer === 'tekst') {
      const ta = el('textarea', 'text-input');
      ta.rows = 4;
      ta.placeholder = t('now.antwoord.placeholder');
      ta.setAttribute('aria-label', nu.vraag || nu.kop);
      ta.addEventListener('change', () => engine.setNow(ta.value));
      root.append(ta);
    }
    root.append(el('p', 'small', t('now.telt')));
  }

  const hasNext = app.getTarget() + 1 < ctx.route.punten.length;
  const label = hasNext ? t('knop.volgendPunt', { n: app.getTarget() + 2 }) : t('knop.naarMuseum');
  app.setAction(label, () => goTo(ctx, engine.next()));
  return root;
}
