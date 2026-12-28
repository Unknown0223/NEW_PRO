/** Phase 1 — ask/confirm: silent skip yo'q, export params, gate before claim. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance, FastifyReply } from "fastify";

vi.mock("../src/modules/ai/ai.llm", () => ({
  proposePlanFromLlm: vi.fn(async () => null)
}));

vi.mock("../src/modules/ai/ai.audit", () => ({
  auditAi: vi.fn(async () => undefined)
}));

vi.mock("../src/modules/ai/ai.exec", () => ({
  runTool: vi.fn(async (_app, _actor, tool, params) => ({
    tool: tool.id,
    status: "ok",
    statusCode: 200,
    payload: { rows: [{ name: "A", total_sum: 1 }], params },
    durationMs: 1
  }))
}));

import { handleAiAsk } from "../src/modules/ai/ai.ask";
import { handleConfirm } from "../src/modules/ai/ai.confirm";
import { runTool } from "../src/modules/ai/ai.exec";
import { getTool } from "../src/modules/ai/ai.registry";
import { newJti, signToken, verifyToken } from "../src/modules/ai/ai.token";
import type { AiActor } from "../src/modules/ai/ai.types";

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

describe("handleAiAsk — yo'q tool jimgina tashlanmaydi", () => {
  beforeEach(() => {
    vi.mocked(runTool).mockClear();
  });

  it("noma'lum tool → denied/error qatori, continue emas", async () => {
    const spy = vi.spyOn(await import("../src/modules/ai/ai.registry"), "getTool").mockImplementation((id: string) => {
      if (id === "dashboard.stats") return undefined;
      return getTool(id);
    });
    const { reply, sent } = mockReply();
    await handleAiAsk({
      app: {} as FastifyInstance,
      request: {} as never,
      reply,
      actor: actor("admin"),
      question: "bugungi holat kpi",
      bad: (status, code, message) => ({ status, code, message })
    });
    spy.mockRestore();
    const answer = sent[0] as { lines?: string[]; denied?: Array<{ tool: string; reason: string }>; summary?: string[] };
    const text = [...(answer.lines ?? []), ...(answer.summary ?? []), ...(answer.denied ?? []).map((d) => `${d.tool} ${d.reason}`)].join(" ");
    expect(text).toMatch(/Tool topilmadi/i);
    expect(answer.denied?.some((d) => d.tool === "dashboard.stats")).toBe(true);
    expect(vi.mocked(runTool)).not.toHaveBeenCalled();
  });
});

describe("handleAiAsk — export token haqiqiy params", () => {
  it("calls[].params bo'sh {} emas", async () => {
    const { reply, sent } = mockReply();
    await handleAiAsk({
      app: {} as FastifyInstance,
      request: {} as never,
      reply,
      actor: actor("admin"),
      question: "bugun savdo qancha bo'ldi",
      exportFormat: "xlsx",
      bad: (status, code, message) => ({ status, code, message })
    });
    const answer = sent[0] as { export?: { url: string } };
    expect(answer.export?.url).toBeDefined();
    const token = decodeURIComponent(answer.export!.url.split("/").pop() ?? "");
    const verified = verifyToken(token);
    expect(verified.ok).toBe(true);
    if (!verified.ok) return;
    const calls = verified.payload.calls ?? [];
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.some((c) => c.params && Object.keys(c.params).length > 0)).toBe(true);
    const sales = calls.find((c) => c.tool === "sales.summary");
    expect(sales?.params.from).toBeDefined();
    expect(sales?.params.to).toBeDefined();
  });
});

describe("handleConfirm — gateWrite claimOnce dan oldin", () => {
  it("rad etilgan confirm tokenni yoqmaydi", async () => {
    const payload = {
      kind: "confirm" as const,
      jti: newJti(),
      sub: 42,
      tid: 1,
      tool: "write.set_price",
      params: { product_id: 1, price_type: "retail", price: 150000 },
      iat: Date.now(),
      exp: Date.now() + 300_000
    };
    const token = signToken(payload);
    const denied = await handleConfirm({} as FastifyInstance, actor("agent", 42), { token });
    const deniedText = JSON.stringify(denied.answer);
    expect(deniedText).toMatch(/Ruxsat|o['‘]qish|kirita olmaydi/i);

    const second = await handleConfirm({} as FastifyInstance, actor("admin", 42), { token });
    const secondText = JSON.stringify(second.answer);
    expect(secondText).not.toMatch(/allaqachon ishlatilgan/i);
  });
});
