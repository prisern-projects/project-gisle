# Gisle

Android-app som finner billige middager hver dag ut fra ukens kundeaviser i norske matbutikker
(REMA 1000, Kiwi, Extra, Prix, Bunnpris, Meny, Spar, Joker, Obs, Mega m.fl.).

## Installere
1. Åpne **Releases** for dette repoet på telefonen og last ned nyeste `Gisle-x.y.z.apk`.
2. Åpne filen og tillat installering fra nettleseren når Android spør.
3. Åpne **Gisle** fra app-skuffen.

## Funksjoner
- **Middag:** ukemeny med de billigste middagene ut fra ukens tilbud, med oppskrift og pris per porsjon.
  «Ny meny» gir en ny uke, og hver dag kan byttes.
- **Handleliste:** alt du trenger for uka, enten alt i den billigste butikken eller billigste tilbud per vare.
  Huk av mens du handler.
- **Tilbud:** alle mat-tilbud i kundeavisene, filtrert på butikk og sortert på rabatt, kilopris eller pris.
- **Sammenlign:** søk på en vare og se ukens beste tilbud i hver butikk.
- **Innstillinger:** område, antall porsjoner, hvilke butikker du handler i.

## Prisdata
Tilbudene hentes fra kundeavisene via Tjek, tjenesten bak Mattilbud. Det er et uoffisielt grensesnitt
uten nøkkel, så det kan endre seg. Appen husker tilbudene i 6 timer, og viser forrige henting hvis
den ikke får kontakt. Varer som ikke er på tilbud, regnes med en anslått vanlig lavpris (`normal` i
`web/js/recipes.js`).

## Oppdateringer
Appen sjekker siste GitHub Release hver gang den åpnes. Når det finnes en nyere versjon vises
**Oppdater nå**. Trykk på den, og deretter *Oppdater* i Android-dialogen.

## Lage en ny versjon
1. Endre koden.
2. Øk `VERSION` (f.eks. `0.2.0` → `0.2.1`) og legg til en `## [0.2.1]`-seksjon i `CHANGELOG.md`.
3. Push til `main`. GitHub Actions bygger APK-en og publiserer Release `v0.2.1`.

Uten Gradle/Android SDK kan APK-en også bygges med `scripts/build-local.sh` (se skriptet).

## Prosjektstruktur
- `web/` – appens skjermer (HTML/CSS/JS), pakket inn i APK-en
  - `web/js/tjek.js` – henter og tolker tilbud fra kundeavisene
  - `web/js/recipes.js` – middagene, ingrediensene og vanlige priser
  - `web/js/planner.js` – prisberegning, ukemeny og handleliste
- `app/` – Android-innpakningen (WebView, nettverk, oppdatering)
- `VERSION`, `CHANGELOG.md` – versjon og endringsnotater
- `signing/` – nøkkelen alle versjoner signeres med (må være den samme for at oppdateringer skal installeres)

Forhåndsvis i nettleser: `cd web && python3 -m http.server 8000`.
