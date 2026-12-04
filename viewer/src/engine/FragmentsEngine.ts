import * as OBC from "@thatopen/components";
import * as FRAGS from "@thatopen/fragments";
// The fragments worker comes from the bundle, never from a CDN.
import workerUrl from "@thatopen/fragments/worker?url";
import * as THREE from "three";
import { fromBcfCamera, ifcToThree, threeToIfc, toBcfCamera, type BcfCamera, type Vec3 } from "../model/bcf";
import { isolateRadius, type IsolateResult, type Size } from "./isolate";

/** Ghost everything but the two elements of a clash; false only marks them and moves the camera. */
export const ISOLATE_GHOST = true;
/** Opacity of the ghosted rest of the model. */
const GHOST_OPACITY = 0.12;

/** An element to act on: its model parts and GlobalId. */
export type Target = { keys: string[]; globalid: string };

type World = OBC.SimpleWorld<OBC.SimpleScene, OBC.SimpleCamera, OBC.SimpleRenderer>;

/** An element hit in the view: the engine key of its model part and its GlobalId. */
export type Pick = { key: string; globalid: string };

/** Elements in one colour (a CSS colour), for an extension that colours the model by its own data. */
export type ColourGroup = { kleur: string; targets: Target[] };

/** An element of a model part found by its IFC class. */
export type ClassItem = { key: string; globalid: string; klasse: string };

function byKey(targets: Target[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const target of targets) for (const key of target.keys) map.set(key, [...(map.get(key) ?? []), target.globalid]);
  return map;
}

/** The 3D view: That Open components with one world, holding fragments models by key (sourceKey + part). */
export class FragmentsEngine {
  private readonly components = new OBC.Components();
  private readonly world: World;
  private readonly fragments: OBC.FragmentsManager;
  /** Keys of the models that the current isolation ghosted. */
  private readonly ghosted = new Set<string>();
  /** What an extension draws in the view next to the models (see `setOverlay`). */
  private overlay: THREE.Object3D | null = null;
  /** The colours of an extension; they stay under the marking of the selection (see `highlightMany`). */
  private groups: ColourGroup[] = [];

  constructor(private readonly container: HTMLElement) {
    const worlds = this.components.get(OBC.Worlds);
    this.world = worlds.create<OBC.SimpleScene, OBC.SimpleCamera, OBC.SimpleRenderer>();
    this.world.scene = new OBC.SimpleScene(this.components);
    this.world.scene.setup();
    // No colour of our own: the canvas is transparent and shows the page background from the design tokens.
    this.world.scene.three.background = null;
    this.world.renderer = new OBC.SimpleRenderer(this.components, container);
    this.world.renderer.three.setClearAlpha(0);
    this.world.camera = new OBC.SimpleCamera(this.components);
    this.components.init();

    this.fragments = this.components.get(OBC.FragmentsManager);
    this.fragments.init(workerUrl);
    this.world.camera.controls.addEventListener("rest", () => void this.fragments.core.update(true));
  }

  /** Keys of the loaded models. */
  get loaded(): string[] {
    return [...this.fragments.list.keys()];
  }

  async load(key: string, bytes: ArrayBuffer): Promise<void> {
    if (this.fragments.list.has(key)) return;
    const model = await this.fragments.core.load(bytes, { modelId: key, camera: this.world.camera.three });
    this.world.scene.three.add(model.object);
    await this.fragments.core.update(true);
  }

  async unload(key: string): Promise<void> {
    if (!this.fragments.list.has(key)) return;
    await this.fragments.core.disposeModel(key);
    await this.fragments.core.update(true);
  }

  /** Point the camera at everything that is loaded. */
  async fit(): Promise<void> {
    if (this.fragments.list.size) await this.world.camera.fitToItems();
  }

  /** The element under a point of the screen (client coordinates), if any. */
  async pick(clientX: number, clientY: number): Promise<Pick | null> {
    const renderer = this.world.renderer;
    if (!renderer || this.fragments.list.size === 0) return null;
    const hit = await this.fragments.raycast({
      camera: this.world.camera.three,
      mouse: new THREE.Vector2(clientX, clientY),
      dom: renderer.three.domElement,
    });
    if (!hit) return null;
    const [globalid] = await hit.fragments.getGuidsByLocalIds([hit.localId]);
    return globalid ? { key: hit.fragments.modelId, globalid } : null;
  }

  /** Mark one element, looked up by GlobalId in the given model parts; null clears the marking. */
  async highlight(target: { keys: string[]; globalid: string } | null): Promise<void> {
    await this.highlightMany(target ? [target] : []);
  }

