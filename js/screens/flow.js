// Gedeelde schermwissel voor de puntstroom (geen scherm zelf).
// Verwerkt het scherm dat de engine teruggeeft; `walk` met `klaar` = punt is af → volgend doelpunt.
export function goTo(ctx, s) {
  if (!s) return;
  if (s.name === 'walk' && s.params?.klaar != null) {
    if (!ctx.app.nextTarget()) ctx.app.resetRoute();
    ctx.go('walk');
    return;
  }
  ctx.go(s.name, s.params);
}

// Punt uit de engine halen; null als er geen inhoud is.
export function currentPunt(ctx) {
  return ctx.engine?.punt(ctx.params?.punt) || null;
}
