import type { Extension } from "../index";
import { AssetsPanel } from "./AssetsPanel";

/**
 * The asset register, as in Dalux FM and Handover: installations and parts taken over from the model with their
 * manufacturer data, with maintenance intervals, condition, reports and documents, and the model coloured by what
 * needs attention.
 */
export const assets: Extension = {
  id: "assets",
  beschikbaar: (host) => Boolean(host.opslag),
  Panel: AssetsPanel,
};
