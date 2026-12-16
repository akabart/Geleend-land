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

## Fase 2 · Schermen en punt 4

- Punt 4 loopt volledig: lopen → "Je bent er" → verhaal → dossier (4 stukken) → bewijsstuk → koppelen → kies de reden → antwoord/onthulling → naar nu → lopen. Inclusief foutpad (−2), hints (−2/−3, gratis op denkstappen) en antwoord tonen na 3 fouten. Punt 1–3 en 5 lopen tot de eerste bouwsteen die nog ontbreekt (aantikken/kiesN/fototegels, fase 3) en tonen dan een melding + "Verder".
- Nieuw: `render()` in js/tasks/keuze.js en koppelen.js (check() ongewijzigd), js/tasks/index.js (register + checks), schermen story, dossier, evidence, task, answer, now en js/screens/flow.js, css/screens.css, tertiaire knop en terug-link in js/screens/dom.js.
- Koppelingen: app.js laadt data/content.json + data/punten.json en zet `engine` in ctx; arrived.js gaat naar het verhaal als het punt inhoud heeft; log.js bewaart point:/evidence:/task:/now:-events (alleen samenvattingen); debug.js heeft "Spring naar punt n (inhoud)".
- content.json: knoplabels uit Figma (Open het dossier, Naar de opdracht, Controleer, Hint (−{kosten} punten), Naar nu, Naar punt {n}, Terug naar het dossier, Opnieuw controleren, Probeer opnieuw, Hint {n} (−{kosten} punten), Terug naar de vraag, Kies een reden). Nog [ontbreekt]: knop.naarVerhaal, verder, naarAntwoord, naarMuseum, groepVerder, uitlegVerder, plaats, naarBewijs, task.goed, task.onthuld. Eigen tekst (niet uit Figma) voor o.a. knop.hintGratis/hintBekijk/terugNaarOpdracht, task.foutDenk, answer.onthuld, melding.*.
- Review: ontbrekende knoplabels voorlopig ingevuld, `strings-fase1.json` opgegaan in `content.json`, contract aangevuld (bouwsteenregister, terugleesparameters).

## Afbeeldingen bewijsstukken
- Zeven afbeeldingen uit de PDF van het opdrachtendocument in `assets/bewijs/` (max. 1600 px, JPEG) en gekoppeld in `data/punten.json`.
- Bewijsstukken tonen de hele afbeelding (niet bijgesneden); tik opent hem groot om in te zoomen.

## Fase 3 · Hele route
- Nieuwe schermen: group (0.2, naam + aantal direct bewaard), howto (0.3), museum (M.1), finish (E.1, score, nepgetal "beter dan 72%", schematische waterstandgrafiek als inline SVG), statement (E.2, tekst lokaal bewaard bij input/blur/change/verlaten, "Plaats als" anoniem of met groepsnaam, alleen-lezen na "Achterlaten").
- start.js gaat nu alleen naar group; locatie + wake lock starten bij de tik op howto ("Begin bij punt 1").
- css/screens.css: velden, pillen, genummerde stappen, puntentabel, grafiek, radio's.
- Volledige doorloop in headless Chrome (393x852, ?route=demo&debug=1): start t/m stelling zonder crash of console-fout; herladen midden in punt 3 geeft "Ga verder" en hervat de opdracht.
- Nog [ontbreekt] in de inhoud: stap 2 uitleg, stelling, bevestiging na achterlaten, tekst "Kom je er niet?", audiolabel, Ortt-citaat, afleiders punt 5 en eindvraagstuk-antwoorden voor punt 2 en 4 ("wat gebeurde er").
- Review: voortgang blijft bewaard bij tekstcorrecties in `punten.json` (alleen een andere opbouw start opnieuw); eindvraagstuk punt 2 en 4 "wat gebeurde er" telt voorlopig elk antwoord goed tot de juiste keuze vaststaat.

## Fase 4 · Testklaar
- Testleider-menu (`js/leader.js`, `css/leader.css`): 3× tikken op het logo binnen 1,5 s opent een volledig-scherm-blad met springen naar elk scherm, reset (met bevestiging in het menu), export CSV/JSON, routewissel, testmodus aan/uit en info; logt `leader:open` en `leader:action`.
- Review: offline-status (offline-klaar, bestanden in cache, versie) zichtbaar in het testleider-menu.

## Routes wisselen (thuis en Schokland)

