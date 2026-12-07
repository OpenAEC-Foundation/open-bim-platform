# Uitbreidingen: Tekeningen, Assets en Woningen

Een uitbreiding is een toepassing bovenop het platform met een eigen tabblad naast Eigenschappen, Issues en Botsingen
(issue 9, laag 4). Er zijn er drie:

- **Tekeningen**: de PDF's van de modelmap naast het model, gekoppeld aan een verdieping, zoals in Dalux.
- **Assets**: een assetregister op het model, met onderhoud, conditie, meldingen en documenten (issue 10).
- **Woningen**: een wijk ontwerpen, per kavel een woningtype kiezen en bij dat type de opties.

Wat Dalux heeft en wat het platform daarvan heeft, staat in [de vergelijking met Dalux](dalux.md).

## Uitbreidingen in de viewer

`viewer/src/extensions/index.ts` is de lijst. Een uitbreiding heeft een `id` (ook de sleutel van de tabtitel,
`tab_<id>`), zegt met `beschikbaar(host)` of de host biedt wat ze nodig heeft, en levert een `Panel`. Dat paneel krijgt:

| Wat | Waarvoor |
|---|---|
| `host` | de hostlaag; eigen gegevens bewaart een uitbreiding via `host.opslag` (zie Opslag per uitbreiding) of een eigen deel (`host.woningen`), PDF's komen uit `host.documenten` |
| `modellen` | de modellen van het project |
| `overlay` | eigen three.js-objecten in het 3D-beeld tonen (`toon`), de camera erop richten (`passend`) en horen welk object een klik raakte (`opKlik`, op `userData.overlayId`) |
| `hoofd` | het vlak over het 3D-beeld, voor een eigen tekening (via een portal) |
| `modelAan(sleutel)` | een model van het project aanzetten in het beeld |
| `beeld` | wat een uitbreiding met de modellen mag: de camera lezen, zetten en volgen, een punt op een model laten aanklikken (`prikPunt`), een element selecteren, het midden van elementen, elementen kleuren, elementen per IFC-klasse opzoeken, en de indeling: het vlak over het 3D-beeld of ernaast (`indeling("naast")`) |
| `selectie` | het element dat in het beeld geselecteerd is |

De uitbreidingen zijn nu meegebouwd in de viewer. Een eigen frame per uitbreiding, een openbare API en gebeurtenissen
(lagen 1 tot en met 3 van issue 9) zijn er nog niet.

## Opslag per uitbreiding

Een uitbreiding bewaart haar gegevens als één JSON-document per project, met dezelfde revisie als de wijk van Woningen:
wie verouderd bewaart, krijgt `revisie_verouderd` en de viewer biedt opnieuw laden aan. De viewer bewaart zelf, kort na
elke wijziging (`viewer/src/extensions/opslag.ts`).

| Waar | Lezen | Bewaren | Opslag |
|---|---|---|---|
| Lokaal | `GET /lokaal/uitbreidingen/<id>` | `PUT /lokaal/uitbreidingen/<id>` met `{gegevens, revisie}` | `.uitbreidingen/<id>.json` in de projectmap |
| SuperCloud | `openaec_bim.api_coordinatie.uitbreiding(map, uitbreiding)` | `…uitbreiding_bewaar(map, uitbreiding, gegevens, revisie)` | DocType `BIM Uitbreiding`, één per project en uitbreiding |
| Werkplek | `bim.uitbreiding {uitbreiding}` | `bim.uitbreiding_bewaar {uitbreiding, gegevens, revisie}` | via de gastpagina |

Een id bestaat uit kleine letters, cijfers, `-` en `_` (hoogstens 40 tekens); hoogstens 4 MB per document. In de
SuperCloud leest wie de modelmap mag lezen en bewaart wie erin mag schrijven; in het auditlog komt per bewaring een regel
`<id> bewaard` met de revisie en de grootte.

De PDF's van de modelmap (ook in submappen) komen uit `GET /lokaal/documenten` en `GET /lokaal/document?sleutel&versie`,
in de SuperCloud uit `openaec_bim.api.documenten(map)`, en in de werkplek uit `bim.documenten` en `bim.document_laad {bron}`.
De bytes haalt de gastpagina met `openaec_bim.api.document_adres(bestand, versie)`: een kortlevend leesadres, alleen voor
een PDF met leesrecht, zoals bij de delen van een model (de werkplek-app opent zelf geen bestanden).

## Tekeningen

![Een plattegrond naast het model, met de camera en de assets op de tekening](schermen/tekeningen-naast-model.jpg)

