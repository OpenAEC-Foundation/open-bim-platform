/**
 * The data of the housing extension: a neighbourhood (wijk) of plots (kavels), a catalogue of house types and the
 * options a type offers. Everything here is plain data and pure functions; the view and the storage build on it.
 *
 * Lengths are in metres, prices in whole euros, angles in degrees (counter-clockwise, seen from above). A plot lies in
 * the plan with x to the east and y to the north; (x, y) is the middle of its front edge, the street side.
 */

export const WIJK_VERSIE = 1;
export const MAX_KAVELS = 2000;
export const MAX_TYPES = 100;
export const MAX_OPTIES = 50;

/** What an option adds to the massing; an option without effect only has a price (a kitchen, a finish). */
export type OptieEffect =
  | { soort: "uitbouw"; diepte: number }
  | { soort: "dakkapel"; zijde: "voor" | "achter" }
  | { soort: "garage"; breedte: number; diepte: number }
  | { soort: "bouwlaag" }
  | { soort: "zonnepanelen" };

export type EffectSoort = OptieEffect["soort"];
export const EFFECT_SOORTEN: EffectSoort[] = ["uitbouw", "dakkapel", "garage", "bouwlaag", "zonnepanelen"];

export type Optie = { id: string; naam: string; prijs: number; effect: OptieEffect | null };

export type Dak = "plat" | "zadel" | "lessenaar";
export const DAKEN: Dak[] = ["zadel", "plat", "lessenaar"];

export type Woningtype = {
  id: string;
  naam: string;
  breedte: number;
  diepte: number;
  bouwlagen: number;
  dak: Dak;
  prijs: number;
  /** Colour of the walls in the plan and the 3D view, as #rrggbb. */
  kleur: string;
  /** The IFC model of this type in the model folder (ModelSource.sleutel), when there is one. */
  model: string | null;
  opties: Optie[];
};

export type KavelStatus = "vrij" | "optie" | "verkocht";
export const STATUSSEN: KavelStatus[] = ["vrij", "optie", "verkocht"];

export type Kavel = {
  id: string;
  nummer: string;
  x: number;
  y: number;
  breedte: number;
  diepte: number;
  rotatie: number;
  /** Woningtype.id, or null while the plot is empty. */
  type: string | null;
  /** Optie.id of the chosen options of that type. */
  opties: string[];
  status: KavelStatus;
  koper: string;
};

export type Wijk = { versie: number; naam: string; types: Woningtype[]; kavels: Kavel[] };

/** A neighbourhood as the host keeps it: `revisie` goes back with a save, so two editors do not overwrite each other. */
export type WijkDocument = { wijk: Wijk | null; revisie: number; mag_wijzigen: boolean };

export const VERDIEPING_HOOGTE = 2.9;
/** Distance of the house front to the street side of its plot. */
export const VOORTUIN = 3;
const KLEUREN = ["#c9a27a", "#b9785c", "#d8c7a5", "#9fb0b8", "#a8b89a", "#c4a3a3"];

let teller = 0;
/** An id that is unique within a neighbourhood; `rand` makes it repeatable in tests. */
export function nieuwId(prefix: string, rand: () => number = Math.random): string {
  teller += 1;
  return `${prefix}-${Date.now().toString(36)}${teller.toString(36)}${Math.floor(rand() * 1296).toString(36)}`;
}

function optie(id: string, naam: string, prijs: number, effect: OptieEffect | null = null): Optie {
  return { id, naam, prijs, effect };
}

