// Instellingen. `config` is één gedeeld object: debug mag waarden live aanpassen,
// modules lezen ze daarom telkens opnieuw uit (nooit kopiëren).
export const config = { accuracyMax: 30, weakTimeoutMs: 20000, logRoute: false };

const params = () => new URLSearchParams(typeof location !== 'undefined' ? location.search : '');

// Routekeuze: ?route=<naam> wint en wordt onthouden in localStorage; zonder parameter de
// onthouden keuze; anders de standaardroute voor bezoekers. Een onbekende maar geldige naam
// wordt doorgegeven, zodat loadRoute een duidelijke fout geeft (en boot de keuze vergeet).
export const DEFAULT_ROUTE = 'schokland';
export const ROUTE_KEY = 'gl.route.v1';
const validRoute = (v) => (typeof v === 'string' && /^[a-z0-9-]+$/.test(v) ? v : null);
const storage = () => { try { return globalThis.localStorage || null; } catch { return null; } };

export function routeName() {
  const fromUrl = validRoute((params().get('route') || '').trim().toLowerCase());
  if (fromUrl) {
    try { storage()?.setItem(ROUTE_KEY, fromUrl); } catch { /* privémodus: niet onthouden */ }
    return fromUrl;
  }
  let saved = null;
  try { saved = validRoute(storage()?.getItem(ROUTE_KEY)); } catch { /* negeren */ }
  return saved || DEFAULT_ROUTE;
}

/** Onthouden route vergeten (bv. als hij niet laadt); volgende start = standaardroute. */
export function forgetRoute() {
  try { storage()?.removeItem(ROUTE_KEY); } catch { /* negeren */ }
}

/** Testroute = elke route behalve de standaardroute; dan toont de app een label. */
export const isTestRoute = (name = routeName()) => name !== DEFAULT_ROUTE;

export function isDebug() {
  return params().get('debug') === '1';
}

// Versie van de testbouw (getoond in het testleider-menu).
export const APP_VERSION = 'fase 4 · 0.4.1 (routes)';