- **Tekeningen van de modelmap.** Elke PDF in de modelmap of een submap is een tekening, gegroepeerd per submap. Een
  tekening opent links naast het 3D-beeld; slepen verschuift, scrollen zoomt.
- **Koppelen aan het model**, zoals in Dalux: klik een punt op de tekening en daarna hetzelfde punt in het model, twee
  keer. Daaruit volgen de schaal, de draaiing en de verschuiving tussen tekening en plattegrond, en het vloerpeil (de
  hoogte van de aangeklikte punten). Ruimtes (IfcSpace) zitten bij het aanklikken niet in de weg. Het paneel toont de
  schaal (1:100) als controle. De verdieping raadt de viewer uit de bestandsnaam; je kiest hem ook zelf.
- **Rondlopen vanaf de tekening.** Een groene stip met een kijkhoek toont waar de camera staat en waarheen hij kijkt, en
  volgt elke beweging. Een klik op de tekening zet de camera daar op ooghoogte (1,6 m boven het vloerpeil), met dezelfde
  kijkrichting.
- **Het model op de tekening.** Het geselecteerde element staat als ruit op de tekening, als het op die verdieping ligt.
  Met **Assets op de tekening tonen** staan ook de assets van het register erop, met hun code.
- **Issues op de tekening.** De issues van de verdieping staan als punaise op de tekening: een issue dat op de tekening
  gezet is op zijn eigen plek, elk ander issue op de plek van zijn elementen. Een klik op een punaise toont het issue en
  zet de camera erbij; **Issue openen** gaat naar het tabblad Issues. Met **Issue op de tekening zetten** klik je de
  plek aan en vul je titel, soort en beschrijving in (het opleverpunt van Dalux Field). Het issue is een gewoon
  BCF-topic, met als standpunt de camera op die plek; de plek zelf staat bij de gegevens van Tekeningen en geldt voor
  elke tekening van die verdieping. Alleen in een omgeving met issues (de SuperCloud), niet lokaal.

![Issues als punaise op de plattegrond, met het gekozen issue in het paneel](schermen/issues-op-tekening.jpg)

- **De tekening in 3D.** Met **Tekening in 3D tonen** ligt een plattegrond als vlak op het vloerpeil in het model. Het
  papier is doorzichtig: alleen de lijnen en vlakken van de tekening liggen over het model. Meer tekeningen kunnen
  tegelijk in 3D staan (hoogstens 12), ook als een andere tekening open is; van een PDF is dat de eerste pagina.
- **Doorsneden en gevels rechtop.** Met **Koppelen als doorsnede of gevel** klik je twee punten op de tekening en
  dezelfde twee in het model, op de gevel of langs de snijlijn. De tekening komt rechtop op de lijn door die twee punten
  te staan, van het eerste naar het tweede punt, zodat links op de tekening links in beeld is. De groene stip toont de
  camera in het vlak van de tekening (de plek langs de gevel en de hoogte); een klik op de tekening zet de camera 8 m
  recht voor dat punt. Assets en issues staan alleen op plattegronden.
- Een koppeling hoort bij het bestand, niet bij de versie: een nieuwe revisie van de PDF houdt haar koppeling.
- **Plattegronden uit het model.** Bij het omzetten snijdt de kern per verdieping een plattegrond uit het IFC (met
  IFClite, 1,2 m boven het vloerpeil). Ze staan bovenaan de lijst onder **Uit het model** en zijn vanzelf gekoppeld: de
  plek op het vel komt uit het model, dus aanklikken hoeft niet. Ook zonder PDF is er zo een tekening per verdieping.
  Een model dat voor deze versie is omgezet, krijgt ze na opnieuw omzetten.

![Een plattegrond die uit het model gesneden is, met de camera erop](schermen/plattegrond-uit-model.jpg)

![De tekening als vlak in het model](schermen/tekeningen-in-3d.jpg)

![Een geveltekening rechtop op de gevel, met een plattegrond in het model](schermen/gevel-in-3d.jpg)

De plattegronden staan naast de delen van het model (`plattegrond-<n>.svg`) en in `index.json` onder `plattegronden`:
per plattegrond de naam, de verdieping (GlobalId en naam), het vloerpeil, de schaal (1:100, bij grote gebouwen 1:200 of
1:500), de maat van het vel en twee koppelpunten. De viewer leest ze als een deel (`laad(bron, naam)`); de keuze voor
IFClite en de meting staan in [metingen/2026-ifclite-plattegronden.md](metingen/2026-ifclite-plattegronden.md).

