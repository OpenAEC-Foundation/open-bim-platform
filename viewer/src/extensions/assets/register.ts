import type { ElementProperties } from "../../host/BimHost";
import type { Element } from "../index";

/**
 * The asset register of a building, as in Dalux FM and Handover: installations and parts linked to their element in the
 * model (file and GlobalId, so they stay with it in a new version), with product data, maintenance, condition after
 * NEN 2767, malfunction reports and the documents that belong to them.
 */

export type AssetStatus = "in_bedrijf" | "storing" | "buiten_bedrijf";
export const STATUSSEN: AssetStatus[] = ["in_bedrijf", "storing", "buiten_bedrijf"];

/** Condition score of NEN 2767: 1 excellent to 6 very bad. */
export type Conditie = 1 | 2 | 3 | 4 | 5 | 6;

export type Onderhoud = { id: string; datum: string; omschrijving: string; door: string };
export type Melding = { id: string; datum: string; omschrijving: string; open: boolean };

export type Asset = {
  id: string;
  code: string;
  naam: string;
  categorie: string | null;
  element: Element | null;
  klasse: string | null;
  verdieping: string | null;
  ruimte: string | null;
  merk: string;
  model: string;
  serienummer: string;
  /** Dates as yyyy-mm-dd. */
  installatie: string | null;
  garantieTot: string | null;
  /** Months between two maintenance visits; null for none. */
  interval: number | null;
  conditie: Conditie | null;
  status: AssetStatus;
  /** Files in the model folder (ModelSource.sleutel of a document): manuals, certificates, drawings. */
  documenten: string[];
  onderhoud: Onderhoud[];
  meldingen: Melding[];
  notities: string;
};

/** A kind of asset: which IFC classes it takes over from the model, and the maintenance that every asset of it gets. */
export type Categorie = { id: string; naam: string; klassen: string[]; interval: number | null; prefix: string };

export type Register = { versie: 1; categorieen: Categorie[]; assets: Asset[] };

export const MAX_ASSETS = 5000;
const DAG = 24 * 60 * 60 * 1000;
/** Maintenance within this many days counts as soon. */
export const BINNENKORT_DAGEN = 30;

export const STANDAARD_CATEGORIEEN: Categorie[] = [
  { id: "luchtbehandeling", naam: "Luchtbehandeling", klassen: ["IfcUnitaryEquipment", "IfcFan", "IfcAirToAirHeatRecovery"], interval: 6, prefix: "LBK" },
  { id: "verwarming", naam: "Verwarming en koeling", klassen: ["IfcBoiler", "IfcChiller", "IfcHeatExchanger", "IfcPump", "IfcSpaceHeater"], interval: 12, prefix: "VW" },
  { id: "luchtroosters", naam: "Luchtroosters", klassen: ["IfcAirTerminal"], interval: 24, prefix: "LR" },
  { id: "verlichting", naam: "Verlichting", klassen: ["IfcLightFixture", "IfcLamp"], interval: 36, prefix: "VL" },
  { id: "elektra", naam: "Elektra", klassen: ["IfcElectricDistributionBoard", "IfcSwitchingDevice", "IfcTransformer"], interval: 12, prefix: "EL" },
  { id: "brandveiligheid", naam: "Brandveiligheid", klassen: ["IfcFireSuppressionTerminal", "IfcAlarm", "IfcSensor"], interval: 12, prefix: "BV" },
  { id: "sanitair", naam: "Sanitair", klassen: ["IfcSanitaryTerminal", "IfcWasteTerminal"], interval: null, prefix: "SA" },
  { id: "liften", naam: "Liften en deuren", klassen: ["IfcTransportElement", "IfcDoor"], interval: 6, prefix: "LD" },
  { id: "ruimtes", naam: "Ruimtes", klassen: ["IfcSpace"], interval: null, prefix: "RU" },
];

export function legeRegister(): Register {
  return { versie: 1, categorieen: STANDAARD_CATEGORIEEN.map((c) => ({ ...c, klassen: [...c.klassen] })), assets: [] };
}

export function nieuwId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function vandaag(nu: Date = new Date()): string {
  return nu.toISOString().slice(0, 10);
}

function plusMaanden(datum: string, maanden: number): string {
  const d = new Date(`${datum}T00:00:00Z`);
  const dag = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + maanden);
  const laatste = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(dag, laatste));
  return d.toISOString().slice(0, 10);
}

/** The last maintenance visit, or null. */
export function laatsteOnderhoud(a: Asset): string | null {
  return a.onderhoud.reduce<string | null>((laatste, o) => (!laatste || o.datum > laatste ? o.datum : laatste), null);
}

