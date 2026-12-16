// Puntmotor + scoreregels (fase 2). Geen DOM: alles wat van buiten komt wordt meegegeven.
// Zie docs/contracten.md, "Fase 2 · Inhoud en puntmotor".

export const SCORE = Object.freeze({ goed: 10, fout: 2, hints: Object.freeze([2, 3]), maxFouten: 3 });
export const STATE_VERSION = 1;

// Vaste puntopbouw. Een fase zonder inhoud wordt overgeslagen.
const FASES = ['story', 'bewijs', 'task', 'answer', 'now', 'done'];
const TYPES = ['keuze', 'kiesN', 'koppelen', 'aantikken', 'fototegels', 'slepen'];

const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const key = (id) => String(id);

function defaultEmit(type, detail) {
  const w = globalThis.window;
  if (w?.dispatchEvent && typeof globalThis.CustomEvent === 'function') {
    w.dispatchEvent(new CustomEvent(type, { detail }));
  }
}

export function emptyState() {
  return { v: STATE_VERSION, actief: null, punten: {}, dossier: [] };
}

function has(punt, fase) {
  switch (fase) {
    case 'story': return !!punt.verhaal;
    case 'bewijs': return (punt.bewijsstukken || []).length > 0;
    case 'task':
    case 'answer': return (punt.opdracht?.stappen || []).length > 0;
    case 'now': return !!punt.naarNu;
    default: return true;
  }
}

function firstFaseFrom(punt, i) {
  for (let j = i; j < FASES.length; j++) if (has(punt, FASES[j])) return FASES[j];
  return 'done';
}

/**
 * @param {object}   o
 * @param {Array|{punten:Array}} o.punten  inhoud uit data/punten.json
 * @param {object}   o.checks   { keuze: check, koppelen: check, … } uit js/tasks/<type>.js
 * @param {function} [o.emit]   (type, detail) → standaard CustomEvent op window
 * @param {function} [o.now]    klok in ms (tests)
 * @param {object}   [o.state]  eerder opgeslagen toestand (fase 3)
 */
