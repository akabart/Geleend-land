1. Doel = punt 0 (straal 35), simulate 2× op de puntlocatie met accuracy 5 → precies één geo:arrived {pointId, mode:'auto'}.
2. Binnen, buiten (≈90 m), binnen → geen arrived; nog één keer binnen → arrived.
3. 2× binnen met accuracy 40 (accuracyMax 30) → geen arrived; wel geo:weak {reason:'accuracy'}, één keer.
4. Binnen (acc 5), binnen (acc 40), binnen (acc 5) → geen arrived (teller gereset).
5. Doel = punt 1, metingen op punt 0 (≈111 m ervandaan) → geen arrived, wel geo:distance met pointId van punt 1.
6. Na arrived nog 2× binnen → geen tweede arrived; setTarget(1) en 2× op punt 1 → arrived met pointId 2.
7. Doel met lat/lng null + metingen → geen geo:distance en geen auto-arrived; arriveManually() → arrived {mode:'manual', meters:null}; tweede arriveManually() → false.
8. Nep-watchPosition: twee callbacks met dezelfde timestamp en positie → readings === 1 en geen arrived; daarna nieuwe timestamp → arrived.
9. Eerste echte meting → precies één geo:permission granted en één geo:first-fix {ms}; firstFixMs niet null. Fout code 1 → denied en clearWatch aangeroepen; daarna start() → geen nieuwe watchPosition.
10. Fout code 3 (TIMEOUT) → geo:weak 'timeout', geen denied, watch loopt door. Met weakTimeoutMs = 50 en geen meting → geo:weak 'timeout' na ±50 ms; goede meting daarna → geo:ok.
11. Zonder navigator.geolocation: start() → geo:permission {state:'unavailable'}. simulate() zonder start() → geo:position {simulated:true}, nooit timeout-melding, geen geo:first-fix.
12. roundDistance: −3→0, 97→95, 98→100, 100→100, 102→100, 156→160, NaN→0. haversine (52.6,5.7)→(52.601,5.7) ≈ 111,19 m. normalizeRoute: ontbrekende straal → standaardStraal, null-punt → missingCoords true, dubbel id of lege punten → Error.
13. log.js: na geo:first-fix precies één entry 'first-fix'; geo:position zonder logRoute → geen 'position'-entry; met logRoute true → wel.
