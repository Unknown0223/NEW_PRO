import { describe, expect, it } from "vitest";
import {
  accessEntityTypeLabel,
  cashDirectionLabel,
  cashTxnKindLabel,
  clientRefDisplayLabel,
  expenseSourceTypeLabel,
  expenseStatusLabel,
  expenseTypeLabel,
  legacyPaymentDisplayLabel,
  planAgentStatusLabel,
  resolvePivotPaymentMethodLabel
} from "../src/modules/reports/pivot-display-labels.pure";

describe("pivot-display-labels.pure", () => {
  it("maps cash txn kind and direction to RU names", () => {
    expect(cashTxnKindLabel("client_payment")).toBe("Оплата клиента");
    expect(cashTxnKindLabel("supplier_payment")).toBe("Оплата поставщику");
    expect(cashDirectionLabel("in")).toBe("Приход");
    expect(cashDirectionLabel("out")).toBe("Расход");
  });

  it("maps expense status and source_type to RU names", () => {
    expect(expenseStatusLabel("draft")).toBe("Черновик");
    expect(expenseStatusLabel("approved")).toBe("Утверждён");
    expect(expenseSourceTypeLabel("manual")).toBe("Вручную");
    expect(expenseSourceTypeLabel("payroll_salary")).toBe("Зарплата");
  });

  it("maps payroll expense_type codes and access entity_type", () => {
    expect(expenseTypeLabel("payroll_advance")).toBe("Аванс");
    expect(expenseTypeLabel("Топливо")).toBe("Топливо");
    expect(accessEntityTypeLabel("user")).toBe("Пользователь");
    expect(accessEntityTypeLabel("role")).toBe("Роль");
  });

  it("maps plan agent KPI status to RU names", () => {
    expect(planAgentStatusLabel("done")).toBe("Выполнено");
    expect(planAgentStatusLabel("no_plan")).toBe("Нет плана");
    expect(planAgentStatusLabel("over")).toBe("Перевыполнение");
  });

  it("maps legacy payment codes to catalog cash name (not Наличные)", () => {
    expect(legacyPaymentDisplayLabel("naqd")).toBe("Наличка");
    expect(legacyPaymentDisplayLabel("cash")).toBe("Наличка");
    expect(legacyPaymentDisplayLabel("наличные")).toBe("Наличка");
    expect(legacyPaymentDisplayLabel("1")).toBe("1");
    expect(legacyPaymentDisplayLabel("plastik")).toBe("Пластик");
  });

  it("maps client ref id/code to entry name for return/request reasons", () => {
    const entries = [
      { id: "rt-1", name: "Брак", code: "BRAK" },
      { id: "rt-2", name: "Срок годности", code: null }
    ];
    expect(clientRefDisplayLabel("BRAK", entries)).toBe("Брак");
    expect(clientRefDisplayLabel("rt-1", entries)).toBe("Брак");
    expect(clientRefDisplayLabel("Срок годности", entries)).toBe("Срок годности");
    expect(clientRefDisplayLabel("unknown", entries)).toBe("unknown");
  });

  it("resolvePivotPaymentMethodLabel uses catalog, sort_order, legacy; hides orphan digits", () => {
    const entries = [
      {
        id: "pm-cash",
        name: "Наличка",
        code: "naqd",
        currency_code: "UZS",
        sort_order: 1,
        comment: null,
        color: null,
        active: true,
        sync_with_1c: false
      }
    ];
    expect(resolvePivotPaymentMethodLabel("naqd", entries)).toBe("Наличка");
    expect(resolvePivotPaymentMethodLabel("1", entries)).toBe("Наличка");
    expect(resolvePivotPaymentMethodLabel("plastik", [])).toBe("Пластик");
    expect(resolvePivotPaymentMethodLabel("999", entries)).toBe("");
  });
});