  /** Mark several elements at once (the elements of an issue, both sides of a clash); an empty list clears. */
  async highlightMany(targets: { keys: string[]; globalid: string }[]): Promise<void> {
    for (const model of this.fragments.list.values()) await model.resetHighlight();
    await this.applyGroups();
    const material = this.markMaterial("--theme-accent");
    for (const target of targets) {
      for (const key of target.keys) {
        const model = this.fragments.list.get(key);
        const [localId] = (await model?.getLocalIdsByGuids([target.globalid])) ?? [];
        if (model && localId != null) await model.highlight([localId], material);
      }
    }
    await this.fragments.core.update(true);
  }

  /**
   * Show a clash: both elements marked (A in the accent colour, B in the info colour), the rest of the models that hold
   * them ghosted, and the camera on the point, without a flight. A previous isolation is cleared first. Says which elements
   * it found; an element with an empty box counts as not found. With nothing found nothing goes transparent, and the camera
   * still goes to the point.
   */
  async isolate(a: Target[], b: Target[], point: Vec3): Promise<IsolateResult> {
    await this.resetMarks();
    const found = new Map<string, { model: FRAGS.FragmentsModel; id: number; material: FRAGS.MaterialDefinition }[]>();
    const sides: [Target[], FRAGS.MaterialDefinition][] = [
      [a, this.markMaterial("--theme-accent")],
      [b, this.markMaterial("--color-semantic-info")],
    ];
    const sizes: (Size | null)[] = [];
    for (const [targets, material] of sides) {
      const boxes: THREE.Box3[] = [];
      for (const target of targets) {
        for (const key of target.keys) {
          const model = this.fragments.list.get(key);
          if (!model) continue;
          const [id] = (await model.getLocalIdsByGuids([target.globalid])) ?? [];
          if (id == null) continue;
          const box = await model.getMergedBox([id]);
          if (box.isEmpty()) continue;
          found.set(key, [...(found.get(key) ?? []), { model, id, material }]);
          boxes.push(box);
        }
      }
      sizes.push(boxes.length ? this.jointSize(boxes) : null);
    }
    try {
      // Every model goes transparent (an element of a third model could hide the pair); only the models that hold
      // one of the elements get them back at full opacity and marked.
      if (ISOLATE_GHOST && found.size > 0) {
        for (const [key, model] of this.fragments.list) {
          this.ghosted.add(key);
          await model.setOpacity(undefined, GHOST_OPACITY);
        }
      }
      for (const [, entries] of found) {
        const model = entries[0].model;
        if (ISOLATE_GHOST) await model.resetOpacity(entries.map((entry) => entry.id));
        for (const { id, material } of entries) await model.highlight([id], material);
      }
      await this.jump(new THREE.Vector3(...ifcToThree(point, this.basis())), isolateRadius(sizes));
    } catch (error) {
      // A failed isolation must not leave everything transparent. The first error is the one to report.
      await this.clearIsolation().catch(() => undefined);
      throw error;
    }
    return { a: sizes[0] !== null, b: sizes[1] !== null };
  }

  /** Look at elements (the joint box of all of them) and mark them; when none is found nothing moves. */
  async focusElements(targets: Target[]): Promise<void> {
    await this.clearIsolation();
    await this.highlightMany(targets);
    const boxes: THREE.Box3[] = [];
    for (const target of targets) {
      for (const key of target.keys) {
        const model = this.fragments.list.get(key);
        const [id] = (await model?.getLocalIdsByGuids([target.globalid])) ?? [];
        const box = model && id != null ? await model.getMergedBox([id]) : null;
        if (box && !box.isEmpty()) boxes.push(box);
      }
    }
    if (!boxes.length) return;
    const joint = boxes.reduce((all, box) => all.union(box), new THREE.Box3());
    await this.focusThree(joint.getCenter(new THREE.Vector3()), isolateRadius([this.jointSize(boxes)]));
  }

  /** Colour elements by group until the next call; an empty list takes the colours away. The selection stays marked. */
  async colour(groups: ColourGroup[], selection: Target[]): Promise<void> {
    this.groups = groups;
    await this.highlightMany(selection);
  }

  private async applyGroups(): Promise<void> {
    for (const group of this.groups) {
      const material: FRAGS.MaterialDefinition = {
        color: new THREE.Color(group.kleur),
        renderedFaces: FRAGS.RenderedFaces.TWO,
        opacity: 1,
        transparent: false,
      };
      for (const [key, guids] of byKey(group.targets)) {
        const model = this.fragments.list.get(key);
        const ids = ((await model?.getLocalIdsByGuids(guids)) ?? []).filter((id): id is number => id != null);
        if (model && ids.length) await model.highlight(ids, material);
      }
    }
  }

