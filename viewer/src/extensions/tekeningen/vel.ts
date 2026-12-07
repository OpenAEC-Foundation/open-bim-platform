import type { PDFPageProxy } from "pdfjs-dist";

/** Pixels per PDF point of a rendered sheet: sharp enough to zoom in on an A3 at 1:100. */
export const RENDER_SCHAAL = 3;
/** No side of the rendered sheet gets more pixels than this (a canvas and a texture have their limits). */
const MAX_PIXELS = 8192;

/**
 * A sheet the drawing area can show: a page of a PDF, or a floor plan cut from the model (SVG). Its size is in PDF
 * points, from the top left with y down, the coordinates of a link.
 */
export type Vel = {
  breedte: number;
  hoogte: number;
  /**
   * Draw the sheet on the canvas (which gets its size here); `stop` gives the work up. `maxPixels` caps the longest
   * side, for a sheet that only serves as a texture in the 3D view.
   */
  teken(canvas: HTMLCanvasElement, maxPixels?: number): { klaar: Promise<void>; stop(): void };
};

function maat(canvas: HTMLCanvasElement, breedte: number, hoogte: number, maxPixels = MAX_PIXELS): number {
  const schaal = Math.min(RENDER_SCHAAL, Math.min(maxPixels, MAX_PIXELS) / Math.max(breedte, hoogte));
  canvas.width = Math.floor(breedte * schaal);
  canvas.height = Math.floor(hoogte * schaal);
  return schaal;
}

export function velVanPagina(pagina: PDFPageProxy): Vel {
  const { width, height } = pagina.getViewport({ scale: 1 });
  return {
    breedte: width,
    hoogte: height,
    teken(canvas, maxPixels) {
      const viewport = pagina.getViewport({ scale: maat(canvas, width, height, maxPixels) });
      const context = canvas.getContext("2d");
      if (!context) return { klaar: Promise.reject(new Error("geen canvas")), stop: () => undefined };
      const taak = pagina.render({ canvasContext: context, viewport });
      return { klaar: taak.promise, stop: () => taak.cancel() };
    },
  };
}

/** A sheet from an SVG. It is shown as an image, so nothing in it runs or loads. */
export function velVanSvg(svg: ArrayBuffer, breedte: number, hoogte: number): Vel {
  return {
    breedte,
    hoogte,
    teken(canvas, maxPixels) {
      let gestopt = false;
      const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      const klaar = new Promise<void>((resolve, reject) => {
        const beeld = new Image();
        beeld.onload = () => {
          if (!gestopt) {
            maat(canvas, breedte, hoogte, maxPixels);
            canvas.getContext("2d")?.drawImage(beeld, 0, 0, canvas.width, canvas.height);
          }
          resolve();
        };
        beeld.onerror = () => reject(new Error("De plattegrond kon niet getoond worden."));
        beeld.src = url;
      }).finally(() => URL.revokeObjectURL(url));
      return {
        klaar,
        stop: () => {
          gestopt = true;
        },
      };
    },
  };
}

/** Above this value in every colour a pixel counts as paper. */
const PAPIER = 244;

/**
 * Make the paper of a rendered sheet see-through, so that in the 3D view only the lines and fills of the drawing lie
 * over the model. Leaves the sheet as it is when the pixels cannot be read.
 */
export function papierDoorzichtig(canvas: HTMLCanvasElement): void {
  const context = canvas.getContext("2d");
  if (!context || !canvas.width || !canvas.height) return;
  try {
    const beeld = context.getImageData(0, 0, canvas.width, canvas.height);
    const d = beeld.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] > PAPIER && d[i + 1] > PAPIER && d[i + 2] > PAPIER) d[i + 3] = 0;
    }
    context.putImageData(beeld, 0, 0);
  } catch {
    // A canvas that may not be read keeps its paper.
  }
}
