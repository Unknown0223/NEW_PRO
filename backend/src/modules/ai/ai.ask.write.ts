/** AI Assistant — yozish so‘rovi: resolve → preview token. */
import type { FastifyInstance, FastifyReply } from "fastify";
import { AI_CONFIG } from "./ai.config";
import { planFromQuestion, planPeriod } from "./ai.plan";
import { signToken, newJti, type TokenPayload } from "./ai.token";
import { auditAi } from "./ai.audit";
import { getTool } from "./ai.registry";
import { gateWrite, type PermissionState } from "./ai.guard";
import { applyWriteResolve } from "./ai.resolve.apply";
import { chrome } from "./ai.labels";
import type { AiToolSpec } from "./ai.tool";
import type { AiActor, AiAnswer, AiDenied } from "./ai.types";

export async function buildWritePreviewForTool(input: {
  app: FastifyInstance;
  actor: AiActor;
  reply: FastifyReply;
  bad: (status: number, code: string, message?: string) => unknown;
  tool: AiToolSpec;
  params: Record<string, unknown>;
  intent: string;
  resolve?: ReturnType<typeof planFromQuestion>["plan"]["resolve"];
  denied: AiDenied[];
  startedAt: number;
  permState: PermissionState;
  nluSource: "rules" | "llm" | "mixed" | "local" | "agent";
  period?: { from?: string; to?: string };
  detail?: Record<string, unknown>;
}): Promise<{ answer?: AiAnswer; sent: unknown }> {
  const { app, actor, reply, bad, tool, intent, resolve, denied, startedAt, permState, nluSource, period, detail } =
    input;
  const ui = chrome();
  const metaBase = {
    durationMs: Date.now() - startedAt,
    period: period ?? {},
    truncated: false,
    nlu_source: nluSource
  };
  const allowed = gateWrite(tool, actor, permState);
  if (!allowed.allowed) {
    denied.push({ tool: tool.id, reason: allowed.reason ?? "Ruxsat yo‘q" });
    void auditAi({ actor, action: "ask", intent, status: "denied", denied, detail });
    const answer: AiAnswer = {
      title: ui.deniedTitle,
      intent,
      summary: [],
      lines: [allowed.reason ?? ui.deniedLine],
      groups: [],
      actions: [],
      denied,
      meta: { tools: [tool.id], durationMs: Date.now() - startedAt, period: {}, truncated: false, nlu_source: nluSource }
    };
    return { answer, sent: reply.send(answer) };
  }
  const resolved = resolve
    ? await applyWriteResolve(app, actor, tool.id, input.params, resolve)
    : { ok: true as const, params: input.params };
  if (!resolved.ok) {
    const answer: AiAnswer = {
      title: ui.clarifyTitle,
      intent,
      summary: resolved.lines,
      lines: resolved.lines,
      groups: [],
      actions: [],
      denied,
      meta: { tools: [tool.id], ...metaBase }
    };
    void auditAi({ actor, action: "ask", intent, status: "clarify", denied, detail });
    return { answer, sent: reply.send(answer) };
  }
  const params = resolved.params;
  const schemaOk = tool.schema.safeParse(params);
  if (!schemaOk.success) {
    const answer: AiAnswer = {
      title: ui.clarifyTitle,
      intent,
      summary: [ui.errorLine],
      lines: [ui.errorLine],
      groups: [],
      actions: [],
      denied,
      meta: { tools: [tool.id], ...metaBase }
    };
    return { answer, sent: reply.send(answer) };
  }
  if (actor.userId == null) return { sent: bad(401, "InvalidAccessUser") };
  const tokenPayload: TokenPayload = {
    kind: "confirm",
    jti: newJti(),
    sub: actor.userId,
    tid: actor.tenantId,
    tool: tool.id,
    params,
    iat: Date.now(),
    exp: Date.now() + AI_CONFIG.confirmTtlSec * 1000
  };
  const token = signToken(tokenPayload);
  const preview = tool.preview ? tool.preview(params) : undefined;
  const answer: AiAnswer = {
    title: preview?.title || ui.clarifyTitle,
    intent,
    summary: preview ? [preview.summary] : [],
    lines: preview ? [preview.summary] : [],
    groups: preview
      ? [{ title: preview.title, summary: preview.summary, columns: preview.columns, rows: preview.rows }]
      : [],
    actions: [
      {
        kind: "confirm",
        tool: tool.id,
        token,
        title: preview?.title || "Amalni tasdiqlang",
        summary: preview?.summary || "",
        columns: preview?.columns ?? [],
        rows: preview?.rows ?? [],
        expiresAt: new Date(tokenPayload.exp).toISOString()
      }
    ],
    denied,
    meta: { tools: [tool.id], ...metaBase }
  };
  void auditAi({ actor, action: "ask", intent, tools: [tool.id], status: "preview", detail });
  return { answer, sent: reply.send(answer) };
}

export async function handleWriteAsk(input: {
  app: FastifyInstance;
  actor: AiActor;
  reply: FastifyReply;
  bad: (status: number, code: string, message?: string) => unknown;
  built: ReturnType<typeof planFromQuestion>;
  denied: AiDenied[];
  startedAt: number;
  permState: PermissionState;
  nluSource: "rules" | "llm" | "mixed" | "local";
}): Promise<unknown> {
  const { app, actor, reply, bad, built, denied, startedAt, permState, nluSource } = input;
  const plan = built.plan;
  const ui = chrome();
  const metaBase = { durationMs: Date.now() - startedAt, period: planPeriod(plan), truncated: false, nlu_source: nluSource };
  if (plan.missing.length) {
    const answer: AiAnswer = {
      title: ui.clarifyTitle,
      intent: built.intent,
      summary: plan.missing,
      lines: plan.missing,
      groups: [],
      actions: [],
      denied,
      meta: { tools: [], ...metaBase }
    };
    void auditAi({ actor, action: "ask", intent: built.intent, status: "clarify", denied });
    return reply.send(answer);
  }
  const call = plan.calls[0];
  if (!call) {
    return reply.send({
      title: "Buyruq topilmadi",
      intent: built.intent,
      summary: [],
      lines: ["Buyruq aniqlanmadi"],
      groups: [],
      actions: [],
      denied,
      meta: { tools: [], durationMs: Date.now() - startedAt, period: {}, truncated: false, nlu_source: nluSource }
    } satisfies AiAnswer);
  }
  const tool = getTool(call.tool);
  if (!tool || tool.kind !== "write") return bad(400, "BadRequest", "Yozish buyruqi topilmadi");
  const { sent } = await buildWritePreviewForTool({
    app,
    actor,
    reply,
    bad,
    tool,
    params: call.params,
    intent: built.intent,
    resolve: plan.resolve,
    denied,
    startedAt,
    permState,
    nluSource,
    period: planPeriod(plan)
  });
  return sent;
}