  /** The elements of the given IFC classes (upper case, as `IFCAIRTERMINAL`) in all loaded parts. */
  async itemsOfClasses(classes: string[]): Promise<ClassItem[]> {
    if (!classes.length) return [];
    const pattern = new RegExp(`^(${classes.map((c) => c.toUpperCase().replace(/[^A-Z0-9_]/g, "")).join("|")})$`);
    const found: ClassItem[] = [];
    for (const [key, model] of this.fragments.list) {
      const perClass = await model.getItemsOfCategories([pattern]);
      for (const [klasse, ids] of Object.entries(perClass)) {
        const guids = await model.getGuidsByLocalIds(ids);
        for (const globalid of guids) if (globalid) found.push({ key, globalid, klasse });
      }
    }
    return found;
  }

  /** The middle of the joint box of elements, in IFC world coordinates; null when none is in the view. */
  async centre(targets: Target[]): Promise<Vec3 | null> {
    const boxes: THREE.Box3[] = [];
    for (const target of targets) {
      for (const key of target.keys) {
        const model = this.fragments.list.get(key);
        const [id] = (await model?.getLocalIdsByGuids([target.globalid])) ?? [];
        const box = model && id != null ? await model.getMergedBox([id]) : null;
        if (box && !box.isEmpty()) boxes.push(box);
      }
    }
    if (!boxes.length) return null;
    const c = boxes.reduce((all, box) => all.union(box), new THREE.Box3()).getCenter(new THREE.Vector3());
    return threeToIfc([c.x, c.y, c.z], this.basis());
  }

  /**
   * The point of a model surface under a point of the screen, in IFC world coordinates. Rooms (IfcSpace) are looked
   * through: whoever points at a floor means the floor, not the volume of the room above it.
   */
  async pickPoint(clientX: number, clientY: number): Promise<Vec3 | null> {
    const renderer = this.world.renderer;
    if (!renderer || this.fragments.list.size === 0) return null;
    const data = { camera: this.world.camera.three, mouse: new THREE.Vector2(clientX, clientY), dom: renderer.three.domElement };
    let nearest: FRAGS.RaycastResult | null = null;
    for (const model of this.fragments.list.values()) {
      const rooms = new Set(Object.values(await model.getItemsOfCategories([/^IFCSPACE$/])).flat());
      for (const hit of (await model.raycastAll(data)) ?? []) {
        if (!rooms.has(hit.localId) && (!nearest || hit.distance < nearest.distance)) nearest = hit;
      }
    }
    return nearest ? threeToIfc([nearest.point.x, nearest.point.y, nearest.point.z], this.basis()) : null;
  }

  /** A point in IFC world coordinates in the coordinates of the scene (for the objects of an extension). */
  toThree(p: Vec3): Vec3 {
    return ifcToThree(p, this.basis());
  }

