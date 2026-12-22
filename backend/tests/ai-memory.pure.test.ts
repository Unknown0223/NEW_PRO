import { describe, expect, it, beforeEach } from "vitest";
import {
  compactAssistantSummary,
  memoryKey,
  resetMemoryStore,
  trimMemoryTurns,
  type ConversationTurn
} from "../src/modules/ai/ai.memory";

describe("ai.memory pure", () => {
  beforeEach(() => {
    resetMemoryStore();
  });

  it("kalit tenant, user va conversationId bo‘yicha izolyatsiya qiladi", () => {
    const k1 = memoryKey(1, 10, "conv-a");
    const k2 = memoryKey(1, 11, "conv-a");
    const k3 = memoryKey(2, 10, "conv-a");
    expect(k1).not.toBe(k2);
    expect(k1).not.toBe(k3);
    expect(k1).toBe("salec:ai:conv:1:10:conv-a");
  });

  it("oxirgi 12 ta turni saqlaydi", () => {
    const turns: ConversationTurn[] = Array.from({ length: 15 }, (_, i) => ({
      user: `q${i}`,
      assistant: `a${i}`,
      at: "2026-12-22T00:00:00.000Z"
    }));
    const trimmed = trimMemoryTurns(turns, 12);
    expect(trimmed).toHaveLength(12);
    expect(trimmed[0]?.user).toBe("q3");
    expect(trimmed[11]?.user).toBe("q14");
  });

  it("yordamchi javobini 800 belgidan oshirmaydi", () => {
    const longLine = "A".repeat(1200);
    const out = compactAssistantSummary({
      title: "Savdo",
      summary: [longLine],
      tools: ["sales.summary"]
    });
    expect(out.length).toBeLessThanOrEqual(800);
    expect(out.endsWith("…")).toBe(true);
  });
});
