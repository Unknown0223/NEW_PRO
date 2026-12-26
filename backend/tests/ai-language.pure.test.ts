/** Pure — o‘zbek savol javobida yorliqlar o‘zbekcha, xom kalit yo‘q. */
import { describe, expect, it } from "vitest";
import { answerForEmptyPlan, answerFromRun } from "../src/modules/ai/ai.answer";
import { columnLabel, genericTable } from "../src/modules/ai/ai.format";
import { detectAnswerLocale, withAnswerLocale } from "../src/modules/ai/ai.locale";
import { getTool } from "../src/modules/ai/ai.registry";

const RAW_KEY = /\b(worked_days|absent_days|sale_out|branch_key|beginning_stock|product_name|slot_left_at)\b/i;
const EN_HEADER =
  /^(Sum|Fact|Visited|Akb|Branch|Worked days|Absent days|Slot left at|Product name|Incoming receipt|Sale out|Ending stock|Category name|Correction plus|Orders|Plan sum|Total orders|Avg order sum|User name|Clients count)$/;

function headerLeak(columns: string[]): string[] {
  return columns.filter((c) => RAW_KEY.test(c) || EN_HEADER.test(c) || /_/.test(c));
}

describe("detectAnswerLocale", () => {
  it("o‘zbek lotin → uz", () => {
    expect(detectAnswerLocale("Filial bo'yicha statistika")).toBe("uz");
    expect(detectAnswerLocale("Tabel shu oy")).toBe("uz");
    expect(detectAnswerLocale("Ombor aylanishi")).toBe("uz");
  });
  it("aniq ruscha → ru", () => {
    expect(detectAnswerLocale("продажи сегодня")).toBe("ru");
    expect(detectAnswerLocale("должники список")).toBe("ru");
  });
  it("noma’lum / aralash → uz (default)", () => {
    expect(detectAnswerLocale("salom")).toBe("uz");
    expect(detectAnswerLocale("")).toBe("uz");
  });
});

describe("columnLabel — o‘zbek", () => {
  it("xom kalit va inglizcha fallback yo‘q", () => {
    expect(columnLabel("worked_days")).toBe("Ishlangan kun");
    expect(columnLabel("absent_days")).toBe("Kelmagan kun");
    expect(columnLabel("sale_out")).toBe("Sotuv chiqimi");
    expect(columnLabel("beginning_stock")).toBe("Boshlang‘ich qoldiq");
    expect(columnLabel("product_name")).toBe("Mahsulot");
    expect(columnLabel("branch")).toBe("Filial");
    expect(columnLabel("sum")).toBe("Summa");
    expect(columnLabel("orders")).toBe("Buyurtma");
    expect(headerLeak([columnLabel("worked_days"), columnLabel("sale_out")])).toEqual([]);
  });
});

describe("Phase 1 tool format — o‘zbek ustunlar", () => {
  it("Filial bo'yicha statistika → o‘zbek sarlavha", () => {
    const tool = getTool("branch.stats");
    const table = tool!.format!(
      {
        rows: [
          {
            branch_key: "andijon",
            name: "Andijon",
            sum: 1000,
            fact: 800,
            visited: 3,
            akb: 2,
            quantity: 10
          }
        ]
      },
      { date: "2026-12-18" }
    );
    expect(table.title).toBe("Filial statistikasi");
    expect(table.columns).toEqual(expect.arrayContaining(["Nomi", "Summa"]));
    expect(headerLeak(table.columns)).toEqual([]);
    expect(table.columns.join(" ")).not.toMatch(/branch_key|\bSum\b|\bFact\b|\bVisited\b|\bAkb\b/);
    expect(table.rows[0]?.[0]).toBe("Andijon");
  });

  it("Tabel shu oy → o‘zbek sarlavha, worked_days ko‘rinmaydi", () => {
    const tool = getTool("tabel.list");
    const table = tool!.format!(
      {
        data: {
          month: "2026-12",
          rows: [
            {
              fio: "Ali Valiyev",
              role: "agent",
              branch: "Andijon",
              worked_days: 12,
              absent_days: 1,
              slot_left_at: null,
              login: "ali",
              code: "PMAND001"
            }
          ]
        }
      },
      { month: "2026-12" }
    );
    expect(table.title).toBe("Oylik tabel");
    expect(table.columns).toEqual(expect.arrayContaining(["F.I.SH", "Ishlangan kun"]));
    expect(headerLeak(table.columns)).toEqual([]);
    expect(table.columns.join("|")).not.toMatch(/Worked days|Absent days|Branch|Slot left at|login|code/i);
  });

  it("Ombor aylanishi → o‘zbek sarlavha, sale_out ko‘rinmaydi", () => {
    const tool = getTool("inventory.turnover");
    const table = tool!.format!(
      {
        data: [
          {
            product_id: 1,
            sku: "SKU-1",
            product_name: "Olma",
            category_name: "Meva",
            beginning_stock: "10.000",
            incoming_receipt: "2.000",
            sale_out: "3.000",
            ending_stock: "9.000",
            correction_plus: "0.000"
          }
        ]
      },
      { date_from: "2026-12-01", date_to: "2026-12-18" }
    );
    expect(table.title).toBe("Ombor aylanishi");
    expect(table.columns).toEqual(expect.arrayContaining(["Mahsulot", "Boshlang‘ich qoldiq", "Sotuv chiqimi"]));
    expect(headerLeak(table.columns)).toEqual([]);
    expect(table.rows[0]?.some((cell) => cell === "Olma")).toBe(true);
  });
});

