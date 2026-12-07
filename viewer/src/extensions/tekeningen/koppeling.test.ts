import { describe, expect, it } from "vitest";
import type { ModelInfo, Plattegrond } from "../../host/BimHost";
import {
  bladInModel,
  cameraOpBlad,
  cameraOpDoorsnede,
  cameraOpPunt,
  cameraVoorDoorsnede,
  draaiing,
  koppelingVanPlan,
  leesGegevens,
  maakDoorsnede,
  maakKoppeling,
  planTekeningen,
  raadVerdieping,
  schaal,
  transform,
  type Paar,
} from "./koppeling";

/** One metre is 10 mm on paper (1:100): 72 / 25.4 * 10 PDF points; the origin of the building at (170, 640) on the sheet. */
const M = (72 / 25.4) * 10;
const blad = (x: number, y: number): [number, number] => [170 + x * M, 640 - y * M];
const OX = 155000;
const OY = 463000;
const punten: [Paar, Paar] = [
  { blad: blad(0, 0), model: [OX, OY] },
  { blad: blad(24, 12), model: [OX + 24, OY + 12] },
];

describe("linking a drawing to the model", () => {
  it("finds the scale and rotation of the sheet, and maps both ways", () => {
    const t = transform(punten)!;
    expect(schaal(t)).toBe(100);
    expect(draaiing(t)).toBe(0);
    const [x, y] = t.naarModel(blad(8, 5));
    expect(x).toBeCloseTo(OX + 8, 6);
    expect(y).toBeCloseTo(OY + 5, 6);
    const [u, v] = t.naarBlad([OX + 16, OY + 7]);
    expect(u).toBeCloseTo(blad(16, 7)[0], 6);
    expect(v).toBeCloseTo(blad(16, 7)[1], 6);
  });

  it("handles a sheet turned against the plan", () => {
    // North points to the right on the sheet: plan x goes down the sheet, plan y to the right.
    const gedraaid: [Paar, Paar] = [
      { blad: [100, 100], model: [0, 0] },
      { blad: [100, 100 + 10 * M], model: [10, 0] },
    ];
    const t = transform(gedraaid)!;
    expect(schaal(t)).toBe(100);
    expect(Math.abs(draaiing(t))).toBe(90);
    const [u, v] = t.naarBlad([0, 5]);
    expect(u).toBeCloseTo(100 + 5 * M, 6);
    expect(v).toBeCloseTo(100, 6);
  });

  it("refuses points that coincide", () => {
    expect(transform([punten[0], { blad: [punten[0].blad[0] + 1, punten[0].blad[1]], model: [OX + 5, OY] }])).toBeNull();
    expect(maakKoppeling([blad(0, 0), blad(0, 0)], [[0, 0, 0], [1, 0, 0]], null)).toBeNull();
  });

  it("takes the level from the height of the model points", () => {
    const k = maakKoppeling([blad(0, 0), blad(24, 12)], [[OX, OY, 3.2], [OX + 24, OY + 12, 3.2]], "01 eerste verdieping")!;
    expect(k.hoogte).toBeCloseTo(3.2);
    expect(k.verdieping).toBe("01 eerste verdieping");
  });

  it("shows the camera on the sheet, and a click walks the camera there at eye height", () => {
    const t = transform(punten)!;
    const k = maakKoppeling([punten[0].blad, punten[1].blad], [[OX, OY, 0], [OX + 24, OY + 12, 0]], null)!;
    const camera = cameraOpPunt(t, k, blad(4, 2), null);
    const c = camera.perspective_camera;
    expect([c.camera_view_point.x, c.camera_view_point.y, c.camera_view_point.z]).toEqual([
      expect.closeTo(OX + 4, 6),
      expect.closeTo(OY + 2, 6),
      1.6,
    ]);
    // Without a previous camera it looks north (up on this sheet).
    expect(c.camera_direction.x).toBeCloseTo(0, 6);
    expect(c.camera_direction.y).toBeCloseTo(1, 6);
    const op = cameraOpBlad(t, camera);
    expect(op.punt[0]).toBeCloseTo(blad(4, 2)[0], 6);
    expect(op.richting![1]).toBeCloseTo(-1, 6);
    // With one, the direction stays.
    const oost = cameraOpPunt(t, k, blad(10, 10), { perspective_camera: { ...c, camera_direction: { x: 1, y: 0, z: -0.5 } } });
    expect(oost.perspective_camera.camera_direction).toEqual({ x: 1, y: 0, z: 0 });
  });

  it("reads stored data, leaving out what does not fit", () => {
    const goed = { verdieping: "00", hoogte: 0, punten, in3d: true };
    const gelezen = leesGegevens({ koppelingen: { "a.pdf": goed, "b.pdf": { punten: [punten[0]] }, "c.pdf": { ...goed, hoogte: "x" } } });
    expect(Object.keys(gelezen.koppelingen)).toEqual(["a.pdf", "c.pdf"]);
    expect(gelezen.koppelingen["c.pdf"].hoogte).toBe(0);
    expect(leesGegevens(null)).toEqual({ versie: 1, koppelingen: {}, plekken: {} });
  });

  it("guesses the storey from the file name", () => {
    const verdiepingen = ["00 begane grond", "01 eerste verdieping", "0"];
    expect(raadVerdieping("A-101 Plattegrond 01 eerste verdieping", verdiepingen)).toBe("01 eerste verdieping");
    expect(raadVerdieping("Doorsnede", ["01"])).toBeNull();
  });
});

