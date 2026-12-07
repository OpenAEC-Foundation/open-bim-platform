# IFClite voor de plattegronden: proef en keuze (december 2026)

De vraag was of IFClite (https://github.com/louistrue/ifc-lite, MPL-2.0) de engine van het platform moet worden. De
keuze van de eigenaar na deze proef: **fragments blijft in de viewer, IFClite komt in de kern**, eerst voor de
2D-tekeningen. Zo gelden de eisen van IFClite aan de browser niet (de eigen renderer is alleen WebGPU; meerdere threads
vragen cross-origin-isolatie, die de sandbox van de werkplek niet heeft).

## Wat er gemeten is

In de container van de kern (Python 3.12, Node 24), zonder browser: `@ifc-lite/geometry` 10.1.0 meshet het IFC en
`@ifc-lite/drawing-2d` 6.0.0 snijdt op 1,2 m boven het vloerpeil en schrijft SVG. Daarnaast dezelfde snede met
`ifcopenshell.draw` (IfcOpenShell 0.8.4, `auto_floorplan`, standaardinstellingen).

| Model | IFClite | IfcOpenShell |
|---|---|---|
| Demokantoor, 2 verdiepingen, 56 meshes | 0,3 s meshen, 0,02 tot 0,06 s per verdieping, 136 MB | 0,4 s, 150 MB |
| Houtbouwmodel van 8 MB, 1743 meshes | 1,4 s meshen, 0,9 s snijden, 228 MB | na 9 minuten niet klaar, afgebroken |

IFClite geeft een vectortekening met arcering in de doorsneden wanden en de elementen onder het snijvlak in aanzicht.

## Wat niet gemeten is

- Een groot model (100 MB of meer): er was er geen bij de hand. De kern snijdt daarom geen plattegronden boven 1,5 GB
  (`OPENBIM_PLATTEGROND_MAX_BYTES`), de grens waarboven hij ook splitst, en een snede die mislukt laat het omzetten slagen.
- Deuren en ramen: het demokantoor heeft ze niet, dus de deursymbolen van IFClite zijn niet beoordeeld.
- IfcOpenShell met andere instellingen; het kan sneller dan de standaard.

## Risico's

- IFClite brengt elke paar dagen een nieuwe hoofdversie uit (geometry 9.1 op 2 december, 10.1 op 7 december 2026). De
  versies staan vast in `kern/converter/package-lock.json`; een nieuwe versie vraagt de tests van de plattegronden.
- De plek van de tekening op het vel volgt uit hoe de SVG-export centreert. De test van `omzetten` controleert dat de
  twee koppelpunten op het vel en in het model dezelfde afstand geven op de schaal van de plattegrond.

## Kandidaten voor later

IFClite heeft ook: twee IFC-versies vergelijken op inhoud (`diff --by-content`, met een afstamming om gegevens over te
zetten), IDS-controle, DXF-export van tekeningen, verticale doorsneden en IFC5. Geen daarvan is hier gemeten.
