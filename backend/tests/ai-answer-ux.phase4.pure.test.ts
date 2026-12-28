/** Phase 4 — javob UX: sarlavha, bo‘sh holat, dummy filial, locale, aniqlashtirish. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance, FastifyReply } from "fastify";

vi.mock("../src/modules/ai/ai.llm", () => ({
  proposePlanFromLlm: vi.fn(async () => null)
}));

vi.mock("../src/modules/ai/ai.audit", () => ({
  auditAi: vi.fn(async () => undefined)
}));

vi.mock("../src/modules/ai/ai.exec", () => ({
  runTool: vi.fn(async (_app, _actor, tool) => {
    if (tool.id === "sales.summary") {
      return {
        tool: tool.id,
        status: "ok",
        statusCode: 200,
        payload: {
          data: [{ order_count: 0, total_sum: "0", payment_sum: "0", return_amount: "0", net_revenue: "0" }],
          agents: []
        },
        durationMs: 1
      };
    }
    if (tool.id === "sales.trend") {
      return { tool: tool.id, status: "ok", statusCode: 200, payload: [], durationMs: 1 };
    }
    if (tool.id === "branch.stats") {
      return {
        tool: tool.id,
        status: "ok",
        statusCode: 200,
        payload: {
          rows: [
            { branch_key: "—", name: "—", sum: 0, fact: 0, visited: 0, akb: 0, quantity: 0 },
            { branch_key: "andijon", name: "Andijon", sum: 0, fact: 0, visited: 0, akb: 0, quantity: 0 }
          ]
        },
        durationMs: 1
      };
    }
    if (tool.id === "stock.balances") {
      return { tool: tool.id, status: "ok", statusCode: 200, payload: { data: [] }, durationMs: 1 };
    }
    return {
      tool: tool.id,
      status: "ok",
      statusCode: 200,
      payload: { data: [{ name: "A", total_sum: 1 }] },
      durationMs: 1
    };
  })
}));

import { handleAiAsk } from "../src/modules/ai/ai.ask";
import { answerFromRun } from "../src/modules/ai/ai.answer";
import { genericTable } from "../src/modules/ai/ai.format";
import { withAnswerLocale } from "../src/modules/ai/ai.locale";
import { getTool } from "../src/modules/ai/ai.registry";
import { runTool } from "../src/modules/ai/ai.exec";
import type { AiActor } from "../src/modules/ai/ai.types";

function actor(): AiActor {
  return {
    userId: 1,
    tenantId: 1,
    tenantSlug: "aksit",
    role: "admin",
    login: "admin",
    authorization: "Bearer test"
  };
}

function mockReply() {
  const sent: unknown[] = [];
  const reply = {
    send: (body: unknown) => {
      sent.push(body);
      return body;
    }
  } as unknown as FastifyReply;
  return { reply, sent };
}

async function ask(question: string, locale?: string) {
  const { reply, sent } = mockReply();
  await handleAiAsk({
    app: {} as FastifyInstance,
    request: {} as never,
    reply,
    actor: actor(),
    question,
    locale,
    bad: (status, code, message) => ({ status, code, message })
  });
  return sent[0] as {
    title: string;
    intent: string;
    summary: string[];
    lines: string[];
    groups: Array<{ title: string; summary: string; columns: string[]; rows: string[][] }>;
  };
}

describe("filial dummy qator", () => {
  it("name/key [—] nol qator yashirinadi, Andijon noli qoladi", () => {
    const tool = getTool("branch.stats");
    const table = tool!.format!(
      {
        rows: [
          { branch_key: "—", name: "—", sum: 0, fact: 0, visited: 0, akb: 0, quantity: 0 },
          { branch_key: "andijon", name: "Andijon", sum: 0, fact: 0, visited: 0, akb: 0, quantity: 0 },
          { branch_key: "namangan", name: "Namangan", sum: 1000, fact: 800, visited: 2, akb: 1, quantity: 4 }
        ]
      },
      { date: "2026-12-18" }
    );
    const names = table.rows.map((row) => row[0]);
    expect(names).toContain("Andijon");
    expect(names).toContain("Namangan");
    expect(names).not.toContain("—");
  });
});

describe("jadval — bo‘sh ustun", () => {
  it("hamma qatori chiziqcha bo‘lgan ustun yashirinadi", () => {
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
              slot_left_at: null
            }
          ]
        }
      },
      { month: "2026-12" }
    );
    expect(table.columns).toContain("F.I.SH");
    expect(table.columns).not.toContain("Chiqish sanasi");
  });
});

describe("bo‘sh natija", () => {
  it("nima so‘ralganini aytadi, faqat umumiy «Yozuv topilmadi» emas", () => {
    const table = genericTable({ data: [] }, { title: "Ombor qoldig‘i" });
    expect(table.summary).toMatch(/Ombor qoldig/i);
    expect(table.summary).toMatch(/topilmadi/i);
  });

  it("Ombor savoli bo‘sh bo‘lsa o‘zbekcha aniq xabar", async () => {
    const answer = await ask("Ombor");
    const text = [answer.title, ...(answer.summary ?? []), answer.groups[0]?.summary ?? ""].join(" ");
    expect(text).toMatch(/Ombor/i);
    expect(text).toMatch(/topilmadi/i);
  });
});

describe("Bugungi savdo sarlavhasi va bloklar", () => {
  beforeEach(() => {
    vi.mocked(runTool).mockClear();
  });

  it("sarlavha Bugungi savdo, oxirgi blok Savdo dinamikasi emas", async () => {
    const answer = await ask("Bugungi savdo");
    expect(answer.intent).toBe("sales.summary");
    expect(answer.title).toMatch(/Bugungi savdo/i);
    expect(answer.title).not.toMatch(/dinamika/i);
    expect(answer.groups[0]?.title).toMatch(/Bugungi savdo|Savdo yakuni/i);
    expect(answer.summary.join(" ")).not.toBe("Yozuv topilmadi");
  });

  it("bir kunlik savolda bo‘sh trend bloki chiqmaydi", async () => {
    const answer = await ask("Bugungi savdo");
    expect(answer.groups.some((g) => /dinamika/i.test(g.title))).toBe(false);
  });
});

describe("ruscha savol — javob tili bir xil", () => {
  it("продажи сегодня: sarlavha va guruh ruscha", async () => {
    const answer = await ask("продажи сегодня");
    const blob = [answer.title, ...answer.groups.map((g) => g.title), ...answer.summary].join(" ");
    expect(blob).toMatch(/Продаж|сегодня/i);
    expect(blob).not.toMatch(/Savdo yakuni|Savdo dinamikasi|Bugungi/);
  });
});

describe("zaif slot — bitta savol", () => {
  it("Buyurtma tafsilotlari raqamsiz → aniqlashtirish, xato jadval emas", async () => {
    vi.mocked(runTool).mockClear();
    const answer = await ask("Buyurtma tafsilotlari");
    expect(answer.title).toMatch(/Aniqlashtirish/i);
    const text = [...(answer.summary ?? []), ...(answer.lines ?? [])].join(" ");
    expect(text).toMatch(/buyurtma raqami/i);
    expect(vi.mocked(runTool)).not.toHaveBeenCalled();
  });

  it("noma’lum savol salom emas, aniqlashtirish so‘raydi", async () => {
    const answer = await ask("asdf qwerty xyz");
    expect(answer.title).toMatch(/Aniqlashtirish/i);
    expect(answer.title).not.toMatch(/Salom/i);
    const text = [...(answer.summary ?? []), ...(answer.lines ?? [])].join(" ");
    expect(text).toMatch(/asdf qwerty xyz|aniqroq|mavzu/i);
  });

  it("salom hali ham yordam", async () => {
    const answer = await ask("salom");
    expect(answer.title).toMatch(/Salom/i);
  });
});

describe("write preview — nom, id emas", () => {
  it("narx preview mahsulot nomi va o‘zbekcha narx turi", () => {
    const tool = getTool("write.set_price");
    const preview = tool!.preview!({
      product_id: 10,
      _product_name: "Olma",
      price_type: "retail",
      price: 150000
    });
    const blob = preview.rows.map((row) => row.join(" ")).join(" | ");
    expect(blob).toMatch(/Olma/);
    expect(blob).not.toMatch(/#10/);
    expect(blob).toMatch(/Chakana/i);
    expect(blob).not.toMatch(/\bretail\b/);
  });
});

describe("ruxsat xabari o‘zbekcha", () => {
  it("denied API kodi o‘rniga o‘zbekcha matn", () => {
    const out = answerFromRun({
      actor: actor(),
      toolId: "sales.summary",
      run: {
        tool: "sales.summary",
        status: "denied",
        statusCode: 403,
        message: "ForbiddenPermission",
        durationMs: 1
      },
      intent: "sales.summary",
      slots: {}
    });
    expect(out.title).toBe("Ruxsat yo‘q");
    expect((out.lines ?? []).join(" ")).toMatch(/ruxsat/i);
    expect((out.lines ?? []).join(" ")).not.toMatch(/ForbiddenPermission/);
  });

  it("ruscha locale da rad ruscha", () => {
    withAnswerLocale("ru", () => {
      const out = answerFromRun({
        actor: actor(),
        toolId: "sales.summary",
        run: {
          tool: "sales.summary",
          status: "denied",
          statusCode: 403,
          message: "ForbiddenPermission",
          durationMs: 1
        },
        intent: "sales.summary",
        slots: {}
      });
      expect(out.title).toBe("Нет доступа");
    });
  });
});
