import { describe, expect, it } from "vitest";
import type { AiProviderDraft } from "@/components/settings/ai-assistant-provider-card";
import {
  removeProviderDraft,
  shouldPersistProviderRemove,
  toAiProviderSaveBody
} from "@/lib/ai-assistant-settings";

function draft(partial: Partial<AiProviderDraft> & Pick<AiProviderDraft, "id" | "name">): AiProviderDraft {
  return {
    tier: "free",
    baseUrl: "https://api.groq.com/openai/v1",
    model: "openai/gpt-oss-120b",
    apiKey: "",
    clearApiKey: false,
    enabled: true,
    priority: 1,
    hasApiKey: true,
    apiKeyMasked: "gsk_…",
    ...partial
  };
}

describe("ai assistant provider remove", () => {
  it("drops the chosen provider from the draft list", () => {
    const next = removeProviderDraft(
      [draft({ id: "groq", name: "Groq" }), draft({ id: "custom", name: "Custom", priority: 2 })],
      "custom"
    );
    expect(next.map((p) => p.id)).toEqual(["groq"]);
  });

  it("persists removal of a saved provider and skips unsaved local rows", () => {
    expect(shouldPersistProviderRemove("p_saved")).toBe(true);
    expect(shouldPersistProviderRemove("new_abc")).toBe(false);
  });

  it("save body after remove does not send the deleted provider", () => {
    const next = removeProviderDraft(
      [draft({ id: "groq", name: "Groq" }), draft({ id: "custom", name: "Custom", priority: 2 })],
      "custom"
    );
    const body = toAiProviderSaveBody(true, next);
    expect(body.providers.map((p) => p.id)).toEqual(["groq"]);
  });
});
