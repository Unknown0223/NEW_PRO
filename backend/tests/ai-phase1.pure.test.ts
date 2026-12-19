/** Phase 1 — katalog/tool, path, slot, plan (no DB). */
import { describe, expect, it } from "vitest";
import { READ_INTENTS, WRITE_INTENTS } from "../src/modules/ai/ai.intent.catalog";
import { detectIntent, extractSlots } from "../src/modules/ai/ai.intent";
import { planFromQuestion } from "../src/modules/ai/ai.plan";
import { ALL_TOOLS, getTool } from "../src/modules/ai/ai.registry";
import { WRITE_TOOLS } from "../src/modules/ai/ai.tools.write";
import { tashkentToday } from "../src/modules/ai/ai.dates";

const PLAN_ONLY_INTENTS = new Set(["help.capabilities", "overview", "export.table"]);

describe("catalog = registry", () => {
  it("dashboard.finance katalogda bor", () => {
    const spec = READ_INTENTS.find((item) => item.name === "dashboard.finance");
    expect(spec).toBeDefined();
    expect(spec?.keywords.some((k) => /moliya holati|finance|moliyaviy|финансы/i.test(k))).toBe(true);
  });

  it("katalogdagi har bir intent (help/overview/export.table tashqari) registrda tool", () => {
    const missing: string[] = [];
    for (const spec of [...READ_INTENTS, ...WRITE_INTENTS]) {
      if (PLAN_ONLY_INTENTS.has(spec.name)) continue;
      if (!getTool(spec.name)) missing.push(spec.name);
    }
    expect(missing).toEqual([]);
  });

  it("export.table plan-only: sales.summary ni qayta ishlatadi", () => {
    expect(getTool("export.table")).toBeUndefined();
    const built = planFromQuestion("savdoni excelga yuklab ber");
    expect(built.plan.calls[0]?.tool === "sales.summary" || built.intent === "sales.summary" || built.intent === "export.table").toBe(
      true
    );
  });
});

describe("detectIntent — dashboard.finance", () => {
  it.each(["Moliya holati", "finance", "moliyaviy holat", "финансы"])("%s → dashboard.finance", (q) => {
    expect(detectIntent(q).intent).toBe("dashboard.finance");
  });
});

describe("yangi o'qish tool'lari", () => {
  it("branch.stats → GET /dashboard/dealers-daily?date=", () => {
    const tool = getTool("branch.stats");
    expect(tool).toBeDefined();
    expect(tool?.path({ date: "2026-12-18" })).toContain("/dashboard/dealers-daily");
    expect(tool?.path({ date: "2026-12-18" })).toContain("date=2026-12-18");
    expect(tool?.anyOf).toEqual(
      expect.arrayContaining([
        "dashboard.view",
        "dashboard.supervayzer.view",
        "dashboard.supervayzer",
        "dashboard.prodazhi.view",
        "dashboard.plan_fakt.view"
      ])
    );
  });

  it("tabel.list → GET /timesheet?month=YYYY-MM", () => {
    const tool = getTool("tabel.list");
    expect(tool).toBeDefined();
    expect(tool?.path({ month: "2026-12" })).toContain("/timesheet");
    expect(tool?.path({ month: "2026-12" })).toContain("month=2026-12");
    expect(tool?.anyOf).toContain("staff.tabel.view");
  });

  it("inventory.turnover → GET /stock/material-report date_from/date_to", () => {
    const tool = getTool("inventory.turnover");
    expect(tool).toBeDefined();
    const path = tool!.path({ date_from: "2026-12-01", date_to: "2026-12-18" });
    expect(path).toContain("/stock/material-report");
    expect(path).toContain("date_from=2026-12-01");
    expect(path).toContain("date_to=2026-12-18");
    expect(path).not.toContain("/reports/inventory");
    expect(tool?.anyOf).toEqual(
      expect.arrayContaining(["warehouse.materialnyy_otchet.view", "warehouse.ostatki.view", "warehouse.ostatki_tovarov.view"])
    );
  });

  it("registrda 34 read + 10 write", () => {
    expect(ALL_TOOLS.filter((t) => t.kind === "read").length).toBe(34);
    expect(ALL_TOOLS.filter((t) => t.kind === "write").length).toBe(10);
  });
});

describe("plan slot mapping", () => {
  it("branch.stats date yuboradi (bugun Toshkent)", () => {
    const today = tashkentToday();
    const built = planFromQuestion("Filial bo'yicha statistika", today);
    expect(built.intent).toBe("branch.stats");
    expect(built.plan.calls[0]?.params.date).toBe(today);
  });

  it("tabel.list month=YYYY-MM", () => {
    const built = planFromQuestion("Tabel shu oy", "2026-12-18");
    expect(built.intent).toBe("tabel.list");
    expect(built.plan.calls[0]?.params.month).toBe("2026-12");
  });

  it("inventory.turnover date_from/date_to", () => {
    const built = planFromQuestion("Ombor aylanishi", "2026-12-18");
    expect(built.intent).toBe("inventory.turnover");
    expect(built.plan.calls[0]?.params.date_from).toBeDefined();
    expect(built.plan.calls[0]?.params.date_to).toBeDefined();
  });

  it("tabel.marks from/to yuboradi", () => {
    const built = planFromQuestion("tabel marks shu oy", "2026-12-18");
    expect(built.intent).toBe("tabel.marks");
    expect(String(built.plan.calls[0]?.params.from)).toMatch(/^2026-12-/);
    expect(String(built.plan.calls[0]?.params.to)).toMatch(/^2026-12-/);
  });
});

describe("tabel.marks query API from/to", () => {
  it("path year/month emas, from/to", () => {
    const tool = getTool("tabel.marks");
    expect(tool).toBeDefined();
    const path = tool!.path({ from: "2026-12-01", to: "2026-12-31" });
    expect(path).toContain("from=2026-12-01");
    expect(path).toContain("to=2026-12-31");
    expect(path).not.toContain("year=");
    expect(path).not.toContain("month=");
  });
});

describe("write.order_status path", () => {
  it("PATCH /orders/:id/status va body faqat status", () => {
    const tool = WRITE_TOOLS.find((t) => t.id === "write.order_status");
    expect(tool).toBeDefined();
    expect(tool?.method).toBe("PATCH");
    expect(tool?.path({ order_id: 100, status: "confirmed" })).toBe("/orders/100/status");
    expect(tool?.body?.({ order_id: 100, status: "confirmed" })).toEqual({ status: "confirmed" });
  });
});

describe("extractSlots parseAmount", () => {
  it("SKU-001 narxini 150000 → price/amount 150000", () => {
    const s = extractSlots("SKU-001 narxini 150000 qil", "2026-12-18");
    expect(s.amount ?? s.price).toBe(150000);
    expect(s.price ?? s.amount).toBe(150000);
  });

  it("plan write.set_price 150000 ni oladi", () => {
    const built = planFromQuestion("SKU-001 narxini 150000 qil", "2026-12-18");
    expect(built.plan.calls[0]?.params.price).toBe(150000);
    expect(built.plan.missing).not.toContain("yangi narx");
  });
});

describe("planFromQuestion finance", () => {
  it("Moliya holati → dashboard.finance", () => {
    const built = planFromQuestion("Moliya holati", tashkentToday());
    expect(built.intent).toBe("dashboard.finance");
    expect(built.plan.calls[0]?.tool).toBe("dashboard.finance");
  });
});