  /** Called whenever the camera moved (at most once a frame); null stops it. */
  onCamera(handler: (() => void) | null): void {
    const controls = this.world.camera.controls;
    if (this.cameraListener) controls.removeEventListener("update", this.cameraListener);
    this.cameraListener = null;
    if (!handler) return;
    let queued = false;
    this.cameraListener = () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        handler();
      });
    };
    controls.addEventListener("update", this.cameraListener);
  }

  private cameraListener: (() => void) | null = null;

  /** Back to the normal view: full opacity everywhere and no marking. */
  async clearIsolation(): Promise<void> {
    await this.resetMarks();
    await this.fragments.core.update(true);
  }

  /** Full opacity and no marking, without redrawing: for callers that redraw right after (isolate ends with a refresh). */
  private async resetMarks(): Promise<void> {
    for (const key of this.ghosted) {
      const model = this.fragments.list.get(key);
      if (model) await model.resetOpacity(undefined);
    }
    this.ghosted.clear();
    for (const model of this.fragments.list.values()) await model.resetHighlight();
    await this.applyGroups();
  }

  private jointSize(boxes: THREE.Box3[]): Size {
    const size = boxes.reduce((all, box) => all.union(box), new THREE.Box3()).getSize(new THREE.Vector3());
    return [size.x, size.y, size.z];
  }

  /**
   * Objects of an extension in the view, next to the models; null takes them out. They are no fragments: the engine
   * only shows them, points the camera at them and says which one a click hit. The caller disposes what it made.
   */
  setOverlay(object: THREE.Object3D | null): void {
    if (this.overlay) this.world.scene.three.remove(this.overlay);
    this.overlay = object;
    if (object) this.world.scene.three.add(object);
  }

  /** Point the camera at the overlay, from the south-east and above. */
  async fitOverlay(): Promise<void> {
    if (!this.overlay) return;
    const box = new THREE.Box3().setFromObject(this.overlay);
    if (box.isEmpty()) return;
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const controls = this.world.camera.controls;
    const afstand = Math.max(sphere.radius, 5) * 1.7;
    await controls.setLookAt(
      sphere.center.x + afstand * 0.55,
      sphere.center.y + afstand * 0.6,
      sphere.center.z + afstand * 0.6,
      sphere.center.x,
      sphere.center.y,
      sphere.center.z,
      false,
    );
    controls.update(0);
  }

  /** The overlay object under a point of the screen: the nearest `userData.overlayId` up its parents, or null. */
  pickOverlay(clientX: number, clientY: number): string | null {
    const renderer = this.world.renderer;
    if (!renderer || !this.overlay) return null;
    const rect = renderer.three.domElement.getBoundingClientRect();
    const punt = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const straal = new THREE.Raycaster();
    straal.setFromCamera(punt, this.world.camera.three);
    for (const hit of straal.intersectObject(this.overlay, true)) {
      for (let o: THREE.Object3D | null = hit.object; o; o = o.parent) {
        if (typeof o.userData.overlayId === "string") return o.userData.overlayId;
      }
    }
    return null;
  }

  /** The current view as a BCF perspective camera (IFC world coordinates). */
  camera(): BcfCamera {
    const three = this.world.camera.three as THREE.PerspectiveCamera;
    const position = this.world.camera.controls.getPosition(new THREE.Vector3());
    const target = this.world.camera.controls.getTarget(new THREE.Vector3());
    return toBcfCamera(position.toArray(), target.toArray(), three.up.toArray(), three.fov, three.aspect, this.basis());
  }

  /** Move the view to a BCF perspective camera. */
  async setCamera(camera: BcfCamera): Promise<void> {
    const { position, target, up } = fromBcfCamera(camera, this.basis());
    const three = this.world.camera.three as THREE.PerspectiveCamera;
    three.up.set(...up);
    this.world.camera.controls.updateCameraUp();
    if (camera.perspective_camera.field_of_view && "fov" in three) {
      three.fov = camera.perspective_camera.field_of_view;
      three.updateProjectionMatrix();
    }
    await this.world.camera.controls.setLookAt(...position, ...target, true);
    await this.fragments.core.update(true);
  }

  /** Look at a point (IFC world coordinates, such as a clash point) from a distance that fits `radius` metres. */
  async focus(point: Vec3, radius: number): Promise<void> {
    await this.focusThree(new THREE.Vector3(...ifcToThree(point, this.basis())), radius);
  }

  private async focusThree(center: THREE.Vector3, radius: number): Promise<void> {
    await this.world.camera.controls.fitToSphere(new THREE.Sphere(center, Math.max(radius, 0.5)), true);
    await this.fragments.core.update(true);
  }

  /**
   * Put the camera around a point at once. Without a transition the controls only move the camera on their next update,
   * and no "rest" follows, while the refresh below reads the camera now: without this update the tiles of the new view
   * would stay behind until the next movement.
   */
  private async jump(center: THREE.Vector3, radius: number): Promise<void> {
    const controls = this.world.camera.controls;
    await controls.fitToSphere(new THREE.Sphere(center, Math.max(radius, 0.5)), false);
    controls.update(0);
    await this.fragments.core.update(true);
  }

  /** A PNG of the view, on the page background (the canvas itself is transparent). */
  async snapshot(): Promise<Blob> {
    const renderer = this.world.renderer;
    if (!renderer) throw new Error("No view to capture.");
    const canvas = renderer.three.domElement;
    renderer.three.render(this.world.scene.three, this.world.camera.three);
    const beeld = document.createElement("canvas");
    beeld.width = canvas.width;
    beeld.height = canvas.height;
    const context = beeld.getContext("2d");
    if (!context) throw new Error("No 2D context for the snapshot.");
    context.fillStyle = getComputedStyle(this.container).backgroundColor || "#ffffff";
    if (context.fillStyle === "rgba(0, 0, 0, 0)") context.fillStyle = "#ffffff";
    context.fillRect(0, 0, beeld.width, beeld.height);
    context.drawImage(canvas, 0, 0);
    return new Promise((klaar, mis) => beeld.toBlob((blob) => (blob ? klaar(blob) : mis(new Error("No snapshot."))), "image/png"));
  }

  dispose(): void {
    this.components.dispose();
  }

  /** The offset That Open gave the models: the coordinates of the first loaded model, in three.js coordinates. */
  private basis(): Vec3 {
    const b = this.fragments.core.baseCoordinates;
    return b && b.length >= 3 ? [b[0], b[1], b[2]] : [0, 0, 0];
  }

  /** A marking material in the colour of a style-book token, read from the page at the moment of use. */
  private markMaterial(token: string): FRAGS.MaterialDefinition {
    const colour = getComputedStyle(this.container).getPropertyValue(token).trim();
    return {
      color: new THREE.Color(colour),
      renderedFaces: FRAGS.RenderedFaces.TWO,
      opacity: 1,
      transparent: false,
    };
  }
}
