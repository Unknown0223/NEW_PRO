import { describe, expect, it } from "vitest";
import {
  cashDirectionLabel,
  cashTxnKindLabel,
  expenseSourceTypeLabel,
  expenseStatusLabel,
  legacyPaymentDisplayLabel,
  planAgentStatusLabel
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

  it("maps plan agent KPI status to RU names", () => {
    expect(planAgentStatusLabel("done")).toBe("Выполнено");
    expect(planAgentStatusLabel("no_plan")).toBe("Нет плана");
    expect(planAgentStatusLabel("over")).toBe("Перевыполнение");
  });

  it("maps legacy payment codes to human names (not raw codes)", () => {
    expect(legacyPaymentDisplayLabel("naqd")).toBe("Наличные");
    expect(legacyPaymentDisplayLabel("1")).toBe("1");
    expect(legacyPaymentDisplayLabel("plastik")).toBe("Пластик");
  });
});
