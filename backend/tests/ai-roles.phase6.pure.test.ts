/** Phase 6 — rol / ruxsat: guard, capabilities, yordam misollari. */
import { describe, expect, it } from "vitest";
import { answerForEmptyPlan } from "../src/modules/ai/ai.answer";
import { gateTool, gateWrite } from "../src/modules/ai/ai.guard";
import { getTool, listCapabilities, listExamples } from "../src/modules/ai/ai.registry";
import type { AiActor } from "../src/modules/ai/ai.types";

const CHAT = "assistant.chat.view";
const REPORTS = "assistant.reports.view";

function actor(role: string, userId = 42): AiActor {
  return {
    userId,
    tenantId: 1,
    tenantSlug: "aksit",
    role,
    login: "u",
    authorization: "Bearer test"
  };
}

function keys(...list: string[]) {
  return { unrestricted: false, keys: new Set(list) };
}

const admin = { unrestricted: true, keys: new Set<string>() };
const chatOnly = keys(CHAT);
const operatorStock = keys(CHAT, REPORTS, "warehouse.ostatki.view", "orders.zakaz.view");

describe("gateTool — rad javobi mavzuni aytadi", () => {
  it("ombor ruxsati yo‘q → «Ombor qoldig‘i», kod emas", () => {
    const tool = getTool("stock.balances");
    expect(tool).toBeDefined();
    const r = gateTool(tool!, chatOnly);
    expect(r.allowed).toBe(false);
    expect(r.reason ?? "").toMatch(/Ombor qoldig/i);
    expect(r.reason ?? "").toMatch(/ruxsat/i);
    expect(r.reason ?? "").not.toMatch(/warehouse\.ostatki/);
  });

  it("faqat chat → savdo hisoboti yopiq, mavzu nomi bor", () => {
    const tool = getTool("sales.summary");
    const r = gateTool(tool!, chatOnly);
    expect(r.allowed).toBe(false);
    expect(r.reason ?? "").toMatch(/Savdo/i);
    expect(r.reason ?? "").not.toMatch(/assistant\.reports/);
  });
});

describe("rol matritsasi — listCapabilities", () => {
  it("admin → ombor va narx yozish ochiq", () => {
    const caps = listCapabilities(admin);
    expect(caps.find((c) => c.id === "stock.balances")?.allowed).toBe(true);
    expect(caps.find((c) => c.id === "write.set_price")?.allowed).toBe(true);
    expect(caps.find((c) => c.id === "payroll.list")?.allowed).toBe(true);
  });

  it("cheklangan operator → ombor ochiq, ish haqi va narx yopiq", () => {
    const caps = listCapabilities(operatorStock);
    expect(caps.find((c) => c.id === "stock.balances")?.allowed).toBe(true);
    expect(caps.find((c) => c.id === "orders.list")?.allowed).toBe(true);
    expect(caps.find((c) => c.id === "payroll.list")?.allowed).toBe(false);
    expect(caps.find((c) => c.id === "write.set_price")?.allowed).toBe(false);
    expect(caps.find((c) => c.id === "finance.cash_desks")?.allowed).toBe(false);
  });

  it("faqat assistant.chat.view → moliya va ombor yopiq", () => {
    const caps = listCapabilities(chatOnly);
    expect(caps.find((c) => c.id === "stock.balances")?.allowed).toBe(false);
    expect(caps.find((c) => c.id === "finance.receivables")?.allowed).toBe(false);
    expect(caps.find((c) => c.id === "sales.summary")?.allowed).toBe(false);
    expect(caps.every((c) => c.allowed === false || c.id.startsWith("help"))).toBe(true);
  });
});

describe("gateWrite — operator narx o‘zgartira olmaydi", () => {
  it("settings.tsena.update yo‘q → write.set_price rad, mavzu nomi", () => {
    const tool = getTool("write.set_price");
    expect(tool).toBeDefined();
    const r = gateWrite(tool!, actor("operator"), operatorStock);
    expect(r.allowed).toBe(false);
    expect(r.reason ?? "").toMatch(/Narx/i);
    expect(r.reason ?? "").not.toMatch(/settings\.tsena/);
  });
});

describe("listExamples — taqiqlangan amal reklama qilinmaydi", () => {
  it("faqat chat → ombor va narx misoli yo‘q", () => {
    const examples = listExamples(chatOnly);
    const blob = examples.map((e) => e.question).join(" | ");
    expect(blob).not.toMatch(/ombor/i);
    expect(blob).not.toMatch(/narxini/i);
    expect(blob).not.toMatch(/qarzdor/i);
  });

  it("operator ombor bilan → ombor misoli bor, narx yo‘q", () => {
    const examples = listExamples(operatorStock);
    const blob = examples.map((e) => e.question).join(" | ");
    expect(blob).toMatch(/ombor/i);
    expect(blob).not.toMatch(/narxini/i);
  });

  it("admin → narx misoli bor", () => {
    const blob = listExamples(admin)
      .map((e) => e.question)
      .join(" | ");
    expect(blob).toMatch(/narxini/i);
  });
});

describe("help javobi — faqat ruxsat etilgan imkoniyat", () => {
  it("faqat chat → yordam jadvalida ombor qatori yo‘q", () => {
    const answer = answerForEmptyPlan({
      intent: "help.capabilities",
      missing: [],
      capabilities: listCapabilities(chatOnly),
      durationMs: 1,
      question: "nima qila olasan?"
    });
    const rows = (answer.groups[0]?.rows ?? []).flat().join(" ");
    expect(rows).not.toMatch(/Ombor qoldig/i);
    expect(answer.summary.join(" ")).not.toMatch(/ombor/i);
    expect(answer.summary.join(" ")).not.toMatch(/narxini/i);
  });
});
