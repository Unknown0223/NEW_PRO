/**
 * AI yordamchi — boshqaruv qoidalari (frontend): yorliqlar va sarf eventi.
 */
import { describe, expect, it, vi } from "vitest";
import {
  AI_USAGE_EVENT,
  USAGE_LABELS,
  notifyUsageChanged,
  type AiUsageKind
} from "@/components/assistant/types";

describe("USAGE_LABELS", () => {
  it("to‘rt tur uchun o‘zbekcha yorliq bor", () => {
    const kinds: AiUsageKind[] = ["ask", "write", "voice", "export"];
    for (const kind of kinds) {
      expect(USAGE_LABELS[kind].length).toBeGreaterThan(2);
    }
    expect(Object.keys(USAGE_LABELS).sort()).toEqual(["ask", "export", "voice", "write"]);
  });
});

describe("notifyUsageChanged", () => {
  it("rail’ni yangilash uchun event yuboradi", () => {
    const listener = vi.fn();
    window.addEventListener(AI_USAGE_EVENT, listener);
    notifyUsageChanged();
    window.removeEventListener(AI_USAGE_EVENT, listener);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
