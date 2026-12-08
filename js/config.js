// Instellingen. `config` is één gedeeld object: debug mag waarden live aanpassen,
// modules lezen ze daarom telkens opnieuw uit (nooit kopiëren).
export const config = { accuracyMax: 30, weakTimeoutMs: 20000, logRoute: false };

const params = () => new URLSearchParams(typeof location !== 'undefined' ? location.search : '');

// ?route=test|schokland|demo (standaard 'test'). Een onbekende maar geldige naam
// wordt doorgegeven, zodat loadRoute een duidelijke fout geeft i.p.v. stil 'test' te laden.
export function routeName() {
  const name = (params().get('route') || '').trim().toLowerCase();
  return /^[a-z0-9-]+$/.test(name) ? name : 'test';
}

export function isDebug() {
  return params().get('debug') === '1';
}

// Versie van de testbouw (getoond in het testleider-menu).
export const APP_VERSION = 'fase 4 · 0.4';
