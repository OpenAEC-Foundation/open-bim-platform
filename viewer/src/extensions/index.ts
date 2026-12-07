import type { ComponentType } from "react";
import type { Object3D } from "three";
import type { BimHost, ModelInfo, ModelSource } from "../host/BimHost";
import type { BcfCamera, Vec3 } from "../model/bcf";
import type { Selection } from "../model/selection";
import { assets } from "./assets";
import { tekeningen } from "./tekeningen";
import { woningen } from "./woningen";

/**
 * Extensions: applications on top of the platform that bring their own tab next to Properties, Issues and Clashes
 * (issue 9, layer 4). An extension gets the host, the models of the project and a small part of the view; it keeps its
 * own data through the host. For now they are built into the viewer; this file is the list.
 */

/** What an extension may do with the 3D view. */
export interface Overlay {
  /** Show these objects next to the models; null takes them out. The extension disposes what it made. */
  toon(object: Object3D | null): void;
  /** Point the camera at the shown objects. */
  passend(): void;
  /** Called on a click in the view with the `userData.overlayId` that was hit, or null; null stops listening. */
  opKlik(handler: ((id: string | null) => void) | null): void;
}

/** An element of the project, by file (ModelSource.sleutel) and GlobalId: it stays the same over versions. */
export type Element = { bestand: string; globalid: string };

/** What an extension may do with the models in the 3D view. */
export interface Beeld {
  /** The current camera (IFC world coordinates), or null while no model is in the view. */
  camera(): BcfCamera | null;
  naarCamera(camera: BcfCamera): void;
  /** Called whenever the camera moved; null stops it. */
  opCamera(handler: (() => void) | null): void;
  /** The next click in the view gives the point on a model (IFC world coordinates) instead of selecting; null cancels. */
  prikPunt(handler: ((punt: Vec3 | null) => void) | null): void;
  /** Select an element and look at it; null clears the selection. */
  selecteer(element: Element | null): void;
  /** The middle of the elements that are in the view, in IFC world coordinates. */
  midden(elementen: Element[]): Promise<Vec3 | null>;
  /** Colour elements (CSS colours) until the next call; an empty list takes the colours away. */
  kleur(groepen: { kleur: string; elementen: Element[] }[]): void;
  /** The elements of these IFC classes in the models that are switched on. */
  vanKlassen(klassen: string[]): Promise<(Element & { bron: ModelSource; klasse: string })[]>;
  /** A point in IFC world coordinates in the coordinates of the scene, for objects shown with the overlay. */
  naarDrie(punt: Vec3): Vec3;
  /** The 3D view alone with the drawing area over it (the default), or the area and the view side by side. */
  indeling(soort: "over" | "naast"): void;
}

export type ExtensionProps = {
  host: BimHost;
  modellen: ModelInfo[];
  overlay: Overlay;
  /** The main area over the 3D view: an extension can show its own drawing there (through a portal). */
  hoofd: HTMLElement | null;
  /** Switch a model of the project on in the view (by ModelSource.sleutel). */
  modelAan(sleutel: string): void;
  beeld: Beeld;
  /** The element selected in the view. */
  selectie: Selection | null;
  /** Open an issue in the tab of the issues (by the guid of its topic); absent when the host has no issues. */
  openIssue?: (guid: string) => void;
};

export interface Extension {
  /** Also the key of its tab title in the translations: `tab_<id>`. */
  id: string;
  /** Whether the host offers what the extension needs. */
  beschikbaar(host: BimHost): boolean;
  Panel: ComponentType<ExtensionProps>;
}

export const EXTENSIONS: Extension[] = [tekeningen, assets, woningen];

export function extensionsFor(host: BimHost): Extension[] {
  return EXTENSIONS.filter((e) => e.beschikbaar(host));
}
