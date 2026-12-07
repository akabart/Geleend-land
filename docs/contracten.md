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

## Events (fase 1, vastgelegd zodat modules elkaar niet hoeven te lezen)
`geo.js` stuurt `CustomEvent`s op `window`:
- `geo:position` `{lat, lng, accuracy, t}`
- `geo:distance` `{pointId, meters, rounded}`
- `geo:weak` `{reason: 'accuracy'|'timeout'}` / `geo:ok`
- `geo:arrived` `{pointId, mode: 'auto'|'manual', meters, accuracy}`
- `geo:permission` `{state: 'granted'|'denied'|'unavailable'}`

`log.js` luistert alleen; API: `log.event(type, data)`, `log.exportCSV()`, `log.exportJSON()`, `log.reset()`.
