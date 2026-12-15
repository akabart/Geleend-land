import { t } from '../strings.js';
import { photoSlot } from '../components/photo.js';
import { audioBar } from '../components/audio.js';
import { el, backLink } from './dom.js';
import { goTo, currentPunt } from './flow.js';

// Inhoud van een bewijsstuk (ook gebruikt door het antwoordscherm voor de onthulling).
export function stukBody(stuk, { withTitle = true } = {}) {
  const wrap = el('div', 'evidence');
  const head = el('div', 'evidence__head');
  if (withTitle) {
    head.append(el('span', 'tag', [/^[A-Z]$/.test(stuk.id) ? stuk.id : null, stuk.kort].filter(Boolean).join(' · ')));
    head.append(el('h1', 'screen__title', stuk.titel));
  } else {
    head.append(el('h2', 'subhead', stuk.titel));
  }
  wrap.append(head);
  const img = stuk.afbeelding;
  const blokBeeld = (stuk.inhoud || []).some((b) => b.afbeelding);
  if (img || !blokBeeld) wrap.append(photoSlot({ caption: null, image: img?.src || null, alt: img?.alt || stuk.titel, ratio: img ? null : '3/2', snede: false }));
  if (stuk.audio?.bestand) wrap.append(audioBar({ label: stuk.audio.label, duration: stuk.audio.duur || 30, src: stuk.audio.bestand }));
  const cap = [stuk.bijschrift, stuk.bron].filter(Boolean).join(' ');
  if (cap) wrap.append(el('p', 'small', cap));
  for (const b of stuk.inhoud || []) {
    const blok = el('div', 'evidence-block');
    if (b.kop) blok.append(el('p', 'evidence-block__kop', b.kop));
    if (b.afbeelding) blok.append(photoSlot({ caption: b.bijschrift, image: b.afbeelding.src, alt: b.afbeelding.alt, ratio: null, snede: false }));
    if (b.tekst) blok.append(el('p', '', b.tekst));
    if (b.citaat) blok.append(el('p', 'intro', `“${b.citaat}”`));
    if (b.lijst?.length) {
      const ul = el('ul', 'evidence-block__list');
      for (const li of b.lijst) ul.append(el('li', '', li));
      blok.append(ul);
    }
    if (b.noot) blok.append(el('p', 'small', b.noot));
    wrap.append(blok);
  }
  return wrap;
}

// params: { punt, stuk, terug? }  terug: 'dossier' | 'task' | (leeg = enig stuk vóór de opdracht)
export function render(ctx) {
  const { engine, app, go, params } = ctx;
  const punt = currentPunt(ctx);
  const stuk = (punt?.bewijsstukken || []).find((b) => b.id === params.stuk);
  const root = el('div', 'screen-body');
  if (!stuk) { root.append(el('p', '', t('melding.geenInhoud'))); return root; }

  let back, label;
  if (params.terug === 'dossier') {
    back = () => go('dossier', { punt: punt.id, vanaf: params.vanaf });
    label = t('knop.terugNaarDossier');
  } else if (params.terug === 'task') {
    back = () => goTo(ctx, engine.current());
    label = t('knop.terugNaarOpdracht');
  } else {
    back = () => goTo(ctx, engine.next());
    label = t('knop.naarOpdracht');
  }
  if (params.terug) root.append(backLink(params.terug === 'dossier' ? t('dossier.terug') : t('knop.terugNaarOpdracht'), back));
  root.append(stukBody(stuk));
  app.setAction(label, back);
  return root;
}