describe("floor plans cut from the model", () => {
  // As the kern writes them: a margin of 15 mm, the top left of the plan at the north-west corner of the building.
  const MARGE = (72 / 25.4) * 15;
  const plan = (naam: string, verdieping: string, peil: number): Plattegrond => ({
    naam,
    bytes: 100,
    verdieping,
    verdieping_naam: verdieping === "g0" ? "00 begane grond" : "01 eerste verdieping",
    peil,
    schaal: 100,
    breedte: 24 * M + 2 * MARGE,
    hoogte: 12 * M + 2 * MARGE,
    punten: [
      { blad: [MARGE, MARGE], model: [OX, OY + 12] },
      { blad: [MARGE + 24 * M, MARGE + 12 * M], model: [OX + 24, OY] },
    ],
  });
  const model = (sleutel: string, status: ModelInfo["status"], plannen?: Plattegrond[]): ModelInfo =>
    ({ bron: { soort: "bestand", sleutel, versie: "1" }, naam: sleutel, status, index: { plattegronden: plannen } }) as ModelInfo;

  it("come linked: the scale of the plan, north up, at the height of the storey", () => {
    const k = koppelingVanPlan(plan("plattegrond-2.svg", "g1", 3.2), true);
    const t = transform(k.punten)!;
    expect(schaal(t)).toBe(100);
    expect(draaiing(t)).toBeCloseTo(0, 6);
    expect(k).toMatchObject({ verdieping: "01 eerste verdieping", hoogte: 3.2, in3d: true });
    const [x, y] = t.naarModel([MARGE + 12 * M, MARGE + 6 * M]);
    expect(x).toBeCloseTo(OX + 12, 6);
    expect(y).toBeCloseTo(OY + 6, 6);
  });

  it("are listed per converted model, lowest storey first", () => {
    const lijst = planTekeningen([
      model("a.ifc", "klaar", [plan("plattegrond-2.svg", "g1", 3.2), plan("plattegrond-1.svg", "g0", 0)]),
      model("b.ifc", "bezig", [plan("plattegrond-1.svg", "g0", 0)]),
      model("oud.ifc", "klaar"),
    ]);
    expect(lijst.map((x) => [x.sleutel, x.naam])).toEqual([
      ["a.ifc#g0", "00 begane grond"],
      ["a.ifc#g1", "01 eerste verdieping"],
    ]);
  });

  it("say which model when more than one has plans", () => {
    const lijst = planTekeningen([model("a.ifc", "klaar", [plan("p.svg", "g0", 0)]), model("b.ifc", "klaar", [plan("p.svg", "g0", 0)])]);
    expect(lijst.map((x) => x.naam)).toEqual(["00 begane grond · a.ifc", "00 begane grond · b.ifc"]);
  });
});

