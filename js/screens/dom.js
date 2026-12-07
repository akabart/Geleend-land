// Kleine DOM-helpers voor schermen.
export function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export function heading(eyebrow, title) {
  const h = el('div', 'screen-head');
  h.append(el('p', 'screen-head__eyebrow', eyebrow), el('h1', 'screen__title', title));
  return h;
}

export function notice(text, kind = 'info') {
  const n = el('div', `notice notice--${kind}`);
  n.append(el('span', 'icon icon--warning'), el('p', '', text));
  n.firstChild.setAttribute('aria-hidden', 'true');
  return n;
}

export function secondaryButton(label, onClick) {
  const b = el('button', 'btn-secondary');
  b.type = 'button';
  const c = el('span', 'btn-secondary__circle');
  c.setAttribute('aria-hidden', 'true');
  c.append(el('span', 'icon icon--arrow'));
  b.append(el('span', 'btn-secondary__label', label), c);
  b.addEventListener('click', onClick);
  return b;
}
