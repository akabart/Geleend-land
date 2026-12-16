import { t } from '../strings.js';
import { audioBar } from '../components/audio.js';
import { el, heading } from './dom.js';
import { goTo, currentPunt } from './flow.js';

export function render(ctx) {
  const { engine, app } = ctx;
  const punt = currentPunt(ctx);
  const root = el('div', 'screen-body');
  if (!punt?.verhaal) { root.append(el('p', '', t('melding.geenInhoud'))); app.setAction(t('arrived.verder'), () => goTo(ctx, engine.next())); return root; }
  const v = punt.verhaal;
  root.append(heading(v.eyebrow || t('story.eyebrow', { n: app.getTarget() + 1, thema: punt.thema, periode: punt.periode }), v.titel));
  if (v.audio) root.append(audioBar({ label: v.audio.label, duration: v.audio.duur || 30, src: v.audio.bestand || null, autoplay: true }));
  for (const a of v.alineas || []) root.append(el('p', '', a));

  const n = (punt.bewijsstukken || []).length;
  const label = n > 1 ? t('knop.naarDossier') : n === 1 ? t('knop.naarBewijs') : t('knop.naarOpdracht');
  app.setAction(label, () => goTo(ctx, engine.next()));
  return root;
}
