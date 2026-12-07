import type { Extension } from "../index";
import { TekeningenPanel } from "./TekeningenPanel";

/**
 * Drawings next to the model, as in Dalux: the PDFs of the model folder, each linked to a level with two points, and
 * the floor plans the kern cut from the models, shown beside the 3D view with the camera on the sheet; a click on the
 * sheet walks the camera there, and the drawing can lie as a plane in 3D.
 */
export const tekeningen: Extension = {
  id: "tekeningen",
  beschikbaar: (host) => Boolean(host.documenten && host.opslag),
  Panel: TekeningenPanel,
};
