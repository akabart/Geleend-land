import { h, icon } from './dom.js';

// Audiobalk + één gedeelde speler voor de hele app.
//
// Waarom één speler: Safari op iPhone laat geluid pas afspelen na een tik. Is een <audio>-element
// één keer binnen een tik gestart ("ontgrendeld"), dan mag DATZELFDE element daarna ook zonder tik
// spelen, ook met een ander bestand. Daarom hergebruiken alle balken dit ene element en ontgrendelt
// de eerste tik in de app het (zie unlockAudio / installUnlock).
//
// Met `src` speelt de balk het echte bestand af; zonder `src` loopt een nep-voortgang over `duration`.
// Een schermwissel (screen:change) stopt het geluid, zodat er nooit twee verhalen door elkaar lopen.

const AUTOPLAY_KEY = 'gl.audio.v1';
// 0,1 s stilte, ingebakken: geen netwerk of service worker nodig om te ontgrendelen.
const SILENT = 'data:audio/mpeg;base64,//NwwAAAAAAAAAAAAEluZm8AAAAPAAAABgAAAfAAeHh4eHh4eHh4eHh4eHh4eJSUlJSUlJSUlJSUlJSUlJSUrq6urq6urq6urq6urq6ursnJycnJycnJycnJycnJycnJ5OTk5OTk5OTk5OTk5OTk5OT/////////////////////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQCowAAAAAAAAHwMjWelwAAAAAAAAAAAAAAAAD/8yDEAAAAA0gAAAAATEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//MixCcAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/8yDETwAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//MgxHYAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zIMSdAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/8yLExAAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==';
let player = null;
let unlocked = false;

const storage = () => { try { return globalThis.localStorage || null; } catch { return null; } };

/** Automatisch afspelen aan? Standaard aan; de keuze op het startscherm wordt onthouden. */
export function getAutoplay() {
  try { return JSON.parse(storage()?.getItem(AUTOPLAY_KEY) || '{}').autoplay !== false; } catch { return true; }
}
export function setAutoplay(on) {
  try { storage()?.setItem(AUTOPLAY_KEY, JSON.stringify({ autoplay: !!on })); } catch { /* privémodus */ }
}

function getPlayer() {
  if (!player) {
    player = new Audio();
    player.preload = 'auto';
    player.setAttribute('playsinline', '');
  }
  return player;
}

/** Binnen een tik aanroepen: speelt een stil fragment af zodat latere play()-aanroepen mogen. */
export function unlockAudio() {
  if (unlocked) return;
  const a = getPlayer();
  if (a.src && !a.paused) { unlocked = true; return; }
  a.src = SILENT;
  const p = a.play();
  if (p?.then) p.then(() => { unlocked = true; }, () => {});
  else unlocked = true;
}
export const isAudioUnlocked = () => unlocked;

/** Eén keer bij de opstart: de eerste tik ergens in de app ontgrendelt het geluid (ook na herladen). */
export function installUnlock(target = document) {
  const once = () => {
    unlockAudio();
    if (unlocked) for (const e of ['pointerdown', 'touchend', 'click', 'keydown']) target.removeEventListener(e, once, true);
  };
  for (const e of ['pointerdown', 'touchend', 'click', 'keydown']) target.addEventListener(e, once, true);
}

export function audioBar({ label, duration = 30, src = null, autoplay = false }) {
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
    const audio = getPlayer();
    const url = new URL(src, document.baseURI).href;
    const mine = () => audio.src === url;
    const ac = new AbortController();
    const on = (type, fn) => audio.addEventListener(type, (e) => { if (mine()) fn(e); }, { signal: ac.signal });
    const update = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) total = audio.duration;
      paint(total ? Math.min(100, (audio.currentTime / total) * 100) : 0, audio.currentTime);
    };
    on('loadedmetadata', update);
    on('timeupdate', update);
    on('play', () => setPlaying(true));
    on('pause', () => setPlaying(false));
    on('ended', () => { setPlaying(false); update(); });

    const load = () => { if (!mine()) { audio.pause(); audio.src = url; audio.currentTime = 0; } };
    const play = () => {
      load();
      if (audio.ended) audio.currentTime = 0;
      const p = audio.play();
      if (p?.then) p.then(() => { unlocked = true; }, () => setPlaying(false));
      return p;
    };
    btn.addEventListener('click', () => { if (mine() && !audio.paused) audio.pause(); else play(); });
    window.addEventListener('screen:change', () => { if (mine()) audio.pause(); ac.abort(); }, { once: true });

    paint(0, 0);
    // Automatisch afspelen: alleen als het mag (keuze startscherm) en zodra de balk in beeld staat.
    if (autoplay && getAutoplay()) queueMicrotask(play);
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