describe("boshqa oqish formatlari", () => {
  it("savdo trendi: Orders emas, sana inglizcha hafta kuni emas", () => {
    const tool = getTool("sales.trend");
    const table = tool!.format!(
      [{ date: "Tue Dec 01 2026 05:00:00 GMT+0500 (Uzbekistan Standard Time)", orders: 3, revenue: "727500" }],
      {}
    );
    expect(table.columns).toEqual(expect.arrayContaining(["Sana", "Buyurtma"]));
    expect(headerLeak(table.columns)).toEqual([]);
    expect(table.rows[0]?.[0]).toMatch(/^\d{2}\.\d{2}\.\d{4}$/);
    expect(table.rows[0]?.[0]).not.toMatch(/Tue|Dec|GMT/);
  });

  it("KPI: xom inglizcha ustun yo‘q", () => {
    const tool = getTool("kpi.plan");
    const table = tool!.format!(
      {
        data: [
          {
            user_id: 1,
            user_name: "Ali",
            role: "agent",
            clients_count: 4,
            total_orders: "2",
            avg_order_sum: "1000",
            plan_sum: "5000"
          }
        ]
      },
      {}
    );
    expect(table.title).toMatch(/KPI|reja/i);
    expect(table.title).not.toMatch(/plan-rasto/i);
    expect(headerLeak(table.columns)).toEqual([]);
    expect(table.columns.join(" ")).not.toMatch(/Plan sum|User name|Clients count/);
  });
});

describe("answer chrome", () => {
  it("salom imkoniyatlari: bo‘lim o‘zbekcha, domain kaliti yo‘q", () => {
    const answer = answerForEmptyPlan({
      intent: "help.capabilities",
      missing: [],
      capabilities: [
        {
          id: "sales.summary",
          kind: "read",
          domain: "sales",
          title: "Savdo yakuni",
          description: "test",
          allowed: true
        }
      ],
      durationMs: 1
    });
    expect(answer.groups[0]?.rows[0]?.[0]).toBe("Savdo");
    expect(answer.groups[0]?.rows[0]?.[0]).not.toBe("sales");
  });

  it("genericTable noma’lum kalitni xom chiqarmaydi", () => {
    const table = genericTable(
      { data: [{ mystery_metric_xyz: 1, name: "Test" }] },
      { title: "Sinov", preferred: ["name", "mystery_metric_xyz"] }
    );
    expect(table.columns).not.toContain("mystery_metric_xyz");
    expect(table.columns).not.toContain("Mystery metric xyz");
  });
});

describe("ruscha savol — ruscha ustun", () => {
  it("locale ru bo‘lsa ustun ruscha", () => {
    withAnswerLocale("ru", () => {
      expect(columnLabel("worked_days")).toBe("Отработано дней");
      const table = genericTable(
        { data: [{ fio: "Ali", worked_days: 2 }] },
        { title: "Табель", preferred: ["fio", "worked_days"] }
      );
      expect(table.columns).toContain("Отработано дней");
    });
  });
});

describe("answerFromRun denied", () => {
  it("rad sababi o‘zbekcha, Помощник yo‘q", () => {
    const out = answerFromRun({
      actor: {
        userId: 1,
        tenantId: 1,
        tenantSlug: "aksit",
        role: "agent",
        authorization: "Bearer x"
      },
      toolId: "sales.summary",
      run: {
        tool: "sales.summary",
        status: "denied",
        statusCode: 403,
        message: "Yordamchi o‘chirilgan",
        durationMs: 1
      },
      intent: "sales.summary",
      slots: {}
    });
    expect(out.title).toBe("Ruxsat yo‘q");
    expect((out.lines ?? []).join(" ")).not.toMatch(/Помощник/);
  });
});
