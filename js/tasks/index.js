// Register van bouwstenen. Nieuwe bouwsteen (fase 3): importeren en hier toevoegen.
import * as keuze from './keuze.js';
import * as kiesN from './kiesN.js';
import * as aantikken from './aantikken.js';
import * as koppelen from './koppelen.js';
import * as fototegels from './fototegels.js';
import * as slepen from './slepen.js';

export const tasks = { aantikken, keuze, kiesN, koppelen, fototegels, slepen };
export const checks = Object.fromEntries(Object.entries(tasks).map(([k, m]) => [k, m.check]));