Gegevens (`viewer/src/extensions/tekeningen/koppeling.ts`), onder de id `tekeningen`:
(Van een plattegrond uit het model wordt alleen `in3d` bewaard, onder `<sleutel van het model>#<GlobalId van de verdieping>`.)


    {"versie": 1, "koppelingen": {"<sleutel van de PDF>": {
       "verdieping": "01 eerste verdieping", "hoogte": 3.2, "in3d": false,
       "punten": [{"blad": [u, v], "model": [x, y]}, {"blad": [u, v], "model": [x, y]}]}},
     "plekken": {"<guid van het issue>": [x, y, z]}}

Een doorsnede of gevel heeft daarnaast `"vlak": {"oorsprong": [x, y], "richting": [dx, dy]}`; haar `punten` zetten het
vel dan tegen het vlak (de afstand langs de richting en de hoogte) in plaats van tegen de plattegrond.

`blad` is in PDF-punten vanaf linksboven, `model` in IFC-wereldcoördinaten.

## Assets

![Het assetregister, met het model gekleurd op staat](schermen/assets-register.jpg)

- **Overnemen uit het model.** Kies welke soorten elementen assets worden, per categorie met haar IFC-klassen
  (luchtbehandeling, verwarming, luchtroosters, verlichting, elektra, brandveiligheid, sanitair, liften en deuren,
  ruimtes). Elementen die al een asset hebben, blijven zoals ze zijn. Merk en type komen uit
  `Pset_ManufacturerTypeInformation`, serienummer en installatiedatum uit `Pset_ManufacturerOccurrence`, de garantie uit
  `Pset_Warranty`, de verdieping uit het model. Een code krijgt het voorvoegsel van de categorie (LBK-01, LR-02).
- **Of één element.** Selecteer een element in het beeld; heeft het nog geen asset, dan maakt **Maak asset** er een.
- **Onderhoud.** Elke categorie heeft een interval in maanden, dat elke asset van die categorie meekrijgt (zoals de
  onderhoudstaken per product in Dalux Handover). Het volgende onderhoud is het interval na het laatst vastgelegde
  onderhoud, of na de installatie.
- **Staat.** Per asset: storing (een open melding of status storing), onderhoud achterstallig, onderhoud binnenkort
  (binnen 30 dagen), in orde, onderhoud onbekend (een interval zonder datum) of buiten bedrijf. Bovenaan staan de aantallen
  per staat, die ook filteren; het model kleurt op staat.
- **Per asset**: code, naam, categorie, status, merk, type, serienummer, verdieping, installatiedatum, garantie, interval,
  conditie volgens NEN 2767 (1 tot 6), meldingen (melden en afhandelen), het onderhoudslogboek, gekoppelde documenten uit de
  modelmap (handleidingen, keuringen) en notities. Een klik op een asset selecteert haar element; een klik op een element
  opent zijn asset.
- **Exporteren** naar CSV, met puntkomma's zoals Nederlandse spreadsheets verwachten.

![Een asset met een open melding](schermen/assets-detail.jpg)

Een asset hangt aan haar element met het bestand en de GlobalId, dus niet aan een versie: in een nieuwe versie van het
model met dezelfde GlobalIds staat ze nog bij hetzelfde element. Gegevens (`viewer/src/extensions/assets/register.ts`),
onder de id `assets`: `{"versie": 1, "categorieen": [...], "assets": [...]}`, hoogstens 5000 assets.

## Woningen

![De plattegrond van een wijk](schermen/woningen-plattegrond.jpg)

- **Wijk ontwerpen.** In de plattegrond (noorden boven) staan de kavels. **Kavel toevoegen** zet er één neer, **Rij
  toevoegen** een rij woningen van één type in één keer, aaneengebouwd of met een strook ertussen. Een kavel versleep je
  (met Shift op hele meters); de maat, de plek en de draaiing staan ook als getallen in het paneel. Slepen op de grond
  verschuift het beeld, scrollen zoomt.
- **Woningtypes.** De catalogus begint met een rijwoning, een twee-onder-een-kap en een vrijstaande woning. Een type heeft
  een naam, kleur, breedte, diepte, aantal bouwlagen, dak (zadel, plat, lessenaar), basisprijs en eventueel het IFC-model
  van dat type uit de modelmap (**Toon het model van dit type** zet het aan in het beeld).
- **Opties.** Elk type heeft zijn eigen opties met een prijs. Een optie kan iets aan de woning toevoegen: een uitbouw
  achter, een dakkapel (voor of achter), een garage aan de zijgevel, een extra verdieping of zonnepanelen; zonder dat is
  het alleen een prijs (een keuken, een afwerking). Van opties die niet samengaan (twee uitbouwen, twee garages, twee
  dakkapellen aan dezelfde kant) blijft er één staan.
