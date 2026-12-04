import * as THREE from "three";
import type { Vec3 } from "../../model/bcf";
import type { Koppeling, Transform } from "./koppeling";

/** Just above the floor, so the drawing does not flicker with the slab. */
const BOVEN_VLOER = 0.02;

/**
 * The drawing as a plane in the 3D view, at the height of its level ("2D in 3D"): the four corners of the sheet go
 * through the link to the plan, and through `naarDrie` into the scene.
 */
export function bladVlak(
  beeld: HTMLCanvasElement,
  breedte: number,
  hoogte: number,
  t: Transform,
  k: Koppeling,
  naarDrie: (p: Vec3) => Vec3,
): THREE.Mesh {
  const z = k.hoogte + BOVEN_VLOER;
  const hoeken: [number, number][] = [
    [0, 0],
    [breedte, 0],
    [breedte, hoogte],
    [0, hoogte],
  ];
  const posities = hoeken.flatMap(([u, v]) => {
    const [x, y] = t.naarModel([u, v]);
    return naarDrie([x, y, z]);
  });
  const geometrie = new THREE.BufferGeometry();
  geometrie.setAttribute("position", new THREE.Float32BufferAttribute(posities, 3));
  geometrie.setAttribute("uv", new THREE.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2));
  geometrie.setIndex([0, 1, 2, 0, 2, 3]);
  const textuur = new THREE.CanvasTexture(beeld);
  textuur.colorSpace = THREE.SRGBColorSpace;
  textuur.anisotropy = 8;
  const materiaal = new THREE.MeshBasicMaterial({
    map: textuur,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  return new THREE.Mesh(geometrie, materiaal);
}

export function ruimVlakOp(vlak: THREE.Mesh | null): void {
  if (!vlak) return;
  vlak.geometry.dispose();
  const materiaal = vlak.material as THREE.MeshBasicMaterial;
  materiaal.map?.dispose();
  materiaal.dispose();
}
