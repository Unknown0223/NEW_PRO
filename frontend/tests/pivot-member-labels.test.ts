import { describe, expect, it } from "vitest";
import { formatPivotMemberLabel } from "@/lib/pivot-member-labels";

describe("formatPivotMemberLabel", () => {
  it("maps order status and type codes to RU names", () => {
    expect(formatPivotMemberLabel("order_status", "delivered")).toBe("Доставлен");
    expect(formatPivotMemberLabel("order_type", "return")).toBe("Возврат с полки");
  });

  it("maps payment_method legacy codes to catalog cash name", () => {
    expect(formatPivotMemberLabel("payment_method", "naqd")).toBe("Наличка");
    expect(formatPivotMemberLabel("payment_method", "cash")).toBe("Наличка");
    expect(formatPivotMemberLabel("payment_method", "наличные")).toBe("Наличка");
    expect(formatPivotMemberLabel("payment_method", "Наличка")).toBe("Наличка");
    expect(formatPivotMemberLabel("payment_method", "999")).toBe("");
  });

  it("maps cash txn_kind and direction codes", () => {
    expect(formatPivotMemberLabel("txn_kind", "client_payment")).toBe("Оплата клиента");
    expect(formatPivotMemberLabel("direction", "in")).toBe("Приход");
  });

  it("maps expense status and source_type", () => {
    expect(formatPivotMemberLabel("status", "approved")).toBe("Утверждён");
    expect(formatPivotMemberLabel("source_type", "manual")).toBe("Вручную");
  });

  it("maps expense_type and entity_type codes", () => {
    expect(formatPivotMemberLabel("expense_type", "payroll_salary")).toBe("Зарплата");
    expect(formatPivotMemberLabel("entity_type", "user")).toBe("Пользователь");
  });

  it("maps plan agent status codes", () => {
    expect(formatPivotMemberLabel("status", "done")).toBe("Выполнено");
    expect(formatPivotMemberLabel("status", "no_plan")).toBe("Нет плана");
  });
});
