"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import { Copy, FileUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { ModelCredentialsCard } from "@/components/model-credentials-card";
import { useModelCredentials } from "@/hooks/use-model-credentials";
import { isDemoApiKey } from "@/lib/demo";
import { formatPrettyJson } from "@/lib/format-json";

type ParseMode = "server" | "hybrid";

export function PdfParser() {
  const creds = useModelCredentials();
  const { apiKey } = creds;

  const [mode, setMode] = useState<ParseMode>("server");
  const [includeImages, setIncludeImages] = useState(true);
  const [instructions, setInstructions] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [output, setOutput] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const canParse =
    file !== null &&
    !isLoading &&
    (mode === "server" ||
      (mode === "hybrid" && apiKey.trim().length > 0));

  const runParse = useCallback(async () => {
    if (!canParse || !file) return;
    setIsLoading(true);
    setOutput("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("mode", mode);
      fd.append("includeImages", includeImages ? "true" : "false");
      fd.append("instructions", instructions.trim());
      fd.append("provider", creds.provider);
      fd.append("apiKey", apiKey.trim());

      const res = await fetch("/api/pdf-parse", {
        method: "POST",
        body: fd,
      });

      const data = (await res.json()) as {
        result?: unknown;
        error?: string;
        demo?: boolean;
        mode?: string;
      };

      if (!res.ok) {
        toast.error(data.error ?? "Parse failed.");
        return;
      }

      setOutput(formatPrettyJson(data.result ?? {}));

      if (data.demo) {
        toast.info(
          "Demo hybrid: sample JSON only. Use a real key for live structuring.",
        );
      } else {
        toast.success(
          mode === "server"
            ? "PDF extracted on the server."
            : "Hybrid structuring complete.",
        );
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Request failed.");
    } finally {
      setIsLoading(false);
    }
  }, [
    canParse,
    file,
    mode,
    includeImages,
    instructions,
    creds.provider,
    apiKey,
  ]);

  const copyOutput = useCallback(async () => {
    const text = output.trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied to clipboard.");
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  }, [output]);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-10">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">PDF parse</h1>
        <p className="text-sm text-muted-foreground">
          Server-side extraction (text + optional page renders), or hybrid mode
          that sends parsed content to your model for structured JSON.
        </p>
      </header>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base">Mode</CardTitle>
          <CardDescription>
            <strong>Server</strong> runs locally on the server (no LLM).{" "}
            <strong>Hybrid</strong> uses the same parse, then your provider
            shapes the final JSON (use <span className="font-mono">demo</span>{" "}
            for a sample hybrid response).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="parse-mode">Parse mode</Label>
            <Select
              value={mode}
              onValueChange={(v) => setMode(v as ParseMode)}
              disabled={isLoading}
            >
              <SelectTrigger id="parse-mode" className="w-full max-w-md">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="server">Server only</SelectItem>
                <SelectItem value="hybrid">Hybrid (LLM)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <label className="flex cursor-pointer items-start gap-3 text-sm leading-snug">
            <input
              type="checkbox"
              className="mt-1 size-4 rounded border-input"
              checked={includeImages}
              onChange={(e) => setIncludeImages(e.target.checked)}
              disabled={isLoading}
            />
            <span>
              Include page images (first 3 pages as PNG in JSON). Uncheck for
              smaller payloads and faster runs. Hybrid vision needs this on
              for image-aware models.
            </span>
          </label>
        </CardContent>
      </Card>

      {mode === "hybrid" && (
        <ModelCredentialsCard
          disabled={isLoading}
          keyUsageHint="Required for hybrid mode."
          provider={creds.provider}
          onProviderChange={creds.setProvider}
          openaiKey={creds.openaiKey}
          onOpenaiKeyChange={creds.setOpenaiKey}
          anthropicKey={creds.anthropicKey}
          onAnthropicKeyChange={creds.setAnthropicKey}
        />
      )}

      <Card>
        <CardContent className="pt-6">
          <Accordion defaultValue={[]}>
            <AccordionItem value="tips">
              <AccordionTrigger className="text-base font-semibold hover:no-underline">
                Which model when?
              </AccordionTrigger>
              <AccordionContent>
                <ul className="list-inside list-disc space-y-2 text-muted-foreground">
                  <li>
                    <span className="font-medium text-foreground">
                      Text-first hybrid
                    </span>{" "}
                    — Fast and cheap:{" "}
                    <span className="font-mono text-foreground">
                      gpt-4o-mini
                    </span>{" "}
                    (OpenAI) or{" "}
                    <span className="font-mono text-foreground">
                      claude-3-5-haiku
                    </span>{" "}
                    (Anthropic). Good when the PDF is mostly selectable text.
                  </li>
                  <li>
                    <span className="font-medium text-foreground">
                      Scans, charts, or image-heavy pages
                    </span>{" "}
                    — Use a stronger vision model:{" "}
                    <span className="font-mono text-foreground">gpt-4o</span> or{" "}
                    <span className="font-mono text-foreground">
                      claude-3-5-sonnet
                    </span>
                    . Turn on “Include page images” and ensure hybrid mode (the
                    app sends page renders when available). You can change models
                    in code later; defaults favor speed.
                  </li>
                </ul>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base">Instructions (hybrid only)</CardTitle>
          <CardDescription>
            Optional. Steer the JSON shape (e.g. focus on tables, summarize per
            section). Ignored in server-only mode.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            id="pdf-instructions"
            className="min-h-[88px] resize-y text-sm"
            placeholder="e.g. Extract invoice line items as tables; put totals in meta…"
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            disabled={isLoading || mode === "server"}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base">Upload</CardTitle>
          <CardDescription>One PDF at a time (max 12 MB).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium">
              <span className="inline-flex h-9 items-center rounded-lg border border-input bg-background px-3 py-1">
                <FileUp className="mr-2 size-4" />
                Choose PDF
              </span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                className="sr-only"
                disabled={isLoading}
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setFile(f);
                }}
              />
            </label>
            <span className="truncate text-sm text-muted-foreground">
              {file ? file.name : "No file selected"}
            </span>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              {mode === "hybrid" && !apiKey.trim()
                ? "Add an API key for hybrid mode (or use demo)."
                : mode === "server"
                  ? "No API key required for server-only parse."
                  : isDemoApiKey(apiKey)
                    ? "Demo key: hybrid returns sample structured JSON."
                    : null}
            </p>
            <Button
              type="button"
              className="sm:min-w-[160px]"
              onClick={runParse}
              disabled={!canParse}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Parsing…
                </>
              ) : (
                "Parse PDF"
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 pb-4">
          <div className="space-y-1">
            <CardTitle className="text-base">JSON result</CardTitle>
            <CardDescription>Read-only. Copy for your pipeline.</CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={copyOutput}
            disabled={!output.trim() || isLoading}
          >
            <Copy className="mr-1.5 size-4" />
            Copy
          </Button>
        </CardHeader>
        <CardContent>
          <div
            role="region"
            aria-label="JSON result"
            aria-busy={isLoading}
            className="max-h-[min(70vh,520px)] min-h-[280px] overflow-auto rounded-xl border border-border/80 bg-muted/25 p-4 shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.2)]"
          >
            {output ? (
              <pre className="m-0 min-w-max whitespace-pre font-mono text-[13px] leading-[1.65] text-foreground sm:text-sm sm:leading-[1.7]">
                {output}
              </pre>
            ) : (
              <p className="m-0 text-sm text-muted-foreground">
                {isLoading ? "Working…" : "Parsed JSON will appear here."}
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
