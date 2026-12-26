import { describe, expect, it, afterEach } from "vitest";
import { decryptApiKey, encryptApiKey } from "../src/modules/ai/ai.providers.crypto";
import { mergeProviderOrder } from "../src/modules/ai/ai.llm";
import type { AiProviderRuntime } from "../src/modules/ai/ai.providers.types";

const makeProvider = (id: string): AiProviderRuntime => ({
  id,
  name: id,
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-4o-mini",
  apiKey: "sk-test",
  priority: 1
});

describe("ai.providers BYOAI & crypto", () => {
  const prevKey = process.env.AI_SECRET_ENCRYPTION_KEY;

  afterEach(() => {
    if (prevKey === undefined) delete process.env.AI_SECRET_ENCRYPTION_KEY;
    else process.env.AI_SECRET_ENCRYPTION_KEY = prevKey;
  });

  it("alohida AI_SECRET_ENCRYPTION_KEY bilan shifrlaydi va eski kalitni ham ochadi", () => {
    delete process.env.AI_SECRET_ENCRYPTION_KEY;
    const legacyBlob = encryptApiKey("sk-legacy-123456");

    process.env.AI_SECRET_ENCRYPTION_KEY = "dedicated-ai-secret-key-32-chars-minimum";
    const newBlob = encryptApiKey("sk-new-987654");

    expect(decryptApiKey(newBlob)).toBe("sk-new-987654");
    expect(decryptApiKey(legacyBlob)).toBe("sk-legacy-123456");
  });

  it("provayder tartibi: foydalanuvchi → tenant → env", () => {
    const out = mergeProviderOrder(
      [makeProvider("user-1")],
      [makeProvider("tenant-1")],
      makeProvider("__env__")
    );
    expect(out.map((p) => p.id)).toEqual(["user-1", "tenant-1", "__env__"]);
  });
});
