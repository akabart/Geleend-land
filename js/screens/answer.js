import { t } from '../strings.js';
import { feedbackBar } from '../components/feedback.js';
import { el, heading } from './dom.js';
import { goTo, currentPunt, END_ID } from './flow.js';
import { stukBody } from './evidence.js';
import { audioBar } from '../components/audio.js';

export function render(ctx) {
  const { engine, app } = ctx;
  const punt = currentPunt(ctx);
  const a = punt?.opdracht?.antwoord;
  const root = el('div', 'screen-body');
  if (!a) { root.append(el('p', '', t('melding.geenInhoud'))); app.setAction(t('arrived.verder'), () => goTo(ctx, engine.next())); return root; }
  const p = engine.progress(punt.id);
  const last = p.stappen.at(-1);
  const punten = engine.taskScore(punt.id) ?? 0;
  // Held: grote afbeelding bovenaan (zoals de luchtfoto op het startscherm), zonder bijschrift.
  if (a.held?.src) {
    const foto = el('div', 'fotovak');
    const img = document.createElement('img');
    img.className = 'fotovak__img';
    img.src = a.held.src;
    img.alt = a.held.alt || '';
    foto.append(img);
    root.append(foto);
  }
  root.append(last.opgelost
    ? feedbackBar({ kind: 'correct', title: t('answer.goed', { punten }) })
    : feedbackBar({ kind: 'wrong', title: t('answer.onthuld', { punten }) }));
  root.append(heading(a.label, a.titel));
  // Uitleg na de opdracht: speelt vanzelf af als er een opname is (en automatisch afspelen aan staat).
  if (a.audio?.bestand) root.append(audioBar({ label: a.audio.label, duration: a.audio.duur || 30, src: a.audio.bestand, autoplay: true }));
  if (a.tekst) root.append(el('p', '', a.tekst));
  if (a.onthulling) root.append(stukBody(a.onthulling, { withTitle: false }));
  if (a.brug) root.append(el('p', 'emphasis', a.brug));
  const label = String(punt.id) === END_ID ? t('knop.bekijkResultaat') : t('knop.naarNu');
  app.setAction(label, () => goTo(ctx, engine.next()));
  return root;
}
