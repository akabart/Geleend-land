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
data/route-*.json     routes (alleen geo); data/content.json vaste teksten; data/punten.json inhoud per punt (fase 2)
js/engine.js          puntmotor + scoreregels (fase 2, geen DOM)
js/tasks/<type>.js    bouwstenen keuze, kiesN, koppelen, aantikken, fototegels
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
- URL-parameters: `?route=schokland|thuis|test|demo`, `?debug=1`. Routekeuze: `?route=` wint en wordt onthouden in `localStorage['gl.route.v1']`; zonder parameter de onthouden keuze, anders `schokland` (`DEFAULT_ROUTE`, voor bezoekers). Laadt de route niet, dan vergeet de app de keuze (`forgetRoute()`). Elke route behalve `schokland` toont rechtsboven het label `testroute.label` ("Testmodus: {naam}").
- `route-thuis.json` = testroute in Barts tuin: zelfde punten (id, naam) als Schokland, andere coördinaten, `standaardStraal` 8 (stops 18–38 m uit elkaar). Inhoud komt voor beide uit `punten.json`.
- Kompas (`js/compass.js`, geen DOM): `bearing(a,b)`, `angleDiff`, `smoothAngle`, `headingFromEvent(e, schermhoek)`, `prepare()` (Android start meteen, iOS → status `vraag`), `enable()` (iOS: alleen vanuit een tik), `getStatus()` `uit|vraag|zoeken|aan|geweigerd|geen`, `getHeading()`. Events `compass:heading {heading}`, `compass:status {status}`. Walk toont een pijl naar het doelpunt (peiling − kompasrichting); onder 10 m geen pijl maar `kompas.bijna`; status `geen` (geen kompasmeting binnen 3 s) → blok verborgen, kaart + afstand blijven. Teksten `kompas.*`.
- Testleider-menu opent ook met 0,8 s lang drukken op het logo (naast 3× tikken); daar wissel je van route.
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

## Fase 2 · Inhoud en puntmotor

### Bestanden
- `data/content.json`: vaste schermteksten, plat `{ "sleutel": "tekst" }` met `{var}`, gelezen met `t()` uit `js/strings.js` (`loadStrings('data/content.json')`); neemt alle sleutels van `strings-fase1.json` over. Lijsten met genummerde sleutels. Groepen: `start.*` (0.1), `groep.*` (0.2), `uitleg.stap.1.titel/.tekst` … `uitleg.punten.*` (0.3; stap 2 heet "Je bent er", geen camera), `walk.*` (o.a. `walk.eyebrow` "Lopen · punt {n} · {periode}"), `arrived.*`, `story.eyebrow` "Punt {n} · {thema} · {periode}", `dossier.gelezen` "{n} van {totaal} gelezen", `task.eyebrow` "Opdracht · stap {n} van {totaal}", `task.goed`, `task.fout` "Nog niet · −{kosten} punten", `task.koppelen.stand` "{goed} van {totaal} klopt", `task.denkstap` "Koppelen kost geen punten.", `task.hint` "Hint {n} · −{kosten} punten", `task.onthuld`, `answer.goed` "Goed · +{punten} punten", `now.eyebrow`, `now.telt` "Bespreek het kort met je groep. Dit telt niet mee voor de score.", `museum.*` (M.1), `einde.*` (E.1), `stelling.*` (E.2), `knop.*` (alle knoplabels), `melding.*`, `fout.*`.
- `data/punten.json` (één bestand, niet per punt: 6 kleine items, één fetch, één precache-regel, en de inhoudscontrole vergelijkt alles in één keer; vervangt `opdrachten.json` uit werkverdeling). Voorbeeld met alle velden: `data/punten.voorbeeld.json`. Velden die met `_` beginnen worden genegeerd. `[ … ]` = nog in te vullen.

