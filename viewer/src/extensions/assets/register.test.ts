import { describe, expect, it } from "vitest";
import type { ElementProperties } from "../../host/BimHost";
import {
  assetUitElement,
  categorieVoorKlasse,
  legeRegister,
  leesRegister,
  naarCsv,
  nieuweElementen,
  staat,
  volgendOnderhoud,
  volgendeCode,
  type Asset,
} from "./register";

const eigenschappen: ElementProperties = {
  klasse: "IfcUnitaryEquipment",
  naam: "Luchtbehandelingskast LBK-01",
  type: null,
  verdieping: "00 begane grond",
  psets: {
    Pset_ManufacturerTypeInformation: { Manufacturer: "Swegon", ModelLabel: "GOLD RX 25" },
    Pset_ManufacturerOccurrence: { SerialNumber: "SW-2026-00412", InstallationDate: "2026-03-15T00:00:00" },
    Pset_Warranty: { WarrantyEndDate: "2031-03-15" },
  },
  hoeveelheden: {},
  materialen: [],
  classificaties: [],
};

function asset(deel: Partial<Asset> = {}): Asset {
  return { ...assetUitElement(legeRegister(), { bestand: "m.ifc", globalid: "g" }, "IFCUNITARYEQUIPMENT", eigenschappen), ...deel };
}

describe("the asset register", () => {
  it("takes over an element with its manufacturer data and the maintenance of its category", () => {
    const a = asset();
    expect(a).toMatchObject({
      code: "LBK-01",
      naam: "Luchtbehandelingskast LBK-01",
      categorie: "luchtbehandeling",
      merk: "Swegon",
      model: "GOLD RX 25",
      serienummer: "SW-2026-00412",
      installatie: "2026-03-15",
      garantieTot: "2031-03-15",
      interval: 6,
      verdieping: "00 begane grond",
      element: { bestand: "m.ifc", globalid: "g" },
    });
    const zonder = assetUitElement(legeRegister(), { bestand: "m.ifc", globalid: "h" }, "IFCWALL", null);
    expect([zonder.code, zonder.categorie, zonder.interval]).toEqual(["AS-01", null, null]);
  });

  it("numbers codes per prefix", () => {
    expect(volgendeCode([asset({ code: "LBK-01" }), asset({ code: "LBK-07" }), asset({ code: "VW-02" })], "LBK")).toBe("LBK-08");
  });

  it("finds the category of an IFC class in either spelling", () => {
    const r = legeRegister();
    expect(categorieVoorKlasse(r.categorieen, "IFCAIRTERMINAL")?.id).toBe("luchtroosters");
    expect(categorieVoorKlasse(r.categorieen, "IfcBoiler")?.id).toBe("verwarming");
    expect(categorieVoorKlasse(r.categorieen, "IfcWall")).toBeNull();
  });

  it("plans the next maintenance after the last visit, or after installation", () => {
    expect(volgendOnderhoud(asset())).toBe("2026-09-15");
    const bezocht = asset({ onderhoud: [{ id: "1", datum: "2026-08-31", omschrijving: "Filters", door: "" }] });
    expect(volgendOnderhoud(bezocht)).toBe("2027-02-28");
    expect(volgendOnderhoud(asset({ interval: null }))).toBeNull();
  });

  it("says what needs attention first", () => {
    expect(staat(asset(), "2026-06-01")).toBe("in_orde");
    expect(staat(asset(), "2026-09-01")).toBe("binnenkort");
    expect(staat(asset(), "2026-10-01")).toBe("achterstallig");
    expect(staat(asset({ meldingen: [{ id: "m", datum: "2026-06-01", omschrijving: "Lawaai", open: true }] }), "2026-06-01")).toBe("storing");
    expect(staat(asset({ status: "buiten_bedrijf" }), "2026-10-01")).toBe("buiten_bedrijf");
    expect(staat(asset({ installatie: null }), "2026-10-01")).toBe("onbekend");
    expect(staat(asset({ installatie: null, interval: null }), "2026-10-01")).toBe("in_orde");
  });

  it("makes new assets only of elements without one", () => {
    const r = { ...legeRegister(), assets: [asset()] };
    const gevonden = [
      { bestand: "m.ifc", globalid: "g", klasse: "IFCUNITARYEQUIPMENT" },
      { bestand: "m.ifc", globalid: "h", klasse: "IFCAIRTERMINAL" },
      { bestand: "m.ifc", globalid: "h", klasse: "IFCAIRTERMINAL" },
      { bestand: "n.ifc", globalid: "g", klasse: "IFCAIRTERMINAL" },
    ];
    expect(nieuweElementen(r, gevonden).map((g) => `${g.bestand}#${g.globalid}`)).toEqual(["m.ifc#h", "n.ifc#g"]);
  });

  it("reads stored data, leaving out what does not fit", () => {
    const gelezen = leesRegister({
      categorieen: [],
      assets: [
        { ...asset(), conditie: 9, status: "kapot", interval: -3, onderhoud: [{ id: "x", datum: "gisteren" }] },
        { naam: "zonder id" },
      ],
    });
    expect(gelezen.assets).toHaveLength(1);
    expect(gelezen.assets[0]).toMatchObject({ conditie: null, status: "in_bedrijf", interval: null, onderhoud: [] });
    expect(gelezen.categorieen.length).toBe(legeRegister().categorieen.length);
    expect(leesRegister(undefined).assets).toEqual([]);
  });

  it("exports a spreadsheet with semicolons and quotes where needed", () => {
    const csv = naarCsv({ ...legeRegister(), assets: [asset({ naam: 'Kast "A"; noord' })] }, "2026-06-01");
    const [kop, rij] = csv.split("\r\n");
    expect(kop.startsWith("Code;Naam;Categorie")).toBe(true);
    expect(rij).toContain('LBK-01;"Kast ""A""; noord";Luchtbehandeling');
    expect(rij).toContain(";in_orde;0;g");
  });
});
