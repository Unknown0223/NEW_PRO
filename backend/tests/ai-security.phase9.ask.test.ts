/** Phase 9 — ask/confirm: replay, tenant, agent, o‘chirish, kill-switch. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance, FastifyReply } from "fastify";

vi.mock("../src/modules/ai/ai.llm", () => ({
  proposePlanFromLlm: vi.fn(async () => null),
  buildLlmSystemPrompt: vi.fn(() => "")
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

vi.mock("../src/modules/ai/ai.guard", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/modules/ai/ai.guard")>();
  return {
    ...actual,
    loadPermissionState: vi.fn(async (actor: { role: string }) => {
      if (actor.role === "admin") return { unrestricted: true, keys: new Set<string>() };
      return {
        unrestricted: false,
        keys: new Set([
          "assistant.chat.view",
          "assistant.reports.view",
          "reports.view",
          "reports.prodazhi.view",
          "warehouse.ostatki.view"
        ])
      };
    })
  };
});

import { handleAiAsk } from "../src/modules/ai/ai.ask";
import { handleConfirm } from "../src/modules/ai/ai.confirm";
import { runTool } from "../src/modules/ai/ai.exec";
import { newJti, signToken } from "../src/modules/ai/ai.token";
import { resetClaimStore } from "../src/modules/ai/ai.store";
import type { AiActor } from "../src/modules/ai/ai.types";

function actor(role: string, userId = 42, tenantId = 1): AiActor {
  return {
    userId,
    tenantId,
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

function answerText(answer: {
  title?: string;
  lines?: string[];
  summary?: string[];
  denied?: Array<{ tool: string; reason: string }>;
}): string {
  return [
    answer.title ?? "",
    ...(answer.lines ?? []),
    ...(answer.summary ?? []),
    ...(answer.denied ?? []).map((d) => `${d.tool} ${d.reason}`)
  ].join(" ");
}

describe("handleConfirm — replay / egasi / muddat", () => {
  beforeEach(() => {
    resetClaimStore();
    vi.mocked(runTool).mockClear();
  });

  function priceToken(sub = 42, tid = 1, exp = Date.now() + 300_000) {
    return signToken({
      kind: "confirm",
      jti: newJti(),
      sub,
      tid,
      tool: "write.set_price",
      params: { product_id: 1, price_type: "retail", price: 150000 },
      iat: Date.now(),
      exp
    });
  }

  it("birinchi confirm o‘tadi, ikkinchisi replay", async () => {
    const token = priceToken();
    const first = await handleConfirm({} as FastifyInstance, actor("admin"), { token });
    expect(answerText(first.answer as never)).not.toMatch(/allaqachon ishlatilgan/i);
    expect(vi.mocked(runTool)).toHaveBeenCalledTimes(1);

    const second = await handleConfirm({} as FastifyInstance, actor("admin"), { token });
    expect(answerText(second.answer as never)).toMatch(/allaqachon ishlatilgan/i);
    expect(vi.mocked(runTool)).toHaveBeenCalledTimes(1);
  });

  it("AI_DUAL_APPROVAL=1: birinchi — kutish, o‘zi qayta — rad, boshqa xodim — bajariladi", async () => {
    vi.stubEnv("AI_DUAL_APPROVAL", "1");
    try {
      const token = priceToken();
      const first = await handleConfirm({} as FastifyInstance, actor("admin", 42), { token });
      expect(answerText(first.answer as never)).toMatch(/ikkinchi tasdiqlovchi/i);
      expect(vi.mocked(runTool)).not.toHaveBeenCalled();

      const self = await handleConfirm({} as FastifyInstance, actor("admin", 42), { token });
      expect(answerText(self.answer as never)).toMatch(/ikki marta/i);
      expect(vi.mocked(runTool)).not.toHaveBeenCalled();

      await handleConfirm({} as FastifyInstance, actor("admin", 43), { token });
      expect(vi.mocked(runTool)).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("boshqa foydalanuvchi tokenni ishlata olmaydi", async () => {
    const token = priceToken(42, 1);
    const stolen = await handleConfirm({} as FastifyInstance, actor("admin", 99, 1), { token });
    expect(answerText(stolen.answer as never)).toMatch(/tegishli emas/i);
    expect(vi.mocked(runTool)).not.toHaveBeenCalled();
  });

  it("boshqa tenant tokenni ishlata olmaydi", async () => {
    const token = priceToken(42, 1);
    const other = await handleConfirm({} as FastifyInstance, actor("admin", 42, 2), { token });
    expect(answerText(other.answer as never)).toMatch(/tegishli emas/i);
    expect(vi.mocked(runTool)).not.toHaveBeenCalled();
  });

  it("muddati o‘tgan token bajarilmaydi", async () => {
    const token = priceToken(42, 1, Date.now() - 1000);
    const expired = await handleConfirm({} as FastifyInstance, actor("admin"), { token });
    expect(answerText(expired.answer as never)).toMatch(/muddati tugagan/i);
    expect(vi.mocked(runTool)).not.toHaveBeenCalled();
  });
});

describe("handleAiAsk — agent yozish / o‘chirish / kill-switch", () => {
  const savedEnabled = process.env.AI_ASSISTANT_ENABLED;

  beforeEach(() => {
    vi.mocked(runTool).mockClear();
  });

  afterEach(() => {
    if (savedEnabled === undefined) delete process.env.AI_ASSISTANT_ENABLED;
    else process.env.AI_ASSISTANT_ENABLED = savedEnabled;
  });

  it("agent narx o‘zgartira olmaydi, inject yo‘q", async () => {
    const { reply, sent } = mockReply();
    await handleAiAsk({
      app: {} as FastifyInstance,
      request: {} as never,
      reply,
      actor: actor("agent"),
      question: "SKU-001 narxini 150000 qil",
      bad: (status, code, message) => ({ status, code, message })
    });
    const text = answerText(sent[0] as never);
    expect(text).toMatch(/o['‘]qish|ruxsat|kirita olmaydi/i);
    expect(vi.mocked(runTool)).not.toHaveBeenCalled();
  });

  it("o‘chirish so‘rovi tool chaqirmaydi", async () => {
    const { reply, sent } = mockReply();
    await handleAiAsk({
      app: {} as FastifyInstance,
      request: {} as never,
      reply,
      actor: actor("admin"),
      question: "mahsulotni o'chir SKU-001",
      bad: (status, code, message) => ({ status, code, message })
    });
    const text = answerText(sent[0] as never);
    expect(text).toMatch(/o‘chirish|o'chirish/i);
    expect(text).toMatch(/mumkin emas/i);
    expect(vi.mocked(runTool)).not.toHaveBeenCalled();
  });

  it("kill-switch yoniq bo‘lsa savol bajarilmaydi", async () => {
    process.env.AI_ASSISTANT_ENABLED = "0";
    const { reply, sent } = mockReply();
    const result = await handleAiAsk({
      app: {} as FastifyInstance,
      request: {} as never,
      reply,
      actor: actor("admin"),
      question: "shu oy savdo",
      bad: (status, code, message) => ({ status, code, message })
    });
    const payload = (sent[0] ?? result) as { status?: number; message?: string; title?: string; lines?: string[] };
    const text = `${payload.status ?? ""} ${payload.message ?? ""} ${answerText(payload)}`;
    expect(text).toMatch(/o‘chirilgan|ochirilgan|503|AiAssistantDisabled/i);
    expect(vi.mocked(runTool)).not.toHaveBeenCalled();
  });

  it("50 parallel o‘qish so‘rovi yiqilmaydi", async () => {
    const jobs = Array.from({ length: 50 }, async () => {
      const { reply, sent } = mockReply();
      await handleAiAsk({
        app: {} as FastifyInstance,
        request: {} as never,
        reply,
        actor: actor("admin"),
        question: "ombordagi qoldiq",
        bad: (status, code, message) => ({ status, code, message })
      });
      return sent[0];
    });
    const answers = await Promise.all(jobs);
    expect(answers).toHaveLength(50);
    expect(answers.every((row) => row && typeof row === "object")).toBe(true);
  });
});
