import { describe, expect, it } from "vitest";
import {
  assistantAskError,
  assistantConfirmError,
  assistantExportError,
  confirmAnswerFailed
} from "@/components/assistant/assistant-errors";
import { nluBadgeLabel } from "@/components/assistant/nlu-badge";
import { QUICK_PROMPTS } from "@/components/assistant/prompts";
import {
  displayDeniedReason,
  displayTableColumn,
  emptyTableMessage,
  isRawTableKey
} from "@/components/assistant/table-display";

describe("nluBadgeLabel", () => {
  it("maps rules to Lokal", () => {
    expect(nluBadgeLabel("rules")).toBe("Lokal");
  });

  it("maps local to Model", () => {
    expect(nluBadgeLabel("local")).toBe("Model");
  });

  it("maps llm to LLM", () => {
    expect(nluBadgeLabel("llm")).toBe("LLM");
  });

  it("maps mixed to aralash", () => {
    expect(nluBadgeLabel("mixed")).toBe("aralash");
  });

  it("does not map unknown or missing source to Lokal", () => {
    expect(nluBadgeLabel(undefined)).toBeNull();
    expect(nluBadgeLabel(null)).toBeNull();
    expect(nluBadgeLabel("unknown")).toBeNull();
  });
});

describe("table display", () => {
  it("treats snake_case keys as raw", () => {
    expect(isRawTableKey("client_name")).toBe(true);
    expect(isRawTableKey("sales.summary")).toBe(true);
    expect(isRawTableKey("Mijoz")).toBe(false);
    expect(isRawTableKey("Filial")).toBe(false);
  });

  it("hides raw keys behind a readable label", () => {
    expect(displayTableColumn("client_name")).toBe("Ko‘rsatkich");
    expect(displayTableColumn("Filial")).toBe("Filial");
  });

  it("empty table message is Uzbek and names the table", () => {
    expect(emptyTableMessage("Ombor qoldig‘i")).toContain("Ombor qoldig‘i");
    expect(emptyTableMessage("Ombor qoldig‘i")).toMatch(/topilmadi/i);
  });

  it("hides raw tool keys in denied reasons", () => {
    expect(displayDeniedReason("Tool topilmadi: sales.summary")).toBe("Buyruq topilmadi");
    expect(displayDeniedReason("Bu ma’lumotni ko‘rishga ruxsat yo‘q")).toBe(
      "Bu ma’lumotni ko‘rishga ruxsat yo‘q"
    );
  });
});

describe("assistant errors", () => {
  it("ask errors are Uzbek", () => {
    expect(assistantAskError({ status: 429 })).toMatch(/so‘rov|kuting/i);
    expect(assistantAskError({ network: true })).toMatch(/ulanib|server/i);
    expect(assistantAskError({ status: 500 })).toMatch(/javob|urinib/i);
  });

  it("confirm errors are Uzbek", () => {
    expect(assistantConfirmError({ status: 409 })).toMatch(/token|muddat|tasdiq/i);
    expect(assistantConfirmError({ network: true })).toMatch(/ulanib|server/i);
  });

  it("export errors are Uzbek", () => {
    expect(assistantExportError({ status: 401 })).toMatch(/sessiya|kiring/i);
    expect(assistantExportError({ status: 410 })).toMatch(/muddat|eksport/i);
    expect(assistantExportError({ status: 400 })).toMatch(/muddat|eksport|token/i);
    expect(assistantExportError({ network: true })).toMatch(/yuklanmadi|ulanib/i);
  });

  it("treats confirm error titles as failed", () => {
    expect(confirmAnswerFailed({ title: "Xatolik", summary: [], lines: ["Token muddati tugagan"] })).toBe(
      true
    );
    expect(confirmAnswerFailed({ title: "Ruxsat yo‘q", summary: [], lines: [""] })).toBe(true);
    expect(confirmAnswerFailed({ title: "Narx yangilandi", summary: ["Saqlangan"], lines: [] })).toBe(
      false
    );
  });
});

describe("quick prompts", () => {
  it("includes filial stats in Uzbek", () => {
    expect(QUICK_PROMPTS.some((p) => /filial/i.test(p.text))).toBe(true);
  });

  it("keeps today sales example in Uzbek", () => {
    expect(QUICK_PROMPTS.some((p) => /bugun/i.test(p.text) && /savdo/i.test(p.text))).toBe(true);
  });
});
