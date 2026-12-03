# Uitbreidingen en de eerste: Woningen

Een uitbreiding is een toepassing bovenop het platform met een eigen tabblad naast Eigenschappen, Issues en Botsingen
(issue 9, laag 4). De eerste is **Woningen**: een wijk ontwerpen, per kavel een woningtype kiezen en bij dat type de opties.

## Uitbreidingen in de viewer

`viewer/src/extensions/index.ts` is de lijst. Een uitbreiding heeft een `id` (ook de sleutel van de tabtitel,
`tab_<id>`), zegt met `beschikbaar(host)` of de host biedt wat ze nodig heeft, en levert een `Panel`. Dat paneel krijgt:

| Wat | Waarvoor |
|---|---|
| `host` | de hostlaag; eigen gegevens bewaart een uitbreiding via een eigen deel daarvan (`host.woningen`) |
| `modellen` | de modellen van het project |
| `overlay` | eigen three.js-objecten in het 3D-beeld tonen (`toon`), de camera erop richten (`passend`) en horen welk object een klik raakte (`opKlik`, op `userData.overlayId`) |
| `hoofd` | het vlak over het 3D-beeld, voor een eigen tekening (via een portal) |
| `modelAan(sleutel)` | een model van het project aanzetten in het beeld |

De uitbreidingen zijn nu meegebouwd in de viewer. Een eigen frame per uitbreiding, een openbare API en gebeurtenissen
(lagen 1 tot en met 3 van issue 9) zijn er nog niet.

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
