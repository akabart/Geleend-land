# Testcheck op het eiland

Korte controle van de app op de testroute, vóór de echte test met de doelgroep. Bron: `plan.md` (fase 0, 1 en 4).

## Vooraf thuis

- [ ] Coördinaten van de route staan ingevuld in `data/route-schokland.json` (of `data/route-test.json` voor een droge test). Zolang ze `null` zijn, toont de app een melding.
- [ ] De app één keer online geopend via de HTTPS-link, zodat hij offline werkt (service worker).
- [ ] Telefoon opgeladen.
- [ ] Testmodus uit: de link bevat geen `?debug=1`.

## Bij aankomst

- [ ] HTTPS-link openen op de iPhone (Safari) en de app ziet er goed uit.
- [ ] Locatie-toestemming geven: kies "Tijdens gebruik".
- [ ] Controleer dat "Nauwkeurige locatie" aan staat (Instellingen › Privacy en beveiliging › Locatievoorzieningen › Safari-websites).
- [ ] Scherm blijft aan tijdens het lopen (Wake Lock). Lukt dat niet, dan verschijnt een tip.

## Per punt

Herhaal dit voor elk van de 5 punten.

- [ ] Het punt opent automatisch bij het naderen.
- [ ] Afstand bij openen: ongeveer binnen de straal (35 m, of de straal van het punt).
- [ ] Nauwkeurigheid bij openen: 30 m of minder.
- [ ] "Ik ben er" was nodig: ja / nee. Noteer het punt als het nodig was.
- [ ] Na openen trilt de telefoon (waar ondersteund) en verschijnt "Je bent er".

## Meetbare criteria (plan.md, fase 1)

- [ ] Op de testroute gaan alle 5 punten automatisch open, in minstens 4 van de 5 rondes.
- [ ] Gemiddelde afstand bij activatie ≤ 25 m; geen enkel verkeerd punt opent.
- [ ] Eerste meting binnen 15 s na toestemming.
- [ ] Werkt op iPhone Safari én Android Chrome; scherm blijft aan.
- [ ] "Ik ben er" werkt bij geweigerde toestemming.
- [ ] Logboek exporteren werkt.

## Offline

- [ ] Halverwege de route: vliegtuigmodus aan. De app blijft werken (verder lopen, punten openen).
- [ ] Na de test: vliegtuigmodus weer uit.

## Na afloop

- [ ] Testleider-menu openen: 3× tikken op het logo.
- [ ] Logboek exporteren (CSV of JSON) en bewaren.
- [ ] Sessie resetten via het testleider-menu, zodat de volgende tester met een schone app begint.
- [ ] Het eiland-resultaat noteren: wat werkte, wat niet, en welke punten handmatig openden.
