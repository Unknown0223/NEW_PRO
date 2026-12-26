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
    expect(nluBadgeLabel("rules")).toBe("Правила");
  });

  it("maps local to Model", () => {
    expect(nluBadgeLabel("local")).toBe("Model");
  });

  it("maps llm to LLM", () => {
    expect(nluBadgeLabel("llm")).toBe("LLM");
  });

  it("maps mixed to aralash", () => {
    expect(nluBadgeLabel("mixed")).toBe("смешанный");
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
    expect(displayTableColumn("client_name")).toBe("Показатель");
    expect(displayTableColumn("Филиал")).toBe("Филиал");
  });

  it("empty table message is Russian and names the table", () => {
    expect(emptyTableMessage("Остатки склада")).toContain("Остатки склада");
    expect(emptyTableMessage("Остатки склада")).toMatch(/не найден/i);
  });

  it("hides raw tool keys in denied reasons", () => {
    expect(displayDeniedReason("Tool topilmadi: sales.summary")).toBe("Команда не найдена");
    expect(displayDeniedReason("Нет доступа к этим данным")).toBe("Нет доступа к этим данным");
  });
});

describe("assistant errors", () => {
  it("ask errors are Russian", () => {
    expect(assistantAskError({ status: 429 })).toMatch(/запрос|подождите/i);
    expect(assistantAskError({ network: true })).toMatch(/сервер|связ/i);
    expect(assistantAskError({ status: 500 })).toMatch(/ответ|повтор/i);
  });

  it("confirm errors are Russian", () => {
    expect(assistantConfirmError({ status: 409 })).toMatch(/токен|срок|подтвержд/i);
    expect(assistantConfirmError({ network: true })).toMatch(/сервер|связ/i);
  });

  it("export errors are Russian", () => {
    expect(assistantExportError({ status: 401 })).toMatch(/сессия|войдите/i);
    expect(assistantExportError({ status: 410 })).toMatch(/срок|экспорт/i);
    expect(assistantExportError({ status: 400 })).toMatch(/срок|экспорт|токен/i);
    expect(assistantExportError({ network: true })).toMatch(/не загрузил|сервер|связ/i);
  });

  it("treats confirm error titles as failed", () => {
    expect(confirmAnswerFailed({ title: "Ошибка", summary: [], lines: ["Срок токена истёк"] })).toBe(true);
    expect(confirmAnswerFailed({ title: "Нет доступа", summary: [], lines: [""] })).toBe(true);
    expect(confirmAnswerFailed({ title: "Xatolik", summary: [], lines: ["Token muddati tugagan"] })).toBe(true);
    expect(confirmAnswerFailed({ title: "Цена обновлена", summary: ["Сохранено"], lines: [] })).toBe(false);
  });
});

describe("quick prompts", () => {
  it("includes branch stats in Russian", () => {
    expect(QUICK_PROMPTS.some((p) => /филиал/i.test(p.text))).toBe(true);
  });

  it("keeps today sales example in Russian", () => {
    expect(QUICK_PROMPTS.some((p) => /сегодня/i.test(p.text) && /продаж/i.test(p.text))).toBe(true);
  });
});
