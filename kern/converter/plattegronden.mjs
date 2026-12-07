// Floor plans cut from an IFC model with IFClite (MPL-2.0): one SVG per storey, at a known place on its sheet.
//
// The sheet is as large as the plan needs at its scale plus a margin, so the plan lies at a place that follows from
// its bounds alone. With each plan come two points on the sheet (PDF points, from the top left, y down) and the same
// two points in the model (IFC world x and y, metres): the link the viewer otherwise asks the user to click.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const MM_PER_M = 1000;
const PT_PER_MM = 72 / 25.4;
const MARGE_MM = 15;
/** Above the floor of the storey, as on an architectural plan. */
const SNIJHOOGTE = 1.2;
/** A plan larger than this at 1:100 (metres) goes to 1:200, then 1:500. */
const SCHALEN = [
  [100, 100],
  [250, 200],
  [Infinity, 500],
];

function schaalVoor(grootste) {
  return SCHALEN.find(([tot]) => grootste <= tot)[1];
}

/**
 * Writes `plattegrond-<n>.svg` into outdir for every storey ({globalid, naam, peil}; peil is its world z in metres)
 * that cuts through something, and returns what the viewer needs to show and link them.
 */
export async function plattegronden(input, outdir, verdiepingen) {
  const { GeometryProcessor } = await import("@ifc-lite/geometry");
  const { totalYupOffset } = await import("@ifc-lite/geometry/world-frame");
  const { generateFloorPlan, exportToSVG } = await import("@ifc-lite/drawing-2d");

  const processor = new GeometryProcessor();
  await processor.init();
  const geo = await processor.process(new Uint8Array(readFileSync(input)));
  // The meshes lie in a render frame: y up, shifted towards the origin. World = render + offset, with IFC y = -z.
  const offset = totalYupOffset(geo.coordinateInfo);
  const uit = [];
  for (const verdieping of verdiepingen) {
    const tekening = await generateFloorPlan(geo.meshes, verdieping.peil + SNIJHOOGTE - offset.y, {
      openingSymbols: true,
      includeHiddenLines: false,
      includeProjection: true,
    });
    if (!tekening.cutPolygons.length) continue;
    const { min, max } = tekening.bounds;
    const breedte = max.x - min.x;
    const hoogte = max.y - min.y;
    if (!(breedte > 0) || !(hoogte > 0)) continue;
    const factor = schaalVoor(Math.max(breedte, hoogte));
    const mm = MM_PER_M / factor;
    const papier = { name: "plattegrond", width: breedte * mm + 2 * MARGE_MM, height: hoogte * mm + 2 * MARGE_MM };
    const svg = exportToSVG(tekening, {
      paperSize: papier,
      scale: { name: `1:${factor}`, factor },
      padding: MARGE_MM,
      showHatching: true,
      showHiddenLines: false,
    });
    // The exporter centres the plan on the sheet; a plan is drawn with x to the right and render z (IFC south) down.
    const opBlad = (p) => [(MARGE_MM + (p.x - min.x) * mm) * PT_PER_MM, (MARGE_MM + (p.y - min.y) * mm) * PT_PER_MM];
    const inModel = (p) => [p.x + offset.x, -(p.y + offset.z)];
    const naam = `plattegrond-${uit.length + 1}.svg`;
    writeFileSync(path.join(outdir, naam), svg);
    uit.push({
      naam,
      bytes: Buffer.byteLength(svg),
      verdieping: verdieping.globalid,
      verdieping_naam: verdieping.naam,
      peil: verdieping.peil,
      schaal: factor,
      breedte: papier.width * PT_PER_MM,
      hoogte: papier.height * PT_PER_MM,
      punten: [min, max].map((p) => ({ blad: opBlad(p), model: inModel(p) })),
    });
  }
  return { plattegronden: uit, meshes: geo.meshes.length };
}