### data/punten.json
`{ "versie": 1, "punten": [ punt … ] }`; `punt.id` = `id` uit `route-*.json` (1–5) of `"eind"` (museum; geen geofence). Ontbreekt een onderdeel (`null`/leeg), dan slaat de motor die fase over.
```
punt          { id, status:"concept", thema, periode, lopen, verhaal, dossier, bewijsstukken[], opdracht, naarNu }
lopen         { titel, zoek, noot|null }                     (lat/lng/straal blijven in route-*.json)
verhaal       { eyebrow?, titel, alineas[], audio:{ label, bestand|null, duur|null } }
dossier       { eyebrow, titel, intro } | null               (alleen bij > 1 bewijsstuk)
bewijsstuk    { id, kort, titel, type, afbeelding:{src,alt}|null, bijschrift|null, bron, inhoud[blok] }
              type: kaart|brief|lijst|rapport|wet|foto|tekening|profiel|landschap|publicatie
blok          { kop?, tekst?, citaat?, lijst?[], noot?, afbeelding?{src,alt}, bijschrift? }
opdracht      { status, eyebrow? ("Eindvraagstuk · stap {n} van {totaal}"), stappen[stap], antwoord }
stap          { id, type, vraag, instructie|null, …typevelden, juist, hints[] (max 2 teksten), feedback:{goed|null, fout|null} }
antwoord      { label ("Antwoord: D"), titel, tekst, onthulling: bewijsstuk|null, brug }
naarNu        { kop, vraag, tekst|null, invoer:"geen"|"keuzes"|"tekst", keuzes[]|null }   (eind: E.2-stelling met invoer "tekst")
```
Bouwstenen (typevelden + `juist`; `answer` = wat render() via onChange teruggeeft):
- `keuze`: `opties:[{id:"A",tekst,fout?}]`, `juist:"D"` (of `["C","D"]`). answer `"D"`.
- `kiesN`: `opties:[{id,tekst}]`, `n:2`, `juist:["b","c"]`. answer `["b","c"]`; goed = precies de juiste set.
- `koppelen`: `items:[{id:"A",tekst,vraag?,fout?}]`, `kolommen:[{id:"reden",vraag?:"… {item} …",labels:[{id:"r1",tekst}]}]`, `juist:{"A":["r1"]}` (per item een array in kolomvolgorde; een cel mag `["land","beide"]` zijn = meer goed). answer `{"A":["r1"],…}` (bij één kolom mag `"r1"`). Tijdlijn eind: twee kolommen `gebeurde` + `oorzaak`.
- `aantikken`: `afbeelding:{src,alt}`, `zones:[{id:"B",label,x,y,w,h}]` (in % van de afbeelding), `n:1`, `juist:["B"]`. answer `["B"]` (render zet tik om in zone-id).
- `fototegels`: `tegels:[{id,afbeelding:{src,alt},bijschrift}]`, `n:3`, `juist:[…]` (rest = afleiders). answer `[ids]`.

### Bouwsteen-API (`js/tasks/<type>.js`)
- `check(step, answer) → { correct, details }`: puur, geen DOM, geen score. `details.compleet === false` = nog niet alles ingevuld (telt niet als poging). koppelen: `details = { compleet, goed, totaal, cellen:{goed,totaal}, perItem:{A:true} }`; keuze: `{ compleet, gekozen, uitleg }`.
- `render({ step, state, onChange }) → HTMLElement`; `state = engine.step()` (o.a. `antwoord`, `opgelost`, `onthuld`, `oplossing`, `details` van de laatste check); `onChange(answer)` bij elke wijziging. Geen actiebalk, geen score in render.

### Puntmotor (`js/engine.js`, één instantie in app.js)
`createEngine({ punten, checks:{keuze:check,…}, emit?, now?, state? })`; `SCORE = {goed:10, fout:2, hints:[2,3], maxFouten:3}`.
- `has(id)`, `enter(id) → scherm|null`, `current() → scherm`, `next() → scherm`, `openEvidence(stukId) → scherm`, `step()`, `answer(a) → {status:'goed'|'fout'|'onthuld'|'onvolledig'|'klaar', correct, details, delta, fouten, scored, feedback, oplossing}`, `hint() → {nummer,tekst,kosten}|null`, `setNow(v)`, `score()`, `maxScore()`, `taskScore(id)`, `dossier()`, `progress(id)`, `state()`, `reset()`, `punt(id)`; `validatePunt(punt) → [fouten]`.
- scherm = `{ name, params }` voor `go(name, params)`. Volgorde: `story` → `dossier` (> 1 stuk) of `evidence` (`{punt, stuk}`) → `task` (`{punt, stap}`, per stap) → `answer` → `now` → `{name:'walk', params:{klaar:id}}`: het now-scherm roept dan `app.nextTarget()` aan (fase 3: laatste punt → museum). In `task` blijft `next()` staan tot de stap goed of onthuld is. `evidence` vanuit dossier/opdracht: `const s = engine.openEvidence(id); go(s.name, s.params)`; terug = `engine.current()` (de motor onthoudt waar je was).
- Aansluiting: app.js laadt `content.json` + `punten.json`, maakt de engine en zet `engine` in `ctx` (`{ route, geo, app, config, params, go, engine }`). `arrived`: `if (engine.has(punt.id))` → knop `knop.naarVerhaal` → `const s = engine.enter(punt.id); go(s.name, s.params)`; anders fase-1-gedrag. `setProgress` ook op story t/m now.

