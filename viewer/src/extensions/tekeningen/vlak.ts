import * as THREE from "three";
import type { Vec3 } from "../../model/bcf";
import { bladInModel, type Koppeling, type Transform } from "./koppeling";

/** Just above the floor, so the drawing does not flicker with the slab. */
const BOVEN_VLOER = 0.02;

/**
 * The drawing as a plane in the 3D view ("2D in 3D"): a plan lies at the height of its level, a section or elevation
 * stands upright on its line. The four corners of the sheet go through the link into the model, and through `naarDrie`
 * into the scene.
 */
export function bladVlak(
  beeld: HTMLCanvasElement,
  breedte: number,
  hoogte: number,
  t: Transform,
  k: Koppeling,
  naarDrie: (p: Vec3) => Vec3,
): THREE.Mesh {
  const optillen = k.vlak ? 0 : BOVEN_VLOER;
  const hoeken: [number, number][] = [
    [0, 0],
    [breedte, 0],
    [breedte, hoogte],
    [0, hoogte],
  ];
  const posities = hoeken.flatMap(([u, v]) => {
    const [x, y, z] = bladInModel(t, k, [u, v]);
    return naarDrie([x, y, z + optillen]);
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
    // The paper of the sheet is see-through (papierDoorzichtig); what is nearly so is left out altogether.
    alphaTest: 0.05,
    opacity: 0.9,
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
