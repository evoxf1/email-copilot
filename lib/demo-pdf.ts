import "server-only";

import type { ExtractedPdf } from "@/lib/pdf-extract";

/** Sample structured output for hybrid mode when using demo API keys. */
export function buildDemoHybridPdfJson(extracted: ExtractedPdf) {
  return {
    meta: {
      ...extracted.meta,
      demo: true,
      hybrid: true,
    },
    summary:
      "Demo hybrid output: this illustrates the JSON shape the model would return. Use a real key for live structuring.",
    pages: extracted.pages.map((p) => ({
      pageNumber: p.pageNumber,
      excerpt:
        p.text.length > 220 ? `${p.text.slice(0, 217).trimEnd()}…` : p.text,
      topics: [] as string[],
    })),
    tables: [
      {
        title: "Example table (demo only)",
        headers: ["Column A", "Column B"],
        rows: [
          ["Sample", "Row"],
          ["123", "456"],
        ],
      },
    ],
    images: extracted.images.map((img) => ({
      pageNumber: img.pageNumber,
      note: "In live hybrid mode, vision-capable models can read these page renders.",
      width: img.width,
      height: img.height,
    })),
    warnings: extracted.warnings,
  };
}