- Nieuwe testroute `data/route-thuis.json` (vijf stops in de tuin, straal 8 m). Schokland is nu de standaardroute; coördinaten daar nog `null` (in te vullen in `data/route-schokland.json`).
- Routekeuze via `?route=thuis` of het testleider-menu wordt onthouden (`gl.route.v1`); terug met `?route=schokland` of het menu.
- Label "Testmodus: Thuis" rechtsboven zolang een testroute actief is.
- Testleider-menu opent ook met lang drukken op het logo.
- Testmodus: straal-schuif kan nu vanaf 5 m.
- Kompaspijl op het loopscherm (`js/compass.js`): wijst naar het volgende punt; op iPhone eerst "Kompas aanzetten"; onder 10 m "Je bent er bijna"; zonder kompas valt hij weg en blijven kaart en afstand.

## Voice-overs

- Voice-overs punt 1–5 in `assets/audio/punt-<n>.mp3` (ElevenLabs, mono 128 kbps, 33–47 s); `verhaal.audio` in `data/punten.json` verwijst ernaar, label "Luister naar het verhaal".
- `audioBar` speelt met `src` echt af (play/pauze, voortgang, tijd "0:12 / 0:47"); zonder `src` blijft de nep-voortgang. Stopt bij elke schermwissel.
- `sw.js` geeft audio uit de cache als 206 bij een Range-verzoek (nodig voor Safari op iPhone, ook offline).
- Fix: op iPhone viel het eerste woord weg (iOS zet de geluidsuitgang pas op gang als het afspelen al begonnen is). Elke voice-over begint nu met 0,6 s stilte.
- Verhaaltekst punt 1–5 = de voice-overtekst, zodat lezen en luisteren gelijk lopen. De oude tekst staat nog in `verhaal._alineasVoorVoiceOver` (genegeerd door de app).
- Punt 4, antwoordscherm: de publicatie van 1 maart 1859 heeft een eigen voorleesopname met krakend, ouderwets geluid (`assets/audio/punt-4-besluit-1859.mp3`). Een bewijsstuk kan nu een `audio`-veld hebben (`{label, bestand, duur}`), getoond onder de afbeelding.

## Automatisch afspelen

- Eén gedeelde audiospeler (`js/components/audio.js`). De eerste tik in de app ontgrendelt hem (iPhone staat geluid pas na een tik toe); daarna mogen verhalen zonder tik starten, ook na herladen zodra je ergens tikt.
- Startscherm: schakelaar "Verhalen vanzelf afspelen" (standaard aan, onthouden in `localStorage['gl.audio.v1']`).
- Verhaalscherm speelt de voice-over vanzelf af. Antwoordscherm speelt de uitleg vanzelf af zodra `antwoord.audio.bestand` is ingevuld (nu nog `null`; opnames volgen).

## Punt 3 · Schuifkaart 1100 ↔ 1400

- De twee Engelstalige kaarten (1100 en 1400) zijn nagetekend met weinig kleuren: veen (bruin, `--map-peat`), verdronken veen (bruine arcering over het water), ander land (zand, `--map-land`) en water (`--map-water`), met de Noordoostpolder van nu als stippellijn en Urk, Schokland, Vollenhove en Kampen als plaatsnamen.
- Beide kaarten liggen over elkaar met een verticale schuif (before-after). Bij openen staat de schuif links en zie je rond 1100; schuif je naar rechts, dan schuift rond 1400 er van links overheen en verdwijnt het veen. Slepen of tikken op de kaart verschuift de lijn; met toetsen via een verborgen schuifregelaar.
- Nieuw: `js/components/timemap.js` (`timeMap({src})`), inhoud in `data/tijdkaart-punt3.json`. Een opdrachtstap kan een veld `tijdkaart` hebben; het opdrachtscherm toont de kaart dan boven de bouwsteen.
- Punt 3: los kaartenscherm weggelaten; de kaart staat meteen bij stap 1 ("Wat gebeurde er tussen 1100 en 1400?"). Het oude bewijsstuk staat in `_bewijsstukkenUit`.
- Vormen opnieuw natekenen: `python3 tools/tijdkaart-trace.py` (numpy + opencv; geen onderdeel van de app).

## Punt 3 · Knop "Geef antwoord"

- Op een opdrachtstap met een kaart erboven (punt 3) heet de knop eerst "Geef antwoord" en scrollt hij naar de antwoorden. Zodra je iets kiest, wordt het "Controleer". Haal je alles weer weg, dan wordt het opnieuw "Geef antwoord".
