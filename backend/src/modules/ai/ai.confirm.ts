/** AI Assistant — tasdiqlash (confirm) qatori (2-etap: preview → execute). */
import type { FastifyInstance } from "fastify";
import { verifyToken, tokenBelongsTo } from "./ai.token";
import { claimOnce } from "./ai.store";
import { dualApprovalEnabled, evaluateDual, needsDualApproval } from "./ai.dual.pure";
import { recordAiRequest } from "./ai.metrics";
import { invalidateAnswerCache } from "./ai.cache";
import { verifyParams } from "./ai.verify";
import { runTool } from "./ai.exec";
import { gateWrite, loadPermissionState } from "./ai.guard";
import { getTool } from "./ai.registry";
import { auditAi } from "./ai.audit";
import { answerFromRun } from "./ai.answer";
import { applyWriteResolve } from "./ai.resolve.apply";
import { AI_DISABLED_MESSAGE, assistantKillSwitchOn } from "./ai.security.pure";
import type { AiActor, AiDenied } from "./ai.types";

export type ConfirmBody = { token: string };

function runDenied(reason: string, toolId: string): AiDenied {
  return { tool: toolId, reason };
}

/* Ikki kishilik tasdiq: kim birinchi bo‘lib rozilik bergani (Redis/Map). */
const dualFallback = new Map<string, { userId: number; expiresAt: number }>();

async function peekDual(key: string): Promise<number | null> {
  try {
    const { getRedisForApp } = await import("../../lib/redis-cache");
    const redis = await getRedisForApp();
    const raw = await redis.call("GET", `salec:ai:dual:${key}`);
    const value = Number(raw ?? 0);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    const entry = dualFallback.get(key);
    if (entry && entry.expiresAt > Date.now()) return entry.userId;
    return null;
  }
}

async function storeDual(key: string, userId: number, ttlSec: number): Promise<void> {
  try {
    const { getRedisForApp } = await import("../../lib/redis-cache");
    const redis = await getRedisForApp();
    await redis.call("SET", `salec:ai:dual:${key}`, String(userId), "EX", String(Math.max(1, ttlSec)));
  } catch {
    dualFallback.set(key, { userId, expiresAt: Date.now() + ttlSec * 1000 });
  }
}

