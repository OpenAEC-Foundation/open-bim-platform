import * as THREE from "three";
import { massa, type Rol, type Volume } from "./massa";
import { gekozenOpties, typeVan, type KavelStatus, type Wijk } from "./wijk";

/** Colours of the 3D view; the panel reads them from the design tokens of the page. */
export type Palet = { status: Record<KavelStatus, string>; geselecteerd: string; dak: string; bijgebouw: string; paneel: string };

const KAVEL_DIKTE = 0.12;

/** A status colour as ground: mixed with white, so the houses stand out. */
function zacht(kleur: string): string {
  return `#${new THREE.Color(kleur).lerp(new THREE.Color("#ffffff"), 0.6).getHexString()}`;
}

/** A prism: the polygon `punten` in the (v, z) plane, pulled from u to u + b. */
function prisma(punten: [number, number][], u: number, b: number): THREE.BufferGeometry {
  const hoek = (uu: number, [v, z]: [number, number]) => [uu, z, -v];
  const pos: number[] = [];
  const n = punten.length;
  for (let i = 1; i < n - 1; i += 1) {
    pos.push(...hoek(u, punten[0]), ...hoek(u, punten[i + 1]), ...hoek(u, punten[i]));
    pos.push(...hoek(u + b, punten[0]), ...hoek(u + b, punten[i]), ...hoek(u + b, punten[i + 1]));
  }
  for (let i = 0; i < n; i += 1) {
    const a = punten[i];
    const c = punten[(i + 1) % n];
    pos.push(...hoek(u, a), ...hoek(u, c), ...hoek(u + b, c));
    pos.push(...hoek(u, a), ...hoek(u + b, c), ...hoek(u + b, a));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** One volume of the massing as a mesh, in plot coordinates mapped to three.js: x = u, y = up, z = -v. */
function mesh(volume: Volume, material: THREE.Material): THREE.Mesh {
  const { u, v, z, b, d, h } = volume;
  if (volume.vorm === "zadel") {
    return new THREE.Mesh(prisma([[v, z], [v + d, z], [v + d / 2, z + h]], u, b), material);
  }
  if (volume.vorm === "lessenaar") {
    return new THREE.Mesh(prisma([[v, z], [v + d, z], [v + d, z + h]], u, b), material);
  }
  if (volume.vorm === "paneel") {
    const helling = ((volume.helling ?? 0) * Math.PI) / 180;
    const lengte = d / Math.cos(helling);
    const m = new THREE.Mesh(new THREE.BoxGeometry(b, h, lengte), material);
    m.rotation.x = helling;
    m.position.set(u + b / 2, z + (d / 2) * Math.abs(Math.tan(helling)) + 0.08, -(v + d / 2));
    return m;
  }
  const m = new THREE.Mesh(new THREE.BoxGeometry(b, h, d), material);
  m.position.set(u + b / 2, z + h / 2, -(v + d / 2));
  return m;
}

/**
 * The neighbourhood as three.js objects: per plot a group (`userData.overlayId` is the plot id) with the ground in the
 * colour of its status and the massing of its house. Plan x is three x, plan y is -z.
 */
export function bouwScene(wijk: Wijk, geselecteerd: string | null, palet: Palet): THREE.Group {
  const groep = new THREE.Group();
  groep.name = "woningen";
  const materialen = new Map<string, THREE.Material>();
  const materiaal = (kleur: string) => {
    let m = materialen.get(kleur);
    if (!m) {
      m = // Both sides: the roofs are open prisms seen from any angle.
      m = new THREE.MeshLambertMaterial({ color: new THREE.Color(kleur), side: THREE.DoubleSide });
      materialen.set(kleur, m);
    }
    return m;
  };
  for (const kavel of wijk.kavels) {
    const g = new THREE.Group();
    g.userData.overlayId = kavel.id;
    g.position.set(kavel.x, 0, -kavel.y);
    g.rotation.y = (kavel.rotatie * Math.PI) / 180;
    const grond = new THREE.Mesh(
      new THREE.BoxGeometry(kavel.breedte - 0.15, KAVEL_DIKTE, kavel.diepte - 0.15),
      materiaal(kavel.id === geselecteerd ? palet.geselecteerd : zacht(palet.status[kavel.status])),
    );
    grond.position.set(0, -KAVEL_DIKTE / 2, -kavel.diepte / 2);
    g.add(grond);
    const type = typeVan(wijk, kavel);
    if (type) {
      const kleuren: Record<Rol, string> = {
        gevel: type.kleur,
        dak: palet.dak,
        uitbouw: type.kleur,
        garage: palet.bijgebouw,
        dakkapel: palet.bijgebouw,
        paneel: palet.paneel,
      };
      for (const volume of massa(type, gekozenOpties(wijk, kavel))) g.add(mesh(volume, materiaal(kleuren[volume.rol])));
    }
    groep.add(g);
  }
  return groep;
}

/** Free the geometry and materials of a scene made by `bouwScene`. */
export function ruimOp(groep: THREE.Object3D): void {
  const materialen = new Set<THREE.Material>();
  groep.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      materialen.add(o.material as THREE.Material);
    }
  });
  for (const m of materialen) m.dispose();
}
