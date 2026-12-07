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
  /** Draw the sheet on the canvas (which gets its size here); `stop` gives the work up. */
  teken(canvas: HTMLCanvasElement): { klaar: Promise<void>; stop(): void };
};

function maat(canvas: HTMLCanvasElement, breedte: number, hoogte: number): number {
  const schaal = Math.min(RENDER_SCHAAL, MAX_PIXELS / Math.max(breedte, hoogte));
  canvas.width = Math.floor(breedte * schaal);
  canvas.height = Math.floor(hoogte * schaal);
  return schaal;
}

export function velVanPagina(pagina: PDFPageProxy): Vel {
  const { width, height } = pagina.getViewport({ scale: 1 });
  return {
    breedte: width,
    hoogte: height,
    teken(canvas) {
      const viewport = pagina.getViewport({ scale: maat(canvas, width, height) });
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
    teken(canvas) {
      let gestopt = false;
      const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      const klaar = new Promise<void>((resolve, reject) => {
        const beeld = new Image();
        beeld.onload = () => {
          if (!gestopt) {
            maat(canvas, breedte, hoogte);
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
