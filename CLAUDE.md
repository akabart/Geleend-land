# Geleend land · webapp-prototype

Wandelroute-app voor Museum Schokland. Volledig plan: `plan.md` (lees alleen de fase/het stuk dat je taak noemt). Werkverdeling over modellen: `werkverdeling.md`.

## Vaste regels
- Gewone HTML, CSS en JavaScript (ES-modules). Geen framework, geen bouwstap, geen npm-afhankelijkheden in de app.
- Doel: iPhone 15 Safari (393 × 852), ook Android Chrome. Mobiel eerst.
- Alle zichtbare tekst Nederlands, je-vorm. Code en bestandsnamen Engels.
- Inhoud (teksten, punten, opdrachten) staat in `data/*.json`, nooit hard in de code.
- Geen backend; opslag alleen in `localStorage`. Geen volledige GPS-route opslaan.
- Huisstijl: alleen kleuren/maten via `var(--…)` uit `css/tokens.css`. Alleen Inter. Alles haaks behalve knoppen (primair 40px radius, secundair 999px). Geen schaduwen, geen verlopen. Eén primaire knop per scherm, in de blauwe actiebalk. Goed/fout nooit alleen met kleur. Contrast ≥ 4,5:1. Tikdoel ≥ 48px.
- `assets/logo.svg` niet aanpassen of omkleuren.

## Werken
- Lees `docs/contracten.md` voor module-API's en naamgeving; wijzig het contract niet zelf, meld het voorstel terug.
- Figma: `docs/figma-index.md` heeft de node-id's. Haal alleen de schermen/componenten op die je taak noemt.
- Na elke wijziging aan app-bestanden `node tools/precache.mjs` draaien vóór commit (werkt de offline-lijst en versie in `sw.js` bij; `test/precache.test.mjs` faalt als je het vergeet).
- Terugmelding aan de regisseur: max. 10 regels (bestanden, wat werkt, open vragen). Zeg expliciet wat niet op een apparaat getest is.
