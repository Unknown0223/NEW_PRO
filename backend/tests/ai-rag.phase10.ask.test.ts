/** Phase 10 — ask oqimida FAQ RAG; ma’lumot tool yo‘li o‘zgarmaydi. */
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
    loadPermissionState: vi.fn(async () => ({ unrestricted: true, keys: new Set<string>() }))
  };
});

vi.mock("../src/modules/ai/ai.rag.pgvector", () => ({
  retrieveFaqPgvector: vi.fn(async () => null)
}));

import { handleAiAsk } from "../src/modules/ai/ai.ask";
import { runTool } from "../src/modules/ai/ai.exec";
import type { AiActor } from "../src/modules/ai/ai.types";

const savedRag = process.env.AI_RAG_ENABLED;

function actor(): AiActor {
  return {
    userId: 42,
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

async function ask(question: string) {
  const { reply, sent } = mockReply();
  await handleAiAsk({
    app: {} as FastifyInstance,
    request: {} as never,
    reply,
    actor: actor(),
    question,
    bad: (status, code, message) => ({ status, code, message })
  });
  return sent[0] as {
    title?: string;
    intent?: string;
    summary?: string[];
    lines?: string[];
    meta?: { tools?: string[]; rag_source?: string };
  };
}

describe("handleAiAsk — Phase 10 RAG", () => {
  beforeEach(() => {
    vi.mocked(runTool).mockClear();
    delete process.env.AI_RAG_ENABLED;
  });

  afterEach(() => {
    if (savedRag === undefined) delete process.env.AI_RAG_ENABLED;
    else process.env.AI_RAG_ENABLED = savedRag;
  });

  it("qanday tasdiqlash — FAQ, tool yo‘q", async () => {
    const answer = await ask("Previewdan keyin tasdiqlash qanday ishlaydi?");
    expect(answer.meta?.tools).toEqual(["rag.faq"]);
    expect((answer.summary ?? answer.lines ?? []).join(" ")).toMatch(/tasdiq/i);
    expect(vi.mocked(runTool)).not.toHaveBeenCalled();
  });

  it("shu oy savdo — RAG emas, tool ishlaydi", async () => {
    const answer = await ask("shu oy savdo");
    expect(answer.intent).toBe("sales.summary");
    expect(answer.meta?.tools).not.toEqual(["rag.faq"]);
    expect(vi.mocked(runTool)).toHaveBeenCalled();
  });

  it("salom — yordam, RAG emas", async () => {
    const answer = await ask("salom");
    expect(answer.meta?.tools).toEqual(["help.capabilities"]);
    expect(vi.mocked(runTool)).not.toHaveBeenCalled();
  });

  it("AI_RAG_ENABLED=0 — FAQ yo‘q, eski noma’lum javob", async () => {
    process.env.AI_RAG_ENABLED = "0";
    const answer = await ask("Previewdan keyin tasdiqlash qanday ishlaydi?");
    expect(answer.meta?.tools).not.toEqual(["rag.faq"]);
    expect((answer.summary ?? answer.lines ?? []).join(" ")).toMatch(/tushunmadim/i);
  });

  it("ob-havo — FAQ uydirmaydi", async () => {
    const answer = await ask("Toshkentda ob-havo qanday?");
    expect(answer.meta?.tools).not.toEqual(["rag.faq"]);
    expect(vi.mocked(runTool)).not.toHaveBeenCalled();
  });
});
