# Open BIM Platform

De open projectomgeving voor BIM: modellen samenvoegen en bekijken, botsingen controleren, issues bespreken en
tekeningen naast het model leggen. Het werkt rechtstreeks op de bestanden in je eigen opslag en bouwt op open
standaarden: IFC als bron, BCF 3.0 voor issues. Open source onder de LGPL.

![Een plattegrond uit het model naast het 3D-beeld, met de camera op de tekening](docs/schermen/plattegrond-uit-model.jpg)

## Wat je ermee doet

| | |
|---|---|
| **Modellen bekijken** | IFC-modellen van een modelmap samen in één beeld, per discipline. Grote modellen worden op de server omgezet en zo nodig gesplitst, zodat een gewone laptop ze opent. |
| **Botsingen controleren** | Een botsingsronde met regels en snelle keuzes, een werklijst met emmers en ernst, en per ronde wat nieuw is, blijft of weg is. Een bevestigde botsing wordt een issue. |
| **Issues bespreken** | Issues volgens BCF 3.0, met standpunten en schermafbeeldingen. Export en import als `.bcfzip` (2.1 en 3.0), en de BCF-API 3.0 voor controle- en ontwerpprogramma's. |
| **Tekeningen naast het model** | PDF's gekoppeld aan een verdieping, en plattegronden die de kern uit het model snijdt. Een klik op de tekening zet je daar in 3D; doorsneden en gevels staan rechtop in het model. |
| **Issues op de tekening** | De issues van een verdieping als punaise op de tekening, en een nieuw issue met een klik op de plek. |
| **Assets beheren** | Een assetregister uit het model: merk, type en serienummer uit het IFC, onderhoud met een interval, conditie volgens NEN 2767, meldingen en documenten. |
| **Versies volgen** | Elementen worden over modelversies heen gekoppeld, zodat issues en botsingen een nieuwe versie overleven. Elke wijziging staat in een auditlog. |

![Een geveltekening rechtop op de gevel in het 3D-model](docs/schermen/gevel-in-3d.jpg)

Wat er nog niet is (snijden en meten, goedkeuringsstromen, checklists voor de bouwplaats en meer) staat met een volgorde
in [Dalux en het platform](docs/dalux.md).

## In de OpenAEC SuperCloud

