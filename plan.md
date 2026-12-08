# Geleend land – webapp-prototype · plan

Dit plan is bedoeld voor Claude Code. Werk **fase voor fase**, stop na elke fase en laat zien wat er werkt. Vraag het bij twijfel; vul geen inhoud zelf in.

## Waarom dit prototype

Geleend land is een gratis wandelroute van ±1 uur over het zuidelijk deel van Schokland, voor groepjes van 20–35 jaar met één telefoon per groep. Vijf punten in vaste volgorde, daarna een eindvraagstuk in het museum. De klikbare midfi in Figma werkt, maar niet op locatie. Met dit prototype wil ik op het eiland (of op een testroute) met de doelgroep testen.

**Eerste doel:** punten activeren op basis van **locatie (GPS)** in plaats van beeldherkenning. Beeldherkenning komt hooguit later, als aparte proef.

## Uitgangspunten

- **Gewone HTML, CSS en JavaScript.** Geen framework, geen bouwstap. Bestanden openen = werkt.
- **Doelapparaat:** iPhone 15 met Safari (393 × 852). Moet ook werken in Chrome op Android.
- **Taal:** alle tekst in de app in het Nederlands, je-vorm. Code en bestandsnamen mogen Engels.
- **HTTPS is verplicht.** Locatie werkt in de browser alleen via HTTPS. Hosting: GitHub Pages (gratis). Lokaal testen op de laptop kan via `localhost`.
- **Geen backend, geen account, geen betaling.** Alles draait in de browser; opslag in `localStorage`.
- **Inhoud los van code.** Teksten, punten en coördinaten staan in JSON, zodat ik ze zelf kan aanpassen.
- **Huisstijl:** Museum Schokland design system (zie onderaan). Logo en iconen staan in `assets/`.

## Bronnen

- Midfi (alle schermen, klikbaar): https://www.figma.com/design/b6v1Mx8cycjvBtwUS1iiI7 – pagina "Midfi · Geleend land". Schermnamen: `0.1` start, `x.1`–`x.7` per punt, `4.4a–d` dossier, `M.1–M.4` museum, `E.1–E.2` einde.
- Style guide: https://www.figma.com/design/anv3XjTspwQYrul6zqNSQC
- Lo-fi v0.1 (klikbare HTML, als voorbeeld van de schermlogica): `../geleend-land-lofi-v0.1.html`
- Is de Figma-koppeling beschikbaar in Claude Code, gebruik die dan om schermen te bekijken. Zo niet: werk vanuit dit plan en vraag om screenshots.

## Mappenstructuur (voorstel)

```
geleend-land-app/
  index.html
  css/tokens.css        # kleuren, letters, maten uit de style guide
  css/app.css
  js/app.js             # schermen en navigatie
  js/geo.js             # alles wat met locatie te maken heeft
  js/log.js             # testlogboek
  data/route-schokland.json
  data/route-test.json  # testroute in de buurt, voor droog oefenen
  data/content.json     # teksten per scherm (fase 2)
  assets/logo.svg
  assets/icons/*.svg
  plan.md
```

---

## Fase 0 · Basis (klein)

1. Mappenstructuur, `index.html`, `tokens.css` met de waarden hieronder.
2. App-schil: blauwe **app-kop** (logovlak hangt linksboven uit, rechts "Punt 1/5" en een menu-icoon) en een vaste blauwe **actiebalk** onderaan met één witte pilknop met blauwe pijlcirkel.
3. Rekening houden met de veilige zones: `viewport-fit=cover`, `env(safe-area-inset-*)`, `100dvh`. De actiebalk moet boven de Safari-balk blijven.
4. Publiceren op GitHub Pages en de link geven.

**Klaar als:** de lege schil op mijn iPhone via HTTPS opent en er goed uitziet.

## Fase 1 · Locatie-proef (de belangrijkste fase)

Eén scherm "Lopen" dat echt werkt, plus een testmodus. Nog geen opdrachten.

### Werking
- **Toestemming vragen pas na een tik** op "Start de route", met een korte uitleg ervoor: "We gebruiken je locatie alleen om te zien of je bij een punt bent. We slaan je route niet op."
- **Locatie volgen** met `navigator.geolocation.watchPosition` (`enableHighAccuracy: true`, `maximumAge: 0`).
- **Afstand** tot het **volgende** punt berekenen (haversine). Alleen het volgende punt kan opengaan: vaste volgorde.
- Op het scherm: "Nog ±120 m". Boven de 100 m afronden op 10 m, eronder op 5 m. Daarnaast een zoekhint ("Zoek: de verhoging van de terp").
- **Activeren (geofence):** het punt opent als **twee opeenvolgende metingen** binnen de straal vallen **en** de nauwkeurigheid ≤ 30 m is. Standaardstraal 35 m, instelbaar per punt.
- **Zwak signaal** (nauwkeurigheid > 30 m, of 20 s geen meting): toon "GPS-signaal is zwak" en laat de knop **"Ik ben er"** zien.
- **"Ik ben er" is er altijd** als terugvaloptie (ook bij geen toestemming). Log of een punt automatisch of handmatig openging.
- **Bij activatie:** kort trillen (`navigator.vibrate`, waar ondersteund) en het scherm "Je bent er" met de knop naar het verhaal.
- **Scherm aan houden** met de Wake Lock API (Safari 16.4+), omdat iOS het volgen stopt als het scherm uitgaat. Lukt dat niet, toon dan een tip.
- **Toestemming geweigerd:** uitleg hoe je het aanzet (iPhone: Instellingen › Privacy en beveiliging › Locatievoorzieningen › Safari-websites › "Tijdens gebruik" + "Nauwkeurige locatie" aan), en doorgaan met alleen "Ik ben er".