export function createEngine({ punten, checks = {}, emit = defaultEmit, now = Date.now, state } = {}) {
  const list = Array.isArray(punten) ? punten : punten?.punten || [];
  const byId = new Map(list.map((p) => [key(p.id), p]));
  let s = state && state.v === STATE_VERSION ? clone(state) : emptyState();

  const data = (id = s.actief) => byId.get(key(id)) || null;
  const prog = (id = s.actief) => s.punten[key(id)] || null;
  const stepsOf = (punt) => punt?.opdracht?.stappen || [];

  function ensureProg(punt) {
    const k = key(punt.id);
    if (!s.punten[k]) {
      s.punten[k] = {
        fase: firstFaseFrom(punt, 0),
        stap: 0,
        stappen: stepsOf(punt).map(() => ({ fouten: 0, hints: 0, opgelost: false, onthuld: false, antwoord: null, details: null })),
        gelezen: [],
        score: null,
        start: null,
        naarNu: null,
      };
    }
    return s.punten[k];
  }

  function addDossier(puntId, id) {
    if (!s.dossier.some((d) => key(d.punt) === key(puntId) && d.id === id)) s.dossier.push({ punt: puntId, id });
  }

  function screen() {
    const punt = data();
    const p = prog();
    if (!punt || !p) return null;
    const params = { punt: punt.id };
    switch (p.fase) {
      case 'bewijs': {
        const stukken = punt.bewijsstukken;
        return stukken.length > 1
          ? { name: 'dossier', params }
          : { name: 'evidence', params: { ...params, stuk: stukken[0].id } };
      }
      case 'task': return { name: 'task', params: { ...params, stap: p.stap } };
      case 'done': return { name: 'walk', params: { klaar: punt.id } };
      default: return { name: p.fase, params };
    }
  }

  const isScored = (punt, i) => i === stepsOf(punt).length - 1;
  const stepDone = (st) => st.opgelost || st.onthuld;

  function hintCost(scored, n) { return scored ? SCORE.hints[n] ?? SCORE.hints.at(-1) : 0; }

  function computeScore(punt, p) {
    const i = stepsOf(punt).length - 1;
    const st = p.stappen[i];
    let hintKosten = 0;
    for (let h = 0; h < st.hints; h++) hintKosten += hintCost(true, h);
    const raw = (st.opgelost ? SCORE.goed : 0) - SCORE.fout * st.fouten - hintKosten;
    return Math.max(0, Math.min(SCORE.goed, raw));
  }

  function finishTask(punt, p) {
    p.score = computeScore(punt, p);
    emit('task:done', {
      punt: punt.id,
      score: p.score,
      fouten: p.stappen.reduce((a, st) => a + st.fouten, 0),
      hints: p.stappen.reduce((a, st) => a + st.hints, 0),
      foutenPerStap: p.stappen.map((st) => st.fouten),
      hintsPerStap: p.stappen.map((st) => st.hints),
      onthuld: p.stappen.map((st) => st.onthuld),
      ms: p.start == null ? null : now() - p.start,
    });
  }

  function requireTask() {
    const punt = data();
    const p = prog();
    if (!punt || !p || p.fase !== 'task') throw new Error('Geen opdracht actief.');
    return { punt, p, step: stepsOf(punt)[p.stap], st: p.stappen[p.stap] };
  }

  function openEvidence(stukId) {
    const punt = data();
    const p = prog();
    if (!punt || !p || !(punt.bewijsstukken || []).some((b) => b.id === stukId)) return null;
    if (!p.gelezen.includes(stukId)) p.gelezen.push(stukId);
    addDossier(punt.id, stukId);
    emit('evidence:open', { punt: punt.id, stuk: stukId });
    return { name: 'evidence', params: { punt: punt.id, stuk: stukId } };
  }

  return {
    /** Serialiseerbare kopie van de toestand. */
    state: () => clone(s),
    reset() { s = emptyState(); },
    has: (id) => byId.has(key(id)),
    punt: (id) => data(id),
    progress: (id) => clone(prog(id)),
    dossier: () => clone(s.dossier),

    /** Start of hervat een punt; geeft het scherm terug, of null als er geen inhoud is. */
    enter(id) {
      const punt = data(id);
      if (!punt) return null;
      s.actief = punt.id;
      const p = ensureProg(punt);
      if (p.fase === 'task' && p.start == null) p.start = now();
      emit('point:enter', { punt: punt.id });
      if (p.fase === 'bewijs' && punt.bewijsstukken.length === 1) return openEvidence(punt.bewijsstukken[0].id);
      return screen();
    },

    /** Het scherm waar de actieve punt nu staat (ook na herladen). */
    current: screen,

    /** Eén fase verder. In 'task' alleen als de huidige stap klaar is (anders: zelfde scherm). */
    next() {
      const punt = data();
      const p = prog();
      if (!punt || !p) return null;
      const i = FASES.indexOf(p.fase);
      if (p.fase === 'task') {
        if (!stepDone(p.stappen[p.stap])) return screen();
        if (p.stap + 1 < p.stappen.length) { p.stap += 1; return screen(); }
      }
      if (p.fase === 'answer' && punt.opdracht?.antwoord?.onthulling) {
        addDossier(punt.id, punt.opdracht.antwoord.onthulling.id || 'onthulling');
      }
      if (p.fase === 'done') return screen();
      p.fase = firstFaseFrom(punt, i + 1);
      if (p.fase === 'task' && p.start == null) p.start = now();
      if (p.fase === 'bewijs' && punt.bewijsstukken.length === 1) return openEvidence(punt.bewijsstukken[0].id);
      return screen();
    },

    /** Bewijsstuk openen (ook terug vanuit de opdracht). Telt "gelezen" en vult het dossier. */
    openEvidence,

    /** Alles wat het task-scherm nodig heeft. */
    step() {
      const punt = data();
      const p = prog();
      if (!punt || !p || p.fase !== 'task') return null;
      const step = stepsOf(punt)[p.stap];
      const st = p.stappen[p.stap];
      const scored = isScored(punt, p.stap);
      return {
        index: p.stap,
        total: p.stappen.length,
        scored,
        data: step,
        ...clone(st),
        klaar: stepDone(st),
        shownHints: (step.hints || []).slice(0, st.hints),
        nextHintCost: st.hints < Math.min((step.hints || []).length, SCORE.hints.length) && !stepDone(st)
          ? hintCost(scored, st.hints) : null,
        oplossing: stepDone(st) ? clone(step.juist) : null,
      };
    },

    /** Antwoord controleren via de check() van de bouwsteen. */
    answer(answer) {
      const { punt, p, step, st } = requireTask();
      if (stepDone(st)) return { status: 'klaar', correct: st.opgelost, delta: 0, fouten: st.fouten };
      const check = checks[step.type];
      if (typeof check !== 'function') throw new Error(`Geen check() voor bouwsteen "${step.type}".`);
      const res = check(step, answer) || {};
      const details = res.details || {};
      st.antwoord = clone(answer) ?? null;
      st.details = clone(details);
      if (details.compleet === false) return { status: 'onvolledig', correct: false, details, delta: 0, fouten: st.fouten };

      const scored = isScored(punt, p.stap);
      let status, delta;
      if (res.correct) {
        st.opgelost = true; status = 'goed'; delta = scored ? SCORE.goed : 0;
      } else {
        st.fouten += 1; status = 'fout'; delta = scored ? -SCORE.fout : 0;
        if (st.fouten >= SCORE.maxFouten) { st.onthuld = true; status = 'onthuld'; }
      }
      emit('task:answer', {
        punt: punt.id, stap: p.stap, type: step.type, correct: !!res.correct,
        poging: st.fouten + (res.correct ? 1 : 0), fouten: st.fouten, delta,
        goed: details.goed ?? null, totaal: details.totaal ?? null,
      });
      if (status === 'onthuld') emit('task:reveal', { punt: punt.id, stap: p.stap, fouten: st.fouten });
      if (scored && stepDone(st)) finishTask(punt, p);
      return {
        status, correct: !!res.correct, details, delta, fouten: st.fouten, scored,
        feedback: (res.correct ? step.feedback?.goed : step.feedback?.fout) ?? null,
        oplossing: stepDone(st) ? clone(step.juist) : null,
      };
    },

    /** Volgende hint; null als er geen meer is of de stap klaar is. */
    hint() {
      const { punt, p, step, st } = requireTask();
      const hints = step.hints || [];
      if (stepDone(st) || st.hints >= Math.min(hints.length, SCORE.hints.length)) return null;
      const scored = isScored(punt, p.stap);
      const kosten = hintCost(scored, st.hints);
      st.hints += 1;
      emit('task:hint', { punt: punt.id, stap: p.stap, nummer: st.hints, kosten });
      return { nummer: st.hints, tekst: hints[st.hints - 1], kosten };
    },

    /** Antwoord op "Naar nu" (alleen lokaal, telt niet mee). */
    setNow(value) {
      const p = prog();
      if (!p) return;
      p.naarNu = clone(value) ?? null;
      // Stelling (eind): { tekst, plaats }; telt als ingevuld als de tekst niet leeg is.
      const v = value && typeof value === 'object' && !Array.isArray(value) && 'tekst' in value ? value.tekst : value;
      const ingevuld = typeof v === 'string' ? v.trim().length > 0 : v != null;
      emit('now:answer', { punt: s.actief, ingevuld });
    },

    taskScore: (id = s.actief) => prog(id)?.score ?? null,
    score: () => Object.values(s.punten).reduce((a, p) => a + (p.score || 0), 0),
    maxScore: () => list.filter((p) => stepsOf(p).length > 0).length * SCORE.goed,
  };
}

