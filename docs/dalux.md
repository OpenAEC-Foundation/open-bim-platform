# Dalux en het Open BIM Platform

Wat Dalux biedt, wat het platform daarvan heeft, en in welke volgorde de rest kan komen. De functies van Dalux komen uit
de productpagina's op dalux.com en de helpartikelen op support.dalux.com (december 2026); wat daar niet te bevestigen was,
staat er als *onbevestigd*.

Dalux bestaat uit vier producten op één projectomgeving:

- **Box**: de projectomgeving (CDE) met bestanden, goedkeuring, modellen, opmerkingen en botsingscontroles.
- **Field**: de bouwplaats, met taken, opleverpunten, checklists, keuringsplannen, veiligheid en dagrapporten.
- **Handover**: de as-built- en assetgegevens, overgedragen van de bouw naar het beheer.
- **FM**: het beheer, met assets, werkopdrachten, gepland onderhoud, een meldpunt en een portaal voor leveranciers.

**Legenda:** ✅ heeft het platform al · 🆕 nieuw met Tekeningen en Assets · ⬜ nog niet

## BIM en tekeningen samen (Dalux Box, Field en FM)

| Dalux | Platform | Waar |
|---|---|---|
| Een PDF aan een verdieping koppelen met 2 + 2 referentiepunten, met de nauwkeurigheid als controle | 🆕 met de schaal en de draaiing als controle | Tekeningen |
| Splitsweergave: de tekening naast 3D, met je positie en kijkrichting op de tekening | 🆕 | Tekeningen |
| Op de tekening klikken en daar in 3D staan | 🆕 | Tekeningen |
| De tekening als vlak in het 3D-model ("2D op 3D") | 🆕 | Tekeningen |
| Modelobjecten op de tekening ("3D op 2D") | 🆕 het geselecteerde element en de assets; nog niet alle objecten | Tekeningen |
| Doorsneden en aanzichten verticaal in het model zetten | 🆕 gekoppeld met 2 + 2 punten, rechtop in 3D, meer tekeningen tegelijk | Tekeningen |
| Een plattegrond die automatisch uit het model gesneden wordt als er geen PDF is | 🆕 per verdieping, bij het omzetten (IFClite in de kern), vanzelf gekoppeld | Tekeningen |
| Hyperlinks tussen tekeningen (een detailverwijzing opent het detail) | ⬜ | |
| Taken en opmerkingen met een plek op de tekening én een element in het model | 🆕 issues als punaise op de tekening, een issue maken met een klik; ⬜ markeringen (wolk, pijl, tekst) | Tekeningen |
| Documenten aan een object of een opgeslagen filter hangen, met een QR-code | 🆕 documenten aan een asset; geen QR-code | Assets |

## De BIM-viewer (Dalux Box, Field en Viewer)

| Dalux | Platform |
|---|---|
| Grote modellen, meerdere tegelijk | ✅ een geheugenbudget, splitsen boven 1,5 GB |
| Puntenwolken | ⬜ issue 4 |
| Kleuren op eigenschap of type | 🆕 kleuren op de staat van assets; ⬜ nog geen kleuren op een vrije eigenschap |
| Opgeslagen en gedeelde filters | ⬜ |
| Snijden (snelle snede, doos, doorsnede, verdieping) | ⬜ |
| Stramienlijnen in 3D | ⬜ |
| Meten: punt tot punt, kortste afstand, coördinaten | ⬜ |
| Botsingscontrole | ✅ botsingsrondes met regels, emmers, trends en naar issue |
| Versies van een model vergelijken, geschiedenis van een object | ⬜ fase 2 (vergelijken per element); de versiekoppeling is er al ✅ |
| Eigenschappen van een element | ✅ |

## Bestanden, revisies en goedkeuring (Dalux Box)

| Dalux | Platform |
|---|---|
| Bestanden met versies en rechten | ✅ OpenAEC Storage van de klantomgeving, het platform werkt erop |
| Werkgebied en gepubliceerd gebied, goedkeuringsstromen met een audittrail | ⬜ fase 2 (ISO 19650: staten, codes, controle en goedkeuring, IDS als poort); het auditlog is er al ✅ |
| Twee versies van een tekening vergelijken | ⬜ |
| Opmerkingen die een nieuwe versie overleven | ✅ issues en botsingen overleven een nieuwe modelversie (versiekoppeling) |
| BCF met andere programma's | ✅ BCF 3.0 als datamodel, de BCF-API 3.0 en BCF-zip in en uit (Dalux: BCF via Box-opmerkingen; een BCF-API is *onbevestigd*) |
| Vergaderingen met acties | ⬜ |
| Een API | ✅ de BCF-API; ⬜ een openbare platform-API (issue 9) |

## De bouwplaats (Dalux Field)

| Dalux | Platform |
|---|---|
| Opleverpunten en taken op tekening en model | 🆕 een issue op de tekening zetten; ⬜ foto's, een eigen lijst per ruimte, offline |
| Checklists met sjablonen en stoppunten | ⬜ |
| Keuringsplannen | ⬜ |
| Veiligheidsinspecties en waarnemingen | ⬜ |
| Dagrapport (personeel, materieel, weer) | ⬜ |
| TwinBIM: het model in augmented reality over de ruimte | ⬜ |
| Offline werken op een tablet | ⬜ |