### Kaart
- Begin met de **schematische kaart uit de midfi** (eiland, stippellijn, genummerde punten) als SVG, met een live stip voor "jij". Zet lat/lng om naar SVG-coördinaten met een simpele projectie, want het gebied is klein. Geen externe kaart nodig, werkt overal en past bij de huisstijl.
- Raken testers de weg kwijt, dan is de alternatief Leaflet met een achtergrondkaart van PDOK (gratis, Nederlands). Niet in fase 1.

### Routebestand (`data/route-*.json`)
```json
{
  "naam": "Schokland zuid",
  "standaardStraal": 35,
  "punten": [
    { "id": 1, "naam": "Komen", "lat": null, "lng": null, "straal": 35, "zoek": "de prehistorische fuik", "hint": "…" }
  ]
}
```
- Coördinaten van Schokland zijn **nog niet vastgesteld** (komt met Bas). Laat ze `null` en toon dan een duidelijke melding.
- `route-test.json`: vijf punten die ik zelf invul voor een droge test in mijn buurt. Kies tussen `?route=test` en `?route=schokland`.

### Testmodus (`?debug=1`)
- Paneel met: huidige lat/lng, nauwkeurigheid, afstand tot het volgende punt, aantal metingen, tijd tot de eerste meting.
- **Simuleren:** tik op de kaart om je positie daar te zetten, of knoppen "spring naar punt n" en "loop 10 m dichterbij". Zo kan ik thuis alles testen.
- Instelbare straal en nauwkeurigheidsgrens, live, om te tunen.

### Testlogboek (`js/log.js`)
- Bewaar per sessie in `localStorage`:
  - tijdstempels van schermwissels;
  - uitkomst van de toestemming;
  - tijd tot de eerste meting;
  - per activatie: punt, automatisch of handmatig, afstand en nauwkeurigheid op dat moment.
- **Geen volledige GPS-route opslaan** (AVG). Wel een optie `logRoute: false` in de config voor als deelnemers expliciet toestemming geven.
- Knop in het testleider-menu: **exporteer als CSV/JSON** (deel- of downloadknop).

### Klaar als (meetbaar)
- [ ] Op de testroute gaan alle 5 punten automatisch open, in minstens 4 van de 5 rondes.
- [ ] Gemiddelde afstand bij activatie ≤ 25 m; geen enkel verkeerd punt opent.
- [ ] Eerste meting binnen 15 s na toestemming.
- [ ] Werkt op iPhone Safari én Android Chrome; scherm blijft aan.
- [ ] "Ik ben er" werkt bij geweigerde toestemming.
- [ ] Logboek exporteren werkt.

## Fase 2 · Schermen en punt 4

- `data/content.json` met alle teksten per scherm. Die exporteert Claude (in de chat) uit de Figma-midfi; niet zelf schrijven.
- Componenten als herbruikbare HTML/JS: App-kop, Actiebalk, Audio (alleen een balk, geen echte audio nodig), Optie (standaard/gekozen/goed/fout), Keuzeveld + blad, Bewijsstuk-kaart, Fotovak.
- Punt 4 helemaal werkend:
  - de lus lopen → aankomen → verhaal → dossier (4 stukken) → koppelen → kies de reden → antwoord → naar nu;
  - inclusief foutpad (−2), hints (−2/−3) en "na 3 fouten antwoord tonen".
- Score-regel: alleen de laatste stap van een opdracht geeft +10; stap 1 is een denkstap zonder punten. Het scherm "Herkennen" uit de midfi wordt **"Je bent er"** (locatie).

## Fase 3 · Hele route

- Punt 1, 2, 3, 5 met hun opdrachtvormen:
  - tik op de tekening (vondstkaart);
  - lagen koppelen (bodemprofiel);
  - kies er twee (kaarten 1100/1400);
  - fototegels kiezen;
  - meerkeuze.
- Eindvraagstuk in het museum, route klaar met "beter dan …%" (voorlopig nepgetal) en waterstandgrafiek, stelling met tekstveld (alleen lokaal opgeslagen).
- Voortgang bewaren in `localStorage`: als de pagina herlaadt, ga je verder waar je was.

