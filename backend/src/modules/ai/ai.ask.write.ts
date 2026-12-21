/**
 * AI Assistant — yozish (write) so‘rovlari: preview → tasdiqlash tokeni.
 *
 * `handleAiAsk` dan ajratilgan (fayl 400 qatordan oshmasin): preview
 * yasash, aniqlashtirish, ruxsat tekshiruvi va token berish shu yerda.
 */
import type { FastifyInstance } from "fastify";
import { planFromQuestion, planPeriod } from "./ai.plan";
import { signToken, newJti, type TokenPayload } from "./ai.token";
import { auditAi } from "./ai.audit";
import { getTool } from "./ai.registry";
import { gateWrite, type PermissionState } from "./ai.guard";
import { candidateRows, resolveWriteParams } from "./ai.write.resolve";
import type { AiActor, AiAnswer, AiDenied } from "./ai.types";

export async function handleWriteAsk(input: {
  app: FastifyInstance;
  actor: AiActor;
  send: (answer: AiAnswer) => unknown;
  bad: (status: number, code: string, message?: string) => unknown;
  built: ReturnType<typeof planFromQuestion>;
  denied: AiDenied[];
  startedAt: number;
  permState: PermissionState;
  question: string;
}): Promise<unknown> {
  const { app, actor, send, bad, built, denied, startedAt, permState, question } = input;
  const plan = built.plan;
  if (plan.missing.length) {
    const answer: AiAnswer = {
      title: "Aniqlashtirish kerak",
      intent: built.intent,
      summary: plan.missing,
      lines: plan.missing,
      groups: [],
      actions: [],
      denied,
      clarify: {
        question: `Aniqlashtirish kerak: ${plan.missing.join(", ")}`,
        options: [],
        missing: plan.missing
      },
      meta: {
        tools: [],
        durationMs: Date.now() - startedAt,
        period: planPeriod(plan),
        truncated: false
      }
    };
    void auditAi({
      actor,
      action: "ask",
      question,
      intent: built.intent,
      status: "clarify",
      denied
    });
    return send(answer);
  }
  const call = plan.calls[0];
  if (!call) {
    return send({
      title: "Buyruq topilmadi",
      intent: built.intent,
      summary: [],
      lines: ["Buyruq aniqlanmadi"],
      groups: [],
      actions: [],
      denied,
      meta: { tools: [], durationMs: Date.now() - startedAt, period: {}, truncated: false }
    } satisfies AiAnswer);
  }
  const tool = getTool(call.tool);
  if (!tool || tool.kind !== "write") return bad(400, "BadRequest", "Yozish buyruqi topilmadi");

  /**
   * Obyektni aniqlash: «vazifa ber ... kimga aziz» kabi so‘rovlarda ID raqami
   * noma’lum. O‘qish tool’i orqali topiladi; bitta mos kelsa — parametrga
   * qo‘shiladi, bir nechta bo‘lsa — variantlar ko‘rsatiladi.
   */
  if (actor.userId == null) return bad(401, "InvalidAccessUser");
  const resolved = await resolveWriteParams({
    app,
    actor,
    toolId: tool.id,
    params: call.params,
    resolve: plan.resolve,
    staffKind: built.slots.staffKind
  });
  if (resolved.status === "none" || resolved.status === "many") {
    const many = resolved.status === "many";
    const rows = resolved.status === "many" ? candidateRows(resolved.candidates) : [];
    const options =
      resolved.status === "many"
        ? resolved.candidates.map((item, index) => ({
            id: `pick-${index}`,
            label: item.name,
            question: `${question} — ${item.name}`,
            kind: "clarify" as const,
            icon: "users"
          }))
        : undefined;
    const answer: AiAnswer = {
      title: many ? "Bir nechta mos variant" : "Topilmadi",
      intent: built.intent,
      summary: many
        ? [`«${resolved.query}» bo‘yicha ${rows.length} ta variant topildi — birini tanlang.`]
        : [`«${resolved.query}» bo‘yicha hech narsa topilmadi.`],
      lines: [],
      groups: many
        ? [
            {
              title: "Mos variantlar",
              summary: `${rows.length} ta`,
              columns: ["Nomi", "Qo‘shimcha", "ID"],
              rows
            }
          ]
        : [],
      actions: [],
      denied,
      clarify: options ? { question: "Qaysi birini tanlaysiz?", options } : undefined,
      meta: {
        tools: [tool.id],
        durationMs: Date.now() - startedAt,
        period: planPeriod(plan),
        truncated: false
      }
    };
    void auditAi({
      actor,
      action: "ask",
      question,
      intent: built.intent,
      status: "clarify",
      denied
    });
    return send(answer);
  }
  if (resolved.status === "ok") {
    call.params = resolved.params;
  }
  const allowed = gateWrite(tool, actor, permState);
  if (!allowed.allowed) {
    denied.push({ tool: tool.id, reason: allowed.reason ?? "Ruxsat yo‘q" });
    void auditAi({
      actor,
      action: "ask",
      question,
      intent: built.intent,
      status: "denied",
      denied
    });
    return send({
      title: "Ruxsat yo‘q",
      intent: built.intent,
      summary: [],
      lines: [allowed.reason ?? ""],
      groups: [],
      actions: [],
      denied,
      meta: { tools: [tool.id], durationMs: Date.now() - startedAt, period: {}, truncated: false }
    } satisfies AiAnswer);
  }
  if (actor.userId == null) return bad(401, "InvalidAccessUser");
  const tokenPayload: TokenPayload = {
    kind: "confirm",
    jti: newJti(),
    sub: actor.userId,
    tid: actor.tenantId,
    tool: tool.id,
    params: call.params,
    iat: Date.now(),
    exp: Date.now() + AI_CONFIG.confirmTtlSec * 1000
  };
  const token = signToken(tokenPayload);
  const preview = tool.preview ? tool.preview(call.params) : undefined;
  const answer: AiAnswer = {
    title: preview?.title || "Tasdiqlash kerak",
    intent: built.intent,
    summary: preview ? [preview.summary] : [],
    lines: preview ? [preview.summary] : [],
    groups: preview
      ? [
          {
            title: preview.title,
            summary: preview.summary,
            columns: preview.columns,
            rows: preview.rows
          }
        ]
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
    meta: {
      tools: [tool.id],
      durationMs: Date.now() - startedAt,
      period: planPeriod(plan),
      truncated: false
    }
  };
  void auditAi({
    actor,
    action: "ask",
    question,
    intent: built.intent,
    tools: [tool.id],
    status: "preview"
  });
  return send(answer);
}
