import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { prisma } from "../../config/database";
import { handleAiAsk } from "../ai/ai.ask";
import { hasAssistantChat } from "../ai/ai.assistant-access.pure";
import { AI_CONFIG } from "../ai/ai.config";
import { loadPermissionState } from "../ai/ai.guard";
import { planFromQuestion } from "../ai/ai.plan";
import type { AiActor, AiAnswer } from "../ai/ai.types";
import type { StaffIdentity } from "./tg-identity";
import { clipAskQuestion, isAiAnswer } from "./tg-ai.pure";

const askHits = new Map<string, number[]>();

function tooManyAsks(key: string): boolean {
  const now = Date.now();
  const arr = (askHits.get(key) ?? []).filter((t) => now - t < 60_000);
  arr.push(now);
  askHits.set(key, arr);
  if (askHits.size > 5_000) askHits.clear();
  return arr.length > AI_CONFIG.askRateMax;
}

let boundApp: FastifyInstance | null = null;

export function bindTgAiApp(app: FastifyInstance): void {
  boundApp = app;
}

function captureIo(): {
  request: FastifyRequest;
  reply: FastifyReply;
  result: () => { status: number; body: unknown };
} {
  let status = 200;
  let body: unknown;
  const request = {
    id: "tg-ai",
    url: "/api/tg-app/ai-ask",
    headers: {},
    log: { warn() {}, error() {}, info() {}, debug() {} }
  } as unknown as FastifyRequest;
  const reply = {
    status(code: number) {
      status = code;
      return reply;
    },
    code(code: number) {
      status = code;
      return reply;
    },
    send(payload: unknown) {
      body = payload;
      return reply;
    },
    header() {
      return reply;
    }
  } as unknown as FastifyReply;
  return { request, reply, result: () => ({ status, body }) };
}

async function tenantSlugOf(tenantId: number): Promise<string | null> {
  const row = await prisma.tenant.findFirst({
    where: { id: tenantId, is_active: true },
    select: { slug: true }
  });
  return row?.slug ?? null;
}

export async function askStaffAssistant(input: {
  staff: StaffIdentity;
  question: string;
  locale: "uz" | "ru";
  conversationId: string;
}): Promise<
  | { ok: true; answer: AiAnswer }
  | { ok: false; reason: "no_app" | "no_chat" | "write" | "rate" | "failed"; message?: string }
> {
  const app = boundApp;
  if (!app) return { ok: false, reason: "no_app" };
  const question = clipAskQuestion(input.question);
  if (!question) return { ok: false, reason: "failed", message: "empty" };
  if (tooManyAsks(`${input.staff.tenantId}:${input.staff.user.id}`)) return { ok: false, reason: "rate" };
  if (planFromQuestion(question).write) return { ok: false, reason: "write" };
  const slug = await tenantSlugOf(input.staff.tenantId);
  if (!slug) return { ok: false, reason: "failed" };

  const token = app.jwt.sign(
    {
      sub: String(input.staff.user.id),
      tenantId: input.staff.tenantId,
      role: input.staff.user.role,
      login: input.staff.user.login,
      tenantSlug: slug
    },
    { expiresIn: "5m" }
  );
  const actor: AiActor = {
    userId: input.staff.user.id,
    tenantId: input.staff.tenantId,
    tenantSlug: slug,
    role: input.staff.user.role,
    login: input.staff.user.login,
    authorization: `Bearer ${token}`
  };
  const permState = await loadPermissionState(actor);
  if (!hasAssistantChat(permState)) return { ok: false, reason: "no_chat" };

  const io = captureIo();
  try {
    await handleAiAsk({
      app,
      request: io.request,
      reply: io.reply,
      actor,
      question,
      locale: input.locale,
      conversationId: input.conversationId,
      bad: (status, code, message) => io.reply.status(status).send({ error: code, message })
    });
  } catch {
    return { ok: false, reason: "failed" };
  }
  const { status, body } = io.result();
  if (isAiAnswer(body)) return { ok: true, answer: body };
  const message =
    body && typeof body === "object" && typeof (body as { message?: unknown }).message === "string"
      ? String((body as { message: string }).message)
      : undefined;
  if (status === 403) return { ok: false, reason: "no_chat", message };
  return { ok: false, reason: "failed", message };
}
