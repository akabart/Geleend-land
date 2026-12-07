import { h, icon } from './dom.js';

const STATES = ['default', 'selected', 'correct', 'wrong'];

// state: default | selected | correct | wrong. Goed/fout: icoon + zichtbare tekst.
// markText: {correct:'Goed', wrong:'Fout'} (tekst komt van de aanroeper; standaard Goed/Fout).
export function option({ label, letter, state = 'default', multi = false, markText } = {}) {
  const el = h('button', 'option');
  el.type = 'button';
  el.dataset.multi = multi ? '1' : '';
  if (markText) el._markText = markText;
  if (letter) el.append(h('span', 'option__letter', letter));
  el.append(h('span', 'option__label', label));
  const mark = h('span', 'option__mark');
  el.append(mark);
  setState(el, state);
  return el;
}

export function setState(el, state) {
  if (!STATES.includes(state)) state = 'default';
  el.dataset.state = state;
  const on = state !== 'default';
  el.setAttribute('aria-pressed', String(on));
  const mark = el.querySelector('.option__mark');
  mark.replaceChildren();
  if (state === 'correct' || state === 'wrong') {
    const t = (el._markText || {})[state] || (state === 'correct' ? 'Goed' : 'Fout');
    mark.append(icon(state === 'correct' ? 'check' : 'close'), h('span', 'option__mark-text', t));
  } else if (state === 'selected' && el.dataset.multi) {
    mark.append(icon('check'));
  }
}
