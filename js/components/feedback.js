import { h, icon } from './dom.js';

// kind: correct = groene signaalbalk (zwarte tekst, check + titel); wrong = rode balk met kruis (zwarte tekst); hint = grijs blok.
export function feedbackBar({ kind, title, text }) {
  const el = h('div', `feedback feedback--${kind}`);
  el.setAttribute('role', kind === 'correct' ? 'status' : 'alert');
  if (kind === 'correct' || kind === 'wrong') el.append(icon(kind === 'correct' ? 'check' : 'close'));
  const body = h('div', 'feedback__body');
  if (title) body.append(h('p', 'feedback__title', title));
  if (text) body.append(h('p', 'feedback__text', text));
  el.append(body);
  return el;
}

// Groene balk die van boven inschuift (onder de kop). onTap: tik = meteen door.
export function feedbackToast({ title, text, onTap }) {
  const el = h('button', 'feedback feedback--correct feedback-toast');
  el.type = 'button';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.append(icon('check'));
  const body = h('span', 'feedback__body');
  if (title) body.append(h('span', 'feedback__title', title));
  if (text) body.append(h('span', 'feedback__text', text));
  el.append(body);
  if (onTap) el.addEventListener('click', onTap);
  return el;
}
