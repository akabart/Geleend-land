// Testlogboek: luistert naar window-events en bewaart ze in localStorage.
const KEY = 'gl.log.v1';
let cfg = {};
let session = null;
let initAt = 0;
let inited = false;

const nowIso = () => new Date().toISOString();
const newId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const newSession = () => ({ sessionId: newId(), startedAt: nowIso(), entries: [] });

function store() {
  try { return globalThis.localStorage || null; } catch { return null; }
}

function load() {
  try {
    const raw = store()?.getItem(KEY);
    if (!raw) return newSession();
    const s = JSON.parse(raw);
    if (s && typeof s.sessionId === 'string' && typeof s.startedAt === 'string' && Array.isArray(s.entries)) return s;
  } catch { /* kapot: nieuwe sessie */ }
  return newSession();
}

function save() {
  try { store()?.setItem(KEY, JSON.stringify(session)); } catch { /* quota/privémodus */ }
}

function ensure() {
  if (!session) { session = load(); save(); }
  return session;
}

function event(type, data = null) {
  try {
    ensure().entries.push({ t: nowIso(), type, data });
    save();
  } catch { /* nooit crashen */ }
}

function on(name, fn) {
  window.addEventListener(name, (e) => {
    try { fn(e.detail || {}); } catch { /* negeren */ }
  });
}

function init(config = {}) {
  cfg = config || {};
  ensure();
  initAt = Date.now();
  if (inited) return;
  inited = true;
  on('geo:permission', (d) => {
    event('permission', { state: d.state });
  });
  on('geo:arrived', (d) => event('arrived', d));
  on('geo:weak', (d) => event('weak', d));
  on('geo:ok', (d) => event('ok', d));
  on('screen:change', (d) => event('screen', { name: d.name }));
  on('geo:first-fix', (d) => event('first-fix', { ms: d.ms }));
  // Puntmotor (alleen samenvattingen; nooit antwoordtekst of GPS)
  for (const type of ['point:enter', 'evidence:open', 'task:answer', 'task:hint', 'task:reveal', 'task:done', 'now:answer']) {
    on(type, (d) => event(type, d));
  }
  on('geo:position', (d) => {
    if (cfg.logRoute === true) event('position', d);
  });
}

function entries() {
  return ensure().entries.slice();
}

function reset() {
  session = newSession();
  initAt = Date.now();
  save();
}

function csvCell(v) {
  return '"' + String(v ?? '').replace(/"/g, '""') + '"';
}

function toCSV() {
  const s = ensure();
  const rows = ['sessionId,t,type,data'];
  for (const e of s.entries) {
    rows.push([s.sessionId, e.t, e.type, JSON.stringify(e.data ?? null)].map(csvCell).join(','));
  }
  return rows.join('\r\n') + '\r\n';
}

async function deliver(content, mime, ext) {
  const s = ensure();
  const name = `geleend-land-log-${s.sessionId}-${nowIso().slice(0, 10)}.${ext}`;
  try {
    const file = new File([content], name, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        // anders: val terug op download
      }
    }
  } catch { /* File/share niet beschikbaar */ }
  try {
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch { /* nooit crashen */ }
}

function exportCSV() {
  return deliver('﻿' + toCSV(), 'text/csv;charset=utf-8', 'csv');
}

function exportJSON() {
  return deliver(JSON.stringify(ensure(), null, 2), 'application/json', 'json');
}

const log = { init, event, exportCSV, exportJSON, reset, entries, toCSV };
export { log };
export default log;
