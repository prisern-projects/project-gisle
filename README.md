# Gisle

Android-app (Project Gisle).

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
- `app/` – Android-innpakningen (WebView, oppdatering)
- `VERSION`, `CHANGELOG.md` – versjon og endringsnotater
- `signing/` – nøkkelen alle versjoner signeres med (må være den samme for at oppdateringer skal installeres)

Forhåndsvis i nettleser: `cd web && python3 -m http.server 8000`.
