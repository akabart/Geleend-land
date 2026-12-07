import { h, icon } from './dom.js';

// Alleen een balk; geen echte audio. Play/pauze laat een nep-voortgang lopen.
export function audioBar({ label, duration = 30 }) {
  const root = h('div', 'audio-bar');
  const btn = h('button', 'audio-bar__btn');
  btn.type = 'button';
  btn.setAttribute('aria-pressed', 'false');
  btn.setAttribute('aria-label', label);
  const ic = icon('play');
  btn.append(ic);
  const body = h('div', 'audio-bar__body');
  const track = h('div', 'audio-bar__track');
  track.setAttribute('role', 'progressbar');
  track.setAttribute('aria-label', label);
  track.setAttribute('aria-valuemin', '0');
  track.setAttribute('aria-valuemax', '100');
  track.setAttribute('aria-valuenow', '0');
  const fill = h('div', 'audio-bar__fill');
  track.append(fill);
  const text = h('p', 'audio-bar__label', label);
  body.append(track, text);
  root.append(btn, body);

  let pct = 0, timer = null;
  const paint = () => {
    fill.style.width = pct + '%';
    track.setAttribute('aria-valuenow', String(Math.round(pct)));
  };
  const stop = () => {
    clearInterval(timer); timer = null;
    btn.setAttribute('aria-pressed', 'false');
    ic.className = 'icon icon--play';
  };
  btn.addEventListener('click', () => {
    if (timer) { stop(); return; }
    if (pct >= 100) pct = 0;
    btn.setAttribute('aria-pressed', 'true');
    ic.className = 'icon icon--pause';
    timer = setInterval(() => {
      pct = Math.min(100, pct + 100 / (duration * 10));
      paint();
      if (pct >= 100) stop();
    }, 100);
  });
  paint();
  return root;
}