/** When the next maintenance is due: the interval after the last visit, or after installation. */
export function volgendOnderhoud(a: Asset): string | null {
  const basis = laatsteOnderhoud(a) ?? a.installatie;
  return a.interval && basis ? plusMaanden(basis, a.interval) : null;
}

export type Staat = "storing" | "achterstallig" | "binnenkort" | "in_orde" | "onbekend" | "buiten_bedrijf";
export const STATEN: Staat[] = ["storing", "achterstallig", "binnenkort", "in_orde", "onbekend", "buiten_bedrijf"];

/** What needs attention first: a malfunction, then overdue maintenance, then maintenance soon. */
export function staat(a: Asset, nu: string = vandaag()): Staat {
  if (a.status === "buiten_bedrijf") return "buiten_bedrijf";
  if (a.status === "storing" || a.meldingen.some((m) => m.open)) return "storing";
  const volgende = volgendOnderhoud(a);
  if (!volgende) return a.interval ? "onbekend" : "in_orde";
  if (volgende < nu) return "achterstallig";
  const dagen = (Date.parse(volgende) - Date.parse(nu)) / DAG;
  return dagen <= BINNENKORT_DAGEN ? "binnenkort" : "in_orde";
}

export function garantieVerlopen(a: Asset, nu: string = vandaag()): boolean {
  return Boolean(a.garantieTot && a.garantieTot < nu);
}

/** The category that takes over this IFC class from the model (`IFCAIRTERMINAL` or `IfcAirTerminal`). */
export function categorieVoorKlasse(categorieen: Categorie[], klasse: string): Categorie | null {
  const k = klasse.toUpperCase();
  return categorieen.find((c) => c.klassen.some((x) => x.toUpperCase() === k)) ?? null;
}

/** The next free code with a prefix: LBK-01, LBK-02, ... */
export function volgendeCode(assets: Asset[], prefix: string): string {
  const patroon = new RegExp(`^${prefix.replace(/[^A-Za-z0-9]/g, "")}-(\\d+)$`);
  const hoogste = assets.reduce((max, a) => Math.max(max, Number(patroon.exec(a.code)?.[1] ?? 0)), 0);
  return `${prefix}-${String(hoogste + 1).padStart(2, "0")}`;
}

function tekst(waarde: unknown): string {
  return waarde === null || waarde === undefined ? "" : String(waarde).trim();
}

function uitPset(e: ElementProperties, pset: string, naam: string): string {
  return tekst(e.psets[pset]?.[naam]);
}

function datum(waarde: string): string | null {
  return /^\d{4}-\d{2}-\d{2}/.test(waarde) ? waarde.slice(0, 10) : null;
}

/**
 * A new asset for an element of the model, with what the IFC knows about it: the manufacturer data of
 * Pset_ManufacturerTypeInformation and Pset_ManufacturerOccurrence, the warranty of Pset_Warranty, and the maintenance of
 * its category.
 */
export function assetUitElement(
  register: Register,
  element: Element,
  klasse: string,
  e: ElementProperties | null,
): Asset {
  const categorie = categorieVoorKlasse(register.categorieen, klasse);
  const installatie = e ? datum(uitPset(e, "Pset_ManufacturerOccurrence", "InstallationDate")) : null;
  return {
    id: nieuwId(),
    code: volgendeCode(register.assets, categorie?.prefix ?? "AS"),
    naam: e?.naam ?? klasse,
    categorie: categorie?.id ?? null,
    element,
    klasse: e?.klasse ?? klasse,
    verdieping: e?.verdieping ?? null,
    ruimte: null,
    merk: e ? uitPset(e, "Pset_ManufacturerTypeInformation", "Manufacturer") : "",
    model:
      e ? uitPset(e, "Pset_ManufacturerTypeInformation", "ModelLabel") || uitPset(e, "Pset_ManufacturerTypeInformation", "ModelReference") : "",
    serienummer: e ? uitPset(e, "Pset_ManufacturerOccurrence", "SerialNumber") : "",
    installatie,
    garantieTot: e ? datum(uitPset(e, "Pset_Warranty", "WarrantyEndDate")) : null,
    interval: categorie?.interval ?? null,
    conditie: null,
    status: "in_bedrijf",
    documenten: [],
    onderhoud: [],
    meldingen: [],
    notities: "",
  };
}

/**
 * The elements of the model that become new assets: those of the classes of the chosen categories that have no asset
 * yet (an element is known by file and GlobalId).
 */
export function nieuweElementen<T extends Element & { klasse: string }>(register: Register, gevonden: T[]): T[] {
  const bekend = new Set(register.assets.flatMap((a) => (a.element ? [`${a.element.bestand}#${a.element.globalid}`] : [])));
  const gezien = new Set<string>();
  return gevonden.filter((g) => {
    const sleutel = `${g.bestand}#${g.globalid}`;
    if (bekend.has(sleutel) || gezien.has(sleutel)) return false;
    gezien.add(sleutel);
    return true;
  });
}

