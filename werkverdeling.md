# Geleend land · werkverdeling over modellen

Hoort bij `plan.md`. Dit bestand zegt **wie** (welk model) **wat** doet, in welke volgorde, en hoe we tokens sparen zonder op kwaliteit in te leveren. De fasering en de regel "stop na elke fase, Bart test eerst" uit `plan.md` blijven leidend.

## 1. Rollen

| rol | model | doet | doet níet |
|---|---|---|---|
| **Regisseur** | Opus (hoofdsessie) | fase opknippen in taakkaarten, contracten schrijven, beslissen, eindreview per fase, met Bart praten | zelf grote bestanden lezen of uitschrijven |
| **Architect / specialist** | Opus (subagent) | ontwerp en code waar een fout duur is: geofence-logica, schermtoestand, scoreregels, service worker | routinewerk |
| **Bouwer** | Sonnet (subagent) | het gros van de HTML/CSS/JS, componenten, opdrachtvormen, Figma-teksten uitlezen | architectuurkeuzes buiten de taakkaart |
| **Klusjesman** | Haiku (subagent) | bestanden aanmaken, tokens overnemen, JSON-skeletten, zoeken, CHANGELOG, mechanische checks | iets ontwerpen of interpreteren |

Vuistregel: **kies het goedkoopste model dat de taak zonder interpretatie kan doen.** Moet er iets bedacht worden, dan Sonnet; kost een fout veel (testresultaten, AVG, iOS-gedrag), dan Opus.

## 2. Context compact doorgeven

Dit is de grootste besparing. Subagents beginnen leeg; wat ze meekrijgen bepaalt de kosten.

