// Gedeelde schermwissel voor de puntstroom (geen scherm zelf).
// Verwerkt het scherm dat de engine teruggeeft; `walk` met `klaar` = punt is af → volgend doelpunt.
// Fase 3: na het laatste punt → `museum`; het eindvraagstuk (punt "eind") eindigt met `finish` → `statement`.
export const END_ID = 'eind';
const isEnd = (id) => String(id) === END_ID;

/** Pure vertaling van een motorscherm voor het eindvraagstuk: zijn `now` is E.1 + E.2. */
export function endScreen(s) {
  if (s && s.name === 'now' && isEnd(s.params?.punt)) return { name: 'finish', params: { punt: END_ID } };
  return s;
}

export function goTo(ctx, s) {
  if (!s) return;
  if (s.name === 'walk' && s.params?.klaar != null) {
    if (isEnd(s.params.klaar)) {
      // Stelling achtergelaten (of geen stelling in de inhoud): blijf op het slotscherm.
      const punt = ctx.engine?.punt(END_ID);
      ctx.go(punt?.naarNu ? 'statement' : 'finish', { punt: END_ID });
      return;
    }
    if (ctx.app.nextTarget()) { ctx.go('walk'); return; }
    if (ctx.engine?.has(END_ID)) { ctx.go('museum'); return; }
    ctx.app.resetRoute();          // geen eindvraagstuk in de inhoud: fase-1-gedrag
    ctx.go('walk');
    return;
  }
  const e = endScreen(s);
  ctx.go(e.name, e.params);
}

// Punt uit de engine halen; null als er geen inhoud is.
export function currentPunt(ctx) {
  return ctx.engine?.punt(ctx.params?.punt) || null;
}

// Aangekomen bij het huidige doelpunt: met inhoud direct het punt in (verhaal), zonder tussenscherm.
// Zonder inhoud (fase-1-punten) blijft het oude `arrived`-scherm de terugval.
export function startPoint(ctx) {
  const punt = ctx.route.punten[ctx.app.getTarget()];
  if (ctx.engine?.has(punt.id)) {
    const s = ctx.engine.enter(punt.id);
    if (s) { goTo(ctx, s); return; }
    if (ctx.app.nextTarget()) { ctx.go('walk'); return; }
  }
  ctx.go('arrived');
}
