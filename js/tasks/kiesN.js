// Bouwsteen "kiesN": kies precies n opties (zie docs/contracten.md, fase 2).
// Puur: geen DOM in check(), geen score-logica.

// step = { type: 'kiesN', opties: [{ id, tekst }], n: 2, juist: ['b','c'] }
// answer = array met optie-ids (of null)
export function check(step, answer) {
  const gekozen = [...new Set(Array.isArray(answer) ? answer : [])];
  const juist = [].concat(step.juist ?? []);
  const compleet = gekozen.length === step.n;
  const perOptie = {};
  for (const id of gekozen) perOptie[id] = juist.includes(id);
  const correct = compleet && gekozen.every((id) => juist.includes(id)) && juist.every((id) => gekozen.includes(id));
  return { correct, details: { compleet, gekozen, perOptie } };
}

// render({ step, state, onChange }) → HTMLElement
//   Een (n+1)e tik laat de oudste keuze los. Na een foute controle (state.details.perOptie)
//   staan alleen de foute keuzes als "Fout" (de goede blijven gewoon geselecteerd, zodat de
//   oplossing niet weglekt); na `klaar` staat alles op Goed/Fout (bij onthuld de juiste set).
//   Goed/fout altijd icoon + tekst (option.markText). onChange(array) bij elke wijziging.
import { t } from '../strings.js';
import { option, setState } from '../components/option.js';

export function render({ step, state = {}, onChange }) {
  const root = document.createElement('div');
  root.className = 'options';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', step.vraag);
  const klaar = !!state.klaar;
  const juist = [].concat(state.oplossing ?? step.juist ?? []);
  const markText = { correct: t('task.markGoed'), wrong: t('task.markFout') };
  const src = klaar && state.onthuld ? juist : state.antwoord;
  let selected = Array.isArray(src) ? [...src] : [];
  let perOptie = state.details?.perOptie || null;
  const els = new Map();

  const paint = () => {
    for (const [id, el] of els) {
      let s = 'default';
      const on = selected.includes(id);
      if (klaar) s = on ? (juist.includes(id) ? 'correct' : 'wrong') : 'default';
      else if (on) s = perOptie && perOptie[id] === false ? 'wrong' : 'selected';
      setState(el, s);
      el.disabled = klaar;
    }
  };
  for (const o of step.opties || []) {
    const el = option({ label: o.tekst, letter: o.id.toUpperCase(), multi: true, markText });
    el.addEventListener('click', () => {
      if (klaar) return;
      perOptie = null;
      if (selected.includes(o.id)) selected = selected.filter((x) => x !== o.id);
      else selected = [...selected, o.id].slice(-step.n);
      paint();
      onChange?.([...selected]);
    });
    els.set(o.id, el);
    root.append(el);
  }
  paint();
  return root;
}
