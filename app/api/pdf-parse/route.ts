import { NextResponse } from "next/server";

import { buildDemoHybridPdfJson } from "@/lib/demo-pdf";
import { isDemoApiKey } from "@/lib/demo";
import { hybridPdfStructure } from "@/lib/llm-pdf-hybrid";
import { extractPdf } from "@/lib/pdf-extract";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_BYTES = 12 * 1024 * 1024;

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function POST(request: Request) {
  const ct = request.headers.get("content-type") || "";
  if (!ct.includes("multipart/form-data")) {
    return badRequest("Expected multipart/form-data.");
  }

  const form = await request.formData();
  const file = form.get("file");

  if (!file || !(file instanceof File)) {
    return badRequest("Missing PDF file.");
  }

  const name = file.name.toLowerCase();
  if (file.type !== "application/pdf" && !name.endsWith(".pdf")) {
    return badRequest("File must be a PDF.");
  }

  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.length > MAX_BYTES) {
    return badRequest("PDF too large (max 12 MB).");
  }

  const mode = String(form.get("mode") ?? "server");
  /** Renders up to 3 pages as PNG (base64) for JSON output and/or hybrid vision. */
  const includeImages = String(form.get("includeImages") ?? "true") === "true";
  const instructions = String(form.get("instructions") ?? "").trim();
  const provider = String(form.get("provider") ?? "openai") as
    | "openai"
    | "anthropic";
  const apiKey = String(form.get("apiKey") ?? "").trim();

  const maxPageRenders = includeImages ? 3 : 0;

  let extracted;
  try {
    extracted = await extractPdf(buf, {
      fileName: file.name,
      maxPageRenders,
      renderScale: 0.45,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to parse PDF." },
      { status: 400 },
    );
  }

  if (mode === "server") {
    return NextResponse.json({ result: extracted, mode: "server" });
  }

  if (mode !== "hybrid") {
    return badRequest('Invalid mode. Use "server" or "hybrid".');
  }

  if (!apiKey) {
    return badRequest("API key is required for hybrid mode.");
  }

  if (isDemoApiKey(apiKey)) {
    await new Promise((r) => setTimeout(r, 600));
    const demo = buildDemoHybridPdfJson(extracted);
    return NextResponse.json({
      result: demo,
      mode: "hybrid",
      demo: true,
    });
  }

  try {
    const structured = await hybridPdfStructure({
      provider,
      apiKey,
      extracted,
      instructions,
      includeImages: includeImages && extracted.images.length > 0,
    });
    return NextResponse.json({
      result: structured,
      mode: "hybrid",
      demo: false,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Hybrid processing failed." },
      { status: 502 },
    );
  }
}
