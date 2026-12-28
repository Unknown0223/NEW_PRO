/** Phase 10 — ixtiyoriy FAQ RAG (pure). */
import { afterEach, describe, expect, it } from "vitest";
import { AI_CONFIG } from "../src/modules/ai/ai.config";
import { FAQ_CHUNKS } from "../src/modules/ai/ai.rag.corpus";
import { RAG_VECTOR_DIM, hashEmbed, retrieveFaqLocal } from "../src/modules/ai/ai.rag.retrieve.pure";
import { faqAnswerFromHit, shouldTryFaqRag } from "../src/modules/ai/ai.rag";

const savedRag = process.env.AI_RAG_ENABLED;

afterEach(() => {
  if (savedRag === undefined) delete process.env.AI_RAG_ENABLED;
  else process.env.AI_RAG_ENABLED = savedRag;
});

describe("FAQ korpus", () => {
  it("faqat hujjat, tenant qatori yo‘q", () => {
    expect(FAQ_CHUNKS.length).toBeGreaterThanOrEqual(8);
    const blob = FAQ_CHUNKS.map((c) => `${c.id} ${c.title} ${c.body}`).join("\n");
    expect(blob).not.toMatch(/password|parol\s*[:=]|Bearer\s+[A-Za-z0-9]|pinfl/i);
    expect(blob).not.toMatch(/savdo_aksit|tenant_id\s*=/i);
  });
});

describe("retrieveFaqLocal", () => {
  it("preview tasdiqlash savoli confirm FAQ ni topadi", () => {
    const hit = retrieveFaqLocal("Previewdan keyin tasdiqlash qanday ishlaydi?");
    expect(hit?.chunk.id).toBe("confirm-write");
    expect(hit!.score).toBeGreaterThan(0.12);
  });

  it("Excel savoli eksport FAQ ni topadi", () => {
    const hit = retrieveFaqLocal("Excel faylni qanday yuklab olaman?");
    expect(hit?.chunk.id).toBe("excel-export");
  });

  it("ovoz savoli ovoz FAQ ni topadi", () => {
    const hit = retrieveFaqLocal("Yordamchi ovozni qanday yoqaman?");
    expect(hit?.chunk.id).toBe("voice-web");
  });

  it("ob-havo FAQ ga tushmaydi", () => {
    expect(retrieveFaqLocal("Toshkentda ob-havo qanday?")).toBeNull();
  });

  it("hashEmbed o‘lchami barqaror va L2", () => {
    const vec = hashEmbed("excel eksport");
    expect(vec).toHaveLength(RAG_VECTOR_DIM);
    const norm = Math.sqrt(vec.reduce((s, v) => s + v * v, 0));
    expect(norm).toBeGreaterThan(0.99);
    expect(norm).toBeLessThan(1.01);
  });
});

describe("shouldTryFaqRag", () => {
  it("oddiy yordam savolida RAG yo‘q", () => {
    expect(shouldTryFaqRag("nima qila olasan?", "help.capabilities")).toBe(false);
    expect(shouldTryFaqRag("salom", "help.capabilities")).toBe(false);
  });

  it("qanday savolida RAG bor", () => {
    expect(shouldTryFaqRag("Previewdan keyin tasdiqlash qanday ishlaydi?", "help.capabilities")).toBe(
      true
    );
  });

  it("ma’lumot intentida RAG yo‘q", () => {
    expect(shouldTryFaqRag("shu oy savdo", "sales.summary")).toBe(false);
  });

  it("AI_RAG_ENABLED=0 da o‘chiq", () => {
    process.env.AI_RAG_ENABLED = "0";
    expect(AI_CONFIG.ragEnabled).toBe(false);
    expect(shouldTryFaqRag("Previewdan keyin tasdiqlash qanday ishlaydi?", "help.capabilities")).toBe(
      false
    );
  });
});

describe("faqAnswerFromHit", () => {
  it("tool chaqirmaydi, FAQ matnini qaytaradi", () => {
    const hit = retrieveFaqLocal("Previewdan keyin tasdiqlash qanday ishlaydi?");
    expect(hit).not.toBeNull();
    const answer = faqAnswerFromHit({
      hit: hit!,
      durationMs: 4,
      nluSource: "rules",
      ragSource: "local"
    });
    expect(answer.intent).toBe("help.capabilities");
    expect(answer.meta.tools).toEqual(["rag.faq"]);
    expect(answer.summary.join(" ")).toMatch(/tasdiq/i);
    expect(answer.actions).toEqual([]);
  });
});
