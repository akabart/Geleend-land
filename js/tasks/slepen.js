// Bouwsteen "slepen": sleep woorden op plekken in een foto (bv. landschap per grondlaag).
// Antwoord en controle zoals koppelen met één kolom: zones = items, labels = de kolom.

// step = {
//   type: 'slepen',
//   afbeelding: { src, alt, breed, hoog },      // breed/hoog = natuurlijke maat (voor de uitsnede)
//   uitsnede?:  { x, y, w, h },                  // in % van de afbeelding; leeg = hele afbeelding
//   zones:  [{ id: 'laag3', label: 'Klei', x, y, w, h }],   // in % van de (uitgesneden) foto
//   labels: [{ id: 'zee', tekst: 'Zee' }],
//   juist:  { laag3: 'zee' }
// }
// answer = { laag3: 'zee', … } (null = nog niets geplaatst)
import { check as koppelCheck } from './koppelen.js';
import { t } from '../strings.js';
import { h, icon } from '../components/dom.js';

const asKoppel = (step) => ({
  items: (step.zones || []).map((z) => ({ id: z.id })),
  kolommen: [{ id: 'label', labels: step.labels || [] }],
  juist: step.juist,
});

export function check(step, answer) {
  return koppelCheck(asKoppel(step), answer || {});
}

const DRAG_PX = 8;   // kleiner dan dit = tik, geen sleep

