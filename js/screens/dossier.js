import { t } from '../strings.js';
import { evidenceCard } from '../components/evidence.js';
import { el, heading } from './dom.js';
import { goTo, currentPunt } from './flow.js';

// params: { punt, vanaf? }  vanaf 'task' = even teruggekeken vanuit de opdracht.
export function render(ctx) {
  const { engine, app, go, params } = ctx;
  const punt = currentPunt(ctx);
  const root = el('div', 'screen-body');
  if (!punt) { root.append(el('p', '', t('melding.geenInhoud'))); return root; }
  const d = punt.dossier || {};
  const stukken = punt.bewijsstukken || [];
  const gelezen = new Set(engine.progress(punt.id)?.gelezen || []);
  root.append(heading(d.eyebrow || t('dossier.eyebrow'), d.titel || ''));
  if (d.intro) root.append(el('p', '', d.intro));

  const count = el('p', 'small');
  const updateCount = () => { count.textContent = t('dossier.gelezen', { n: gelezen.size, totaal: stukken.length }); };
  for (const b of stukken) {
    const first = (b.inhoud || []).find((x) => x.citaat || x.tekst || x.lijst?.length);
    const caption = first ? (first.citaat ? `“${first.citaat}”` : first.tekst || first.lijst[0]) : b.bijschrift;
    const card = evidenceCard({
      letter: b.id, type: b.kort, title: b.titel, caption,
      image: b.afbeelding?.src || null, read: gelezen.has(b.id), readText: t('task.markGelezen'),
      onOpen: () => {
        const s = engine.openEvidence(b.id);
        if (s) go(s.name, { ...s.params, terug: 'dossier', vanaf: params.vanaf });
      },
    });
    root.append(card);
  }
  updateCount();
  root.append(count);

  if (params.vanaf === 'task') app.setAction(t('knop.terugNaarOpdracht'), () => goTo(ctx, engine.current()));
  else app.setAction(t('knop.naarOpdracht'), () => goTo(ctx, engine.next()));
  return root;
}