describe("a section or elevation standing in the model", () => {
  // The south elevation at 1:100: x of the building to the right, height up; ground level at (170, 640) on the sheet.
  const gevel = (x: number, z: number): [number, number] => [170 + x * M, 640 - z * M];
  const k = maakDoorsnede([gevel(0, 0), gevel(24, 6.4)], [
    [OX, OY, 0],
    [OX + 24, OY, 6.4],
  ])!;
  const t = transform(k.punten)!;

  it("stands on the line through the two model points, at the scale of the sheet", () => {
    expect(k.vlak).toEqual({ oorsprong: [OX, OY], richting: [1, 0] });
    expect(schaal(t)).toBe(100);
    expect(draaiing(t)).toBeCloseTo(0, 6);
    expect(k.in3d).toBe(true);
    const [x, y, z] = bladInModel(t, k, gevel(12, 3.2));
    expect([x, y, z].map((n) => Math.round(n * 1000) / 1000)).toEqual([OX + 12, OY, 3.2]);
  });

  it("follows a facade that runs at an angle", () => {
    const schuin = maakDoorsnede([gevel(0, 0), gevel(10, 3)], [
      [OX, OY, 0],
      [OX + 6, OY + 8, 3],
    ])!;
    expect(schuin.vlak!.richting[0]).toBeCloseTo(0.6, 9);
    expect(schuin.vlak!.richting[1]).toBeCloseTo(0.8, 9);
    const [x, y, z] = bladInModel(transform(schuin.punten)!, schuin, gevel(5, 1));
    expect(x).toBeCloseTo(OX + 3, 6);
    expect(y).toBeCloseTo(OY + 4, 6);
    expect(z).toBeCloseTo(1, 6);
  });

  it("needs model points that are apart horizontally", () => {
    expect(maakDoorsnede([gevel(0, 0), gevel(0, 6)], [[OX, OY, 0], [OX, OY, 6]])).toBeNull();
  });

  it("shows the camera in the plane of the drawing: its place along the facade and its height", () => {
    const camera = {
      perspective_camera: {
        camera_view_point: { x: OX + 6, y: OY - 15, z: 4.8 },
        camera_direction: { x: 0, y: 1, z: 0 },
        camera_up_vector: { x: 0, y: 0, z: 1 },
        field_of_view: 60,
        aspect_ratio: 1,
      },
    };
    const op = cameraOpDoorsnede(t, k.vlak!, camera);
    expect(op.punt[0]).toBeCloseTo(gevel(6, 4.8)[0], 6);
    expect(op.punt[1]).toBeCloseTo(gevel(6, 4.8)[1], 6);
    // Looking square at the facade there is no direction within the plane.
    expect(op.richting).toBeNull();
  });

  it("a click puts the camera square in front of that point, reading the sheet left to right", () => {
    const c = cameraVoorDoorsnede(t, { ...k, vlak: k.vlak! }, gevel(18, 2), null).perspective_camera;
    expect(c.camera_view_point.x).toBeCloseTo(OX + 18, 6);
    expect(c.camera_view_point.y).toBeCloseTo(OY - 8, 6);
    expect(c.camera_view_point.z).toBeCloseTo(2, 6);
    expect(c.camera_direction).toMatchObject({ x: -0, y: 1, z: 0 });
  });

  it("is kept with its plane, and left out when the plane does not fit", () => {
    const gelezen = leesGegevens({ koppelingen: { goed: k, stuk: { ...k, vlak: { oorsprong: [0, 0], richting: [3, 4] } } } });
    expect(Object.keys(gelezen.koppelingen)).toEqual(["goed"]);
    expect(gelezen.koppelingen.goed.vlak).toEqual(k.vlak);
  });
});
