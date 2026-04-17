"use client";

import { useEffect, useMemo, useState } from "react";

const STORAGE_OPENAI = "email-copilot:key:openai";
const STORAGE_ANTHROPIC = "email-copilot:key:anthropic";

export type Provider = "openai" | "anthropic";

export function useModelCredentials() {
  const [provider, setProvider] = useState<Provider>("openai");
  const [openaiKey, setOpenaiKey] = useState("demo");
  const [anthropicKey, setAnthropicKey] = useState("demo");

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- one-time hydrate from localStorage */
    try {
      const o = localStorage.getItem(STORAGE_OPENAI);
      const a = localStorage.getItem(STORAGE_ANTHROPIC);
      if (o !== null) setOpenaiKey(o);
      if (a !== null) setAnthropicKey(a);
    } catch {
      /* ignore */
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_OPENAI, openaiKey);
    } catch {
      /* ignore */
    }
  }, [openaiKey]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ANTHROPIC, anthropicKey);
    } catch {
      /* ignore */
    }
  }, [anthropicKey]);

  const apiKey = useMemo(() => {
    return provider === "openai" ? openaiKey : anthropicKey;
  }, [provider, openaiKey, anthropicKey]);

  return {
    provider,
    setProvider,
    openaiKey,
    setOpenaiKey,
    anthropicKey,
    setAnthropicKey,
    apiKey,
  };
}