export function render({ step, state = {}, onChange }) {
  const root = h('div', 'slepen');
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', step.vraag);
  const klaar = !!state.klaar;
  const perItem = state.details?.perItem || null;
  const labels = step.labels || [];
  const tekst = (id) => labels.find((l) => l.id === id)?.tekst || '';

  // Plaatsing: zone-id → label-id
  const src = klaar && state.onthuld ? step.juist : state.antwoord;
  const placed = {};
  for (const z of step.zones || []) {
    const v = src?.[z.id];
    placed[z.id] = Array.isArray(v) ? v[0] ?? null : v ?? null;
  }
  let selected = null;     // label-id dat gekozen is met een tik
  let checkedSnapshot = perItem ? { ...placed } : null;

  // Foto (eventueel uitgesneden)
  const stage = h('div', 'slepen__stage');
  const img = h('img', 'slepen__img');
  img.src = step.afbeelding?.src || '';
  img.alt = step.afbeelding?.alt || '';
  img.draggable = false;
  const u = step.uitsnede;
  const W = step.afbeelding?.breed, H = step.afbeelding?.hoog;
  if (u && W && H) {
    stage.style.aspectRatio = `${(u.w / 100) * W} / ${(u.h / 100) * H}`;
    Object.assign(img.style, {
      position: 'absolute', width: `${(100 / u.w) * 100}%`, height: 'auto',
      left: `${(-u.x / u.w) * 100}%`, top: `${(-u.y / u.h) * 100}%`,
    });
  }
  stage.append(img);

  const zoneEls = new Map();
  for (const z of step.zones || []) {
    const b = h('button', 'slepen__zone');
    b.type = 'button';
    b.dataset.zone = z.id;
    Object.assign(b.style, { left: `${z.x}%`, top: `${z.y}%`, width: `${z.w}%`, height: `${z.h}%` });
    b.append(h('span', 'slepen__laag', z.label), h('span', 'slepen__plek'));
    b.addEventListener('click', () => tapZone(z.id));
    zoneEls.set(z.id, b);
    stage.append(b);
  }
  root.append(stage);

  // Woorden om te slepen
  const tray = h('div', 'slepen__tray');
  const chipEls = new Map();
  for (const l of labels) {
    const c = h('button', 'slepen__chip', l.tekst);
    c.type = 'button';
    c.dataset.label = l.id;
    c.addEventListener('pointerdown', (e) => startDrag(e, l.id, c));
    chipEls.set(l.id, c);
    tray.append(c);
  }
  root.append(tray);

  function emit() {
    const filled = Object.entries(placed).filter(([, v]) => v);
    onChange?.(filled.length ? Object.fromEntries(filled.map(([k, v]) => [k, v])) : null);
  }

  function place(zoneId, labelId) {
    if (klaar) return;
    for (const k of Object.keys(placed)) if (placed[k] === labelId) placed[k] = null;
    placed[zoneId] = labelId;
    selected = null;
    paint();
    emit();
  }

  function tapZone(zoneId) {
    if (klaar) return;
    if (selected) { place(zoneId, selected); return; }
    if (placed[zoneId]) { placed[zoneId] = null; paint(); emit(); }   // terug naar de rij
  }

  function tapChip(labelId) {
    if (klaar) return;
    selected = selected === labelId ? null : labelId;
    paint();
  }

  // Slepen met de vinger (pointer events); een korte tik kiest het woord.
  function startDrag(e, labelId, chip) {
    if (klaar || e.button > 0) return;
    const x0 = e.clientX, y0 = e.clientY;
    let ghost = null, over = null;
    chip.setPointerCapture?.(e.pointerId);
    const zoneAt = (x, y) => {
      if (ghost) ghost.hidden = true;
      const hit = document.elementFromPoint(x, y)?.closest?.('.slepen__zone');
      if (ghost) ghost.hidden = false;
      return hit && stage.contains(hit) ? hit : null;
    };
    const move = (ev) => {
      if (!ghost) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < DRAG_PX) return;
        ghost = h('span', 'slepen__chip slepen__ghost', tekst(labelId));
        ghost.setAttribute('aria-hidden', 'true');
        document.body.append(ghost);
        chip.classList.add('slepen__chip--weg');
      }
      ev.preventDefault();
      ghost.style.left = `${ev.clientX}px`;
      ghost.style.top = `${ev.clientY}px`;
      const z = zoneAt(ev.clientX, ev.clientY);
      if (z !== over) { over?.classList.remove('slepen__zone--over'); over = z; over?.classList.add('slepen__zone--over'); }
    };
    const end = (ev) => {
      chip.removeEventListener('pointermove', move);
      chip.removeEventListener('pointerup', end);
      chip.removeEventListener('pointercancel', end);
      over?.classList.remove('slepen__zone--over');
      chip.classList.remove('slepen__chip--weg');
      if (!ghost) { if (ev.type === 'pointerup') tapChip(labelId); return; }
      const z = ev.type === 'pointerup' ? zoneAt(ev.clientX, ev.clientY) : null;
      ghost.remove();
      if (z) place(z.dataset.zone, labelId);
    };
    chip.addEventListener('pointermove', move);
    chip.addEventListener('pointerup', end);
    chip.addEventListener('pointercancel', end);
  }

  function paint() {
    const unchanged = checkedSnapshot && Object.keys(placed).every((k) => placed[k] === checkedSnapshot[k]);
    if (checkedSnapshot && !unchanged) checkedSnapshot = null;
    for (const [id, b] of zoneEls) {
      const plek = b.querySelector('.slepen__plek');
      plek.replaceChildren();
      const lab = placed[id];
      let s = lab ? 'filled' : 'empty';
      if (klaar) s = state.onthuld && !state.opgelost ? 'correct' : (perItem?.[id] === false ? 'wrong' : 'correct');
      else if (unchanged && perItem && lab) s = perItem[id] ? 'correct' : 'wrong';
      b.dataset.state = s;
      b.disabled = klaar;
      if (lab) {
        const chip = h('span', 'slepen__placed', tekst(lab));
        if (s === 'correct' || s === 'wrong') {
          chip.prepend(icon(s === 'correct' ? 'check' : 'close'));
          chip.append(h('span', 'visually-hidden', ` · ${t(s === 'correct' ? 'task.markGoed' : 'task.markFout')}`));
        }
        plek.append(chip);
      }
      const zone = (step.zones || []).find((z) => z.id === id);
      b.setAttribute('aria-label', `${zone.label}: ${lab ? tekst(lab) : t('slepen.leeg')}`);
    }
    const used = new Set(Object.values(placed).filter(Boolean));
    for (const [id, c] of chipEls) {
      c.hidden = used.has(id);
      c.disabled = klaar;
      c.setAttribute('aria-pressed', String(selected === id));
    }
    tray.hidden = klaar || used.size === labels.length;
    stage.classList.toggle('slepen__stage--kies', !!selected);
  }

  paint();
  return root;
}
