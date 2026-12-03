import type { Extension } from "../index";
import { WoningenPanel } from "./WoningenPanel";

/**
 * Housing: design a neighbourhood of plots, give every plot a house type and pick the options of that type. The first
 * extension of the platform; it keeps one neighbourhood per project through `host.woningen`.
 */
export const woningen: Extension = {
  id: "woningen",
  beschikbaar: (host) => Boolean(host.woningen),
  Panel: WoningenPanel,
};
