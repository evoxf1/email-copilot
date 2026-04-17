import "server-only";

import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

export type PageImage = {
  pageNumber: number;
  kind: "page_render";
  mimeType: string;
  base64: string;
  width: number;
  height: number;
};

export type ExtractedPdf = {
  meta: { pageCount: number; fileName?: string };
  pages: { pageNumber: number; text: string }[];
  fullText: string;
  /** Best-effort placeholders; true table recovery needs layout-aware tools. */
  tables: { note: string; rows?: string[][] }[];
  images: PageImage[];
  warnings: string[];
};

function textFromContent(content: { items: unknown[] }): string {
  const parts: string[] = [];
  for (const item of content.items) {
    if (
      item &&
      typeof item === "object" &&
      "str" in item &&
      typeof (item as { str: string }).str === "string"
    ) {
      parts.push((item as { str: string }).str);
    }
  }
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

export async function extractPdf(
  buffer: Buffer,
  options?: {
    fileName?: string;
    /** Render first N pages as PNG for vision / hybrid (requires canvas). */
    maxPageRenders?: number;
    renderScale?: number;
  },
): Promise<ExtractedPdf> {
  const maxPageRenders = options?.maxPageRenders ?? 3;
  const renderScale = options?.renderScale ?? 0.45;
  const warnings: string[] = [];

  const data = new Uint8Array(buffer);
  const loadingTask = getDocument({
    data,
    useSystemFonts: true,
    disableFontFace: true,
    isEvalSupported: false,
  });
  const pdf = await loadingTask.promise;
  const pageCount = pdf.numPages;

  const pages: { pageNumber: number; text: string }[] = [];
  const textChunks: string[] = [];

  for (let i = 1; i <= pageCount; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const text = textFromContent(textContent as { items: unknown[] });
    pages.push({ pageNumber: i, text });
    textChunks.push(text);
  }

  const fullText = textChunks.filter(Boolean).join("\n\n");

  const images: PageImage[] = [];

  if (maxPageRenders > 0) {
    try {
      const { createCanvas } = await import("canvas");
      const n = Math.min(pageCount, maxPageRenders);
      for (let i = 1; i <= n; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: renderScale });
        const w = Math.max(1, Math.floor(viewport.width));
        const h = Math.max(1, Math.floor(viewport.height));
        const canvas = createCanvas(w, h);
        const ctx = canvas.getContext("2d");
        await page
          .render({
            canvas: canvas as unknown as HTMLCanvasElement,
            canvasContext: ctx as unknown as CanvasRenderingContext2D,
            viewport,
          })
          .promise;
        const buf = canvas.toBuffer("image/png");
        images.push({
          pageNumber: i,
          kind: "page_render",
          mimeType: "image/png",
          base64: buf.toString("base64"),
          width: w,
          height: h,
        });
      }
    } catch {
      warnings.push(
        "Could not render page previews (canvas unavailable). Hybrid vision will use extracted text only.",
      );
    }
  }

  return {
    meta: { pageCount, fileName: options?.fileName },
    pages,
    fullText,
    tables: [
      {
        note: "Automatic table detection is not implemented. Use hybrid mode with instructions to infer tables from text, or a dedicated PDF table tool for production.",
      },
    ],
    images,
    warnings,
  };
}
