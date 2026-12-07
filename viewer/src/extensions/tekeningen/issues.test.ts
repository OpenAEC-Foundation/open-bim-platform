import { describe, expect, it } from "vitest";
import type { Topic } from "../../model/bcf";
import { issueElementen, issuesOpBlad, raakt } from "./issues";
import { leesGegevens, modelPunt, transform, type Koppeling, type Paar } from "./koppeling";

const M = (72 / 25.4) * 10;
const OX = 155000;
const OY = 463000;
const punten: [Paar, Paar] = [
  { blad: [170, 640], model: [OX, OY] },
  { blad: [170 + 24 * M, 640 - 12 * M], model: [OX + 24, OY + 12] },
];
const k: Koppeling = { verdieping: "01", hoogte: 3.2, punten, in3d: false };
const t = transform(punten)!;

const topic = (guid: string, elementen: Topic["elementen"] = []): Topic => ({ guid, title: guid, elementen }) as Topic;
const element = (ifc_guid: string, teruggevonden = true) => ({ ifc_guid, bestand: "a.ifc", versie: "1", teruggevonden });

describe("issues on a drawing", () => {
  it("lie at their own place when they were put on a drawing, on the level of that drawing only", async () => {
    const plekken = { boven: [OX + 6, OY + 3, 3.2] as [number, number, number], beneden: [OX + 6, OY + 3, 0] as [number, number, number] };
    const uit = await issuesOpBlad([topic("boven"), topic("beneden")], plekken, t, k, async () => null);
    expect(uit.map((i) => [i.topic.guid, i.eigen])).toEqual([["boven", true]]);
    expect(uit[0].punt[0]).toBeCloseTo(170 + 6 * M, 6);
    expect(uit[0].punt[1]).toBeCloseTo(640 - 3 * M, 6);
  });

  it("otherwise lie where their elements are, when those are in the view", async () => {
    const gevraagd: string[][] = [];
    const midden = async (elementen: { globalid: string }[]) => {
      gevraagd.push(elementen.map((e) => e.globalid));
      return elementen[0].globalid === "wand" ? ([OX + 12, OY + 6, 4.5] as [number, number, number]) : null;
    };
    const uit = await issuesOpBlad(
      [topic("met", [element("wand"), element("weg", false)]), topic("niet-in-beeld", [element("x")]), topic("zonder")],
      {},
      t,
      k,
      midden,
    );
    expect(uit.map((i) => [i.topic.guid, i.eigen])).toEqual([["met", false]]);
    // Elements the version in view no longer has are not asked for; an issue without elements is not asked at all.
    expect(gevraagd).toEqual([["wand"], ["x"]]);
  });

  it("only counts the elements that were found again", () => {
    expect(issueElementen(topic("a", [element("g1"), element("g2", false), { ...element("g3"), bestand: null }]))).toEqual([
      { bestand: "a.ifc", globalid: "g1" },
    ]);
  });

  it("a click picks the nearest pin within reach", () => {
    const merken = [
      { id: "a", punt: [100, 100] as [number, number] },
      { id: "b", punt: [110, 100] as [number, number] },
    ];
    expect(raakt(merken, [108, 101], 6)?.id).toBe("b");
    expect(raakt(merken, [150, 150], 6)).toBeNull();
  });

  it("keeps the place of an issue with the project, and leaves out what is not a point", () => {
    const plek = modelPunt(t, k, [170 + 6 * M, 640 - 3 * M]);
    expect(plek[0]).toBeCloseTo(OX + 6, 6);
    expect(plek[1]).toBeCloseTo(OY + 3, 6);
    expect(plek[2]).toBe(3.2);
    const gelezen = leesGegevens({ koppelingen: {}, plekken: { goed: plek, kort: [1, 2], tekst: "x", nan: [1, Number.NaN, 3] } });
    expect(Object.keys(gelezen.plekken)).toEqual(["goed"]);
    // Data from before issues had a place still reads.
    expect(leesGegevens({ versie: 1, koppelingen: {} }).plekken).toEqual({});
  });
});