/** Three common Dutch types to start from; the user changes or replaces them. */
export function standaardTypes(): Woningtype[] {
  return [
    {
      id: "rijwoning",
      naam: "Rijwoning",
      breedte: 5.4,
      diepte: 9.6,
      bouwlagen: 2,
      dak: "zadel",
      prijs: 325000,
      kleur: KLEUREN[0],
      model: null,
      opties: [
        optie("uitbouw-12", "Uitbouw achter 1,2 m", 14500, { soort: "uitbouw", diepte: 1.2 }),
        optie("uitbouw-24", "Uitbouw achter 2,4 m", 24500, { soort: "uitbouw", diepte: 2.4 }),
        optie("dakkapel-achter", "Dakkapel achter", 9800, { soort: "dakkapel", zijde: "achter" }),
        optie("zonnepanelen", "Zonnepanelen (8 stuks)", 5200, { soort: "zonnepanelen" }),
        optie("keuken-luxe", "Luxe keuken", 8500),
      ],
    },
    {
      id: "twee-onder-een-kap",
      naam: "Twee-onder-een-kap",
      breedte: 6.6,
      diepte: 10.2,
      bouwlagen: 2,
      dak: "zadel",
      prijs: 465000,
      kleur: KLEUREN[1],
      model: null,
      opties: [
        optie("uitbouw-24", "Uitbouw achter 2,4 m", 27500, { soort: "uitbouw", diepte: 2.4 }),
        optie("garage", "Garage aan de zijgevel", 32000, { soort: "garage", breedte: 3.2, diepte: 6 }),
        optie("dakkapel-voor", "Dakkapel voor", 10500, { soort: "dakkapel", zijde: "voor" }),
        optie("dakkapel-achter", "Dakkapel achter", 10500, { soort: "dakkapel", zijde: "achter" }),
        optie("zonnepanelen", "Zonnepanelen (12 stuks)", 7400, { soort: "zonnepanelen" }),
      ],
    },
    {
      id: "vrijstaand",
      naam: "Vrijstaande woning",
      breedte: 9,
      diepte: 10.8,
      bouwlagen: 2,
      dak: "zadel",
      prijs: 689000,
      kleur: KLEUREN[2],
      model: null,
      opties: [
        optie("uitbouw-36", "Uitbouw achter 3,6 m", 46000, { soort: "uitbouw", diepte: 3.6 }),
        optie("garage", "Dubbele garage", 54000, { soort: "garage", breedte: 6, diepte: 6.5 }),
        optie("bouwlaag", "Extra verdieping", 78000, { soort: "bouwlaag" }),
        optie("zonnepanelen", "Zonnepanelen (16 stuks)", 9600, { soort: "zonnepanelen" }),
        optie("warmtepomp", "Bodemwarmtepomp", 18500),
      ],
    },
  ];
}

export function legeWijk(naam = ""): Wijk {
  return { versie: WIJK_VERSIE, naam, types: standaardTypes(), kavels: [] };
}

export function nieuwType(wijk: Wijk): Woningtype {
  return {
    id: nieuwId("type"),
    naam: "",
    breedte: 6,
    diepte: 10,
    bouwlagen: 2,
    dak: "zadel",
    prijs: 0,
    kleur: KLEUREN[wijk.types.length % KLEUREN.length],
    model: null,
    opties: [],
  };
}

/** The effect a new option of this kind starts with. */
export function standaardEffect(soort: EffectSoort | ""): OptieEffect | null {
  switch (soort) {
    case "uitbouw":
      return { soort, diepte: 2.4 };
    case "dakkapel":
      return { soort, zijde: "achter" };
    case "garage":
      return { soort, breedte: 3.2, diepte: 6 };
    case "bouwlaag":
    case "zonnepanelen":
      return { soort };
    default:
      return null;
  }
}

export function typeVan(wijk: Wijk, kavel: Kavel): Woningtype | null {
  return wijk.types.find((t) => t.id === kavel.type) ?? null;
}

/** The chosen options of a plot that its type (still) offers, in the order of the type. */
export function gekozenOpties(wijk: Wijk, kavel: Kavel): Optie[] {
  const type = typeVan(wijk, kavel);
  return type ? type.opties.filter((o) => kavel.opties.includes(o.id)) : [];
}

/** Price of the house on a plot: the type and its chosen options; 0 for an empty plot. */
export function prijsVan(wijk: Wijk, kavel: Kavel): number {
  const type = typeVan(wijk, kavel);
  if (!type) return 0;
  return type.prijs + gekozenOpties(wijk, kavel).reduce((som, o) => som + o.prijs, 0);
}

/**
 * Options that cannot go together on one house: two rear extensions, two garages, two dormers on the same side. Choosing
 * one switches the others of its group off.
 */
export function groepVan(optie: Optie): string | null {
  const e = optie.effect;
  if (!e) return null;
  if (e.soort === "dakkapel") return `dakkapel-${e.zijde}`;
  return e.soort;
}

