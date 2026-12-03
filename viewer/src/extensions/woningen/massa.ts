import { VERDIEPING_HOOGTE, VOORTUIN, type Optie, type Woningtype } from "./wijk";

/**
 * The massing of one house on its plot, as simple volumes in plot coordinates: u along the front (0 in the middle),
 * v into the plot (0 at the street), z up. The plan and the 3D view both draw from this.
 */
export type Vorm = "blok" | "zadel" | "lessenaar" | "paneel";
export type Rol = "gevel" | "dak" | "uitbouw" | "garage" | "dakkapel" | "paneel";

export type Volume = {
  vorm: Vorm;
  rol: Rol;
  /** Minimum corner and size; for a roof `h` is the height of the ridge above its eaves. */
  u: number;
  v: number;
  z: number;
  b: number;
  d: number;
  h: number;
  /**
   * For "paneel": the slope it lies on, in degrees from horizontal; positive rises towards +v, negative towards -v.
   * `z` is the height of its lowest edge.
   */
  helling?: number;
};

export const DAKHELLING = 40;
const LAGE_LAAG = 2.7;

const tan = (graden: number) => Math.tan((graden * Math.PI) / 180);
const LESSENAAR_HELLING = 15;

function kapHoogte(diepte: number, dak: Woningtype["dak"]): number {
  if (dak === "zadel") return (diepte / 2) * tan(DAKHELLING);
  if (dak === "lessenaar") return diepte * tan(LESSENAAR_HELLING);
  return 0;
}

/** Height of the eaves and of the highest point of a type with its options. */
export function hoogtes(type: Woningtype, opties: Optie[]): { goot: number; nok: number } {
  const lagen = type.bouwlagen + (opties.some((o) => o.effect?.soort === "bouwlaag") ? 1 : 0);
  const goot = lagen * VERDIEPING_HOOGTE;
  return { goot, nok: goot + kapHoogte(type.diepte, type.dak) };
}

export function massa(type: Woningtype, opties: Optie[]): Volume[] {
  const { goot, nok } = hoogtes(type, opties);
  const links = -type.breedte / 2;
  const uit: Volume[] = [{ vorm: "blok", rol: "gevel", u: links, v: VOORTUIN, z: 0, b: type.breedte, d: type.diepte, h: goot }];
  if (type.dak === "plat") uit.push({ vorm: "blok", rol: "dak", u: links - 0.15, v: VOORTUIN - 0.15, z: goot, b: type.breedte + 0.3, d: type.diepte + 0.3, h: 0.25 });
  else uit.push({ vorm: type.dak, rol: "dak", u: links, v: VOORTUIN, z: goot, b: type.breedte, d: type.diepte, h: nok - goot });

  for (const optie of opties) {
    const e = optie.effect;
    if (!e) continue;
    if (e.soort === "uitbouw") {
      uit.push({ vorm: "blok", rol: "uitbouw", u: links, v: VOORTUIN + type.diepte, z: 0, b: type.breedte, d: e.diepte, h: LAGE_LAAG });
    } else if (e.soort === "garage") {
      uit.push({ vorm: "blok", rol: "garage", u: type.breedte / 2, v: VOORTUIN + 1, z: 0, b: e.breedte, d: e.diepte, h: LAGE_LAAG });
    } else if (e.soort === "dakkapel" && type.dak === "zadel") {
      // A box on the slope, a third of the way up, set back from both side walls.
      const breedte = Math.min(2.4, type.breedte - 1.6);
      const diepte = type.diepte / 4;
      const v = e.zijde === "voor" ? VOORTUIN + type.diepte / 8 : VOORTUIN + type.diepte - type.diepte / 8 - diepte;
      uit.push({ vorm: "blok", rol: "dakkapel", u: -breedte / 2, v, z: goot + 0.3, b: breedte, d: diepte, h: 1.5 });
    } else if (e.soort === "zonnepanelen") {
      const rand = 0.6;
      if (type.dak === "zadel") {
        // On the rear slope (the garden side), which rises towards the ridge in -v.
        const d = type.diepte / 2 - 2 * rand;
        uit.push({ vorm: "paneel", rol: "paneel", u: links + rand, v: VOORTUIN + type.diepte / 2 + rand, z: goot + rand * tan(DAKHELLING), b: type.breedte - 2 * rand, d, h: 0.06, helling: -DAKHELLING });
      } else {
        // A single-pitch roof is low at the street and rises to the back.
        const z = type.dak === "plat" ? goot + 0.25 : goot + rand * tan(LESSENAAR_HELLING);
        uit.push({ vorm: "paneel", rol: "paneel", u: links + rand, v: VOORTUIN + rand, z, b: type.breedte - 2 * rand, d: type.diepte - 2 * rand, h: 0.06, helling: type.dak === "lessenaar" ? LESSENAAR_HELLING : 0 });
      }
    }
  }
  return uit;
}