1. **Geen hele `plan.md` meesturen.** De regisseur geeft per taak een *taakkaart* (sjabloon hieronder) met alleen de relevante regels uit het plan, letterlijk geciteerd.
2. **`docs/contracten.md` als enige gedeelde waarheid** (Opus schrijft hem in fase 0, ± 1–2 kB): bestandsindeling, de API van `geo.js` en `log.js`, de vorm van de app-toestand, het routeschema, naamgeving van CSS-klassen en events. Bouwers lezen dít in plaats van elkaars code.
3. **`CLAUDE.md` kort houden** (± 20 regels): stack-regels (geen framework, geen bouwstap), taal (NL, je-vorm), huisstijlregels in één blok, verwijzing naar `docs/contracten.md`. Wordt in elke sessie automatisch geladen, dus elke regel telt.
4. **Terugmelding is kort:** elke subagent eindigt met max. ±10 regels: gewijzigde bestanden, wat werkt, open punten/vragen. Geen code in de terugmelding.
5. **Review op diffs, niet op hele bestanden** (`git diff` van de fase/taak).
6. **Figma zuinig** (toegang gecontroleerd op 7 dec: midfi-bestand, pagina `0:1` "Midfi · Geleend land"; style guide, pagina's `0:1` "Style guide" en `2:2` "Componenten"): eerst `get_metadata` voor de schermlijst, dan per scherm `get_design_context`; screenshots alleen bij twijfel over opmaak. Resultaat één keer vastleggen (`data/content.json`, `docs/schermen.md`), daarna nooit opnieuw uit Figma halen. Hetzelfde voor het opdrachtendocument: één keer naar `data/punten.json`, daarna is de JSON de bron.
7. **Parallel alleen bij losse bestanden** die via het contract praten (bijv. `log.js` en `tokens.css`). Nooit twee agents in hetzelfde bestand.

### Sjabloon taakkaart

```
Taak: <één zin>
Model: <haiku|sonnet|opus>
Lees: CLAUDE.md, docs/contracten.md, <max. 2–3 bestanden>
Uit plan.md (letterlijk): <alleen de relevante bullets>
Schrijf/wijzig: <bestanden>
Klaar als: <toetsbare punten>
Niet doen: <grenzen, bv. "geen tekst verzinnen", "contract niet wijzigen">
Meld terug: bestanden, wat werkt, vragen (max. 10 regels)
```

Wil een bouwer het contract wijzigen, dan meldt hij dat terug; alleen de regisseur past `docs/contracten.md` aan.

## 3. Per fase

### Fase 0 · Basis

| # | taak | model | waarom |
|---|---|---|---|
| 0.1 | `CLAUDE.md` + `docs/contracten.md` (mappen, module-API's, toestand, events, routeschema) | **Opus** | fundament; fouten hier kosten in elke latere fase tokens |
| 0.2 | mappenstructuur, lege bestanden, `.gitignore`, `CHANGELOG.md`, `git init` | Haiku | puur mechanisch |
| 0.3 | `css/tokens.css` letterlijk uit de tabellen in plan.md; Sonnet vergelijkt daarna één keer met de Figma-variabelen (`get_variable_defs` op de style guide) | Haiku + Sonnet | overschrijven, niets bedenken; Figma is de bron als ze verschillen |
| 0.4 | app-schil: `index.html`, app-kop met uithangend logovlak, actiebalk + pilknop, safe areas, `100dvh` | Sonnet | opmaak met iOS-valkuilen, maar goed omschreven |
| 0.5 | koppelen aan repo `akabart/Geleend-land`, GitHub Pages aanzetten en link geven | Haiku | stappen volgen |
| ✔ | **review:** safe areas/Safari-balk, tokens, logo niet aangepast | Opus | korte diff-review |

→ stop, Bart test op iPhone.

### Fase 1 · Locatie-proef (kwaliteitskritiek)

Dit is de fase waar de afstudeertest op leunt. Hier zit bewust het meeste Opus-werk.

| # | taak | model | waarom |
|---|---|---|---|
| 1.1 | `js/geo.js`: watchPosition, haversine, afronding (10/5 m), **geofence-toestandsmachine** (2 opeenvolgende metingen binnen straal én nauwkeurigheid ≤ 30 m, alleen volgende punt), zwak signaal (> 30 m of 20 s stil), simulatie-ingang | **Opus** | randgevallen bepalen of de test klopt; een fout geeft "verkeerd punt opent" |
| 1.2 | eenheidstest voor 1.1 als losse `test/geo.test.html` (haversine-waarden, afronding, geofence-reeksen met nep-metingen) | Sonnet | Opus geeft de testgevallen mee in de taakkaart |
| 1.3 | `js/log.js`: sessielog in `localStorage`, `logRoute:false`, export CSV/JSON (share of download) | Sonnet | duidelijk omschreven; parallel met 1.1 |
| 1.4 | scherm "Lopen", toestemmingsuitleg na tik, "Ik ben er" altijd, "Je bent er" + trillen, Wake Lock + tip, uitleg bij geweigerde toestemming | Sonnet | UI rond het geo-contract |
| 1.5 | SVG-schemakaart met projectie lat/lng → SVG en live stip | Sonnet | |
| 1.6 | testmodus `?debug=1`: paneel, tik-op-kaart, "spring naar punt n", "10 m dichterbij", live straal/grens | Sonnet | |
| 1.7 | `data/route-test.json` en `route-schokland.json` met `null`-coördinaten + melding; `?route=` kiezen | Haiku | skelet; Bart vult de plekken in |
| 1.8 | mechanische check (zie §4) | Haiku | |
| ✔ | **review:** geofence + log op AVG (geen volledige route), iOS-toestemming en Wake Lock, toetsen aan de "Klaar als"-lijst | **Opus** | belangrijkste poort van het project |

Volgorde: 1.1 en 1.3 parallel → 1.2 → 1.4, 1.5 → 1.6 → 1.7/1.8 → review → Bart test buiten.

### Opdrachten: wat het opdrachtendocument betekent voor de bouw

Bron: het document "Geleend land – opdrachten en bewijsstukken (voor Henk)" (Claude-doc, alleen lezen). Daarin staan per punt de opdracht, het goede antwoord, de afleiders, de bewijsstukken met bron en het eindvraagstuk. Gevolgen:

- **Eén vaste puntopbouw**, vijf keer: Verhaal → Bewijsstuk → Opdracht (stap 1 denkstap, stap 2 +10) → Onthulling → Brug naar nu, plus het dossier dat onderweg groeit. Dat is één generieke puntmotor met data, geen vijf losse schermreeksen.
- **Vijf bouwstenen in plaats van zes opdrachtvormen**, want de vormen overlappen:

  | bouwsteen | gebruikt in |
  |---|---|
  | `keuze` (één goed, A–D) | P2 stap 2, P3 stap 2, P4 stap 2, P5 kaartvraag, eind stap 2 |
  | `kiesN` (kies er n) | P1 redenen (2 uit 4), P3 stap 1 (2 uit 4) |
  | `koppelen` (items ↔ labels) | P2 lagen, P4 dossier, eind tijdlijn (gebeurde + oorzaak) |
  | `aantikken` (plekken op een afbeelding) | P1 opgravingstekening |
  | `fototegels` (meerdere goed, met afleiders) | P5 |

  Punt 4 (fase 2) bouwt al `koppelen` en `keuze`; daarmee is in fase 3 een groot deel van de route hergebruik.
- **Inhoud is voorlopig.** Henk (conservator) moet de antwoorden nog controleren (vragen B1–B15). Daarom staan opdrachten, antwoorden, hints en uitleg **alleen in JSON** (`data/punten.json`), zodat correcties geen code raken. Elke opdracht krijgt een veld `status: "concept"`.
- **Afbeeldingen uit het document gebruiken we direct** (het is een prototype). Ze gaan één keer naar `assets/bewijs/`, met bijschrift en bron in `punten.json`.

### Fase 2 · Schermen en punt 4

| # | taak | model | waarom |
|---|---|---|---|
| 2.1 | teksten per scherm uit de Figma-midfi naar `data/content.json` (letterlijk, niets verzinnen) + `docs/schermen.md` (schermnaam → componenten, één regel per scherm) | Sonnet | Figma lezen vraagt begrip van de structuur; Haiku mist hier te vaak iets |
| 2.2 | controle 2.1: elk scherm uit de lijst `0.1`, `x.1–x.7`, `4.4a–d`, `M.1–M.4`, `E.1–E.2` heeft een entry; JSON geldig | Haiku | afvinken |
| 2.3 | **opdrachtschema + puntmotor + score-regels**: schema voor de vijf bouwstenen, de vaste puntopbouw, score (alleen laatste stap +10, fout −2, hints −2/−3, na 3 fouten antwoord), dossierstatus. Vastleggen in contract en `js/app.js` | **Opus** | hier rust de hele route op; een slecht schema kost in fase 3 vijf keer |
| 2.4 | `data/punten.json` vullen voor alle vijf punten + eindvraagstuk uit het opdrachtendocument, volgens het schema van 2.3, letterlijk, met bron per bewijsstuk | Sonnet | het document vertalen naar het schema vraagt begrip (stappen, afleiders) |
| 2.5 | controle 2.4: elke opdracht, elk antwoord en elke afleider uit het document staat erin, woordelijk gelijk; `status: "concept"` overal | Haiku | vergelijken, niet interpreteren |
| 2.5b | afbeeldingen van de bewijsstukken uit het opdrachtendocument ophalen naar `assets/bewijs/` (betekenisvolle namen, verkleind voor mobiel) en koppelen in `punten.json` | Haiku | mechanisch |
| 2.6 | componenten (bron: pagina "Componenten" in de style guide, per component één `get_design_context`): App-kop, Actiebalk, Audio-balk, Optie (4 toestanden), Keuzeveld + blad, Bewijsstuk-kaart, Fotovak | Sonnet | eventueel in 2 parallelle taken, elk eigen bestanden |
| 2.7 | bouwstenen `keuze` en `koppelen` + punt 4 volledig: lus → aankomen → verhaal → dossier (4 stukken) → koppelen → reden kiezen → onthulling (publicatie 1859) → naar nu, inclusief foutpad | Sonnet | |
| ✔ | **review:** schema en score-regels, goed/fout nooit alleen kleur, contrast, één primaire knop per scherm, geen inhoud in code | Opus | |

### Fase 3 · Hele route

| # | taak | model |
|---|---|---|
| 3.1 | overige bouwstenen, elk een losse taak met eigen bestand, parallel mogelijk: `kiesN`, `aantikken` (met instelbare tikzones in JSON), `fototegels` | Sonnet |
| 3.2 | punten 1, 2, 3, 5 aansluiten: alleen data + bouwstenen, geen nieuwe logica (lukt dat niet, dan terug naar de regisseur) | Sonnet |
| 3.3 | museum-eindvraagstuk: tijdlijn met de vijf bewijsstukken (`koppelen` met twee kolommen), slotvraag A–D, "beter dan …%", waterstandgrafiek (SVG, getallen voorlopig tot B14), stelling met tekstveld | Sonnet |
| 3.4 | voortgang bewaren/herstellen in `localStorage` (versienummer in de opslag) | **Opus** (een kapotte herstart midden in een test verpest de sessie) |
| ✔ | review over de hele route + check §4 | Opus + Haiku |

### Fase 4 · Testklaar

| # | taak | model |
|---|---|---|
| 4.1 | testleider-menu (3× tik op logo): spring naar scherm, reset, export, route wisselen | Sonnet |
| 4.2 | service worker: precache-lijst, versiebeheer en cache-bust bij nieuwe versie | **Opus** (ontwerp + code; klein maar verraderlijk: oude versies blijven anders hangen tijdens de test) |
| 4.3 | precache-lijst genereren uit de bestandsboom | Haiku |
| 4.4 | testchecklist voor op het eiland (uit alle "Klaar als"-punten) | Haiku |
| ✔ | eindreview | Opus |

### Fase 5 · Na het testen (verzamelfase)

Nieuwe wensen uit de tests komen hier als losse taken. Per wens dezelfde aanpak: Opus beslist of het contract verandert, Sonnet bouwt, Haiku controleert.

| # | taak | model | waarom |
|---|---|---|---|
| 5.1a | kaartkeuze en contract: Leaflet + PDOK (BRT of luchtfoto), dezelfde API als `createMap` zodat `walk.js` niet verandert; tegels vooraf opslaan voor het routegebied; schetskaart als terugval | **Opus** | raakt offline-gedrag en de service worker; één verkeerde keuze kost tegels, data en batterij |
| 5.1b | `js/map-leaflet.js` bouwen achter dezelfde API, punten/route/positie/nauwkeurigheid tonen, tik-simulatie in debug | Sonnet | goed omschreven bouwwerk |
| 5.1c | lijst met tegel-URL's voor het routegebied genereren voor de precache | Haiku | mechanisch |
| ✔ | review: werkt zonder bereik, geen externe verzoeken buiten PDOK/Leaflet, batterij en snelheid op iPhone | Opus | |

## 4. Kwaliteitsbewaking

**Opus-poorten** (verplicht, op de diff): einde fase 0, 1, 2, 3, 4, en na 1.1, 2.3, 3.4, 4.2. Opus toetst aan de "Klaar als"-punten uit plan.md en aan `docs/contracten.md`, en geeft per bevinding: bestand, regel, wat, waarom. Kleine fixes laat de regisseur door Sonnet (of Haiku bij echt mechanisch) doen; Opus herschrijft zelf alleen kritieke logica.

**Haiku-checks** (goedkoop, na elke Sonnet-taak die UI raakt):
- geen `box-shadow`, `gradient`, `border-radius` behalve op knoppen;
- alleen kleuren via `var(--…)` (geen losse hex buiten `tokens.css`);
- alle zichtbare tekst komt uit `content.json`, `punten.json` of de route-JSON, Nederlands, je-vorm (zoek op "u ", "uw ");
- geen externe requests behalve Google Fonts;
- JSON-bestanden geldig;
- geen GPS-reeks in de log als `logRoute` false is (grep op wat er in `localStorage` gaat).

**Echte test boven review:** wat op het apparaat moet blijken (GPS, Wake Lock, safe areas) test Bart; geen model doet alsof dat bewezen is. Agents melden expliciet "niet getest op apparaat".

**Escalatie:** loopt een Haiku-taak vast of moet er geïnterpreteerd worden → naar Sonnet. Faalt een Sonnet-taak twee keer op hetzelfde punt → Opus kijkt, niet een derde Sonnet-poging.

## 5. Praktisch in Claude Code

Leg de drie rollen vast als subagents in `.claude/agents/` met het model in de frontmatter, dan hoef je het niet per keer te noemen:

- `bouwer.md` → `model: sonnet`, tools: lezen, schrijven, bash
- `klusjes.md` → `model: haiku`, tools: lezen, schrijven, zoeken
- `reviewer.md` → `model: opus`, tools: alleen lezen + `git diff` (geen schrijfrechten, zodat review review blijft)

De hoofdsessie draait op Opus als regisseur. Start een fase met bijvoorbeeld:
*"Lees werkverdeling.md en plan.md fase 1. Maak de taakkaarten en zet de subagents aan het werk volgens de tabel. Stop na de Opus-review."*

## 6. Nog nodig van Bart

- Opgelost: repo is `akabart/Geleend-land`, de lo-fi gebruiken we niet (Figma is de bron), Figma en het opdrachtendocument zijn bereikbaar.
- De antwoorden van Henk (B1–B15) kunnen later in `data/punten.json` worden verwerkt; dat is dan een Haiku-taak, tenzij een opdracht van vorm verandert (dan Sonnet).
- Nog open: beslissing 2 (vijf plekken voor de testroute) blokkeert alleen het invullen van 1.7, niet het bouwen.
