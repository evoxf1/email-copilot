"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import { Copy, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ModelCredentialsCard } from "@/components/model-credentials-card";
import { Textarea } from "@/components/ui/textarea";
import { useModelCredentials } from "@/hooks/use-model-credentials";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { isDemoApiKey } from "@/lib/demo";

export function EmailCopilot() {
  const {
    provider,
    setProvider,
    openaiKey,
    setOpenaiKey,
    anthropicKey,
    setAnthropicKey,
    apiKey,
  } = useModelCredentials();
  const [emailChain, setEmailChain] = useState("");
  const [additionalInstructions, setAdditionalInstructions] = useState("");
  const [generatedResponse, setGeneratedResponse] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [hasGeneratedOnce, setHasGeneratedOnce] = useState(false);
  /** Chain text as of the last successful generation (for safe “generate again”). */
  const [chainAtSuccess, setChainAtSuccess] = useState<string | null>(null);

  const chainDisabled = isLoading;
  const instructionsDisabled = isLoading;

  const canGenerate =
    emailChain.trim().length > 0 && apiKey.trim().length > 0 && !isLoading;

  const generate = useCallback(async () => {
    if (!canGenerate) return;
    setIsLoading(true);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          apiKey: apiKey.trim(),
          emailChain,
          additionalInstructions: additionalInstructions.trim() || undefined,
          previousDraft:
            hasGeneratedOnce &&
            generatedResponse.trim() &&
            chainAtSuccess !== null &&
            emailChain.trim() === chainAtSuccess
              ? generatedResponse
              : undefined,
        }),
      });
      const data = (await res.json()) as {
        text?: string;
        error?: string;
        demo?: boolean;
      };
      if (!res.ok) {
        toast.error(data.error ?? "Generation failed.");
        return;
      }
      if (!data.text) {
        toast.error("Empty response from the model.");
        return;
      }
      if (data.demo) {
        toast.info(
          "Demo mode: showing a sample reply. Use a real API key for live generation.",
        );
      }
      setGeneratedResponse(data.text);
      setHasGeneratedOnce(true);
      setChainAtSuccess(emailChain.trim());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setIsLoading(false);
    }
  }, [
    canGenerate,
    provider,
    apiKey,
    emailChain,
    additionalInstructions,
    hasGeneratedOnce,
    generatedResponse,
    chainAtSuccess,
  ]);

  const copyResponse = useCallback(async () => {
    const text = generatedResponse.trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied to clipboard.");
    } catch {
      toast.error("Could not copy to clipboard.");
    }
  }, [generatedResponse]);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-10">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Email Copilot</h1>
        <p className="text-sm text-muted-foreground">
          Paste a thread, add optional steering, then generate a reply that
          matches tone and clarity.
        </p>
      </header>

      <ModelCredentialsCard
        disabled={isLoading}
        provider={provider}
        onProviderChange={setProvider}
        openaiKey={openaiKey}
        onOpenaiKeyChange={setOpenaiKey}
        anthropicKey={anthropicKey}
        onAnthropicKeyChange={setAnthropicKey}
      />

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base">Email chain</CardTitle>
          <CardDescription>
            Paste the full thread. This field locks while a reply is being
            generated.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea
            id="email-chain"
            className="min-h-[200px] resize-y font-mono text-sm"
            placeholder="Paste the entire email conversation…"
            value={emailChain}
            onChange={(e) => setEmailChain(e.target.value)}
            disabled={chainDisabled}
            aria-busy={isLoading}
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <Accordion defaultValue={[]}>
            <AccordionItem value="instructions">
              <AccordionTrigger className="text-base font-semibold hover:no-underline">
                Instructions (optional)
              </AccordionTrigger>
              <AccordionContent>
                <p className="mb-3 text-muted-foreground">
                  Fine-tune tone, length, must-include points, or how you want
                  to revise the last draft when you generate again.
                </p>
                <Textarea
                  id="instructions"
                  className="min-h-[100px] resize-y text-sm"
                  placeholder="e.g. Shorter, friendlier, acknowledge their deadline…"
                  value={additionalInstructions}
                  onChange={(e) => setAdditionalInstructions(e.target.value)}
                  disabled={instructionsDisabled}
                />
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 pb-4">
          <div className="space-y-1">
            <CardTitle className="text-base">Suggested reply</CardTitle>
            <CardDescription>Read-only. Copy when you are ready.</CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={copyResponse}
            disabled={!generatedResponse.trim() || isLoading}
          >
            <Copy className="mr-1.5 size-4" />
            Copy
          </Button>
        </CardHeader>
        <CardContent>
          <Textarea
            readOnly
            className="min-h-[220px] resize-none bg-muted/40 text-sm"
            placeholder={
              isLoading
                ? "Generating…"
                : "Your generated reply will appear here."
            }
            value={generatedResponse}
            aria-live="polite"
          />
        </CardContent>
      </Card>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-muted-foreground">
          {!apiKey.trim()
            ? "Add an API key, or type demo to preview the flow without a real key."
            : isDemoApiKey(apiKey)
              ? !emailChain.trim()
                ? "Paste an email chain to generate a sample reply."
                : hasGeneratedOnce
                  ? "Demo mode — optional: add instructions, then generate again."
                  : null
              : !emailChain.trim()
                ? "Paste an email chain to generate a reply."
                : hasGeneratedOnce
                  ? "Update instructions if you want a different take, then generate again."
                  : null}
        </p>
        <Button
          type="button"
          className="sm:min-w-[200px]"
          onClick={generate}
          disabled={!canGenerate}
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 size-4 animate-spin" />
              Generating…
            </>
          ) : hasGeneratedOnce ? (
            <>
              <Sparkles className="mr-2 size-4" />
              Generate again
            </>
          ) : (
            <>
              <Sparkles className="mr-2 size-4" />
              Generate response
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
