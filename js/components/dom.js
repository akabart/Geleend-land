// Kleine hulp voor de componenten: element maken met klasse en tekst.
export function h(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}
export function icon(name) {
  const s = h('span', `icon icon--${name}`);
  s.setAttribute('aria-hidden', 'true');
  return s;
}
let uid = 0;
export function nextId(prefix) { return `${prefix}-${++uid}`; }
