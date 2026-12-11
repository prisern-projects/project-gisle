# Gisle

Android-app som finner de billigste middagene hver dag. Den viser tilbud i norske matbutikker og
sammenligner priser på tvers av kjedene (REMA 1000, Kiwi, Extra, Meny, Spar, Bunnpris, Joker, Obs, Oda m.fl.).

## Funksjoner
- **Middag:** ukemeny med de billigste middagene ut fra dagens priser, med oppskrift og pris per porsjon.
  «Ny meny» gir en ny uke, og hver dag kan byttes.
- **Handleliste:** hele pakninger for uka, enten alt i den billigste butikken eller billigste butikk per vare.
  Huk av mens du handler.
- **Tilbud:** varer som nå er minst 10 % under vanlig pris (median siste 60 dager), filtrert på kjede.
- **Sammenlign:** søk på en vare og se billigste treff i hver kjede og pris per kilo.
- **Innstillinger:** API-nøkkel, antall porsjoner, hvilke butikker du handler i.

## Prisdata
Prisene kommer fra [Kassalapp](https://kassal.app/api). Lag en gratis konto der, opprett en API-nøkkel og
lim den inn under Innstillinger i appen. Nøkkelen lagres bare på telefonen. Appen husker prisene i 12 timer.

Kassalapp har ikke egne tilbudsdata. «Tilbud» er derfor varer der dagens pris er klart lavere enn
prishistorikken. Kampanjer som «3 for 2» og medlemspriser (Trumf, Æ, Coop-medlem) kommer ikke med.

## Installere
1. Åpne **Releases** for dette repoet på telefonen og last ned nyeste `Gisle-x.y.z.apk`.
2. Åpne filen og tillat installering fra nettleseren når Android spør.
3. Åpne **Gisle** fra app-skuffen.

## Oppdateringer
Appen sjekker siste GitHub Release hver gang den åpnes. Når det finnes en nyere versjon vises
**Oppdater nå**. Trykk på den, og deretter *Oppdater* i Android-dialogen.
(Repoet må være offentlig for at appen skal se nye versjoner.)

## Lage en ny versjon
1. Endre koden.
2. Øk `VERSION` (f.eks. `0.1.0` → `0.1.1`) og legg til en `## [0.1.1]`-seksjon i `CHANGELOG.md`.
3. Push til standardgrenen. GitHub Actions bygger APK-en og publiserer Release `v0.1.1`.

## Prosjektstruktur
- `web/` – appens skjermer (HTML/CSS/JS), pakket inn i APK-en
  - `web/js/recipes.js` – middagene og ingrediensene (legg til eller endre retter her)
  - `web/js/planner.js` – prisberegning, ukemeny og handleliste
  - `web/js/api.js` – Kassalapp-oppslag
- `app/` – Android-innpakningen (WebView, oppdatering)
- `VERSION`, `CHANGELOG.md` – versjon og endringsnotater
- `signing/` – nøkkelen alle versjoner signeres med (må være den samme for at oppdateringer skal installeres)

Forhåndsvis i nettleser: `cd web && python3 -m http.server 8000`.
