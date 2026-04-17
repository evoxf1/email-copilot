"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Provider } from "@/hooks/use-model-credentials";

type Props = {
  disabled?: boolean;
  /** When set, shows a note that keys are only needed for certain flows (e.g. hybrid). */
  keyUsageHint?: string;
  provider: Provider;
  onProviderChange: (p: Provider) => void;
  openaiKey: string;
  onOpenaiKeyChange: (v: string) => void;
  anthropicKey: string;
  onAnthropicKeyChange: (v: string) => void;
};

export function ModelCredentialsCard({
  disabled,
  keyUsageHint,
  provider,
  onProviderChange,
  openaiKey,
  onOpenaiKeyChange,
  anthropicKey,
  onAnthropicKeyChange,
}: Props) {
  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="text-base">Model & API key</CardTitle>
        <CardDescription>
          Choose a provider and paste your API key (stored in this browser). Type{" "}
          <span className="font-mono text-foreground">demo</span> where supported
          to try flows without calling providers.
          {keyUsageHint ? ` ${keyUsageHint}` : ""}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2">
          <Label htmlFor="provider">Provider</Label>
          <Select
            value={provider}
            onValueChange={(v) => onProviderChange(v as Provider)}
            disabled={disabled}
          >
            <SelectTrigger id="provider" className="w-full max-w-xs">
              <SelectValue placeholder="Provider" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="openai">OpenAI</SelectItem>
              <SelectItem value="anthropic">Anthropic</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {provider === "openai" ? (
          <div className="grid gap-2">
            <Label htmlFor="openai-key">OpenAI API key</Label>
            <Input
              id="openai-key"
              type="password"
              autoComplete="off"
              placeholder="sk-… or demo"
              value={openaiKey}
              onChange={(e) => onOpenaiKeyChange(e.target.value)}
              disabled={disabled}
            />
          </div>
        ) : (
          <div className="grid gap-2">
            <Label htmlFor="anthropic-key">Anthropic API key</Label>
            <Input
              id="anthropic-key"
              type="password"
              autoComplete="off"
              placeholder="sk-ant-… or demo"
              value={anthropicKey}
              onChange={(e) => onAnthropicKeyChange(e.target.value)}
              disabled={disabled}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