const TEKSTVELDEN = ["code", "naam", "merk", "model", "serienummer", "notities"] as const;

function tekstOfNull(waarde: unknown): string | null {
  return typeof waarde === "string" && waarde ? waarde : null;
}

function element(waarde: unknown): Element | null {
  const e = waarde as Partial<Element> | null;
  return e && typeof e.bestand === "string" && typeof e.globalid === "string" ? { bestand: e.bestand, globalid: e.globalid } : null;
}

function lijst<T>(waarde: unknown, lees: (v: Record<string, unknown>) => T | null): T[] {
  return Array.isArray(waarde)
    ? waarde.flatMap((v) => (v && typeof v === "object" ? [lees(v as Record<string, unknown>)].filter((x): x is T => x !== null) : []))
    : [];
}

function getal(waarde: unknown): number | null {
  return typeof waarde === "number" && Number.isFinite(waarde) && waarde > 0 ? Math.round(waarde) : null;
}

/** The stored register, with what does not fit the shape left out; nothing stored gives the default categories. */
export function leesRegister(waarde: unknown): Register {
  if (!waarde || typeof waarde !== "object") return legeRegister();
  const r = waarde as Record<string, unknown>;
  const categorieen = lijst(r.categorieen, (c) =>
    typeof c.id === "string" && typeof c.naam === "string"
      ? {
          id: c.id,
          naam: c.naam,
          klassen: Array.isArray(c.klassen) ? c.klassen.filter((k): k is string => typeof k === "string") : [],
          interval: getal(c.interval),
          prefix: typeof c.prefix === "string" && c.prefix ? c.prefix : "AS",
        }
      : null,
  );
  const assets = lijst(r.assets, (a): Asset | null => {
    if (typeof a.id !== "string") return null;
    const asset = {
      id: a.id,
      categorie: tekstOfNull(a.categorie),
      element: element(a.element),
      klasse: tekstOfNull(a.klasse),
      verdieping: tekstOfNull(a.verdieping),
      ruimte: tekstOfNull(a.ruimte),
      installatie: datum(tekst(a.installatie)),
      garantieTot: datum(tekst(a.garantieTot)),
      interval: getal(a.interval),
      conditie: [1, 2, 3, 4, 5, 6].includes(a.conditie as number) ? (a.conditie as Conditie) : null,
      status: STATUSSEN.includes(a.status as AssetStatus) ? (a.status as AssetStatus) : "in_bedrijf",
      documenten: Array.isArray(a.documenten) ? a.documenten.filter((d): d is string => typeof d === "string") : [],
      onderhoud: lijst(a.onderhoud, (o) =>
        typeof o.id === "string" && datum(tekst(o.datum))
          ? { id: o.id, datum: datum(tekst(o.datum))!, omschrijving: tekst(o.omschrijving), door: tekst(o.door) }
          : null,
      ),
      meldingen: lijst(a.meldingen, (m) =>
        typeof m.id === "string" && datum(tekst(m.datum))
          ? { id: m.id, datum: datum(tekst(m.datum))!, omschrijving: tekst(m.omschrijving), open: m.open !== false }
          : null,
      ),
    } as Asset;
    for (const veld of TEKSTVELDEN) asset[veld] = tekst(a[veld]);
    return asset;
  }).slice(0, MAX_ASSETS);
  return { versie: 1, categorieen: categorieen.length ? categorieen : legeRegister().categorieen, assets };
}

/** One row per asset for a spreadsheet (separated by semicolons, as Dutch Excel expects), with a header. */
export function naarCsv(register: Register, nu: string = vandaag()): string {
  const kop = [
    "Code", "Naam", "Categorie", "Verdieping", "Merk", "Model", "Serienummer", "Installatie", "Garantie tot",
    "Interval (mnd)", "Laatste onderhoud", "Volgend onderhoud", "Conditie", "Staat", "Open meldingen", "GlobalId",
  ];
  const naam = (id: string | null) => register.categorieen.find((c) => c.id === id)?.naam ?? "";
  const cel = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rijen = register.assets.map((a) => [
    a.code, a.naam, naam(a.categorie), a.verdieping, a.merk, a.model, a.serienummer, a.installatie, a.garantieTot,
    a.interval, laatsteOnderhoud(a), volgendOnderhoud(a), a.conditie, staat(a, nu), a.meldingen.filter((m) => m.open).length,
    a.element?.globalid,
  ]);
  return [kop, ...rijen].map((r) => r.map(cel).join(";")).join("\r\n");
}
