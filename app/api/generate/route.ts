import { NextResponse } from "next/server";
import { buildDemoReply, isDemoApiKey } from "@/lib/demo";

export const maxDuration = 60;

const SYSTEM_PROMPT = `You are a professional email assistant. Given an email thread, draft a reply that:
- Matches the tone, formality, and intent of the conversation
- Uses clear structure (short paragraphs; bullets only when they genuinely help)
- Improves grammar and clarity without changing the user's meaning
- Respects the layout expectations of a normal email body

Output only the reply text to send (the message body). Do not add a preamble like "Here is a draft" or wrap in markdown fences unless the thread clearly expects markdown.`;

type Provider = "openai" | "anthropic";

type Body = {
  provider: Provider;
  apiKey: string;
  emailChain: string;
  additionalInstructions?: string;
  previousDraft?: string;
};

function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return badRequest("Invalid JSON body.");
  }

  const { provider, apiKey, emailChain, additionalInstructions, previousDraft } =
    body;

  if (!apiKey?.trim()) {
    return badRequest("API key is required.");
  }
  if (!emailChain?.trim()) {
    return badRequest("Email chain is required.");
  }

  if (isDemoApiKey(apiKey)) {
    await new Promise((r) => setTimeout(r, 500));
    const text = buildDemoReply({
      emailChain,
      additionalInstructions,
      previousDraft,
    });
    return NextResponse.json({ text, demo: true });
  }

  const userParts: string[] = [
    "Email thread:",
    "---",
    emailChain.trim(),
    "---",
  ];

  if (additionalInstructions?.trim()) {
    userParts.push(
      "",
      "Additional instructions from the user:",
      additionalInstructions.trim(),
    );
  }

  if (previousDraft?.trim()) {
    userParts.push(
      "",
      "Previous draft (revise or replace as instructed):",
      previousDraft.trim(),
    );
  }

  const userContent = userParts.join("\n");

  try {
    if (provider === "openai") {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey.trim()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: userContent },
          ],
          temperature: 0.4,
        }),
      });

      const data = (await res.json()) as {
        error?: { message?: string };
        choices?: { message?: { content?: string } }[];
      };

      if (!res.ok) {
        const msg =
          data.error?.message ?? `OpenAI request failed (${res.status}).`;
        return NextResponse.json({ error: msg }, { status: res.status });
      }

      const text = data.choices?.[0]?.message?.content?.trim();
      if (!text) {
        return NextResponse.json(
          { error: "OpenAI returned an empty response." },
          { status: 502 },
        );
      }
      return NextResponse.json({ text, demo: false });
    }

    if (provider === "anthropic") {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "x-api-key": apiKey.trim(),
          "anthropic-version": "2023-06-01",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "claude-3-5-haiku-20241022",
          max_tokens: 4096,
          system: SYSTEM_PROMPT,
          messages: [{ role: "user", content: userContent }],
        }),
      });

      const data = (await res.json()) as {
        error?: { message?: string; type?: string };
        content?: { type: string; text?: string }[];
      };

      if (!res.ok) {
        const msg =
          data.error?.message ??
          `Anthropic request failed (${res.status}).`;
        return NextResponse.json({ error: msg }, { status: res.status });
      }

      const block = data.content?.find((c) => c.type === "text");
      const text = block?.text?.trim();
      if (!text) {
        return NextResponse.json(
          { error: "Anthropic returned an empty response." },
          { status: 502 },
        );
      }
      return NextResponse.json({ text, demo: false });
    }

    return badRequest("Unsupported provider.");
  } catch (e) {
    const message = e instanceof Error ? e.message : "Request failed.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
