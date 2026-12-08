// Bouwsteen "fototegels": kies n foto's uit een raster (zie docs/contracten.md, fase 2).
// Puur: geen DOM in check(), geen score-logica.

// step = { type: 'fototegels', tegels: [{ id, afbeelding: {src,alt}|null, bijschrift }], n: 3, juist: [ids] }
// `juist` mag meer ids hebben dan n: goed = n gekozen en alle gekozen ids staan in `juist`.
// answer = array met tegel-ids (of null)
export function check(step, answer) {
  const gekozen = [...new Set(Array.isArray(answer) ? answer : [])];
  const juist = [].concat(step.juist ?? []);
  const compleet = gekozen.length === step.n;
  const perTegel = {};
  for (const id of gekozen) perTegel[id] = juist.includes(id);
  const correct = compleet && gekozen.every((id) => juist.includes(id));
  return { correct, details: { compleet, gekozen, perTegel } };
}

// render({ step, state, onChange }) → HTMLElement
//   2-koloms raster; foto via photoSlot (afbeelding null → grijs vak met bijschrift).
//   Selectie = dikke rand + vinkje. Een (n+1)e tik laat de oudste los. Na een foute controle
//   (state.details.perTegel) staan alleen de foute tegels op "Fout"; na `klaar` alles op Goed/Fout
//   (bij onthuld alle juiste tegels), altijd met icoon + tekst.
import { t } from '../strings.js';
import { h, icon } from '../components/dom.js';
import { photoSlot } from '../components/photo.js';

export function render({ step, state = {}, onChange }) {
  const root = h('div', 'tiles');
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', step.vraag);
  const klaar = !!state.klaar;
  const juist = [].concat(state.oplossing ?? step.juist ?? []);
  const src = klaar && state.onthuld ? juist : state.antwoord;
  let selected = Array.isArray(src) ? [...src] : [];
  let perTegel = state.details?.perTegel || null;
  const els = new Map();

  const setTile = (el, s) => {
    el.dataset.state = s;
    el.setAttribute('aria-pressed', String(s !== 'default'));
    const mark = el.querySelector('.tile__mark');
    mark.replaceChildren();
    if (s === 'selected') mark.append(icon('check'));
    else if (s === 'correct' || s === 'wrong') {
      mark.append(icon(s === 'correct' ? 'check' : 'close'),
        h('span', 'tile__mark-text', t(s === 'correct' ? 'task.markGoed' : 'task.markFout')));
    }
  };
  const paint = () => {
    for (const [id, el] of els) {
      let s = 'default';
      const on = selected.includes(id);
      if (klaar) s = on ? (juist.includes(id) ? 'correct' : 'wrong') : 'default';
      else if (on) s = perTegel && perTegel[id] === false ? 'wrong' : 'selected';
      setTile(el, s);
      el.disabled = klaar;
    }
  };
  for (const tg of step.tegels || []) {
    const el = h('button', 'tile');
    el.type = 'button';
    const img = tg.afbeelding;
    el.append(
      photoSlot({ caption: tg.bijschrift, image: img?.src ?? null, alt: img?.alt || tg.bijschrift, ratio: '1 / 1', snede: false }),
      h('span', 'tile__mark'),
    );
    el.addEventListener('click', () => {
      if (klaar) return;
      perTegel = null;
      if (selected.includes(tg.id)) selected = selected.filter((x) => x !== tg.id);
      else selected = [...selected, tg.id].slice(-step.n);
      paint();
      onChange?.([...selected]);
    });
    els.set(tg.id, el);
    root.append(el);
  }
  paint();
  return root;
}
