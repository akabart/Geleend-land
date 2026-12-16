import { t } from '../strings.js';
import { audioBar } from '../components/audio.js';
import { el, heading, tertiaryButton } from './dom.js';
import { goTo, currentPunt } from './flow.js';

export function render(ctx) {
  const { engine, app } = ctx;
  const punt = currentPunt(ctx);
  const root = el('div', 'screen-body');
  if (!punt?.verhaal) { root.append(el('p', '', t('melding.geenInhoud'))); app.setAction(t('arrived.verder'), () => goTo(ctx, engine.next())); return root; }
  const v = punt.verhaal;
  root.append(heading(v.eyebrow || t('story.eyebrow', { n: app.getTarget() + 1, thema: punt.thema, periode: punt.periode }), v.titel));
  if (v.audio) root.append(audioBar({ label: v.audio.label, duration: v.audio.duur || 30, src: v.audio.bestand || null, autoplay: true }));
  if ((v.alineas || []).length) root.append(storyText(v.alineas));

  const n = (punt.bewijsstukken || []).length;
  const label = n > 1 ? t('knop.naarDossier') : n === 1 ? t('knop.naarBewijs') : t('knop.naarOpdracht');
  app.setAction(label, () => goTo(ctx, engine.next()));
  return root;
}

// Verhaaltekst ingeklapt: eerst één vast scherm (luisteren), "Lees meer" klapt de hele tekst uit.
// De hoogte wordt na het tonen gemeten, zodat het scherm precies niet hoeft te scrollen.
function storyText(alineas) {
  const wrap = el('div', 'story-text');
  const clip = el('div', 'story-text__clip');
  const body = el('div', 'story-text__body');
  for (const a of alineas) body.append(el('p', '', a));
  const fade = el('div', 'story-text__fade');
  fade.setAttribute('aria-hidden', 'true');
  clip.append(body, fade);
  const more = tertiaryButton(t('story.leesMeer'), () => open(), 'chevron-down');
  more.setAttribute('aria-expanded', 'false');
  wrap.append(clip, more);

  function open() {
    wrap.classList.remove('story-text--collapsed');
    body.style.removeProperty('max-height');
    more.hidden = true;
    fade.hidden = true;
    more.setAttribute('aria-expanded', 'true');
  }

  // Na het tonen: past alles al, dan geen knop. Anders inklappen tot de ruimte die over is.
  requestAnimationFrame(() => {
    const screen = wrap.closest('.screen');
    if (!screen || !wrap.isConnected) { open(); return; }
    wrap.classList.add('story-text--collapsed');
    const pad = parseFloat(getComputedStyle(screen).paddingBottom) || 0;
    const top = body.getBoundingClientRect().top - screen.getBoundingClientRect().top + screen.scrollTop;
    const moreH = more.getBoundingClientRect().height;
    const bottomPad = parseFloat(getComputedStyle(wrap.parentElement).paddingBottom) || 0;
    const room = Math.floor(screen.clientHeight - top - moreH - pad - bottomPad);
    if (body.scrollHeight <= room + moreH || room < 72) { open(); return; }
    body.style.maxHeight = `${room}px`;
  });
  return wrap;
}