### Score en toestand
- Alleen de laatste stap van een opdracht scoort; eerdere stappen = denkstap: geen +10, geen −2, hints gratis. Laatste stap: goed +10, elke fout −2, hint 1 −2, hint 2 −3. Na 3 fouten in een stap: `onthuld` (oplossing tonen, verder kan). Score per opdracht = `max(0, min(10, (goed?10:0) − 2·fouten − hintkosten))`: **nooit onder 0**, zodat een vastgelopen opdracht de rest niet afstraft. Max. route = 60 (5 punten + eind; E.1).
- `state()` (JSON, versie `v`; fase 3 bewaart dit binnen `localStorage['gl.progress.v1']`, zie Fase 3): `{ v:1, actief, punten:{ "4": { fase, stap, stappen:[{fouten,hints,opgelost,onthuld,antwoord,details}], gelezen:["A"], score|null, start, naarNu } }, dossier:[{punt,id}] }`. Onbekende `v` → schone toestand.

### Log-events (CustomEvent op window via `emit`; log.js gaat hier ook naar luisteren)
`point:enter {punt}`, `evidence:open {punt, stuk}`, `task:answer {punt, stap, type, correct, poging, fouten, delta, goed, totaal}`, `task:hint {punt, stap, nummer, kosten}`, `task:reveal {punt, stap, fouten}`, `task:done {punt, score, fouten, hints, foutenPerStap, hintsPerStap, onthuld, ms}`, `now:answer {punt, ingevuld}` (nooit de tekst zelf).

## Componenten (fase 2, js/components/, CSS in css/components.css)
- `audioBar({label, duration})` · `option({label, letter?, state, multi?, markText?})` + `setState(el, state)` · `selectField({label, placeholder, options, value, onChange, sheetTitle?})` → `.value`, `.setValue(id)`, `.setStatus()` · `evidenceCard({letter, title, type, caption, source, image, onOpen, read?})` → `.setRead()` · `photoSlot({caption, image, ratio, alt?})` · `feedbackBar({kind, title, text})`.
- Demo van alle toestanden: `test/components-demo.html`.

## Aanvullingen na fase 2
- Bouwstenen staan in een register: `js/tasks/index.js` (type → module). Een onbekend type toont een melding met "Verder".
- Schermparameters voor teruglezen: `go('evidence', {punt, stuk, terug: 'dossier'|'task'})`; `vanaf` geeft de stap aan waar je naar terugkeert.
- Score in de actiebalk: zie Fase 3 (`setScore`).

## Fase 3 · Hele route

### Schermvolgorde
```
start (0.1) → group (0.2) → howto (0.3) → walk → arrived → story → dossier|evidence → task… → answer → now
  → (punt 1–4) walk naar volgend punt · (punt 5) museum (M.1)
museum → [Ik ben binnen] engine.enter('eind') → task stap 1 (M.2) → task stap 2 (M.3) → answer (M.4)
  → finish (E.1) → statement (E.2) → statement (geplaatst)
```
- Alles via `goTo(ctx, s)` uit `js/screens/flow.js`: `walk{klaar}` van het laatste punt → `museum` (alleen als `engine.has('eind')`, anders fase-1-gedrag: opnieuw bij punt 1). Het `now` van punt `"eind"` wordt `finish` (`endScreen(s)`, puur). `walk{klaar:'eind'}` → `statement` (of `finish` als `eind.naarNu` ontbreekt). `END_ID = 'eind'`.
- Het eindvraagstuk is een gewoon punt voor de motor (task/answer met `params.punt === 'eind'`); de doel-index (`app.getTarget()`) blijft op het laatste routepunt.
- Locatie: `start` vraagt nog niets. `howto` roept bij de tik `app.startWalking()` aan (= `geo.start()` + `keepAwake()` + `geo.setTarget(target)`), daarna `go('walk')`.

### Kop en score (app.js regelt dit in `go()`; schermen doen niets)
- `setProgress(n, total)` zoals fase 0; nieuw: `setProgress('tekst')` toont een vaste kop. Kop per scherm: puntschermen "Punt n/5"; `group` `kop.groep`, `howto` `kop.uitleg`, `museum` en alle schermen met `params.punt === 'eind'` `kop.eindvraagstuk`, `finish` `kop.routeKlaar`, `statement` `kop.totSlot`; `start`/`resume`/`denied` geen.
- `setScore(n|null)`: totaalscore links in de actiebalk (`<span class="action-bar__score" id="score">`, tekst `actie.score` "{punten} punten"). Gekozen boven een derde argument van `setAction`: de score is per scherm(type) en niet per knop. Zichtbaar op `walk arrived story dossier evidence task answer now museum` (midfi 4.x, M.1–M.4); niet op 0.x, E.1, E.2. Ververst bij `task:done`. `setAction(null)` verbergt de hele balk, dus ook de score.