export async function handleConfirm(
  app: FastifyInstance,
  actor: AiActor,
  body: unknown,
  now: number = Date.now()
): Promise<{ answer: unknown; denied: AiDenied[] }> {
  const denied: AiDenied[] = [];
  if (assistantKillSwitchOn()) {
    return { answer: { title: "Xatolik", lines: [AI_DISABLED_MESSAGE] }, denied };
  }
  const tokenRaw = body && typeof body === "object" ? (body as ConfirmBody).token : undefined;
  const token = typeof tokenRaw === "string" ? tokenRaw : "";
  const verified = verifyToken(token, now);
  if (!verified.ok) {
    const error = verified.error === "expired" ? "Token muddati tugagan (yangi so‘rov yuboring)" : "Noto‘g‘ri token";
    auditAi({ actor, action: "confirm", status: "invalid_token", denied, detail: { error } });
    return { answer: { title: "Xatolik", lines: [error] }, denied };
  }
  const payload = verified.payload;
  if (payload.kind !== "confirm") {
    denied.push(runDenied("Token turi noto‘g‘ri", payload.tool));
    auditAi({ actor, action: "confirm", status: "wrong_kind", denied });
    return { answer: { title: "Xatolik", lines: ["Token turi noto‘g‘ri"] }, denied };
  }

  const state = await loadPermissionState(actor);
  const toolId = payload.tool;
  const tool = getTool(toolId);
  if (!tool) {
    denied.push(runDenied("Tool topilmadi", toolId));
    auditAi({ actor, action: "confirm", status: "unknown_tool", denied });
    return { answer: { title: "Xatolik", lines: ["Buyruq topilmadi"] }, denied };
  }

  const dualOn = dualApprovalEnabled() && needsDualApproval(toolId);
  /* Ikkinchi tasdiqlovchi: shu tenant, boshqa xodim, birinchi rozilik allaqachon yozilgan. */
  const dualSecond =
    dualOn &&
    Boolean(actor.userId) &&
    payload.tid === actor.tenantId &&
    (await peekDual(`dual:${payload.jti}`)) !== null;
  if (!dualSecond && !tokenBelongsTo(payload, actor.userId, actor.tenantId)) {
    denied.push(runDenied("Token boshqa foydalanuvchi/tenantga tegishli", toolId));
    auditAi({ actor, action: "confirm", status: "cross_owner", denied });
    return { answer: { title: "Xatolik", lines: ["Token sizga tegishli emas"] }, denied };
  }

  const allowedCheck = tool.kind === "write"
    ? gateWrite(tool, actor, state)
    : ({ allowed: true } as { allowed: boolean; reason?: string });
  if (!allowedCheck.allowed) {
    denied.push(runDenied(allowedCheck.reason ?? "Ruxsat yo‘q", toolId));
    auditAi({ actor, action: "confirm", intent: payload.tool, status: "denied", denied });
    return { answer: { title: "Ruxsat yo‘q", lines: [allowedCheck.reason ?? ""] }, denied };
  }

  let resolvedParams = payload.params ?? {};
  if (tool.kind === "write") {
    const resolved = await applyWriteResolve(app, actor, tool.id, resolvedParams);
    if (!resolved.ok) {
      return { answer: { title: "Aniqlashtirish kerak", lines: resolved.lines }, denied };
    }
    resolvedParams = resolved.params;
  }

  const ttlSec = Math.max(1, Math.floor((payload.exp - now) / 1000));

  /* Ikki kishilik tasdiqlash (Faza 2.3): birinchi rozilik token ichida saqlanadi. */
  if (dualOn && actor.userId) {
    const firstKey = `dual:${payload.jti}`;
    const existing = await peekDual(firstKey);
    const decision = evaluateDual({
      currentUserId: actor.userId,
      firstApprover: existing,
      toolTitle: tool.title
    });
    if (decision.state === "pending") {
      await storeDual(firstKey, decision.firstApprover, ttlSec);
      void auditAi({
        actor,
        action: "confirm",
        intent: payload.tool,
        status: "pending_dual",
        detail: { firstApprover: decision.firstApprover }
      });
      return {
        answer: {
          title: "Ikkinchi tasdiqlovchi kerak",
          summary: [decision.message],
          lines: [decision.message],
          groups: [],
          actions: [],
          denied,
          meta: { tools: [toolId], durationMs: 0, period: {}, truncated: false }
        },
        denied
      };
    }
    if (decision.state === "self") {
      void auditAi({ actor, action: "confirm", intent: payload.tool, status: "dual_self", denied });
      return { answer: { title: "Tasdiqlanmadi", lines: [decision.message] }, denied };
    }
    void auditAi({
      actor,
      action: "confirm",
      intent: payload.tool,
      status: "dual_ready",
      detail: { firstApprover: decision.firstApprover, secondApprover: actor.userId }
    });
  }

  const claimed = await claimOnce(payload.jti, ttlSec);
  if (!claimed) {
    denied.push(runDenied("Token allaqachon ishlatilgan (bir martalik)", toolId));
    auditAi({ actor, action: "confirm", status: "reused", denied });
    return { answer: { title: "Xatolik", lines: ["Token allaqachon ishlatilgan"] }, denied };
  }

  const scopedParams = verifyParams(resolvedParams, tool.schema) ?? {};
  const run = await runTool(app, actor, tool, scopedParams);
  if (run.status === "denied") {
    denied.push(runDenied(run.message ?? "Ruxsat rad etildi", toolId));
    auditAi({ actor, action: "confirm", intent: payload.tool, status: "denied", denied });
    return { answer: { title: "Ruxsat yo‘q", lines: [run.message ?? ""] }, denied };
  }
  if (run.status === "error") {
    auditAi({ actor, action: "confirm", intent: payload.tool, status: "error", denied });
    return { answer: answerFromRun({ actor, toolId, run, intent: payload.tool, slots: scopedParams }), denied };
  }
  const payloadObj =
    run.payload && typeof run.payload === "object" ? (run.payload as { rows?: unknown }) : undefined;
  recordAiRequest("confirm", run.status);
  if (run.status === "ok") void invalidateAnswerCache(actor.tenantId);
  auditAi({
    actor,
    action: "confirm",
    intent: payload.tool,
    status: run.status,
    rows: Array.isArray(payloadObj?.rows) ? payloadObj.rows.length : undefined
  });
  return { answer: answerFromRun({ actor, toolId, run, intent: payload.tool, slots: scopedParams }), denied };
}
