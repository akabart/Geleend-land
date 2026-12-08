// Bouwsteen "aantikken": tik op de tekening waar iets ligt (zie docs/contracten.md, fase 2).
// Puur: geen DOM in check(), geen score-logica.

// step = { type: 'aantikken', afbeelding:{src,alt}, zones:[{id,label,x,y,w,h}], n, juist:['B'] }
// answer = array zone-ids (of null)
export function check(step, answer) {
  const gekozen = Array.isArray(answer) ? [...new Set(answer)] : [];
  const n = step.n ?? [].concat(step.juist).length;
  const compleet = gekozen.length === n;
  const juist = new Set([].concat(step.juist));
  const correct = compleet && gekozen.length === juist.size && gekozen.every((id) => juist.has(id));
  return { correct, details: { compleet, gekozen } };
}

// render({ step, state, onChange }) → HTMLElement. Tik = zone kiezen (bij n=1 vervangt een nieuwe tik de vorige).
// Gekozen: rand + letter in blauwe cirkel. Na controle: icoon + tekst (Goed/Fout), nooit alleen kleur.
import { t } from '../strings.js';
import { h, icon } from '../components/dom.js';

export function render({ step, state = {}, onChange }) {
  const root = h('div', 'aantikken');
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', step.vraag);
  const n = step.n ?? 1;
  const klaar = !!state.klaar;
  const juist = [].concat(state.oplossing ?? step.juist);
  let selected = Array.isArray(state.antwoord) ? [...state.antwoord] : [];
  // Laatste controle: fout als de gekozen set bij die controle niet klopte en nog ongewijzigd is.
  const gecheckt = state.details?.compleet ? state.details.gekozen || [] : null;
  const markText = { correct: t('task.markGoed'), wrong: t('task.markFout') };

  const stage = h('div', 'aantikken__stage');
  if (step.afbeelding) {
    const img = h('img', 'aantikken__img');
    img.src = step.afbeelding.src;
    img.alt = step.afbeelding.alt || '';
    img.draggable = false;
    stage.append(img);
  }
  const els = new Map();
  for (const z of step.zones || []) {
    const b = h('button', 'aantikken__zone');
    b.type = 'button';
    b.setAttribute('aria-label', z.label);
    Object.assign(b.style, { left: `${z.x}%`, top: `${z.y}%`, width: `${z.w}%`, height: `${z.h}%` });
    b.append(h('span', 'aantikken__letter', z.id), h('span', 'aantikken__mark'));
    b.addEventListener('click', () => {
      if (klaar) return;
      if (selected.includes(z.id)) selected = selected.filter((id) => id !== z.id);
      else selected = n === 1 ? [z.id] : [...selected, z.id].slice(-n);
      paint();
      onChange?.(selected.length ? [...selected] : null);
    });
    els.set(z.id, b);
    stage.append(b);
  }
  root.append(stage);

  const paint = () => {
    const unchanged = gecheckt && gecheckt.length === selected.length && gecheckt.every((id) => selected.includes(id));
    for (const [id, b] of els) {
      const mark = b.querySelector('.aantikken__mark');
      mark.replaceChildren();
      let s = 'default';
      if (klaar) s = juist.includes(id) ? 'correct' : (selected.includes(id) ? 'wrong' : 'default');
      else if (selected.includes(id)) s = unchanged && !juist.every((j) => selected.includes(j)) ? 'wrong' : 'selected';
      b.dataset.state = s;
      b.setAttribute('aria-pressed', String(s !== 'default'));
      b.disabled = klaar;
      if (s === 'correct' || s === 'wrong') {
        mark.append(icon(s === 'correct' ? 'check' : 'close'), h('span', 'aantikken__mark-text', markText[s]));
      }
    }
  };
  paint();
  return root;
}
