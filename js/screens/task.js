import { t } from '../strings.js';
import { SCORE } from '../engine.js';
import { tasks } from '../tasks/index.js';
import { feedbackBar, feedbackToast } from '../components/feedback.js';
import { timeMap } from '../components/timemap.js';
import { el, heading, notice, secondaryButton, tertiaryButton } from './dom.js';
import { goTo, currentPunt } from './flow.js';

// params: { punt, stap }. Eén scherm per stap; na controleren tekent het zichzelf opnieuw
// op basis van engine.step() (de motor is de enige bron van waarheid voor fouten/hints).
const AUTO_MS = 3500;   // zo lang blijft de groene balk staan voor hij doorgaat
const KOPPEL = new Set(['koppelen', 'slepen']);   // per stuk goed/fout, geen strafpunten-tekst per poging

export function render(ctx) {
  const { engine, app, go } = ctx;
  const root = el('div', 'screen-body');
  const punt = currentPunt(ctx);
  const first = engine.step();
  if (!punt || !first) {
    queueMicrotask(() => goTo(ctx, engine.current()));
    return root;
  }
  const mod = tasks[first.data.type];
  if (!mod || typeof mod.render !== 'function') {
    root.append(heading(t('task.eyebrow', { n: first.index + 1, totaal: first.total }), first.data.vraag), notice(t('melding.bouwsteen'), 'info'));
    app.setAction(t('arrived.verder'), () => { if (!app.nextTarget()) app.resetRoute(); go('walk'); });
    return root;
  }

  let answer = first.antwoord ?? null;
  let tried = (first.fouten > 0 && !first.klaar && typeof first.antwoord === 'string') ? [first.antwoord] : [];
  let result = null;      // laatste uitkomst van engine.answer (alleen fout/onthuld)
  let toast = null;       // groene balk na een goed antwoord; gaat na AUTO_MS vanzelf door
  let sheet = null;

  const eyebrow = (st) => {
    const tpl = punt.opdracht.eyebrow;
    return tpl ? tpl.replace('{n}', st.index + 1).replace('{totaal}', st.total) : t('task.eyebrow', { n: st.index + 1, totaal: st.total });
  };
  const cost = (st, i) => (st.scored ? SCORE.hints[i] ?? SCORE.hints.at(-1) : 0);
  const hintTitle = (st, i) => (st.scored ? t('task.hint', { n: i + 1, kosten: cost(st, i) }) : t('task.hintGratis', { n: i + 1 }));

  function feedbackFor(st) {
    if (st.klaar && st.opgelost) return toast ? null : feedbackBar({ kind: 'correct', title: t('task.goed') });
    if (st.klaar && st.onthuld) return feedbackBar({ kind: 'wrong', title: t('task.onthuld') });
    if (!result || result.status !== 'fout') return null;
    const d = result.details || {};
    const texts = [];
    let title;
    if (KOPPEL.has(st.data.type)) {
      title = t('task.koppelen.stand', { goed: d.goed, totaal: d.totaal });
      for (const item of st.data.items || []) if (d.perItem?.[item.id] === false && item.fout) texts.push(item.fout);
      if (result.feedback) texts.push(result.feedback);
      if (!st.scored) texts.push(t('task.denkstap'));
    } else {
      title = st.scored ? t('task.fout', { kosten: SCORE.fout }) : t('task.foutDenk');
      texts.push(d.uitleg || result.feedback);
    }
    return feedbackBar({ kind: 'wrong', title, text: texts.filter(Boolean).join(' ') });
  }

  function setPrimary(st) {
    if (toast) return;
    if (st.klaar) {
      const label = st.index + 1 < st.total ? t('knop.verder') : t('knop.naarAntwoord');
      app.setAction(label, () => goTo(ctx, engine.next()));
      return;
    }
    const retry = result?.status === 'fout';
    // Met een kaart erboven zie je de antwoorden eerst niet: de knop brengt je er dan heen.
    if (kaart && !retry && !hasAnswer(answer)) {
      app.setAction(t('knop.geefAntwoord'), () => {
        const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
        answersEl?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
      });
      return;
    }
    const label = !retry ? t('knop.controleer') : (KOPPEL.has(st.data.type) ? t('knop.opnieuwControleren') : t('knop.probeerOpnieuw'));
    app.setAction(label, () => check());
  }

  // Optionele tijdkaart boven de bouwsteen (punt 3). Eén keer maken, zodat hij bij opnieuw
  // tekenen (na controleren) zijn stand houdt.
  const kaart = first.data.tijdkaart ? timeMap({ src: first.data.tijdkaart }) : null;
  let answersEl = null;   // begin van de antwoorden (instructie of bouwsteen), doel van "Geef antwoord"
  const hasAnswer = (a) => a != null && (!Array.isArray(a) || a.length > 0) && (typeof a !== 'object' || Array.isArray(a) || Object.keys(a).length > 0);

  const slot = { feedback: el('div', 'task-feedback'), notice: el('div', 'task-notice') };
  slot.feedback.setAttribute('aria-live', 'polite');
  slot.notice.setAttribute('aria-live', 'polite');

  function check() {
    const st = engine.step();
    slot.notice.replaceChildren();
    if (answer == null) {
      if (result?.status === 'fout') { result = null; paint(); return; }
      slot.notice.append(notice(t(st.data.type === 'slepen' ? 'melding.nietCompleetSlepen' : KOPPEL.has(st.data.type) ? 'melding.nietCompleet' : 'melding.kiesEerst'), 'info'));
      return;
    }
    const res = engine.answer(answer);
    if (res.status === 'onvolledig') { slot.notice.append(notice(t(st.data.type === 'slepen' ? 'melding.nietCompleetSlepen' : 'melding.nietCompleet'), 'info')); return; }
    if (res.status === 'goed') { result = null; celebrate(st); paint(); return; }
    result = res;
    if (res.status === 'fout' && st.data.type === 'keuze') { tried = [...tried, answer]; answer = null; }
    paint();
    slot.feedback.scrollIntoView?.({ block: 'nearest' });
  }

  // Goed: groene balk schuift van boven in, blijft even staan en gaat dan zelf door. Tik (balk of knop) = meteen door.
  function celebrate(st) {
    const last = st.index + 1 >= st.total;
    const done = () => { if (!toast) return; clearTimeout(toast.timer); toast.el.remove(); toast = null; goTo(ctx, engine.next()); };
    const el = feedbackToast({ title: t('task.goed.titel'), text: t(last ? 'task.goed.naarAntwoord' : 'task.goed.volgende', { n: st.index + 2 }), onTap: done });
    (root.closest('.app') || document.body).append(el);
    toast = { el, timer: setTimeout(done, AUTO_MS) };
    window.addEventListener('screen:change', () => { if (toast) { clearTimeout(toast.timer); toast.el.remove(); toast = null; } }, { once: true });
    app.setAction(t(last ? 'knop.naarAntwoord' : 'knop.verder'), done);
  }

  function openHint() {
    if (engine.step().nextHintCost != null) { engine.hint(); paint(); }
    openSheet();
  }

  function closeSheet() {
    sheet?.remove(); sheet = null;
    document.removeEventListener('keydown', onKey, true);
  }
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeSheet(); } };
  window.addEventListener('screen:change', closeSheet, { once: true });

  function openSheet() {
    closeSheet();
    const st = engine.step();
    const layer = el('div', 'sheet-layer');
    const scrim = el('div', 'sheet-scrim');
    scrim.addEventListener('click', closeSheet);
    const box = el('div', 'sheet');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    st.shownHints.forEach((txt, i) => {
      const g = el('div', 'hint');
      g.append(el('p', 'subhead', hintTitle(st, i)), el('p', 'intro', txt));
      box.append(g);
    });
    if (st.nextHintCost != null) {
      const i = st.shownHints.length;
      box.append(secondaryButton(
        st.scored ? t('knop.hint2', { n: i + 1, kosten: st.nextHintCost }) : t('task.hintGratis', { n: i + 1 }),
        () => { engine.hint(); paint(); openSheet(); },
      ));
    }
    const back = tertiaryButton(t('knop.terugNaarVraag'), closeSheet);
    box.append(back);
    layer.append(scrim, box);
    (root.closest('.app') || document.body).append(layer);
    sheet = layer;
    document.addEventListener('keydown', onKey, true);
    back.focus();
  }

  function paint() {
    const st = engine.step();
    root.replaceChildren();
    root.append(heading(eyebrow(st), st.data.vraag));
    if (kaart) root.append(kaart);
    const intro = st.data.instructie ? el('p', '', st.data.instructie) : null;
    if (intro) root.append(intro);
    const body = mod.render({
      step: st.data,
      state: { ...st, tried },
      onChange: (a) => {
        answer = a;
        if (result?.status === 'fout') { result = null; slot.feedback.replaceChildren(); setPrimary(engine.step()); }
        slot.notice.replaceChildren();
        if (kaart) setPrimary(engine.step());
      },
    });
    root.append(body);
    answersEl = intro || body;
    slot.feedback.replaceChildren();
    const fb = feedbackFor(st);
    if (fb) slot.feedback.append(fb);
    root.append(slot.notice, slot.feedback);

    if (!st.klaar && (st.data.hints || []).length) {
      let label;
      if (st.nextHintCost == null) label = st.shownHints.length ? t('knop.hintBekijk') : null;
      else label = st.scored ? t('knop.hint', { kosten: st.nextHintCost }) : t('knop.hintGratis');
      if (label) root.append(tertiaryButton(label, openHint));
    }
    if ((punt.bewijsstukken || []).length) {
      root.append(tertiaryButton(t('knop.terugNaarDossier'), () => {
        if (punt.bewijsstukken.length > 1) go('dossier', { punt: punt.id, vanaf: 'task' });
        else { const s = engine.openEvidence(punt.bewijsstukken[0].id); go(s.name, { ...s.params, terug: 'task' }); }
      }));
    }
    setPrimary(st);
  }

  paint();
  return root;
}
