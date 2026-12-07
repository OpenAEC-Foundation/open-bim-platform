import type { DocumentInfo, ModelInfo, ModelSource, Plattegrond } from "../../host/BimHost";
import type { BcfCamera, Vec3 } from "../../model/bcf";

/**
 * A drawing linked to the model, as in Dalux: two points picked on the sheet and the same two points in the model give
 * a similarity (scale, rotation, shift) between the sheet and the plan of one level. Sheet coordinates are those of the
 * PDF page at scale 1, from the top left with y down (PDF points); model coordinates are IFC world coordinates.
 */

export type Punt = [number, number];

export type Paar = { blad: Punt; model: Punt };

/** The vertical plane of a section or elevation: a point of the plan it stands on and the direction it runs in. */
export type Vlak = { oorsprong: Punt; richting: Punt };

export type Koppeling = {
  /** The storey of the model this drawing shows, as named in the model; only a label. */
  verdieping: string | null;
  /** Height of the floor of that level (IFC z), from the points picked in the model. */
  hoogte: number;
  /**
   * Of a plan: sheet against plan (x, y). Of a section or elevation (`vlak`): sheet against the plane, as the distance
   * along its direction and the height (s, z).
   */
  punten: [Paar, Paar];
  /** Set for a section or an elevation: the drawing stands upright in the model on this plane. */
  vlak?: Vlak;
  /** Show the drawing as a plane in the 3D view, at the height of its level. */
  in3d: boolean;
};

/**
 * What the extension keeps per project: the link per drawing, by file (it stays with a new version of the PDF), and
 * the place of the issues that were put on a drawing, by the guid of the topic (IFC world coordinates, so the issue
 * shows on every drawing of that level).
 */
export type TekeningenGegevens = { versie: 1; koppelingen: Record<string, Koppeling>; plekken: Record<string, Vec3> };

/** Without the height of the next storey, something counts on a level up to this far above its floor. */
const VERDIEPINGSHOOGTE = 3.5;

/** Whether a height lies on the level of a drawing: from just under its floor to a storey height above it. */
export function opNiveau(z: number, k: Koppeling): boolean {
  return z >= k.hoogte - 0.3 && z < k.hoogte + VERDIEPINGSHOOGTE;
}

/** The point in the model under a point of the sheet, on the floor of the level of the drawing. */
export function modelPunt(t: Transform, k: Koppeling, blad: Punt): Vec3 {
  const [x, y] = t.naarModel(blad);
  return [x, y, k.hoogte];
}

/**
 * A drawing in the list: a PDF of the model folder, or a floor plan the kern cut from a model. `sleutel` is what its
 * link is kept under: the file of a PDF, or the model and the storey of a plan.
 */
export type Tekening =
  | { soort: "pdf"; sleutel: string; naam: string; doc: DocumentInfo }
  | { soort: "model"; sleutel: string; naam: string; bron: ModelSource; plan: Plattegrond };

/** The floor plans of the converted models, lowest storey first; with more models the name says which one. */
export function planTekeningen(modellen: ModelInfo[]): Tekening[] {
  const met = modellen.filter((m) => m.status === "klaar" && m.index?.plattegronden?.length);
  return met.flatMap((m) =>
    [...(m.index?.plattegronden ?? [])]
      .sort((a, b) => a.peil - b.peil)
      .map((plan) => ({
        soort: "model" as const,
        sleutel: `${m.bron.sleutel}#${plan.verdieping}`,
        naam: met.length > 1 ? `${plan.verdieping_naam} · ${m.naam}` : plan.verdieping_naam,
        bron: m.bron,
        plan,
      })),
  );
}

/** The link of a plan from the model: it comes with the plan, nobody has to click it. */
export function koppelingVanPlan(plan: Plattegrond, in3d: boolean): Koppeling {
  return { verdieping: plan.verdieping_naam, hoogte: plan.peil, punten: plan.punten, in3d };
}

export const OOGHOOGTE = 1.6;
/** One PDF point in metres. */
const PUNT_IN_M = 0.0254 / 72;
/** Two sheet points closer than this (PDF points) give no usable link. */
const MIN_AFSTAND = 5;

type C = [number, number];
const sub = (a: C, b: C): C => [a[0] - b[0], a[1] - b[1]];
const add = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]];
const mul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const div = (a: C, b: C): C => {
  const n = b[0] * b[0] + b[1] * b[1];
  return [(a[0] * b[0] + a[1] * b[1]) / n, (a[1] * b[0] - a[0] * b[1]) / n];
};
/** The sheet has y down, the plan y up. */
const flip = ([u, v]: Punt): C => [u, -v];

export type Transform = { naarModel(p: Punt): Punt; naarBlad(p: Punt): Punt; richtingNaarBlad(d: Punt): Punt; a: C; b: C };

