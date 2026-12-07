// Register van bouwstenen. Nieuwe bouwsteen (fase 3): importeren en hier toevoegen.
import * as keuze from './keuze.js';
import * as koppelen from './koppelen.js';

export const tasks = { keuze, koppelen };
export const checks = Object.fromEntries(Object.entries(tasks).map(([k, m]) => [k, m.check]));