/** The options of a plot after switching one on or off, keeping at most one per group. */
export function wisselOptie(type: Woningtype, gekozen: string[], id: string, aan: boolean): string[] {
  const optie = type.opties.find((o) => o.id === id);
  if (!optie) return gekozen;
  if (!aan) return gekozen.filter((g) => g !== id);
  const groep = groepVan(optie);
  const botsend = new Set(groep ? type.opties.filter((o) => o.id !== id && groepVan(o) === groep).map((o) => o.id) : []);
  return [...gekozen.filter((g) => g !== id && !botsend.has(g)), id];
}

export type Totalen = {
  kavels: number;
  woningen: number;
  perStatus: Record<KavelStatus, number>;
  perType: { type: Woningtype; aantal: number; som: number }[];
  /** Sum of all houses, and of the sold ones. */
  som: number;
  verkocht: number;
  /** Plot area in m². */
  oppervlak: number;
};

export function totalen(wijk: Wijk): Totalen {
  const perStatus: Record<KavelStatus, number> = { vrij: 0, optie: 0, verkocht: 0 };
  const perType = new Map<string, { type: Woningtype; aantal: number; som: number }>();
  let som = 0;
  let verkocht = 0;
  let woningen = 0;
  let oppervlak = 0;
  for (const kavel of wijk.kavels) {
    perStatus[kavel.status] += 1;
    oppervlak += kavel.breedte * kavel.diepte;
    const type = typeVan(wijk, kavel);
    if (!type) continue;
    woningen += 1;
    const prijs = prijsVan(wijk, kavel);
    som += prijs;
    if (kavel.status === "verkocht") verkocht += prijs;
    const rij = perType.get(type.id) ?? { type, aantal: 0, som: 0 };
    rij.aantal += 1;
    rij.som += prijs;
    perType.set(type.id, rij);
  }
  return {
    kavels: wijk.kavels.length,
    woningen,
    perStatus,
    perType: wijk.types.flatMap((t) => (perType.has(t.id) ? [perType.get(t.id)!] : [])),
    som,
    verkocht,
    oppervlak,
  };
}

/** The next free plot number: one more than the highest number in use. */
export function volgendNummer(wijk: Wijk): number {
  return wijk.kavels.reduce((max, k) => Math.max(max, Number.parseInt(k.nummer, 10) || 0), 0) + 1;
}

function draai(x: number, y: number, graden: number): [number, number] {
  const r = (graden * Math.PI) / 180;
  return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)];
}

/** A point in plot coordinates (u along the front to the right, v into the plot) in plan coordinates. */
export function naarPlan(kavel: Pick<Kavel, "x" | "y" | "rotatie">, u: number, v: number): [number, number] {
  const [dx, dy] = draai(u, v, kavel.rotatie);
  return [kavel.x + dx, kavel.y + dy];
}

/** The four corners of a plot in the plan: front left, front right, back right, back left. */
export function hoeken(kavel: Kavel): [number, number][] {
  const h = kavel.breedte / 2;
  return [naarPlan(kavel, -h, 0), naarPlan(kavel, h, 0), naarPlan(kavel, h, kavel.diepte), naarPlan(kavel, -h, kavel.diepte)];
}

export function nieuweKavel(wijk: Wijk, plek: Partial<Kavel> = {}): Kavel {
  return {
    id: nieuwId("kavel"),
    nummer: String(volgendNummer(wijk)),
    x: 0,
    y: 0,
    breedte: 6,
    diepte: 22,
    rotatie: 0,
    type: null,
    opties: [],
    status: "vrij",
    koper: "",
    ...plek,
  };
}

/** Plot width a type needs in a row: terraced houses stand wall to wall, other types keep a side strip. */
export function rijBreedte(type: Woningtype, aaneen: boolean): number {
  return aaneen ? type.breedte : type.breedte + 3;
}

/**
 * A row of `aantal` plots of one type next to each other, starting at (x, y) and running along the street in the
 * direction of `rotatie`. With `aaneen` the houses stand wall to wall (a terrace).
 */
