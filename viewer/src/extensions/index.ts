import type { ComponentType } from "react";
import type { Object3D } from "three";
import type { BimHost, ModelInfo } from "../host/BimHost";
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

export type ExtensionProps = {
  host: BimHost;
  modellen: ModelInfo[];
  overlay: Overlay;
  /** The main area over the 3D view: an extension can show its own drawing there (through a portal). */
  hoofd: HTMLElement | null;
  /** Switch a model of the project on in the view (by ModelSource.sleutel). */
  modelAan(sleutel: string): void;
};

export interface Extension {
  /** Also the key of its tab title in the translations: `tab_<id>`. */
  id: string;
  /** Whether the host offers what the extension needs. */
  beschikbaar(host: BimHost): boolean;
  Panel: ComponentType<ExtensionProps>;
}

export const EXTENSIONS: Extension[] = [woningen];

export function extensionsFor(host: BimHost): Extension[] {
  return EXTENSIONS.filter((e) => e.beschikbaar(host));
}
