import { h, icon } from './dom.js';

// Audiobalk. Met `src`: speelt het echte bestand af (voice-over). Zonder `src`: nep-voortgang
// over `duration` seconden, zodat schermen zonder opname er hetzelfde uitzien.
// Stopt vanzelf bij een schermwissel (screen:change), zodat er nooit twee verhalen door elkaar lopen.
export function audioBar({ label, duration = 30, src = null }) {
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
  const meta = h('p', 'audio-bar__label');
  const text = h('span', 'audio-bar__text', label);
  const time = h('span', 'audio-bar__time');
  time.setAttribute('aria-hidden', 'true');
  meta.append(text, time);
  body.append(track, meta);
  root.append(btn, body);

  let total = duration;
  const paint = (pct, sec) => {
    fill.style.width = pct + '%';
    track.setAttribute('aria-valuenow', String(Math.round(pct)));
    time.textContent = `${clock(sec)} / ${clock(total)}`;
  };
  const setPlaying = (on) => {
    btn.setAttribute('aria-pressed', String(on));
    ic.className = `icon icon--${on ? 'pause' : 'play'}`;
  };

  if (src) {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.src = src;
    const update = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) total = audio.duration;
      paint(total ? Math.min(100, (audio.currentTime / total) * 100) : 0, audio.currentTime);
    };
    audio.addEventListener('loadedmetadata', update);
    audio.addEventListener('timeupdate', update);
    audio.addEventListener('play', () => setPlaying(true));
    audio.addEventListener('pause', () => setPlaying(false));
    audio.addEventListener('ended', () => { setPlaying(false); update(); });
    btn.addEventListener('click', () => {
      if (!audio.paused) { audio.pause(); return; }
      if (audio.ended) audio.currentTime = 0;
      audio.play().catch(() => setPlaying(false));
    });
    window.addEventListener('screen:change', () => { audio.pause(); audio.removeAttribute('src'); audio.load(); }, { once: true });
    paint(0, 0);
    return root;
  }

  let pct = 0, timer = null;
  const stop = () => { clearInterval(timer); timer = null; setPlaying(false); };
  btn.addEventListener('click', () => {
    if (timer) { stop(); return; }
    if (pct >= 100) pct = 0;
    setPlaying(true);
    timer = setInterval(() => {
      pct = Math.min(100, pct + 100 / (duration * 10));
      paint(pct, (pct / 100) * duration);
      if (pct >= 100) stop();
    }, 100);
  });
  window.addEventListener('screen:change', stop, { once: true });
  paint(0, 0);
  return root;
}

function clock(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
