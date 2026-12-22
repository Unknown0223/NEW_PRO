import { describe, expect, it } from "vitest";
import { assistantAskError, assistantConfirmError } from "@/components/assistant/assistant-errors";

describe("Phase 9 assistant errors", () => {
  it("kill-switch 503 o‘zbekcha", () => {
    expect(assistantAskError({ status: 503 })).toMatch(/o‘chirilgan|ochirilgan/i);
  });

  it("confirm 409/410 saqlanadi", () => {
    expect(assistantConfirmError({ status: 409 })).toMatch(/token|muddat|tasdiq/i);
  });
});
