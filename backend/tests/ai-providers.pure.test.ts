import { describe, expect, it } from "vitest";
import { encryptApiKey, decryptApiKey, maskApiKey } from "../src/modules/ai/ai.providers.crypto";
import {
  cooldownSecondsForFailCount,
  markProviderFailure,
  markProviderSuccess,
  isPlaceholderProviderUrl,
  mergeProvidersPatch,
  parseAiAssistantSettings,
  pickRuntimeProviders,
  remapProviderModel,
  toPublicSettings
} from "../src/modules/ai/ai.providers.pure";
import type { AiProviderStored } from "../src/modules/ai/ai.providers.types";

function provider(partial: Partial<AiProviderStored> & Pick<AiProviderStored, "id" | "name">): AiProviderStored {
  return {
    kind: "openai_compatible",
    tier: "free",
    baseUrl: "https://api.example.com/v1",
    model: "m1",
    apiKeyEnc: encryptApiKey("sk-test-key-123456"),
    enabled: true,
    priority: 1,
    ...partial
  };
}

describe("ai.providers.crypto", () => {
  it("encrypt/decrypt roundtrip", () => {
    const enc = encryptApiKey("sk-secret-abc");
    expect(enc).not.toContain("sk-secret");
    expect(decryptApiKey(enc)).toBe("sk-secret-abc");
    expect(maskApiKey("sk-secret-abc")).toMatch(/^sk-s/);
  });
});

describe("ai.providers.pure failover", () => {
  it("skips cooldown and sorts by priority", () => {
    const stored = {
      enabled: true,
      providers: [
        provider({ id: "b", name: "B", priority: 2 }),
        provider({
          id: "a",
          name: "A",
          priority: 1,
          cooldownUntil: new Date(Date.now() + 60_000).toISOString()
        }),
        provider({ id: "c", name: "C", priority: 3, enabled: false })
      ]
    };
    const runtime = pickRuntimeProviders(stored);
    expect(runtime.map((p) => p.id)).toEqual(["b"]);
  });

  it("merge keeps old key when apiKey empty", () => {
    const current = {
      enabled: true,
      providers: [provider({ id: "a", name: "A" })]
    };
    const next = mergeProvidersPatch(current, {
      providers: [{ id: "a", name: "A2", baseUrl: "https://api.example.com/v1", model: "m2" }]
    });
    expect(decryptApiKey(next.providers[0]!.apiKeyEnc)).toBe("sk-test-key-123456");
    expect(next.providers[0]!.name).toBe("A2");
  });

  it("mark failure sets cooldown; success clears", () => {
    const p = provider({ id: "a", name: "A", failCount: 0 });
    const failed = markProviderFailure(p, "HTTP 429");
    expect(failed.failCount).toBe(1);
    expect(failed.cooldownUntil).toBeTruthy();
    expect(cooldownSecondsForFailCount(1)).toBe(30);
    const ok = markProviderSuccess(failed);
    expect(ok.failCount).toBe(0);
    expect(ok.cooldownUntil).toBeNull();
  });

  it("public settings never expose raw key", () => {
    const stored = parseAiAssistantSettings({
      ai_assistant: {
        enabled: true,
        providers: [provider({ id: "a", name: "Groq" })]
      }
    });
    const pub = toPublicSettings(stored, false);
    expect(pub.providers[0]!.hasApiKey).toBe(true);
    expect(JSON.stringify(pub)).not.toContain("sk-test-key");
  });
});

describe("ai.providers.pure remap", () => {
  it("maps retired Groq, Gemini, and OpenRouter model ids", () => {
    expect(remapProviderModel("https://api.groq.com/openai/v1", "llama-3.3-70b-versatile")).toBe(
      "openai/gpt-oss-120b"
    );
    expect(
      remapProviderModel(
        "https://generativelanguage.googleapis.com/v1beta/openai",
        "models/gemini-2.0-flash"
      )
    ).toBe("gemini-3.8-flash");
    expect(remapProviderModel("https://openrouter.ai/api/v1", "google/gemma-2-9b-it:free")).toBe(
      "openrouter/free"
    );
  });

  it("parse remaps saved retired models", () => {
    const stored = parseAiAssistantSettings({
      ai_assistant: {
        enabled: true,
        providers: [
          provider({
            id: "g",
            name: "Gemini",
            baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
            model: "gemini-2.0-flash"
          }),
          provider({
            id: "o",
            name: "OpenRouter",
            baseUrl: "https://openrouter.ai/api/v1",
            model: "google/gemma-2-9b-it:free"
          })
        ]
      }
    });
    expect(stored.providers.map((p) => p.model)).toEqual(["gemini-3.8-flash", "openrouter/free"]);
  });

  it("skips example.com placeholder from runtime failover", () => {
    expect(isPlaceholderProviderUrl("https://example.com/v1")).toBe(true);
    const runtime = pickRuntimeProviders({
      enabled: true,
      providers: [
        provider({
          id: "c",
          name: "Custom",
          baseUrl: "https://example.com/v1",
          model: "model-name"
        }),
        provider({ id: "a", name: "A", baseUrl: "https://api.groq.com/openai/v1", model: "openai/gpt-oss-120b" })
      ]
    });
    expect(runtime.map((p) => p.id)).toEqual(["a"]);
  });
});
