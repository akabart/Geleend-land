// Voortgang bewaren (fase 3). Geen DOM: opslag en klok worden meegegeven (tests).
// Zie docs/contracten.md, "Fase 3 · Voortgang".
import { endScreen } from './screens/flow.js';

export const PROGRESS_KEY = 'gl.progress.v1';
export const PROGRESS_VERSION = 1;

// Schermen die je zonder extra gegevens kunt terugzetten.
const DIRECT = new Set(['start', 'group', 'howto', 'walk', 'arrived', 'museum', 'finish', 'statement']);
// Schermen van de puntmotor: de motor weet zelf waar je was (begin van de huidige stap).
const ENGINE = new Set(['story', 'dossier', 'evidence', 'task', 'answer', 'now']);
// Vóór deze schermen is de locatie nog niet gestart: na herstel geen "Ga verder"-tik nodig.
export const INTRO_SCREENS = new Set(['start', 'group', 'howto']);

/** Korte, stabiele hash (FNV-1a, 32 bit) van een tekst; voor de inhoudsversie van punten.json. */
export function hashString(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/**
 * Inhoudsversie: `versie` uit punten.json + hash van de STRUCTUUR (punt-ids, stap-ids en -types).
 * Een tekstcorrectie wist zo geen lopende test; een andere opbouw van de punten wel.
 */
export function contentVersion(text) {
  let versie = null, structuur = String(text);
  try {
    const d = JSON.parse(text);
    versie = d?.versie ?? null;
    structuur = JSON.stringify((d?.punten || []).map((p) => [p.id,
      (p.opdracht?.stappen || []).map((s) => [s.id, s.type])]));
  } catch { /* hele tekst hashen */ }
  return `${versie}:${hashString(structuur)}`;
}

function defaultStorage() {
  try { return globalThis.localStorage || null; } catch { return null; }
}

/**
 * @param {object} o
 * @param {string} o.route           naam van de route (?route=…)
 * @param {string} o.content         contentVersion(…) van punten.json
 * @param {Storage} [o.storage]      standaard localStorage
 * @param {number} [o.delay]         debounce in ms (standaard 400)
 * @param {function} [o.now]         klok in ms
 */
export function createProgress({ route, content, storage = defaultStorage(), delay = 400, now = Date.now } = {}) {
  let timer = null;
  let pending = null;

  function write(snapshot) {
    try {
      storage?.setItem(PROGRESS_KEY, JSON.stringify({
        ...snapshot, v: PROGRESS_VERSION, route, content, savedAt: new Date(now()).toISOString(),
      }));
      return true;
    } catch { return false; }   // quota/privémodus: nooit crashen
  }

  function remove() {
    try { storage?.removeItem(PROGRESS_KEY); } catch { /* negeren */ }
  }

  return {
    /**
     * Lees de bewaarde voortgang.
     * → { status: 'ok', data } | { status: 'geen'|'kapot'|'versie'|'route'|'inhoud' }
     * Bij alles behalve 'ok' en 'geen' wordt de oude opslag gewist (netjes opnieuw beginnen).
     */
    load() {
      let raw = null;
      try { raw = storage?.getItem(PROGRESS_KEY) ?? null; } catch { raw = null; }
      if (raw == null) return { status: 'geen' };
      let data;
      try { data = JSON.parse(raw); } catch { data = null; }
      let status = 'ok';
      if (!data || typeof data !== 'object' || Array.isArray(data)) status = 'kapot';
      else if (data.v !== PROGRESS_VERSION) status = 'versie';
      else if (data.route !== route) status = 'route';
      else if (data.content !== content) status = 'inhoud';
      else if (!data.engine || typeof data.engine !== 'object' || !Number.isInteger(data.target) || data.target < 0) status = 'kapot';
      if (status !== 'ok') { remove(); return { status }; }
      return { status, data };
    },

    /** Bewaar (debounced). `snapshot` = { engine, target, screen:{name,params}, group, score }. */
    save(snapshot) {
      pending = snapshot;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => { timer = null; const s = pending; pending = null; if (s) write(s); }, delay);
    },

    /** Meteen schrijven wat nog wacht (bij pagehide/verbergen). */
    flush() {
      if (timer) { clearTimeout(timer); timer = null; }
      const s = pending; pending = null;
      return s ? write(s) : false;
    },

    /** Alles wissen (testleider-menu). */
    reset() {
      if (timer) { clearTimeout(timer); timer = null; }
      pending = null;
      remove();
    },
  };
}

/**
 * Het veilige scherm om na herladen naar terug te gaan.
 * @param {{name:string}} saved  bewaard scherm
 * @param {object} engine        puntmotor met herstelde toestand
 * @returns {{name:string, params:object}}
 */
export function restoreScreen(saved, engine) {
  const name = saved?.name;
  if (DIRECT.has(name)) return { name, params: {} };
  if (ENGINE.has(name) && engine) {
    const s = engine.current();
    // 'walk' met `klaar` = punt is al af; het doelpunt is dan al opgehoogd: gewoon lopen.
    if (s && s.name !== 'walk') return endScreen(s);
  }
  return { name: 'walk', params: {} };   // denied, resume, onbekend
}
