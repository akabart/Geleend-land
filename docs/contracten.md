# Contracten

Gedeelde afspraken tussen modules. Alleen de regisseur wijzigt dit bestand.

## Bestanden
```
index.html            één pagina; laadt css/tokens.css, css/app.css, js/app.js (type=module)
css/tokens.css        alleen custom properties (:root), geen selectors daarbuiten
css/app.css           layout + componenten; klassen BEM-achtig: .app-header, .app-header__logo, .action-bar, .btn-primary …
js/app.js             opstart, schermwissel, toestand
js/geo.js             locatie (fase 1)
js/log.js             testlogboek (fase 1)
js/screens/*.js       één module per schermtype (fase 1+)
data/route-*.json     routes; data/content.json teksten; data/opdrachten.json opdrachten (fase 2)
assets/               logo, icons/, bewijs/
```

## App-schil (fase 0)
- `<body>` → `<div class="app">` met drie delen: `<header class="app-header">`, `<main class="screen" id="screen">`, `<footer class="action-bar">`.
- App-kop: logovlak links dat onder de kop uithangt; rechts voortgang `<span class="app-header__progress"><b>Punt 4</b>/5</span>` (Punt n medium 500, "/5" regular 400) en een menuknop (`assets/icons/menu.svg`, aria-label "Menu").
- Actiebalk: vast onderaan, één witte pilknop `.btn-primary` met tekst links en een blauwe pijlcirkel (48px, `arrow-right.svg`) rechts.
- Iconen: SVG's in `assets/icons/` gebruiken `currentColor`; toon ze als CSS-masker (`<span class="icon icon--naam">`), niet als `<img>`.
- Hoogte: `.app` = `100dvh`; padding met `env(safe-area-inset-*)`; `viewport-fit=cover`.
- API in `js/app.js`:
  - `setProgress(n, total)` – zet "Punt n/total"; `n=null` verbergt.
  - `setAction(label, onClick)` – zet de primaire knop; `setAction(null)` verbergt de actiebalk.
  - `showScreen(el)` – vervangt de inhoud van `#screen`.

## Fase 1 · Locatie

### Config en route
- URL-parameters: `?route=test|schokland|demo` (standaard `test`), `?debug=1`.
- `js/config.js` exporteert `config = { accuracyMax: 30, weakTimeoutMs: 20000, logRoute: false }` (live aanpasbaar in debug).
- `data/route-<naam>.json`:
  ```json
  { "naam": "…", "standaardStraal": 35,
    "punten": [ { "id": 1, "naam": "Komen", "lat": null, "lng": null, "straal": 35, "zoek": "…", "hint": "…" } ] }
  ```
  `straal` ontbreekt → `standaardStraal`. Punt met `lat`/`lng` `null` = "nog geen coördinaten": geen afstand, geen geofence, wel "Ik ben er".
- `route-demo.json` = verzonnen punten bij het museum, alleen voor simulatie thuis; nooit voor een echte test.
- `js/route.js`: `loadRoute(name) → Promise<route>` (vult `straal` aan; zet `route.missingCoords = true` als een punt `null` heeft).

### geo.js (één instantie, geen DOM)
```js
import * as geo from './geo.js';
geo.init(route, config)        // route uit loadRoute
geo.start()                    // vraagt toestemming (alleen na tik!) en start watchPosition
geo.stop()
geo.setTarget(index)           // index in route.punten van het VOLGENDE punt; alleen dat punt kan openen
geo.arriveManually()           // "Ik ben er" → geo:arrived mode 'manual'
geo.simulate({lat, lng, accuracy = 5})   // nep-meting, loopt door exact dezelfde pijplijn
geo.state()                    // { permission, last, distance, weak, readings, firstFixMs }
export function haversine(a, b)          // meters
export function roundDistance(m)         // >100 → op 10 m, anders op 5 m
```
Geofence: punt opent bij **twee opeenvolgende** metingen binnen `straal` **én** `accuracy ≤ config.accuracyMax`. Een meting buiten de straal of met te slechte nauwkeurigheid zet de teller op 0. Na `geo:arrived` gebeurt niets meer tot `setTarget` opnieuw wordt aangeroepen.

### Events op `window` (CustomEvent, gegevens in `detail`)
- `geo:permission` `{state: 'granted'|'denied'|'unavailable'}`
- `geo:position` `{lat, lng, accuracy, t, simulated}`
- `geo:first-fix` `{ms}` – één keer, eerste echte (niet-gesimuleerde) meting na `start()`
- `geo:distance` `{pointId, meters, rounded}` (niet bij `null`-coördinaten)
- `geo:weak` `{reason: 'accuracy'|'timeout'}` / `geo:ok`
- `geo:arrived` `{pointId, mode: 'auto'|'manual', meters, accuracy}` (`meters`/`accuracy` `null` als onbekend)
- `screen:change` `{name}` – door app.js bij elke schermwissel

### log.js
Luistert alleen naar bovenstaande events; leest geen DOM, geen geo-intern.
API: `log.init(config)`, `log.event(type, data)`, `log.exportCSV()`, `log.exportJSON()` (beide: Web Share met bestand waar het kan, anders download), `log.reset()`, `log.entries()`.
Opslag: `localStorage['gl.log.v1']` = `{ sessionId, startedAt, entries: [{t, type, data}] }`.
Bewaart: schermwissels, toestemming, tijd tot eerste meting (`first-fix`), elke aankomst. `geo:position` alleen als `config.logRoute === true`.

### Schermen
- `js/screens/<naam>.js` exporteert `render(ctx) → HTMLElement`; `ctx = { route, geo, app, config, go(name, params) }`.
- Teksten in fase 1 staan in `data/strings-fase1.json` (sleutel → tekst); in fase 2 gaan ze op in `content.json`.
- Schermen fase 1: `start` (uitleg + "Start de route"), `walk` (kaart, afstand, zoekhint, "Ik ben er"), `arrived` ("Je bent er", trillen, knop naar verhaal), `denied` (uitleg instellingen).
- De actiebalk-knop is altijd de primaire actie. Op `walk` is dat "Ik ben er" (zoals in Figma 4.1); andere acties in het scherm zijn secundaire knoppen (radius 999px).

### Kaart (`js/map.js`)
`createMap(route, {onTap, maxHeight}) → { el, hasCoords, setPosition(lat,lng,accuracy), setCurrent(index) }`. SVG, equirectangulaire projectie met `cos(lat0)`-correctie over de bounding box van de punten + 20% marge. `onTap(lat,lng)` alleen in debug.
