import { describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { runAgentLoop, type AgentChatFn, type AgentRunToolFn } from "../src/modules/ai/ai.agent";
import type { PermissionState } from "../src/modules/ai/ai.guard";
import type { AiProviderRuntime } from "../src/modules/ai/ai.providers.types";
import type { AiActor } from "../src/modules/ai/ai.types";

const fakeApp = {} as FastifyInstance;

const adminActor: AiActor = {
  userId: 1,
  tenantId: 1,
  tenantSlug: "aksit",
  role: "admin",
  authorization: "Bearer test"
};

const adminPerm: PermissionState = { unrestricted: true, keys: new Set() };

const providerA: AiProviderRuntime = {
  id: "p1",
  name: "TestProvider",
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-4o-mini",
  apiKey: "sk-test",
  priority: 1
};

describe("ai.agent loop", () => {
  it("read tool chaqiradi va yakuniy matn qaytaradi", async () => {
    const chatFn = vi
      .fn<AgentChatFn>()
      .mockResolvedValueOnce({
        ok: true,
        content: null,
        toolCalls: [{ id: "c1", name: "sales__summary", arguments: '{"from":"2026-12-01","to":"2026-12-22"}' }]
      })
      .mockResolvedValueOnce({
        ok: true,
        content: "Dekabr savdosi 12 000 000 so‘m.",
        toolCalls: []
      });

    const runToolFn = vi.fn<AgentRunToolFn>().mockResolvedValue({
      tool: "sales.summary",
      status: "ok",
      statusCode: 200,
      payload: { total: 12000000 },
      durationMs: 12
    });

    const res = await runAgentLoop({
      app: fakeApp,
      actor: adminActor,
      permState: adminPerm,
      question: "Shu oy savdo qancha?",
      today: "2026-12-22",
      locale: "uz",
      providers: [providerA],
      chatFn,
      runToolFn,
      skipHealthUpdate: true
    });

    expect(res?.kind).toBe("text");
    if (res?.kind === "text") {
      expect(res.text).toContain("12 000 000");
      expect(res.steps).toBe(2);
      expect(res.readRuns).toHaveLength(1);
      expect(res.readRuns[0]?.tool).toBe("sales.summary");
    }
    expect(runToolFn).toHaveBeenCalledTimes(1);
  });

  it("write tool da sikl to‘xtaydi va runTool chaqirilmaydi (preview uchun)", async () => {
    const chatFn = vi.fn<AgentChatFn>().mockResolvedValueOnce({
      ok: true,
      content: null,
      toolCalls: [
        {
          id: "c1",
          name: "write__set_price",
          arguments: '{"product_id":5,"price_type":"retail","price":150000}'
        }
      ]
    });
    const runToolFn = vi.fn<AgentRunToolFn>();

    const res = await runAgentLoop({
      app: fakeApp,
      actor: adminActor,
      permState: adminPerm,
      question: "5-tovar narxini 150000 qil",
      today: "2026-12-22",
      locale: "uz",
      providers: [providerA],
      chatFn,
      runToolFn,
      skipHealthUpdate: true
    });

    expect(res?.kind).toBe("write");
    if (res?.kind === "write") {
      expect(res.tool.id).toBe("write.set_price");
      expect(res.params).toEqual({ product_id: 5, price_type: "retail", price: 150000 });
    }
    expect(runToolFn).not.toHaveBeenCalled();
  });

  it("ruxsatsiz tool chaqirilsa bajarilmaydi va denied ga yoziladi", async () => {
    const chatFn = vi
      .fn<AgentChatFn>()
      .mockResolvedValueOnce({
        ok: true,
        content: null,
        toolCalls: [{ id: "c1", name: "write__set_price", arguments: '{"product_id":1,"price":100}' }]
      })
      .mockResolvedValueOnce({
        ok: true,
        content: "Sizda bu amalga ruxsat yo‘q.",
        toolCalls: []
      });
    const runToolFn = vi.fn<AgentRunToolFn>();

    const limitedActor: AiActor = { ...adminActor, userId: 9, role: "agent" };
    const limitedPerm: PermissionState = {
      unrestricted: false,
      keys: new Set(["assistant.chat.view", "orders.zakaz.view"])
    };

    const res = await runAgentLoop({
      app: fakeApp,
      actor: limitedActor,
      permState: limitedPerm,
      question: "Narxni o‘zgartir",
      today: "2026-12-22",
      locale: "uz",
      providers: [providerA],
      chatFn,
      runToolFn,
      skipHealthUpdate: true
    });

    expect(runToolFn).not.toHaveBeenCalled();
    expect(res?.kind).toBe("text");
    expect(res?.denied).toHaveLength(1);
    expect(res?.denied[0]?.tool).toBe("write.set_price");
  });

  it("noto‘g‘ri JSON argumentda modelga xato qaytadi va keyingi qadamda tuzatadi", async () => {
    const chatFn = vi
      .fn<AgentChatFn>()
      .mockResolvedValueOnce({
        ok: true,
        content: null,
        toolCalls: [{ id: "c1", name: "sales__summary", arguments: "{broken" }]
      })
      .mockResolvedValueOnce({
        ok: true,
        content: "Qaysi davr kerak?",
        toolCalls: []
      });
    const runToolFn = vi.fn<AgentRunToolFn>();

    const res = await runAgentLoop({
      app: fakeApp,
      actor: adminActor,
      permState: adminPerm,
      question: "Savdo",
      today: "2026-12-22",
      locale: "uz",
      providers: [providerA],
      chatFn,
      runToolFn,
      skipHealthUpdate: true
    });

    expect(runToolFn).not.toHaveBeenCalled();
    expect(res?.kind).toBe("text");
    expect(chatFn).toHaveBeenCalledTimes(2);
  });

  it("provayder xato bersa null qaytaradi (rules fallback)", async () => {
    const chatFn = vi.fn<AgentChatFn>().mockResolvedValue({
      ok: false,
      error: "HTTP 400: tools not supported",
      retryable: true
    });

    const res = await runAgentLoop({
      app: fakeApp,
      actor: adminActor,
      permState: adminPerm,
      question: "Savdo",
      today: "2026-12-22",
      locale: "uz",
      providers: [providerA],
      chatFn,
      skipHealthUpdate: true
    });

    expect(res).toBeNull();
  });
});
