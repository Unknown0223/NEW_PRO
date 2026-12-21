import { beforeEach, describe, expect, it, vi } from "vitest";

const queryRaw = vi.fn();
const markPayrollDirty = vi.fn(async () => {});

vi.mock("../src/config/database", () => ({ prisma: { $queryRaw: queryRaw } }));
vi.mock("../src/modules/payroll/payroll.dirty", () => ({ markPayrollDirty }));
vi.mock("../src/modules/tenant-settings/tenant-timezone", () => ({
  loadTenantTimezone: async () => "Asia/Tashkent"
}));

const { markPaymentAgentsDirty } = await import("../src/modules/payroll/payroll-payment");

describe("markPaymentAgentsDirty", () => {
  beforeEach(() => {
    queryRaw.mockReset();
    markPayrollDirty.mockClear();
  });

  it("агенты группируются по месяцу оплаты (UTC+5)", async () => {
    queryRaw.mockResolvedValue([
      { agent_id: 27, at: new Date("2026-11-15T08:00:00Z") },
      { agent_id: 28, at: new Date("2026-11-20T08:00:00Z") },
      { agent_id: 27, at: new Date("2026-11-30T20:00:00Z") },
      { agent_id: null, at: new Date("2026-11-10T08:00:00Z") }
    ]);
    await markPaymentAgentsDirty(1, [10, 11, 12, 13]);
    expect(markPayrollDirty).toHaveBeenCalledTimes(2);
    expect(markPayrollDirty).toHaveBeenCalledWith(
      1,
      { userIds: [27, 28], year: 2026, month: 11 },
      "payments"
    );
    expect(markPayrollDirty).toHaveBeenCalledWith(
      1,
      { userIds: [27], year: 2026, month: 12 },
      "payments"
    );
  });

  it("пустой список — без запросов", async () => {
    await markPaymentAgentsDirty(1, []);
    expect(queryRaw).not.toHaveBeenCalled();
    expect(markPayrollDirty).not.toHaveBeenCalled();
  });

  it("ошибка БД не ломает создание оплаты", async () => {
    queryRaw.mockRejectedValue(new Error("db down"));
    await expect(markPaymentAgentsDirty(1, [5])).resolves.toBeUndefined();
    expect(markPayrollDirty).not.toHaveBeenCalled();
  });
});