- **Per kavel** kies je het type en de opties; de prijs van de woning telt mee. Een kavel is vrij, in optie of verkocht,
  met de naam van de koper.
- **3D.** De wijk als massa's in het 3D-beeld: de grond in de kleur van de status, de woning met haar opties. Een klik op
  een woning opent haar kavel.
- **Cijfers.** Aantal woningen en kavels, de som van alle woningen, wat verkocht is, en de aantallen per status.
- **Waarschuwingen.** Een woning die met haar opties niet op de kavel past (te breed, te diep), en kavels die elkaar
  overlappen.

![De wijk in 3D, met een kavel gekozen](schermen/woningen-3d.jpg)

### Gegevens

Eén wijk per project, als één JSON-document (`viewer/src/extensions/woningen/wijk.ts`):

    {"versie": 1, "naam": "De Hoef",
     "types":  [{"id", "naam", "breedte", "diepte", "bouwlagen", "dak", "prijs", "kleur", "model",
                 "opties": [{"id", "naam", "prijs", "effect": {"soort": "uitbouw", "diepte": 2.4} | null}]}],
     "kavels": [{"id", "nummer", "x", "y", "breedte", "diepte", "rotatie", "type", "opties": ["<optie-id>"],
                 "status": "vrij" | "optie" | "verkocht", "koper"}]}

Lengtes in meters, prijzen in hele euro's, hoeken in graden (tegen de klok in). `(x, y)` is het midden van de voorkant
van de kavel, de straatkant; de woning staat 3 m van de straat. Bij het laden leest de viewer de wijk na (`leesWijk`):
onbekende velden vallen weg, getallen komen binnen hun grenzen, een keuze voor een optie die het type niet meer heeft
vervalt. Hoogstens 2000 kavels, 100 types, 50 opties per type en 2 MB.

### Opslag

Bewaren gaat met de **revisie** die geladen was. Heeft iemand anders intussen bewaard, dan weigert de opslag met
`revisie_verouderd` en blijft de wijk zoals hij was; de viewer biedt dan opnieuw laden aan.

| Waar | Lezen | Bewaren | Opslag |
|---|---|---|---|
| Lokaal (`openbim-kern lokaal`) | `GET /lokaal/woningen` | `PUT /lokaal/woningen` met `{wijk, revisie}` | `woningen.json` in de projectmap |
| SuperCloud (`openaec_bim`) | `openaec_bim.api_coordinatie.woningen(map)` | `…woningen_bewaar(map, wijk, revisie)` | `BIM Project.woningen` en `woningen_revisie` |

Het antwoord is steeds `{wijk, revisie, mag_wijzigen}`; `wijk` is leeg zolang er niets bewaard is. In de SuperCloud leest
wie de modelmap mag lezen en bewaart wie erin mag schrijven; in het auditlog komt per bewaring een regel `wijk bewaard`
met de aantallen (types, kavels, woningen, verkocht), niet de hele wijk. De viewer vraagt het in de werkplek met de
berichten `bim.woningen` en `bim.woningen_bewaar {wijk, revisie}`; de gastpagina van de werkplek (in `openaec-bench`) moet
die twee nog doorgeven aan de API.

### Nog niet

- De massa's zijn een schets van het type (blok, dak, opties), niet het IFC-model zelf op de kavel.
- De wijk heeft een eigen assenstelsel, los van de coördinaten van de modellen.
- Geen kopersomgeving: wie de modelmap mag lezen, ziet alle kavels en kopers.
- Straten, groen en water tekenen kan nog niet.

## Nog niet, voor Tekeningen en Assets

- **De werkplek.** De gastpagina van de werkplek (in `openaec-bench`) geeft de berichten door vanaf de versie die deze
  bundel vastpint; een klantsite heeft daarnaast deze versie van `openaec_bim` nodig.
- **De versiekoppeling.** Een asset volgt haar element op GlobalId; de terugval van de versiekoppeling (als een exporteur
  GlobalIds verandert) gebruikt het register nog niet.
- **Tekeningen**: doorsneden en aanzichten verticaal in het model zetten, automatisch een plattegrond snijden als er geen
  PDF is, issues als punaise op de tekening, markeringen en meten op de tekening, revisies van een tekening vergelijken.
- **Assets**: werkopdrachten naar het ERP, QR-codes op een asset, COBie inlezen en uitvoeren, een meldpagina zonder viewer.