/** The similarity of a link, or null when the two sheet points (nearly) coincide. */
export function transform(punten: [Paar, Paar]): Transform | null {
  const [p, q] = punten;
  const dq = sub(flip(q.blad), flip(p.blad));
  if (Math.hypot(...dq) < MIN_AFSTAND) return null;
  const dm = sub(q.model, p.model);
  if (Math.hypot(...dm) < 1e-6) return null;
  const a = div(dm, dq);
  const b = sub(p.model, mul(a, flip(p.blad)));
  return {
    a,
    b,
    naarModel: (s) => add(mul(a, flip(s)), b),
    naarBlad: (m) => flip(div(sub(m, b), a) as Punt) as Punt,
    richtingNaarBlad: (d) => {
      const r = flip(div(d, a) as Punt);
      const n = Math.hypot(...r) || 1;
      return [r[0] / n, r[1] / n];
    },
  };
}

/** The paper scale of a link (100 for 1:100), rounded to whole numbers. */
export function schaal(t: Transform): number {
  return Math.round(Math.hypot(...t.a) / PUNT_IN_M);
}

/** The angle between the sheet and the plan, in degrees (0 when north is up on the sheet). */
export function draaiing(t: Transform): number {
  const graden = (Math.atan2(t.a[1], t.a[0]) * 180) / Math.PI;
  return Math.round(graden * 10) / 10;
}

/** Where the camera stands on the sheet and where it looks (a unit vector on the sheet). */
export function cameraOpBlad(t: Transform, camera: BcfCamera): { punt: Punt; richting: Punt | null } {
  const c = camera.perspective_camera;
  const punt = t.naarBlad([c.camera_view_point.x, c.camera_view_point.y]);
  const horizontaal: Punt = [c.camera_direction.x, c.camera_direction.y];
  return { punt, richting: Math.hypot(...horizontaal) > 1e-3 ? t.richtingNaarBlad(horizontaal) : null };
}

/**
 * A camera standing at a point of the sheet, at eye height above the level, looking level in the direction it looked
 * before (as in Dalux: a click on the drawing walks you there). Without a direction it looks north on the sheet.
 */
export function cameraOpPunt(t: Transform, k: Koppeling, blad: Punt, vorige: BcfCamera | null): BcfCamera {
  const [x, y] = t.naarModel(blad);
  const d = vorige?.perspective_camera.camera_direction;
  let richting: Punt = d && Math.hypot(d.x, d.y) > 1e-3 ? [d.x, d.y] : sub(t.naarModel([blad[0], blad[1] - 100]), [x, y]);
  const n = Math.hypot(...richting) || 1;
  richting = [richting[0] / n, richting[1] / n];
  return {
    perspective_camera: {
      camera_view_point: { x, y, z: k.hoogte + OOGHOOGTE },
      camera_direction: { x: richting[0], y: richting[1], z: 0 },
      camera_up_vector: { x: 0, y: 0, z: 1 },
      field_of_view: vorige?.perspective_camera.field_of_view ?? 60,
      aspect_ratio: vorige?.perspective_camera.aspect_ratio ?? 1,
    },
  };
}

/** How far in front of a section or elevation the camera stands to look at a point of it (metres). */
const KIJKAFSTAND = 8;

/**
 * The link of a section or an elevation from four picked points: the drawing stands on the line through the two model
 * points, running from the first to the second, so what is left on the sheet is left in the view. Null when the model
 * points lie (nearly) above each other: then the line has no direction.
 */
export function maakDoorsnede(blad: [Punt, Punt], model: [Vec3, Vec3]): Koppeling | null {
  const [p, q] = model;
  const lengte = Math.hypot(q[0] - p[0], q[1] - p[1]);
  if (lengte < 0.05) return null;
  const punten: [Paar, Paar] = [
    { blad: blad[0], model: [0, p[2]] },
    { blad: blad[1], model: [lengte, q[2]] },
  ];
  if (!transform(punten)) return null;
  const vlak: Vlak = { oorsprong: [p[0], p[1]], richting: [(q[0] - p[0]) / lengte, (q[1] - p[1]) / lengte] };
  return { verdieping: null, hoogte: Math.min(p[2], q[2]), punten, vlak, in3d: true };
}

/** A point of the model in the plane of a section: the distance along its direction and the height. */
export function inVlak(vlak: Vlak, p: Vec3): Punt {
  return [(p[0] - vlak.oorsprong[0]) * vlak.richting[0] + (p[1] - vlak.oorsprong[1]) * vlak.richting[1], p[2]];
}

/** Where a point of the sheet lies in the model: on the floor of the level of a plan, or in the plane of a section. */
export function bladInModel(t: Transform, k: Koppeling, blad: Punt): Vec3 {
  const [a, b] = t.naarModel(blad);
  if (!k.vlak) return [a, b, k.hoogte];
  return [k.vlak.oorsprong[0] + k.vlak.richting[0] * a, k.vlak.oorsprong[1] + k.vlak.richting[1] * a, b];
}