### Nieuwe schermen (bouwer: Sonnet). ctx zoals fase 2; app-API hieronder.
- **start** (0.1, bestaat): actie `start.actie` → alleen `go('group')`; `geo.start()`/`keepAwake()` verhuizen naar howto (bouwer past start.js aan, samen met group/howto).
- **group** (0.2): kop `groep.eyebrow`/`groep.titel`; tekstveld `groep.naam.label` + placeholder `groep.naam.placeholder` (vooringevuld met `app.getGroup().naam`); keuzes `groep.aantal.1..4` (4 pillen, één selecteerbaar, `aria-pressed`); tipblok `groep.tip.label`/`groep.tip.tekst`. Elke wijziging → `app.setGroup({naam, aantal})` (aantal = 1..4 of null). Actie `knop.groepVerder` → `go('howto')`.
- **howto** (0.3): kop `uitleg.titel`/`uitleg.sub`; genummerde lijst 1–5 `uitleg.stap.{n}.titel/.tekst`; blok `uitleg.punten.titel` met drie rijen `uitleg.punten.{goed|fout|hint}.label/.waarde` en `uitleg.punten.noot`. Actie `knop.beginPunt1` → `app.startWalking(); go('walk')` (tik = toestemming + wake lock).
- **museum** (M.1): zoals `walk` maar zonder geofence/afstand en zonder `geo:arrived`: eyebrow `museum.eyebrow`, titel `museum.titel`, kaart met `createMap(route)` + `setCurrent(route.punten.length)` (alles afgevinkt), paneel `walk.zoek` + `engine.punt('eind').lopen.zoek`, noot `museum.noot`; secundaire knop `museum.nietGevonden` → toont `museum.nietGevonden.tekst`. Actie `knop.ikBenBinnen` → `goTo(ctx, engine.enter('eind'))`.
- **finish** (E.1): eyebrow `einde.titel`, titel `einde.punten` met `engine.score()`, `einde.vergelijking` met `{pct: t('einde.pct')}` (voorlopig nepgetal); schematische SVG-grafiek (zee stijgt, land zakt, punt 1–5, vak 2100 met "?"), labels `einde.grafiek.*`, `einde.grafiek.noot`; slottekst `einde.tekst`. Actie `knop.naarStelling` → `go('statement', {punt:'eind'})` (alleen als `engine.punt('eind').naarNu`, anders geen actiebalk).
- **statement** (E.2): eyebrow `stelling.eyebrow`, titel `stelling.titel`; blok `stelling.label` + stellingtekst = `engine.punt('eind').naarNu.vraag`; textarea `stelling.antwoord.label`/`.placeholder`; radio "Plaats als" `stelling.plaats.anoniem` / `stelling.plaats.groep` met `{groep: app.getGroup().naam}` (groepsoptie alleen als er een naam is); `stelling.moderatie`. Herstel invoer uit `engine.progress('eind').naarNu` = `{tekst, plaats:'anoniem'|'groep'}`. Op `change` van het veld → `engine.setNow({tekst, plaats})` (alleen lokaal; log ziet alleen `ingevuld`). Actie `knop.achterlaten` → `engine.setNow(…); goTo(ctx, engine.next())`. Geplaatst = `engine.progress('eind').fase === 'done'`: velden alleen-lezen, melding `stelling.bedankt`, geen actiebalk.
- `answer` van `eind` gebruikt `knop.bekijkResultaat` (al gedaan); `now` van punt 5 heeft `knop.naarMuseum` (bestond al).