## Fase 4 · Testklaar

- Testleider-menu (verborgen, bijv. 3× tikken op het logo):
  - spring naar elk scherm;
  - reset de sessie;
  - exporteer het logboek;
  - wissel de route.
- Werkt bij slecht bereik: service worker die de app en afbeeldingen vooraf opslaat.
- Een korte testcheck op het eiland zelf, minimaal één keer, vóór de echte test.

## Fase 5 · Na het testen (verzamelfase)

Hier komt alle functionaliteit die tijdens het testen wordt bedacht. Pas oppakken na fase 4, of eerder als een test laat zien dat het nodig is.

1. **Echte kaart in plaats van de schetskaart.** Leaflet met een achtergrondkaart van PDOK (BRT-achtergrondkaart of luchtfoto, gratis, Nederlands). Toont de punten, de route, je positie met nauwkeurigheidscirkel en "Ik ben er"-status. De schetskaart blijft als terugval bij geen bereik. Kaarttegels van het routegebied vooraf opslaan in de service worker, zodat het op het eiland werkt.

## Later (niet nu) · Beeldherkenning

Pas na fase 1–3, als losse proef met één goed herkenbaar object (bijv. de kerk op de Middelbuurt of de paalwering), niet de terp of het dijkje. Locatie blijft dan de basis en beeldherkenning een extra.

---

## Huisstijl (uit de style guide)

**Kleuren**

| token | licht | gebruik |
|---|---|---|
| `--surface` | #FFFFFF | paginagrond |
| `--surface-alt` | #F5F5F5 | blokken, tegels |
| `--surface-brand` | #007D96 | app-kop, actiebalk, "Naar nu"-scherm |
| `--surface-signal` | #3CC86E | "Goed"-balk; tekst erop altijd zwart |
| `--ink` | #000000 | tekst |
| `--ink-muted` | #595959 | metadata, bijschriften |
| `--accent-text` | #007D96 | links |
| `--on-brand` | #FFFFFF | tekst op blauw |
| `--line` | #CBCBCB | scheidingslijnen |
| `--focus` | #005FCC | focusring 2px, 2px afstand |

**Letter:** alleen Inter (Google Fonts).

| stijl | maat / regel | gewicht | extra |
|---|---|---|---|
| schermtitel (heading-3-m) | 32 / 1 | 500 | letterspatiëring −0.96px |
| tussenkop (heading-6-m) | 18 / 1 | 500 | |
| tekst (body-m) | 16 / 1.4 | 400 | |
| nadruk | 16 / 1.4 | 700 | |
| intro | 20 / 1.2 | 400 | |
| knop | 18 / 1.4 | 400 | |
| klein | 14 / 1.4 | 400 | |
| bovenregel (eyebrow) | 14 / 1 | 500 | +0.56px, hoofdletters |

Alle schermtitels zijn even groot (32px). De app-kop staat in normale letters (18px, 500): "Punt 4" + "/5" in Regular.

**Vorm:**
- alles haaks, behalve knoppen: primaire knop radius 40px, secundaire 999px;
- pijlcirkel 48px, ook de minimale tikgrootte;
- maten 8/16/24/32/40; paginamarge 16px;
- geen schaduwen en geen verlopen.

**Regels:**
- één primaire knop per scherm, altijd in de blauwe actiebalk;
- goed/fout nooit alleen met kleur, maar ook met een icoon (vinkje/kruis) en tekst;
- tekstcontrast minimaal 4,5:1.

**Assets:** `assets/logo.svg` (wit vlak + woordmerk met waterlijn; niet natekenen of omkleuren) en `assets/icons/` (eigen iconen van museumschokland.nl, gevuld; `play.svg` komt uit Material Symbols Sharp).

## Open beslissingen (Bart)

1. **GitHub-account** voor GitHub Pages: heb ik dat? Zo niet: Netlify Drop als alternatief.
2. **Testroute:** welke vijf plekken in mijn buurt voor de droge test?
3. **Punten op Schokland:** coördinaten met Bas. Punt 1 staat nog dubbel: fuik in het museum (lo-fi) of rivierduin Zuidpunt (conservatordocument).
4. **Straal:** 35 m als start; na de testroute bijstellen. Punten op het eiland liefst ≥ 100 m uit elkaar.
5. **Logboek:** wat wil ik meten voor mijn verslag? Voorstel: activatie (auto/handmatig), tijd per punt, hints/fouten per opdracht.

## Werkwijze met Claude Code

- Start met: *"Lees plan.md. Voer fase 0 uit en stop daarna."*
- Na elke fase: ik test op mijn telefoon, daarna pas de volgende fase.
- Commit per fase met een duidelijke boodschap. Houd een kort `CHANGELOG.md` bij; dat helpt bij mijn ontwerpverslag.
