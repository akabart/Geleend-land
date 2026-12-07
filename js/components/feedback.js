import { h, icon } from './dom.js';

// kind: correct = groene signaalbalk (zwarte tekst, check + titel); wrong = grijs blok met kruis; hint = grijs blok.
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
