// Verborgen testleider-menu (fase 4.1). Openen: 3× tikken op het logo binnen 1,5 s of het logo
// 0,8 s ingedrukt houden (ook zonder ?debug).
// Testleider-gereedschap: teksten staan bewust hier (net als in debug.js), geen content.
import { routeName, isDebug, APP_VERSION } from './config.js';
import { swInfo } from './offline.js';

const TAPS = 3;
const WINDOW_MS = 1500;
const ROUTES = ['schokland', 'thuis', 'test', 'demo'];
const LONG_PRESS_MS = 800;
const PHASES = [
  ['walk', 'Lopen'], ['arrived', 'Aankomst'], ['story', 'Verhaal'], ['bewijs', 'Bewijs'],
  ['task', 'Opdracht'], ['answer', 'Antwoord'], ['now', 'Naar nu'],
];

export function initLeader({ route, geo, app, log, go, engine, config }) {
  let dialog = null;
  let opener = null;

  // ── Openen: 3× tikken op het logo ──
  let taps = [];
  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('.app-header__logo')) return;
    const now = Date.now();
    taps = taps.filter((t0) => now - t0 < WINDOW_MS);
    taps.push(now);
    if (taps.length >= TAPS) { taps = []; open(e.target.closest('.app-header__logo')); }
  });

  // ── Of: lang drukken op het logo ──
  let pressTimer = null;
  let pressAt = null;
  const cancelPress = () => { clearTimeout(pressTimer); pressTimer = null; };
  document.addEventListener('pointerdown', (e) => {
    const logo = e.target.closest?.('.app-header__logo');
    if (!logo) return;
    cancelPress();
    pressAt = { x: e.clientX, y: e.clientY };
    pressTimer = setTimeout(() => { pressTimer = null; taps = []; open(logo); }, LONG_PRESS_MS);
  });
  document.addEventListener('pointermove', (e) => {
    if (pressTimer && pressAt && Math.hypot(e.clientX - pressAt.x, e.clientY - pressAt.y) > 10) cancelPress();
  });
  for (const type of ['pointerup', 'pointercancel']) document.addEventListener(type, cancelPress);
  // Geen contextmenu/afbeeldingsmenu op het logo (Android lang drukken).
  document.addEventListener('contextmenu', (e) => { if (e.target.closest?.('.app-header__logo')) e.preventDefault(); });

  function open(from) {
    if (dialog) return;
    opener = from;
    link();
    build();
    log.event('leader:open', {});
  }

  function link() {
    if (document.getElementById('leader-css')) return;
    const l = document.createElement('link');
    l.id = 'leader-css'; l.rel = 'stylesheet';
    l.href = new URL('../css/leader.css', import.meta.url).href;
    document.head.append(l);
  }

  function close() {
    if (!dialog) return;
    const d = dialog; dialog = null;
    if (d.open) d.close();
    d.remove();
    if (opener?.focus) { try { opener.focus(); } catch { /* negeren */ } }
  }

  const act = (naam, extra = {}) => log.event('leader:action', { naam, ...extra });

  function btn(label, onClick, attrs = {}) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'leader__btn'; b.textContent = label;
    for (const [k, v] of Object.entries(attrs)) b.setAttribute(k, v);
    b.addEventListener('click', onClick);
    return b;
  }
  function h3(text) { const h = document.createElement('h3'); h.textContent = text; return h; }
  function row(...kids) { const r = document.createElement('div'); r.className = 'leader__row'; r.append(...kids); return r; }

  // Bevestiging in het menu zelf: de knop wordt een vraag met Ja/Annuleer.
  function confirmable(host, label, warning, onYes) {
    const wrap = document.createElement('div');
    const show = () => { wrap.replaceChildren(btn(label, ask)); };
    const ask = () => {
      const box = document.createElement('div');
      box.className = 'leader__confirm'; box.setAttribute('role', 'alert');
      const p = document.createElement('p'); p.textContent = warning;
      box.append(p, row(btn('Ja, doorgaan', onYes), btn('Annuleren', show)));
      wrap.replaceChildren(box);
      box.querySelector('button').focus();
    };
    show();
    host.append(wrap);
  }

  // ── Springen ──
  const pointIndex = (i) => route.punten[i];

  function setTargetTo(i) {
    app.resetRoute();
    for (let k = 0; k < i; k++) app.nextTarget();
  }

  // Probeer de stap op te lossen met het juiste antwoord (vorm verschilt per bouwsteen).
  function solveStep() {
    const st = engine.step();
    if (!st) return;
    const j = st.data?.juist;
    const tries = [j];
    if (Array.isArray(j) && j.length === 1) tries.push(j[0]);
    for (const a of tries) {
      try {
        engine.answer(a);
        if (engine.step()?.klaar) return;
      } catch { /* volgende poging */ }
    }
  }

  function driveTo(id, want) {
    engine.reset();
    let s = engine.enter(id);
    for (let n = 0; s && n < 20; n++) {
      if (s.name === want || (want === 'bewijs' && (s.name === 'dossier' || s.name === 'evidence'))) return s;
      if (s.name === 'task' && want !== 'task') {
        solveStep();
        const after = engine.step();
        if (!after?.klaar) return s;                  // niet op te lossen: blijf bij de opdracht
      }
      const next = engine.next();
      if (!next || (next.name === s.name && JSON.stringify(next.params) === JSON.stringify(s.params))) return next || s;
      s = next;
    }
    return s;
  }

  function jump(i, want) {
    act('spring', { punt: i + 1, scherm: want });
    close();
    setTargetTo(i);
    const p = pointIndex(i);
    if (want === 'walk' || want === 'arrived' || !engine.has(p.id)) { go(want === 'walk' ? 'walk' : 'arrived'); return; }
    const s = driveTo(p.id, want);
    if (s) go(s.name, s.params); else go('arrived');
  }

  function jumpTo(name, label) {
    act('spring', { scherm: label || name });
    close();
    if (name === 'start' || name === 'group' || name === 'howto') { go(name); return; }
    setTargetTo(route.punten.length - 1);
    if (name === 'museum') { go('museum'); return; }
    engine.reset();
    const END = 'eind';
    if (!engine.has(END)) { go(name === 'eind' ? 'museum' : name, { punt: END }); return; }
    if (name === 'eind') { const s = engine.enter(END); go(s.name, s.params); return; }
    engine.enter(END);
    go(name, { punt: END });
  }

  // ── Menu bouwen ──
  function build() {
    dialog = document.createElement('dialog');
    dialog.className = 'leader';
    dialog.setAttribute('aria-labelledby', 'leader-title');
    const inner = document.createElement('div');
    inner.className = 'leader__inner';

    const head = document.createElement('div');
    head.className = 'leader__head';
    const title = document.createElement('h2');
    title.id = 'leader-title'; title.className = 'leader__title'; title.textContent = 'Testleider';
    const closeBtn = btn('Sluiten', close);
    head.append(title, closeBtn);
    inner.append(head);

    // 1. Springen
    inner.append(h3('Spring naar scherm'));
    inner.append(row(
      btn('Start', () => jumpTo('start')), btn('Groep', () => jumpTo('group')), btn('Uitleg', () => jumpTo('howto')),
      btn('Museum', () => jumpTo('museum')), btn('Eindvraagstuk', () => jumpTo('eind')),
      btn('Einde', () => jumpTo('finish')), btn('Stelling', () => jumpTo('statement')),
    ));
    route.punten.forEach((p, i) => {
      const r = row();
      const lab = document.createElement('span'); lab.className = 'leader__label'; lab.textContent = `Punt ${i + 1}`;
      r.append(lab);
      for (const [key, label] of PHASES) {
        if (key === 'bewijs' && !(engine.punt(p.id)?.bewijsstukken || []).length) continue;
        r.append(btn(label, () => jump(i, key), { 'aria-label': `Punt ${i + 1}: ${label}` }));
      }
      inner.append(r);
    });

    // 2. Reset
    inner.append(h3('Sessie'));
    const resetHost = document.createElement('div');
    confirmable(resetHost, 'Reset sessie', 'Voortgang en logboek worden gewist en je gaat terug naar het startscherm.', () => {
      act('reset');
      close();
      log.reset();
      app.resetProgress();
    });
    inner.append(resetHost);

    // 3. Export
    inner.append(h3('Logboek'));
    inner.append(row(
      btn('Exporteer CSV', () => { act('export-csv'); log.exportCSV(); }),
      btn('Exporteer JSON', () => { act('export-json'); log.exportJSON(); }),
    ));

    // 4. Route
    inner.append(h3('Route'));
    const cur = routeName();
    const routeHost = document.createElement('div');
    for (const name of ROUTES) {
      if (name === cur) continue;
      const h = document.createElement('div');
      confirmable(h, `Wissel naar ${name}`, `Je wisselt naar route "${name}". De voortgang begint dan opnieuw. De keuze blijft bewaard tot je weer wisselt.`, () => {
        act('route', { naar: name });
        const q = new URLSearchParams({ route: name });
        if (isDebug()) q.set('debug', '1');
        location.search = q.toString();
      });
      routeHost.append(h);
    }
    inner.append(routeHost);

    // 5. Testmodus
    inner.append(h3('Testmodus'));
    const dbg = isDebug();
    inner.append(row(btn(dbg ? 'Testmodus uit' : 'Testmodus aan', () => {
      act('testmodus', { aan: !dbg });
      const q = new URLSearchParams(location.search);
      if (dbg) q.delete('debug'); else q.set('debug', '1');
      location.search = q.toString();
    }, { 'aria-pressed': String(dbg) })));

    // 6. Info
    inner.append(h3('Info'));
    const st = geo.state();
    const dl = document.createElement('dl');
    dl.className = 'leader__info';
    const acc = st.last?.accuracy;
    for (const [k, v] of [
      ['Route', cur], ['Versie', APP_VERSION], ['Toestemming', st.permission ?? '–'],
      ['Nauwkeurigheid', acc != null ? `${Math.round(acc)} m` : '–'], ['Testmodus', dbg ? 'aan' : 'uit'],
    ]) {
      const dt = document.createElement('dt'); dt.textContent = k;
      const dd = document.createElement('dd'); dd.textContent = v;
      dl.append(dt, dd);
    }
    inner.append(dl);
    // Offline-status (service worker): asynchroon aanvullen
    const addRow = (k, v) => {
      const dt = document.createElement('dt'); dt.textContent = k;
      const dd = document.createElement('dd'); dd.textContent = v;
      dl.append(dt, dd);
    };
    swInfo().then((i) => {
      if (!i) { addRow('Offline', 'niet beschikbaar'); return; }
      addRow('Offline-klaar', i.offlineReady ? 'ja' : 'nee');
      addRow('Bestanden in cache', `${i.cached ?? '–'} van ${i.files ?? '–'}`);
      addRow('Appversie (cache)', i.version ?? '–');
      if (i.updateWaiting) addRow('Update', 'klaar, herlaad op het startscherm');
    }).catch(() => addRow('Offline', 'onbekend'));

    dialog.append(inner);
    dialog.addEventListener('cancel', (e) => { e.preventDefault(); close(); });   // Escape
    dialog.addEventListener('close', () => { if (dialog) close(); });
    document.body.append(dialog);
    dialog.showModal();
    closeBtn.focus();
  }

  return { open: () => open(document.querySelector('.app-header__logo')), close };
}