### Voortgang (`js/progress.js`, geen DOM)
- `localStorage['gl.progress.v1']` = `{ v:1, route, content, savedAt, engine: engine.state(), target, screen:{name, params}, group:{naam, aantal}, score }`. `content` = `contentVersion(tekst van punten.json)` = `"<versie>:<fnv-hash>"`: elke wijziging in punten.json geldt als andere inhoud.
- `createProgress({route, content, storage?, delay=400})` → `load()` → `{status:'ok', data}` of `{status:'geen'|'kapot'|'versie'|'route'|'inhoud'}` (bij alles behalve ok/geen wordt de opslag gewist), `save(snapshot)` (debounced), `flush()`, `reset()`. Nooit een exception naar buiten.
- `restoreScreen(saved, engine)`: direct terug naar `start group howto walk arrived museum finish statement`; puntschermen (`story dossier evidence task answer now`) → `engine.current()` (begin van de huidige stap; `evidence` vanuit de opdracht wordt dus `task`); al afgerond punt, `denied`, `resume`, onbekend → `walk`.
- app.js: schrijft na elke `go()` en bij `point:enter evidence:open task:* now:answer` en `setGroup`; `flush()` bij `pagehide`/verbergen. Herstel: intro-schermen direct; anders scherm **resume** ("Ga verder", `hervat.*`, `knop.gaVerder`): één tik → `app.startWalking()` → het herstelde scherm. Nooit automatisch `geo.start()`.
- `app.resetProgress()`: wist voortgang, motor, groep, doelpunt, stopt geo, `go('start')`. Debug-menu: knop "Voortgang wissen". Het logboek blijft.
- Log-events: `progress:restore {status, scherm, naar, doel, score}` (bij elke opstart), `progress:reset {}`.
- Nieuwe app-API: `setScore(n)`, `setProgress('tekst')`, `startWalking()`, `getGroup()`, `setGroup({naam, aantal})`, `resetProgress()`, `isLastTarget()`.

## Fase 4 · Offline
- `sw.js` (root, scope = map van de app; werkt op `/Geleend-land/` en lokaal op `/`). Eén cache per versie `geleend-land:precache:<versie>` met alle app-bestanden (`index.html css/ js/ data/ assets/`, ook dynamisch geladen schermen/tasks/debug/leader); fonts apart in `geleend-land:fonts`. Geen GPS-/logdata in caches (die blijven in localStorage).
- Precache-lijst + versie staan in `sw.js` tussen `// <precache>` en `// </precache>`, gegenereerd door `node tools/precache.mjs` (`--check` = alleen controleren). Bewust in sw.js en niet in een los json-bestand: de browser ziet een update alleen als de bytes van sw.js veranderen. Versie = hash over alle bestandshashes (SHA-256, tekst CRLF→LF).
- Installeren is alles-of-niets: elk bestand wordt opgehaald als `pad?v=<hash>` (langs browser- en CDN-cache) en op hash gecontroleerd; één afwijking → installatie mislukt, de oude versie blijft draaien. Een afgebroken poging hergebruikt al goede bestanden.
- Ophalen: app-bestanden cache-first uit de eigen versie (ook `data/*.json`, ondanks `cache:'no-cache'`); navigatie naar `./` of `index.html` (met elke query) → `index.html` uit de cache; onbekende paden → netwerk, niets bewaren. Google Fonts stale-while-revalidate; zonder cache en zonder antwoord binnen 3 s een lege stylesheet → `system-ui`.
- Updates: eerste installatie neemt de pagina meteen over (`clients.claim`). Een nieuwe versie wacht (geen automatische `skipWaiting`). Alleen op een veilig scherm (`start`, `finish`) toont `js/offline.js` boven het scherm een melding `update.titel`/`update.tekst` met secundaire knop `update.knop` → `SKIP_WAITING` → herladen. Anders wordt hij actief zodra alle tabbladen van de app dicht zijn geweest. Op een veilig scherm kijkt de app hooguit eens per 10 min of er een update is.
- `js/offline.js` (app.js laadt het na `boot()` en roept `registerSW()` aan; alleen op https of localhost):
  - `registerSW()` – één keer; registreert `sw.js` met `updateViaCache:'none'`.
  - `swInfo()` → `Promise<{ supported, controlled, version, files, cached, fonts, offlineReady, updateWaiting }>` – nooit een exception. `files` = aantal in de lijst, `cached` = aantal daarvan in de cache, `offlineReady` = pagina bediend door de sw én `cached === files`. Voor het testleider-menu: toon versie, `cached/files` en offline-klaar ja/nee.
  - `applyUpdate()` – nieuwe versie activeren en herladen (alleen vanuit een tik op een veilig moment); `updateWaiting()` → boolean; `SAFE_SCREENS`.
- Log-events: `sw:status {versie, offline}` (bij opstart), `sw:update {}` (nieuwe versie klaar), `sw:apply {}` (tik op herladen).
- Werkwijze: na elke wijziging aan app-bestanden `node tools/precache.mjs` vóór commit; `node test/precache.test.mjs` faalt anders. Browsertest (headless Chrome): `node test/sw.browser.mjs`.
