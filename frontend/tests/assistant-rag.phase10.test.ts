import { describe, expect, it } from "vitest";
import { nluBadgeLabel } from "@/components/assistant/nlu-badge";

describe("Phase 10 RAG UI", () => {
  it("eski nishonlar saqlanadi", () => {
    expect(nluBadgeLabel("rules")).toBe("Lokal");
    expect(nluBadgeLabel("local")).toBe("Model");
  });
});
