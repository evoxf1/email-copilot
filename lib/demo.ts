/** Keys that never call external providers — for product demos and local UI testing. */
const DEMO_KEYS = new Set(
  ["demo", "demo-openai", "demo-anthropic", "sk-demo"].map((k) =>
    k.toLowerCase(),
  ),
);

export function isDemoApiKey(apiKey: string): boolean {
  return DEMO_KEYS.has(apiKey.trim().toLowerCase());
}

type DemoInput = {
  emailChain: string;
  additionalInstructions?: string;
  previousDraft?: string;
};

/**
 * Plausible reply body so the UI can be exercised without a real LLM.
 */
export function buildDemoReply(input: DemoInput): string {
  const thread = input.emailChain.trim();
  const extra = input.additionalInstructions?.trim();
  const prev = input.previousDraft?.trim();

  const snippet =
    thread.length > 90 ? `${thread.slice(0, 87).trimEnd()}…` : thread;

  if (prev) {
    return [
      "Hi,",
      "",
      "Thanks for the added direction — I've revised the reply below to better match what you're looking for.",
      "",
      "—",
      "",
      "Thanks again for the context. I'm aligned on the timeline and will send concrete dates and owners by end of day tomorrow.",
      "",
      "Please let me know if you'd like this tightened further or if there's a specific stakeholder you'd like named in the sign-off.",
      "",
      "Best regards",
    ].join("\n");
  }

  const parts: string[] = [
    "Hi,",
    "",
    "Thanks for forwarding this — I've read the full thread and wanted to respond clearly.",
    "",
    `I've captured the main points from your note${snippet ? ` (including: "${snippet}").` : "."}`,
    "",
  ];

  if (extra) {
    parts.push(
      `Per your guidance: ${extra.length > 280 ? `${extra.slice(0, 277)}…` : extra}`,
      "",
    );
  } else {
    parts.push(
      "If it helps, I can follow up with next steps, owners, and dates — just say the word.",
      "",
    );
  }

  parts.push("Best regards");
  return parts.join("\n");
}