export function rij(
  wijk: Wijk,
  type: Woningtype,
  aantal: number,
  start: { x: number; y: number; rotatie: number },
  aaneen: boolean,
  diepte = 24,
): Kavel[] {
  const breedte = rijBreedte(type, aaneen);
  const eerste = volgendNummer(wijk);
  return Array.from({ length: Math.max(0, Math.min(aantal, 100)) }, (_, i) => {
    const [x, y] = naarPlan(start, breedte / 2 + i * breedte, 0);
    return nieuweKavel(wijk, {
      nummer: String(eerste + i),
      x: rond(x),
      y: rond(y),
      breedte: rond(breedte),
      diepte,
      rotatie: start.rotatie,
      type: type.id,
    });
  });
}

export function rond(waarde: number, stap = 0.1): number {
  return Math.round(waarde / stap) * stap === 0 ? 0 : Number((Math.round(waarde / stap) * stap).toFixed(2));
}

/** A free spot for something new: to the right of everything that is there, on the same street line. */
export function vrijePlek(wijk: Wijk): { x: number; y: number } {
  if (!wijk.kavels.length) return { x: 0, y: 0 };
  let rechts = -Infinity;
  for (const kavel of wijk.kavels) for (const [x] of hoeken(kavel)) rechts = Math.max(rechts, x);
  return { x: rond(rechts + 6), y: 0 };
}

export type Waarschuwing = { kavel: string; code: "past_niet" | "overlapt" | "geen_type"; met?: string };

/** Footprint of the house with its chosen options on its plot, in plot coordinates. */
export function voetafdruk(type: Woningtype, opties: Optie[]): { links: number; rechts: number; voor: number; achter: number } {
  let achter = VOORTUIN + type.diepte;
  let rechts = type.breedte / 2;
  for (const o of opties) {
    if (o.effect?.soort === "uitbouw") achter = Math.max(achter, VOORTUIN + type.diepte + o.effect.diepte);
    if (o.effect?.soort === "garage") rechts = type.breedte / 2 + o.effect.breedte;
  }
  return { links: -type.breedte / 2, rechts, voor: VOORTUIN, achter };
}

function projectie(punten: [number, number][], as: [number, number]): [number, number] {
  const waarden = punten.map(([x, y]) => x * as[0] + y * as[1]);
  return [Math.min(...waarden), Math.max(...waarden)];
}

/** Whether two plots overlap by more than a few centimetres (separating axes of two rectangles). */
export function overlappen(a: Kavel, b: Kavel, speling = 0.05): boolean {
  const ha = hoeken(a);
  const hb = hoeken(b);
  for (const hoek of [a.rotatie, a.rotatie + 90, b.rotatie, b.rotatie + 90]) {
    const as = draai(1, 0, hoek);
    const [amin, amax] = projectie(ha, as);
    const [bmin, bmax] = projectie(hb, as);
    if (amax - speling <= bmin || bmax - speling <= amin) return false;
  }
  return true;
}

/** What is wrong in the design: a house that does not fit its plot, plots that overlap. An empty plot is no error. */
export function waarschuwingen(wijk: Wijk): Waarschuwing[] {
  const uit: Waarschuwing[] = [];
  for (const kavel of wijk.kavels) {
    const type = typeVan(wijk, kavel);
    if (!type) continue;
    const v = voetafdruk(type, gekozenOpties(wijk, kavel));
    const half = kavel.breedte / 2 + 0.001;
    if (v.links < -half || v.rechts > half || v.achter > kavel.diepte + 0.001) uit.push({ kavel: kavel.id, code: "past_niet" });
  }
  for (let i = 0; i < wijk.kavels.length; i += 1) {
    for (let j = i + 1; j < wijk.kavels.length; j += 1) {
      if (overlappen(wijk.kavels[i], wijk.kavels[j])) {
        uit.push({ kavel: wijk.kavels[i].id, code: "overlapt", met: wijk.kavels[j].id });
        uit.push({ kavel: wijk.kavels[j].id, code: "overlapt", met: wijk.kavels[i].id });
      }
    }
  }
  return uit;
}

/** A type that is removed leaves its plots empty; an option that is removed leaves their choices. */
export function zonderType(wijk: Wijk, id: string): Wijk {
  return {
    ...wijk,
    types: wijk.types.filter((t) => t.id !== id),
    kavels: wijk.kavels.map((k) => (k.type === id ? { ...k, type: null, opties: [] } : k)),
  };
}

// --- Reading what the host gives -------------------------------------------------------------------------------

function getal(waarde: unknown, standaard: number, min: number, max: number): number {
  const n = typeof waarde === "number" ? waarde : Number.NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : standaard;
}

