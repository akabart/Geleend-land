// App-schil: voortgang, primaire actie en schermwissel (zie docs/contracten.md).
const progressEl = document.getElementById('progress');
const barEl = document.getElementById('action-bar');
const actionEl = document.getElementById('action');
const labelEl = actionEl.querySelector('.btn-primary__label');
const screenEl = document.getElementById('screen');

let onAction = null;
actionEl.addEventListener('click', () => { if (onAction) onAction(); });

export function setProgress(n, total) {
  if (n == null) { progressEl.hidden = true; return; }
  progressEl.hidden = false;
  progressEl.innerHTML = '';
  const b = document.createElement('b');
  b.textContent = `Punt ${n}`;
  progressEl.append(b, `/${total}`);
}

export function setAction(label, onClick) {
  if (label == null) { barEl.hidden = true; onAction = null; return; }
  barEl.hidden = false;
  labelEl.textContent = label;
  onAction = onClick || null;
}

export function showScreen(el) {
  screenEl.replaceChildren(el);
  screenEl.scrollTop = 0;
}

setProgress(1, 5);
setAction('Start de route', () => {});
