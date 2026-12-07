import type { PDFDocumentProxy } from "pdfjs-dist";

/**
 * Open a PDF from its bytes; nothing is fetched from elsewhere (no fonts, no maps, no scripts). pdf.js and its worker
 * come from the bundle, never from a CDN, and only load when a drawing is opened.
 */
export async function openPdf(bytes: ArrayBuffer): Promise<PDFDocumentProxy> {
  const [{ GlobalWorkerOptions, getDocument }, { default: workerUrl }] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  GlobalWorkerOptions.workerSrc = workerUrl;
  return getDocument({ data: new Uint8Array(bytes), enableXfa: false }).promise;
}