function tekst(waarde: unknown, max = 140): string {
  return typeof waarde === "string" ? waarde.slice(0, max) : "";
}

function leesEffect(waarde: unknown): OptieEffect | null {
  const e = waarde as Record<string, unknown> | null;
  if (!e || typeof e !== "object") return null;
  switch (e.soort) {
    case "uitbouw":
      return { soort: "uitbouw", diepte: getal(e.diepte, 2.4, 0.3, 10) };
    case "dakkapel":
      return { soort: "dakkapel", zijde: e.zijde === "voor" ? "voor" : "achter" };
    case "garage":
      return { soort: "garage", breedte: getal(e.breedte, 3.2, 2, 12), diepte: getal(e.diepte, 6, 3, 15) };
    case "bouwlaag":
      return { soort: "bouwlaag" };
    case "zonnepanelen":
      return { soort: "zonnepanelen" };
    default:
      return null;
  }
}

function lijst(waarde: unknown, max: number): Record<string, unknown>[] {
  return Array.isArray(waarde) ? (waarde.filter((v) => v && typeof v === "object").slice(0, max) as Record<string, unknown>[]) : [];
}

/** Whatever was stored, as a valid neighbourhood: unknown fields dropped, numbers within bounds, ids unique. */
export function leesWijk(waarde: unknown): Wijk {
  const w = (waarde && typeof waarde === "object" ? waarde : {}) as Record<string, unknown>;
  const typeIds = new Set<string>();
  const types = lijst(w.types, MAX_TYPES).flatMap((t): Woningtype[] => {
    const id = tekst(t.id, 60);
    if (!id || typeIds.has(id)) return [];
    typeIds.add(id);
    const optieIds = new Set<string>();
    return [
      {
        id,
        naam: tekst(t.naam),
        breedte: getal(t.breedte, 6, 2, 60),
        diepte: getal(t.diepte, 10, 2, 60),
        bouwlagen: Math.round(getal(t.bouwlagen, 2, 1, 12)),
        dak: DAKEN.includes(t.dak as Dak) ? (t.dak as Dak) : "zadel",
        prijs: Math.round(getal(t.prijs, 0, 0, 1e9)),
        kleur: /^#[0-9a-f]{6}$/i.test(tekst(t.kleur)) ? tekst(t.kleur) : KLEUREN[0],
        model: tekst(t.model, 500) || null,
        opties: lijst(t.opties, MAX_OPTIES).flatMap((o): Optie[] => {
          const oid = tekst(o.id, 60);
          if (!oid || optieIds.has(oid)) return [];
          optieIds.add(oid);
          return [{ id: oid, naam: tekst(o.naam), prijs: Math.round(getal(o.prijs, 0, -1e9, 1e9)), effect: leesEffect(o.effect) }];
        }),
      },
    ];
  });
  const kavelIds = new Set<string>();
  const kavels = lijst(w.kavels, MAX_KAVELS).flatMap((k): Kavel[] => {
    const id = tekst(k.id, 60);
    if (!id || kavelIds.has(id)) return [];
    kavelIds.add(id);
    const type = types.find((t) => t.id === k.type) ?? null;
    const opties = Array.isArray(k.opties) ? k.opties.filter((o): o is string => typeof o === "string") : [];
    return [
      {
        id,
        nummer: tekst(k.nummer, 20),
        x: getal(k.x, 0, -1e5, 1e5),
        y: getal(k.y, 0, -1e5, 1e5),
        breedte: getal(k.breedte, 6, 1, 500),
        diepte: getal(k.diepte, 22, 1, 500),
        rotatie: getal(k.rotatie, 0, -360, 360),
        type: type?.id ?? null,
        opties: type ? type.opties.filter((o) => opties.includes(o.id)).map((o) => o.id) : [],
        status: STATUSSEN.includes(k.status as KavelStatus) ? (k.status as KavelStatus) : "vrij",
        koper: tekst(k.koper),
      },
    ];
  });
  return { versie: WIJK_VERSIE, naam: tekst(w.naam), types, kavels };
}

export function euro(bedrag: number, taal = "nl"): string {
  return new Intl.NumberFormat(taal === "nl" ? "nl-NL" : "en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(bedrag);
}