/** Lichte schemacontrole voor de inhoudsbouwer; geeft een lijst foutmeldingen terug. */
export function validatePunt(punt) {
  const err = [];
  const where = `punt ${punt?.id}`;
  if (punt?.id == null) err.push('punt zonder id');
  if (!punt?.status) err.push(`${where}: status ontbreekt`);
  const ids = new Set();
  for (const b of punt?.bewijsstukken || []) {
    if (!b.id || !b.titel) err.push(`${where}: bewijsstuk zonder id/titel`);
    if (ids.has(b.id)) err.push(`${where}: bewijsstuk-id ${b.id} dubbel`);
    ids.add(b.id);
    if (!('afbeelding' in b)) err.push(`${where}: bewijsstuk ${b.id} mist "afbeelding" (mag null)`);
  }
  for (const [i, st] of (punt?.opdracht?.stappen || []).entries()) {
    const w = `${where} stap ${i + 1}`;
    if (!TYPES.includes(st.type)) err.push(`${w}: onbekend type "${st.type}"`);
    if (st.juist === undefined) err.push(`${w}: juist ontbreekt`);
    if (!st.vraag) err.push(`${w}: vraag ontbreekt`);
    const opties = st.opties || st.tegels || st.zones;
    if (opties && st.type !== 'slepen') {
      const oids = new Set(opties.map((o) => o.id));
      for (const j of [].concat(st.juist ?? [])) if (!oids.has(j)) err.push(`${w}: juist "${j}" bestaat niet`);
    }
    if (st.type === 'slepen') {
      const zones = new Set((st.zones || []).map((z) => z.id));
      const labels = new Set((st.labels || []).map((l) => l.id));
      for (const z of zones) if (!labels.has(st.juist?.[z])) err.push(`${w}: geen geldig juist label voor zone ${z}`);
      for (const k of Object.keys(st.juist || {})) if (!zones.has(k)) err.push(`${w}: zone "${k}" bestaat niet`);
    }
    if (st.type === 'koppelen') {
      const labels = (st.kolommen || []).map((k) => new Set((k.labels || []).map((l) => l.id)));
      for (const item of st.items || []) {
        const want = st.juist?.[item.id];
        if (want == null) { err.push(`${w}: geen juist voor item ${item.id}`); continue; }
        const cells = Array.isArray(want) ? want : [want];
        cells.forEach((c, k) => {
          for (const id of [].concat(c)) if (!labels[k]?.has(id)) err.push(`${w}: label "${id}" bestaat niet in kolom ${k + 1}`);
        });
      }
    }
  }
  return err;
}
