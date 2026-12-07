// Bouwsteen "keuze": één goed antwoord uit A–D (zie docs/contracten.md, fase 2).
// Puur: geen DOM in check(), geen score-logica.

// step = { type: 'keuze', opties: [{ id, tekst, fout? }], juist: 'D' | ['C','D'] }
// answer = optie-id (string) of null
export function check(step, answer) {
  const accepted = [].concat(step.juist);
  const compleet = typeof answer === 'string' && answer !== '';
  const correct = compleet && accepted.includes(answer);
  const optie = compleet ? (step.opties || []).find((o) => o.id === answer) : null;
  return {
    correct,
    details: { compleet, gekozen: compleet ? answer : null, uitleg: !correct && optie?.fout ? optie.fout : null },
  };
}

// render({ step, state, onChange }) → HTMLElement
//   state = engine.step() (antwoord, klaar, opgelost, onthuld, oplossing) + optioneel `tried`:
//   ids die al fout bleken (blijven als "Fout" staan en zijn niet meer te kiezen).
//   onChange(answer) bij elke keuze. Goed/fout altijd icoon + tekst (option.markText).
import { t } from '../strings.js';
import { option, setState } from '../components/option.js';

export function render({ step, state = {}, onChange }) {
  const root = document.createElement('div');
  root.className = 'options';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', step.vraag);
  const klaar = !!state.klaar;
  const juist = [].concat(state.oplossing ?? []);
  const tried = state.tried || [];
  const markText = { correct: t('task.markGoed'), wrong: t('task.markFout') };
  let selected = typeof state.antwoord === 'string' ? state.antwoord : null;
  const els = new Map();

  const paint = () => {
    for (const [id, el] of els) {
      let s = 'default';
      if (klaar) s = juist.includes(id) ? 'correct' : (id === state.antwoord ? 'wrong' : 'default');
      else if (tried.includes(id)) s = 'wrong';
      else if (id === selected) s = 'selected';
      setState(el, s);
      el.disabled = klaar || tried.includes(id);
    }
  };
  for (const o of step.opties || []) {
    const el = option({ label: o.tekst, letter: o.id, markText });
    el.addEventListener('click', () => {
      if (klaar || tried.includes(o.id)) return;
      selected = o.id;
      paint();
      onChange?.(o.id);
    });
    els.set(o.id, el);
    root.append(el);
  }
  paint();
  return root;
}
