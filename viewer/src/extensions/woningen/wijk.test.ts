import { describe, expect, it } from "vitest";
import { hoogtes, massa } from "./massa";
import {
  VOORTUIN,
  gekozenOpties,
  hoeken,
  leesWijk,
  legeWijk,
  nieuweKavel,
  overlappen,
  prijsVan,
  rij,
  totalen,
  vrijePlek,
  waarschuwingen,
  wisselOptie,
  zonderType,
  type Wijk,
} from "./wijk";

function wijkMetRij(aantal = 4): Wijk {
  const wijk = legeWijk("Proef");
  return { ...wijk, kavels: rij(wijk, wijk.types[0], aantal, { x: 0, y: 0, rotatie: 0 }, true) };
}

describe("prices", () => {
  it("a house costs its type plus the chosen options; an empty plot costs nothing", () => {
    const wijk = wijkMetRij(2);
    const [a, b] = wijk.kavels;
    expect(prijsVan(wijk, a)).toBe(325000);
    expect(prijsVan(wijk, { ...a, opties: ["uitbouw-24", "zonnepanelen"] })).toBe(325000 + 24500 + 5200);
    expect(prijsVan(wijk, { ...b, type: null })).toBe(0);
    // An option the type does not offer is not counted.
    expect(prijsVan(wijk, { ...a, opties: ["garage"] })).toBe(325000);
  });

  it("totals per status and per type", () => {
    const wijk = wijkMetRij(3);
    wijk.kavels[0] = { ...wijk.kavels[0], status: "verkocht", opties: ["keuken-luxe"] };
    wijk.kavels[1] = { ...wijk.kavels[1], status: "optie" };
    wijk.kavels.push(nieuweKavel(wijk, { x: 40 }));
    const t = totalen(wijk);
    expect(t).toMatchObject({ kavels: 4, woningen: 3, perStatus: { vrij: 2, optie: 1, verkocht: 1 }, verkocht: 333500, som: 3 * 325000 + 8500 });
    expect(t.perType).toEqual([{ type: wijk.types[0], aantal: 3, som: 983500 }]);
  });
});

describe("options", () => {
  it("only one option of a group at a time: a second extension replaces the first", () => {
    const type = legeWijk().types[0];
    let gekozen = wisselOptie(type, [], "uitbouw-12", true);
    gekozen = wisselOptie(type, gekozen, "zonnepanelen", true);
    gekozen = wisselOptie(type, gekozen, "uitbouw-24", true);
    expect(gekozen).toEqual(["zonnepanelen", "uitbouw-24"]);
    expect(wisselOptie(type, gekozen, "uitbouw-24", false)).toEqual(["zonnepanelen"]);
    expect(wisselOptie(type, gekozen, "bestaat-niet", true)).toEqual(gekozen);
  });

  it("dormers at the front and the back go together", () => {
    const type = legeWijk().types[1];
    expect(wisselOptie(type, ["dakkapel-voor"], "dakkapel-achter", true)).toEqual(["dakkapel-voor", "dakkapel-achter"]);
  });
});

describe("the plan", () => {
  it("a terrace stands wall to wall along the street, numbered on from what is there", () => {
    const wijk = wijkMetRij(3);
    expect(wijk.kavels.map((k) => [k.nummer, k.x, k.breedte])).toEqual([
      ["1", 2.7, 5.4],
      ["2", 8.1, 5.4],
      ["3", 13.5, 5.4],
    ]);
    expect(waarschuwingen(wijk)).toEqual([]);
    const meer = rij(wijk, wijk.types[2], 2, { x: 0, y: 40, rotatie: 90 }, false);
    expect(meer.map((k) => k.nummer)).toEqual(["4", "5"]);
    // Turned a quarter: the row runs north.
    expect(meer.map((k) => [k.x, k.y])).toEqual([
      [0, 46],
      [0, 58],
    ]);
  });

  it("corners follow the rotation", () => {
    const kavel = nieuweKavel(legeWijk(), { x: 10, y: 5, breedte: 6, diepte: 20, rotatie: 90 });
    const rond = hoeken(kavel).map(([x, y]) => [Math.round(x), Math.round(y)]);
    expect(rond).toEqual([
      [10, 2],
      [10, 8],
      [-10, 8],
      [-10, 2],
    ]);
  });

  it("warns for a house that does not fit and for plots that overlap", () => {
    const wijk = wijkMetRij(2);
    wijk.kavels[0] = { ...wijk.kavels[0], diepte: VOORTUIN + 9.6 + 1.5, opties: ["uitbouw-24"] };
    expect(waarschuwingen(wijk)).toEqual([{ kavel: wijk.kavels[0].id, code: "past_niet" }]);
    wijk.kavels[0] = { ...wijk.kavels[0], opties: ["uitbouw-12"] };
    expect(waarschuwingen(wijk)).toEqual([]);
    wijk.kavels[1] = { ...wijk.kavels[1], x: wijk.kavels[0].x + 2 };
    expect(waarschuwingen(wijk).map((w) => w.code)).toEqual(["overlapt", "overlapt"]);
    expect(overlappen(wijk.kavels[0], { ...wijk.kavels[1], y: 100 })).toBe(false);
  });

  it("something new lands to the right of what is there", () => {
    expect(vrijePlek(legeWijk())).toEqual({ x: 0, y: 0 });
    expect(vrijePlek(wijkMetRij(2))).toEqual({ x: 16.8, y: 0 });
  });
});

