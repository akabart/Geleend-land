# Changelog

## Fase 0 · Basis

- Projectopzet: mappen, CLAUDE.md, contracten, design tokens.
- App-schil: index.html, css/app.css en js/app.js (app-kop met uithangend logo, scrollend scherm, vaste actiebalk, safe-area, setProgress/setAction/showScreen).

## Fase 1 · Locatie-proef

- Geautomatiseerde tests voor geo.js, route.js en log.js (`node test/run.mjs`, zonder npm-pakketten; dekt testgevallen 1-13 uit docs/testgevallen-geo.md).
- Testmodus `?debug=1` (js/debug.js, alleen bij debug geladen): inklapbaar paneel met live positie/afstand/metingen/toestemming, spring naar punt n, loop 10 m dichterbij, kaarttik simuleert, live straal en accuracyMax, export CSV/JSON, reset sessie en routewissel.
- Fix: op het walk-scherm is "Ik ben er" de primaire actie in de actiebalk (setAction).
- Fix: createMap heeft optie `maxHeight`; de `.map-slot svg { height: 300px !important }`-hack is uit css/app.css verwijderd.
- Review: first-fix als eigen event (`geo:first-fix`), kaartkleuren via style zodat Safari ze toont, ontbrekende teksten ingevuld (voorlopig, aan te passen in `data/strings-fase1.json`).