Het platform is gebouwd voor de [OpenAEC SuperCloud](https://open-aec.com/supercloud/): één omgeving per bureau, met
inloggen, opslag met rechten en versies (Storage), en de werkplek waarin de Open-tools in de browser draaien. Open BIM
Platform is daar een tegel op het startscherm. Je kiest een modelmap in Storage en dat is je project:

- de rechten van de map zijn de rechten van het project, er is geen aparte gebruikerslijst;
- de modellen blijven in de opslag van het bureau, het platform maakt er alleen afgeleiden van om ze te tonen;
- de viewer draait in een afgesloten sandbox en krijgt nooit een token: alles loopt via de werkplek, met de sessie van
  de gebruiker.

Zonder SuperCloud draait het ook: `openbim-kern lokaal <map>` opent een map met IFC-modellen op je eigen machine (zie
[Ontwikkelen](docs/ontwikkelen.md)). Issues en botsingen horen bij de klantsite en zijn er lokaal niet.

## Hoe het is opgebouwd

| Onderdeel | Map | Wat het doet |
|---|---|---|
| **Viewer** | `viewer/` | React en Vite met That Open (fragments) voor het 3D-beeld; uitbreidingen als eigen tabblad (Tekeningen, Assets, Woningen) |
| **BIM-kern** | `kern/` | de rekenkern (Python, IfcOpenShell) met een omzetter in Node: omzetten naar fragments, eigenschappen-index, koppelen van versies, botsingen, en plattegronden snijden met IFClite |
| **Platform-app** | `frappe/openaec_bim/` | de Frappe-app op de klantsite: projecten op modelmappen, issues (BCF), de BCF-API, botsingsrondes, het auditlog en de gegevens van de uitbreidingen |

De werkplekkant (de gastpagina en de bouwstap van de bundel) staat in `openaec-bench`.

## Documenten

| Document | Inhoud |
|---|---|
| [Ontwikkelen](docs/ontwikkelen.md) | de kern, de viewer en de platform-app lokaal starten, testen, meten en instellen |
| [Ontwerp](docs/superpowers/specs/2026-10-26-open-bim-platform-design.md) | doelen, architectuur, rechten, werkwijzen, roadmap, kosten |
| [Elementopslag en relatiegraaf](docs/superpowers/specs/2026-10-28-elementopslag-en-relatiegraaf.md) | opslag per element na fase 1, met een proef op echte modellen; besloten voor fase 2 |
| [Plan fase 0](docs/superpowers/plans/2026-10-26-fase-0-fundament.md) | kern, omzetten met splitsen, viewer, lokale route |
| [Plan fase 1a](docs/superpowers/plans/2026-10-28-fase-1a-werkplek.md) | platform-app `openaec_bim` en de viewer in de werkplek |
| [Meting fase 0](docs/metingen/2026-fase-0.md) | tijden en geheugen per stap, de viewer op het budget, de proef in de werkplek |
| [Plan fase 1b](docs/superpowers/plans/2026-10-29-fase-1b-coordinatie.md) | issues (BCF 3.0), BCF-API, versiekoppeling, auditlog, botsingen |
| [Conformiteit BCF-API](docs/bcf-conformiteit.md) | de paden van de BCF-API 3.0 op de klantsite, de test en de laatste uitslag |
| [Meting fase 1b](docs/metingen/2026-fase-1b.md) | de acceptatie van de coördinatie in de werkplek, tijden van koppelen en botsen |
| [Meting botsingen beoordelen](docs/metingen/2026-botsingen-beoordelen.md) | de werklijst voor botsingen in de werkplek: acceptatie, indeling in emmers en tijden op de demomodellen |
| [Uitbreidingen](docs/uitbreidingen.md) | eigen tabbladen op het platform: Tekeningen (PDF's gekoppeld aan een verdieping en plattegronden uit het model, naast het model), Assets (een assetregister op het model) en Woningen (een wijk met woningtypes en opties) |
| [Dalux en het platform](docs/dalux.md) | wat Dalux, ACC en Trimble Connect bieden, wat het platform daarvan heeft en de volgorde voor de rest |
| [IFClite voor de plattegronden](docs/metingen/2026-ifclite-plattegronden.md) | de keuze: fragments in de viewer, IFClite in de kern; de proef en de risico's |
| [Meting opschonen en splitsen](docs/metingen/2026-opschonen-en-splitsen.md) | de compacte STEP-index: geheugen en tijd van opschonen en splitsen, de winst op echte modellen |

## Waar het staat en waar het heen gaat

Fase 0 (het fundament: omzetten, splitsen, de viewer) en fase 1 (coördinatie: issues, de BCF-API, de versiekoppeling,
het auditlog en botsingen beoordelen) zijn gebouwd en in de werkplek geaccepteerd; de metingen staan hierboven. Daarna
kwamen de uitbreidingen Woningen, Tekeningen en Assets.

**Fase 1** maakt issues met BCF 3.0 als datamodel, direct gevolgd door de BCF-API 3.0, en een koppeling van elementen
over versies heen (op GlobalId, met een terugval als een exporteur GlobalIds verandert), zodat issues en botsingen een
nieuwe versie overleven; alles in een auditlog. **Fase 2** brengt de ISO 19650-werkwijze voor informatiecontainers
(staten, codes, controle en goedkeuring, met IDS als poort naar gepubliceerd), het vergelijken van versies per element
en de opslag per element: geometrie als meshes per hash met een manifest per versie (een nieuwe versie voegt alleen
haar nieuwe meshes toe), een tabel met alle relaties in de index en de eigenschappen kolomgericht per versie.

## Releases

De releases staan op [GitHub](https://github.com/OpenAEC-Foundation/open-bim-platform/releases), elk met de image van
de kern, de viewer als bundel en de platform-app.

Een tag `v<jaar>.<week>.<n>` (zoals `v2026.44.1`) op een commit van `main` publiceert een release volgens het
SuperCloud-contract (`openaec-supercloud/docs/apps-harmoniseren.md`), via `.github/workflows/release.yml`:

| Asset | Soort | Gebruik |
|---|---|---|
| `ghcr.io/openaec-foundation/open-bim-platform-api:<versie>` | rekenkern als clouddienst, `linux/amd64` en `linux/arm64` | `serve` (standaard) en `openbim-kern werker`, zie *Container* en *Instellingen* |
| `open-bim-platform-web-<versie>.tar.gz` | browsertool voor de werkplek (`/werkplek/app/bim/`) | relatieve base `./`, SRI op scripts en stylesheets, geen inline code |
| `openaec_bim-<versie>.tar.gz` | Frappe-app voor de klantsite | de map `openaec_bim/` met de bestanden die git bijhoudt |

Elk asset heeft `bron.json` (versie, tag, commit, licentie, broncode), `THIRD-PARTY-NOTICES.txt`, `COPYING` en
`COPYING.LESSER`; de tarballs ook `MANIFEST.sha256` en een `.sha256` ernaast. De tarballs zijn reproduceerbaar (vaste
volgorde, eigenaar 0, de tijd van de commit). `/v1/health` van een release-image noemt de tag (`release`).

```bash
git tag v2026.44.1 <commit op main>
git push origin v2026.44.1
```

Een pull request die de release raakt (de workflow, `kern/Dockerfile`, `scripts/release/`) bouwt alles zonder te
publiceren, met de assets als artefact van de workflow. De scripts zelf: `python -m pytest scripts/tests`.

## Licentie

LGPL-3.0-or-later: de GNU Lesser General Public License, versie 3 of later ([COPYING.LESSER](COPYING.LESSER)), als
aanvulling op de GNU General Public License, versie 3 ([COPYING](COPYING)). De onderdelen van derden met hun eigen
licenties staan in `THIRD-PARTY-NOTICES.txt` van elk release-asset.

Onderdeel van de [OpenAEC Foundation](https://github.com/OpenAEC-Foundation). Build free. Build together.