describe("types", () => {
  it("removing a type empties its plots", () => {
    const wijk = wijkMetRij(2);
    wijk.kavels[0] = { ...wijk.kavels[0], opties: ["zonnepanelen"] };
    const na = zonderType(wijk, "rijwoning");
    expect(na.types.map((t) => t.id)).toEqual(["twee-onder-een-kap", "vrijstaand"]);
    expect(na.kavels.map((k) => [k.type, k.opties])).toEqual([
      [null, []],
      [null, []],
    ]);
  });
});

describe("reading stored data", () => {
  it("a round trip keeps a valid neighbourhood as it is", () => {
    const wijk = wijkMetRij(3);
    wijk.kavels[1] = { ...wijk.kavels[1], opties: ["uitbouw-12"], status: "verkocht", koper: "Fam. Jansen" };
    expect(leesWijk(JSON.parse(JSON.stringify(wijk)))).toEqual(wijk);
  });

  it("repairs what is wrong and drops what it does not know", () => {
    const wijk = leesWijk({
      naam: 12,
      types: [
        { id: "a", naam: "A", breedte: -5, diepte: "x", bouwlagen: 2.6, dak: "koepel", prijs: 100.4, kleur: "rood", opties: [{ id: "o", naam: "O", prijs: 5, effect: { soort: "zwembad" } }, { id: "o" }] },
        { id: "a", naam: "dubbel" },
        "geen object",
      ],
      kavels: [
        { id: "k1", nummer: "1", x: 1, y: 2, breedte: 6, diepte: 20, rotatie: 0, type: "a", opties: ["o", "weg"], status: "gereserveerd", koper: 5, extra: true },
        { id: "k2", type: "bestaat-niet", opties: ["o"] },
        { id: "k1" },
      ],
    });
    expect(wijk.naam).toBe("");
    expect(wijk.types).toHaveLength(1);
    expect(wijk.types[0]).toMatchObject({ breedte: 2, diepte: 10, bouwlagen: 3, dak: "zadel", prijs: 100, kleur: "#c9a27a", model: null });
    expect(wijk.types[0].opties).toEqual([{ id: "o", naam: "O", prijs: 5, effect: null }]);
    expect(wijk.kavels).toHaveLength(2);
    expect(wijk.kavels[0]).toMatchObject({ type: "a", opties: ["o"], status: "vrij", koper: "" });
    expect(wijk.kavels[0]).not.toHaveProperty("extra");
    expect(wijk.kavels[1]).toMatchObject({ type: null, opties: [] });
    expect(leesWijk(null)).toMatchObject({ types: [], kavels: [] });
  });
});

describe("massing", () => {
  it("a terraced house is a block with a gable roof; options add volumes", () => {
    const wijk = wijkMetRij(1);
    const type = wijk.types[0];
    const kaal = massa(type, []);
    expect(kaal.map((v) => [v.vorm, v.rol])).toEqual([
      ["blok", "gevel"],
      ["zadel", "dak"],
    ]);
    expect(kaal[0]).toMatchObject({ u: -2.7, v: VOORTUIN, z: 0, b: 5.4, d: 9.6, h: 5.8 });
    const kavel = { ...wijk.kavels[0], opties: ["uitbouw-24", "dakkapel-achter", "zonnepanelen", "keuken-luxe"] };
    const vol = massa(type, gekozenOpties(wijk, kavel));
    expect(vol.map((v) => v.rol)).toEqual(["gevel", "dak", "uitbouw", "dakkapel", "paneel"]);
    expect(vol[2]).toMatchObject({ v: VOORTUIN + 9.6, d: 2.4 });
  });

  it("an extra storey raises the eaves; a flat roof has no ridge", () => {
    const type = legeWijk().types[2];
    const hoger = hoogtes(type, type.opties.filter((o) => o.id === "bouwlaag"));
    expect(hoger.goot).toBeCloseTo(hoogtes(type, []).goot + 2.9);
    const plat = { ...type, dak: "plat" as const };
    expect(hoogtes(plat, []).nok).toBe(hoogtes(plat, []).goot);
    // No dormer on a flat roof.
    expect(massa(plat, [{ id: "d", naam: "", prijs: 0, effect: { soort: "dakkapel", zijde: "voor" } }]).map((v) => v.rol)).toEqual(["gevel", "dak"]);
  });
});