/** Where the camera is on a section or elevation (its place seen square on the plane), and where it looks in it. */
export function cameraOpDoorsnede(t: Transform, vlak: Vlak, camera: BcfCamera): { punt: Punt; richting: Punt | null } {
  const c = camera.perspective_camera;
  const punt = t.naarBlad(inVlak(vlak, [c.camera_view_point.x, c.camera_view_point.y, c.camera_view_point.z]));
  const d = c.camera_direction;
  const inHetVlak: Punt = [d.x * vlak.richting[0] + d.y * vlak.richting[1], d.z];
  return { punt, richting: Math.hypot(...inHetVlak) > 1e-3 ? t.richtingNaarBlad(inHetVlak) : null };
}

/** A camera in front of a section or elevation, looking square at a point of the sheet, the way the sheet is read. */
export function cameraVoorDoorsnede(t: Transform, k: Koppeling & { vlak: Vlak }, blad: Punt, vorige: BcfCamera | null): BcfCamera {
  const [x, y, z] = bladInModel(t, k, blad);
  // Looking along this, the direction of the plane runs to the right.
  const kijk: Punt = [-k.vlak.richting[1], k.vlak.richting[0]];
  return {
    perspective_camera: {
      camera_view_point: { x: x - kijk[0] * KIJKAFSTAND, y: y - kijk[1] * KIJKAFSTAND, z },
      camera_direction: { x: kijk[0], y: kijk[1], z: 0 },
      camera_up_vector: { x: 0, y: 0, z: 1 },
      field_of_view: vorige?.perspective_camera.field_of_view ?? 60,
      aspect_ratio: vorige?.perspective_camera.aspect_ratio ?? 1,
    },
  };
}

/** The link from four picked points: two on the sheet, two in the model (their mean height is the level). */
export function maakKoppeling(blad: [Punt, Punt], model: [Vec3, Vec3], verdieping: string | null): Koppeling | null {
  const punten: [Paar, Paar] = [
    { blad: blad[0], model: [model[0][0], model[0][1]] },
    { blad: blad[1], model: [model[1][0], model[1][1]] },
  ];
  if (!transform(punten)) return null;
  return { verdieping, hoogte: (model[0][2] + model[1][2]) / 2, punten, in3d: false };
}

function punt(waarde: unknown): Punt | null {
  return Array.isArray(waarde) && waarde.length === 2 && waarde.every((n) => typeof n === "number" && Number.isFinite(n))
    ? [waarde[0], waarde[1]]
    : null;
}

/** The stored data, with whatever does not fit the shape left out. */
export function leesGegevens(waarde: unknown): TekeningenGegevens {
  const uit: TekeningenGegevens = { versie: 1, koppelingen: {}, plekken: {} };
  const plekken = (waarde as { plekken?: unknown } | null)?.plekken;
  for (const [guid, p] of Object.entries(plekken && typeof plekken === "object" ? (plekken as Record<string, unknown>) : {})) {
    if (Array.isArray(p) && p.length === 3 && p.every((n) => typeof n === "number" && Number.isFinite(n))) {
      uit.plekken[guid] = [p[0], p[1], p[2]];
    }
  }
  const koppelingen = (waarde as { koppelingen?: unknown } | null)?.koppelingen;
  if (!koppelingen || typeof koppelingen !== "object") return uit;
  for (const [sleutel, k] of Object.entries(koppelingen as Record<string, unknown>)) {
    const r = k as Partial<Record<keyof Koppeling, unknown>>;
    const paren = Array.isArray(r.punten) ? r.punten : [];
    const gelezen = paren.map((p) => ({ blad: punt(p?.blad), model: punt(p?.model) }));
    if (gelezen.length !== 2 || gelezen.some((p) => !p.blad || !p.model)) continue;
    const punten = gelezen as [Paar, Paar];
    if (!transform(punten)) continue;
    const v = r.vlak as Partial<Record<keyof Vlak, unknown>> | undefined;
    const oorsprong = punt(v?.oorsprong);
    const richting = punt(v?.richting);
    if (v && (!oorsprong || !richting || Math.abs(Math.hypot(...richting) - 1) > 1e-3)) continue;
    uit.koppelingen[sleutel] = {
      verdieping: typeof r.verdieping === "string" ? r.verdieping : null,
      hoogte: typeof r.hoogte === "number" && Number.isFinite(r.hoogte) ? r.hoogte : 0,
      punten,
      ...(oorsprong && richting ? { vlak: { oorsprong, richting } } : {}),
      in3d: r.in3d === true,
    };
  }
  return uit;
}

/** The storey whose name the file name of a drawing contains, the longest match first ("01" in "Plattegrond 01 ..."). */
export function raadVerdieping(naam: string, verdiepingen: string[]): string | null {
  const klein = naam.toLowerCase();
  return [...verdiepingen].sort((a, b) => b.length - a.length).find((v) => klein.includes(v.toLowerCase())) ?? null;
}
