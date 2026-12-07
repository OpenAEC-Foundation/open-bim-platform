import type { BimHost } from "../host/BimHost";
import type { Beeld } from "./index";

/**
 * The names of the storeys in the models that are switched on, by GlobalId: the index and the properties name a storey
 * by its GlobalId, people by its name.
 */
export async function verdiepingNamen(beeld: Beeld, host: BimHost): Promise<Map<string, string>> {
  const storeys = await beeld.vanKlassen(["IfcBuildingStorey"]);
  const namen = new Map<string, string>();
  for (const bron of new Map(storeys.map((s) => [s.bestand, s.bron])).values()) {
    const ids = storeys.filter((s) => s.bestand === bron.sleutel).map((s) => s.globalid);
    const eigenschappen = await host.eigenschappen(bron, ids).catch(() => ({}));
    for (const [globalid, e] of Object.entries(eigenschappen)) if (e.naam) namen.set(globalid, e.naam);
  }
  return namen;
}