## Oplevering en beheer (Dalux Handover en FM)

| Dalux | Platform | Waar |
|---|---|---|
| Assets aanmaken uit BIM-objecten, één per object, met de plek ingevuld | 🆕 per categorie van IFC-klassen, met merk, type, serienummer, installatie en garantie uit het IFC | Assets |
| Datasjablonen per classificatie (NL-SfB, Uniclass, ...) | ⬜ categorieën per IFC-klasse; nog niet per classificatie | |
| Onderhoud per product, gekopieerd naar elke asset | 🆕 een interval per categorie | Assets |
| Asset met plek in 2D en 3D, foto's, productgegevens en handleidingen | 🆕 plek in 3D en op de tekening, productgegevens, documenten; ⬜ foto's | Assets, Tekeningen |
| QR-code op een asset | ⬜ | |
| Werkopdrachten, terugkerend, met agenda en e-mail | ⬜ meldingen en een onderhoudslogboek per asset; werkopdrachten horen in het ERP (issue 10) | Assets |
| Conditiemeting | 🆕 NEN 2767 (1 tot 6) | Assets |
| Ruimtegegevens op de plattegrond bewerken | ⬜ | |
| Een meldpunt en een leveranciersportaal | ⬜ | |
| COBie inlezen en uitvoeren | ⬜ CSV-export van het register | Assets |
| Koppelingen die een nieuwe modelversie overleven | 🆕 op GlobalId; ⬜ de terugval van de versiekoppeling | Assets |

## Wat het platform heeft en Dalux niet

- Open standaarden als datamodel: BCF 3.0 en de BCF-API, IFC als bron, en open source (LGPL).
- Werkt op de bestanden in de eigen opslag van de klant, niet op een kopie bij een leverancier.
- Uitbreidingen met een eigen tabblad, zoals Woningen (een wijk met woningtypes en opties).

## Volgorde voor de rest

1. **De werkplek** (gedaan, openaec-bench#223): de gastpagina geeft de berichten van Tekeningen, Assets en Woningen
   door.
2. **Issues op de tekening** (gedaan): de issues van een verdieping als punaise, en een issue maken met een klik.
3. **Snijden en meten** in de viewer, en kleuren op een vrije eigenschap: dagelijks gereedschap.
4. **Assets naar het beheer**: werkopdrachten in het ERP, QR-codes, COBie, en de terugval van de versiekoppeling.
5. **Tekeningen verder**: doorsneden uit het model snijden (IFClite kan het), revisies vergelijken, markeringen.
6. **Checklists en keuringsplannen**, als eigen uitbreiding, met de plek op tekening en model zoals bij issues.
7. **Goedkeuring en ISO 19650** (fase 2 van het ontwerp).

## Het doel: een volledige omgeving, zoals ACC, Trimble Connect en BIMsight

De eigenaar wil dat het platform een volledige projectomgeving wordt, in de lijn van Autodesk Construction Cloud,
Trimble Connect (Tekla) en Tekla BIMsight. De techniek daarvoor: **fragments in de viewer, IFClite en IfcOpenShell in de
kern** (zie [metingen/2026-ifclite-plattegronden.md](metingen/2026-ifclite-plattegronden.md)). Onderstaande lijst komt
uit algemene kennis van die producten en is niet opnieuw tegen hun sites gecontroleerd.

| Wat die omgevingen bieden | Platform |
|---|---|
| Inloggen, projecten, rechten per map | ✅ via de SuperCloud (SSO, Storage); in de werkplek met de sessie van de gebruiker |
| Modellen samenvoegen en bekijken | ✅ |
| Botsingscontrole met regels, groepen en verloop | ✅ |
| Issues met standpunten, BCF in en uit | ✅ |
| Tekeningen naast het model, plattegronden uit het model | 🆕 |
| Assets en onderhoud | 🆕 |
| Snijden, meten, stramien, opgeslagen weergaven | ⬜ |
| Issues op de tekening | 🆕 |
| Opmerkingen en markeringen op tekeningen | ⬜ |
| Versies vergelijken (model en tekening) | ⬜ de versiekoppeling is er; IFClite kan op inhoud vergelijken |
| Goedkeuringsstromen, verzendstaten, ISO 19650 | ⬜ fase 2 |
| Modelcontrole op eisen (IDS, ILS) | ⬜ IFClite en IfcOpenShell kunnen IDS controleren |
| Vragen aan de ontwerper (RFI), vergaderingen, taken | ⬜ |
| Checklists, keuringen, dagrapport op de bouwplaats | ⬜ |
| Hoeveelheden en kosten uit het model | ⬜ de hoeveelheden staan in de eigenschappen-index |
| Dashboards over issues en botsingen | ⬜ het verloop van botsingen is er |
| Mobiel en offline | ⬜ |
| Een openbare API en koppelingen | ✅ BCF-API; ⬜ de rest (issue 9) |
