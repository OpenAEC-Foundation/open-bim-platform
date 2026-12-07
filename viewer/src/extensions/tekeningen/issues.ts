import type { Topic, Vec3 } from "../../model/bcf";
import type { Element } from "../index";
import { opNiveau, type Koppeling, type Punt, type Transform } from "./koppeling";

/** An issue on a drawing: where it lies on the sheet, and whether that is its own place or that of its elements. */
export type IssuePunt = { topic: Topic; punt: Punt; eigen: boolean };

/** The elements of an issue that the version in view still has, by file and GlobalId. */
export function issueElementen(topic: Topic): Element[] {
  return (topic.elementen ?? []).flatMap((e) => (e.teruggevonden && e.bestand ? [{ bestand: e.bestand, globalid: e.ifc_guid }] : []));
}

/**
 * The issues that lie on the level of a drawing, on the sheet. An issue put on a drawing has its own place; any other
 * lies where its elements are (`midden` gives their middle in the model, or null when none is in the view).
 */
export async function issuesOpBlad(
  topics: Topic[],
  plekken: Record<string, Vec3>,
  t: Transform,
  k: Koppeling,
  midden: (elementen: Element[]) => Promise<Vec3 | null>,
): Promise<IssuePunt[]> {
  const uit: IssuePunt[] = [];
  for (const topic of topics) {
    const eigen = plekken[topic.guid];
    const elementen = eigen ? [] : issueElementen(topic);
    const plek = eigen ?? (elementen.length ? await midden(elementen) : null);
    if (plek && opNiveau(plek[2], k)) uit.push({ topic, punt: t.naarBlad([plek[0], plek[1]]), eigen: Boolean(eigen) });
  }
  return uit;
}

/** The marker of the sheet nearest to a click, within `straal` (sheet units), or null. */
export function raakt<T extends { punt: Punt }>(merken: T[], klik: Punt, straal: number): T | null {
  let beste: T | null = null;
  let afstand = straal;
  for (const m of merken) {
    const d = Math.hypot(m.punt[0] - klik[0], m.punt[1] - klik[1]);
    if (d <= afstand) {
      beste = m;
      afstand = d;
    }
  }
  return beste;
}
