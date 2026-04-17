import "server-only";

import type { ExtractedPdf } from "@/lib/pdf-extract";

type Provider = "openai" | "anthropic";

const SYSTEM = `You are a document extraction assistant. You receive PDF content that was already parsed on the server (text per page, optional page images as PNG renders, and notes about tables).

Your job is to return ONE valid JSON object (no markdown fences, no commentary) that best represents the document in a structured form. Include:
- meta: title or filename if inferable, pageCount, language if clear
- pages: array of { pageNumber, text (full or summarized if huge), keyPoints? }
- tables: array of { title?, headers, rows } when you can infer tabular data from text; otherwise []
- figures: array describing charts/images if visible in provided images or mentioned in text
- notes: string[] for caveats (e.g. OCR uncertainty, missing data)

If the user provides extra instructions, follow them strictly.`;

function stripJsonFence(s: string): string {
  let t = s.trim();
  if (t.startsWith("```")) {
    t = t.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/m, "");
  }
  return t.trim();
}

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return `${s.slice(0, max - 1)}…`;
}

export async function hybridPdfStructure(opts: {
  provider: Provider;
  apiKey: string;
  extracted: ExtractedPdf;
  instructions: string;
  includeImages: boolean;
}): Promise<unknown> {
  const { provider, apiKey, extracted, instructions, includeImages } = opts;

  const textPayload = {
    meta: extracted.meta,
    pages: extracted.pages.map((p) => ({
      pageNumber: p.pageNumber,
      text: truncate(p.text, 12000),
    })),
    fullText: truncate(extracted.fullText, 24000),
    tables: extracted.tables,
    warnings: extracted.warnings,
  };

  const userText = [
    "Parsed PDF payload (JSON):",
    JSON.stringify(textPayload),
    "",
    instructions
      ? `User instructions:\n${instructions}`
      : "No extra instructions.",
    "",
    includeImages && extracted.images.length > 0
      ? `The user also attached ${extracted.images.length} page image(s) (PNG) for visual understanding.`
      : "No page images were attached; rely on text only.",
  ].join("\n");

  const maxImages = 4;
  const imgs = includeImages ? extracted.images.slice(0, maxImages) : [];

  if (provider === "openai") {
    const content: Array<
      | { type: "text"; text: string }
      | { type: "image_url"; image_url: { url: string } }
    > = [{ type: "text", text: userText }];

    for (const im of imgs) {
      content.push({
        type: "image_url",
        image_url: {
          url: `data:${im.mimeType};base64,${im.base64}`,
        },
      });
    }

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content },
        ],
        temperature: 0.2,
        response_format: { type: "json_object" },
      }),
    });

    const data = (await res.json()) as {
      error?: { message?: string };
      choices?: { message?: { content?: string } }[];
    };

    if (!res.ok) {
      throw new Error(data.error?.message ?? `OpenAI error (${res.status})`);
    }

    const raw = data.choices?.[0]?.message?.content?.trim();
    if (!raw) throw new Error("Empty response from OpenAI.");
    return JSON.parse(stripJsonFence(raw));
  }

  if (provider === "anthropic") {
    const content: Array<
      | { type: "text"; text: string }
      | {
          type: "image";
          source: {
            type: "base64";
            media_type: string;
            data: string;
          };
        }
    > = [{ type: "text", text: userText }];

    for (const im of imgs) {
      content.push({
        type: "image",
        source: {
          type: "base64",
          media_type: im.mimeType,
          data: im.base64,
        },
      });
    }

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": apiKey.trim(),
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: imgs.length > 0 ? "claude-3-5-haiku-20241022" : "claude-3-5-haiku-20241022",
        max_tokens: 8192,
        system: `${SYSTEM}\n\nYou must respond with valid JSON only.`,
        messages: [{ role: "user", content }],
      }),
    });

    const data = (await res.json()) as {
      error?: { message?: string };
      content?: { type: string; text?: string }[];
    };

    if (!res.ok) {
      throw new Error(data.error?.message ?? `Anthropic error (${res.status})`);
    }

    const block = data.content?.find((c) => c.type === "text");
    const raw = block?.text?.trim();
    if (!raw) throw new Error("Empty response from Anthropic.");
    return JSON.parse(stripJsonFence(raw));
  }

  throw new Error("Unsupported provider.");
}
