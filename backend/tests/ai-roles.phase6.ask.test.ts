/** Phase 6 — ask/confirm: rad etilgan o‘qish inject qilinmaydi; token yoqilmaydi. */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance, FastifyReply } from "fastify";

vi.mock("../src/modules/ai/ai.ask.cache", () => ({
  answerCacheKey: vi.fn(() => ""),
  lookupCachedAnswer: vi.fn(async () => null),
  storeCachedAnswer: vi.fn(async () => undefined)
}));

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
    payload: { rows: [{ name: "Ombor A", available: 3 }], params },
    durationMs: 1
  }))
}));

vi.mock("../src/modules/ai/ai.guard", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/modules/ai/ai.guard")>();
  return {
    ...actual,
    loadPermissionState: vi.fn(actual.loadPermissionState)
  };
});

import { handleAiAsk } from "../src/modules/ai/ai.ask";
import { handleConfirm } from "../src/modules/ai/ai.confirm";
import { runTool } from "../src/modules/ai/ai.exec";
import { loadPermissionState } from "../src/modules/ai/ai.guard";
import { newJti, signToken } from "../src/modules/ai/ai.token";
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

describe("handleAiAsk — o‘qish gate", () => {
  beforeEach(() => {
    vi.mocked(runTool).mockClear();
    vi.mocked(loadPermissionState).mockReset();
  });

  it("faqat chat: ombor so‘rovi inject qilinmaydi, o‘zbekcha rad", async () => {
    vi.mocked(loadPermissionState).mockResolvedValue({
      unrestricted: false,
      keys: new Set(["assistant.chat.view"])
    });
    const { reply, sent } = mockReply();
    await handleAiAsk({
      app: {} as FastifyInstance,
      request: {} as never,
      reply,
      actor: actor("operator"),
      question: "Ombordagi qoldiq",
      bad: (status, code, message) => ({ status, code, message })
    });
    expect(vi.mocked(runTool)).not.toHaveBeenCalled();
    const answer = sent[0] as {
      title?: string;
      lines?: string[];
      summary?: string[];
      denied?: Array<{ tool: string; reason: string }>;
      groups?: Array<{ rows: string[][] }>;
    };
    const text = answerText(answer);
    expect(text).toMatch(/ruxsat/i);
    expect(text).toMatch(/Ombor/i);
    expect(text).not.toMatch(/warehouse\.ostatki/);
    expect(answer.denied?.some((d) => d.tool === "stock.balances")).toBe(true);
    expect(answer.groups?.some((g) => g.rows.length > 0) ?? false).toBe(false);
  });

  it("admin: ombor so‘rovi bajariladi", async () => {
    vi.mocked(loadPermissionState).mockResolvedValue({ unrestricted: true, keys: new Set() });
    const { reply, sent } = mockReply();
    await handleAiAsk({
      app: {} as FastifyInstance,
      request: {} as never,
      reply,
      actor: actor("admin"),
      question: "Ombordagi qoldiq",
      bad: (status, code, message) => ({ status, code, message })
    });
    expect(vi.mocked(runTool)).toHaveBeenCalled();
    const answer = sent[0] as { title?: string; groups?: unknown[] };
    expect(String(answer.title ?? "")).not.toMatch(/Ruxsat yo‘q/i);
  });

  it("operator ombor ruxsati bilan: qoldiq o‘qiladi", async () => {
    vi.mocked(loadPermissionState).mockResolvedValue({
      unrestricted: false,
      keys: new Set(["assistant.chat.view", "warehouse.ostatki.view"])
    });
    const { reply, sent } = mockReply();
    await handleAiAsk({
      app: {} as FastifyInstance,
      request: {} as never,
      reply,
      actor: actor("operator"),
      question: "Ombordagi qoldiq",
      bad: (status, code, message) => ({ status, code, message })
    });
    expect(vi.mocked(runTool)).toHaveBeenCalled();
    const called = vi.mocked(runTool).mock.calls[0]?.[2] as { id?: string } | undefined;
    expect(called?.id).toBe("stock.balances");
    const answer = sent[0] as { title?: string };
    expect(String(answer.title ?? "")).not.toMatch(/Ruxsat yo‘q/i);
  });
});

describe("handleConfirm — write.set_price rad, token saqlanadi", () => {
  beforeEach(() => {
    vi.mocked(loadPermissionState).mockReset();
    vi.mocked(runTool).mockClear();
  });

  it("operator narx ruxsatisiz confirm tokenni yoqmaydi", async () => {
    vi.mocked(loadPermissionState).mockResolvedValue({
      unrestricted: false,
      keys: new Set(["assistant.chat.view", "assistant.reports.view"])
    });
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
    const denied = await handleConfirm({} as FastifyInstance, actor("operator", 42), { token });
    const deniedText = JSON.stringify(denied.answer);
    expect(deniedText).toMatch(/Ruxsat|ruxsat/i);
    expect(deniedText).toMatch(/Narx/i);
    expect(vi.mocked(runTool)).not.toHaveBeenCalled();

    vi.mocked(loadPermissionState).mockResolvedValue({ unrestricted: true, keys: new Set() });
    const second = await handleConfirm({} as FastifyInstance, actor("admin", 42), { token });
    const secondText = JSON.stringify(second.answer);
    expect(secondText).not.toMatch(/allaqachon ishlatilgan/i);
  });
});
