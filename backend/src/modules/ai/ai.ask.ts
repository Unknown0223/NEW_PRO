/** AI Assistant — POST /ai/ask asosiy oqim. */
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { AI_CONFIG } from "./ai.config";
import { planFromLlmProposal, planFromQuestion, planPeriod } from "./ai.plan";
import { tashkentToday } from "./ai.dates";
import { runTool } from "./ai.exec";
import { signToken, newJti, type TokenPayload } from "./ai.token";
import { auditAi } from "./ai.audit";
import { answerForEmptyPlan, answerFromRun } from "./ai.answer";
import { enrichAnswer } from "./ai.enrich";
import { pickRows } from "./ai.format";
import { getTool, listCapabilities } from "./ai.registry";
import { loadPermissionState } from "./ai.guard";
import { ALL_INTENT_NAMES } from "./ai.intent";
import { proposePlanFromLlm } from "./ai.llm";
import { handleWriteAsk } from "./ai.ask.write";
import type {
  AiActor,
  AiAnswer,
  AiDenied,
  AiTableResult,
  AiToolRun,
  AiVoiceMeta
} from "./ai.types";

export async function handleAiAsk(input: {
  app: FastifyInstance;
  request: FastifyRequest;
  reply: FastifyReply;
  actor: AiActor;
  question: string;
  exportFormat?: "xlsx" | "csv";
  /** Ovozli so‘rov bo‘lsa — meta (javobga va auditga qo‘shiladi). */
  voice?: AiVoiceMeta;
  /** Brauzerda aytilgan buyruq (meta yo‘q, lekin tarixda «ovozli»). */
  spoken?: boolean;
  bad: (status: number, code: string, message?: string) => unknown;
}): Promise<unknown> {
  const {
    app,
    request: _request,
    reply,
    actor,
    question,
    exportFormat,
    voice,
    spoken,
    bad
  } = input;
  /** Tarixda «ovozli» belgisi: meta yoki brauzerdan aytilgan buyruq. */
  const byVoice = Boolean(voice) || spoken === true;
  const permState = await loadPermissionState(actor);
  const startedAt = Date.now();
  const today = tashkentToday();
  const q = question;
  /** Har bir javob boyitiladi: diagramma, faktlar, keyingi savollar, ovoz. */
  const send = (answer: AiAnswer) => reply.send(enrichAnswer({ answer, question: q, voice }));
  let built = planFromQuestion(q, today);
  let nluProvider: string | undefined;
  try {
    const llm = await proposePlanFromLlm({
      tenantId: actor.tenantId,
      question: q,
      today,
      intentCatalog: [...ALL_INTENT_NAMES]
    });
    if (llm) {
      const fromLlm = planFromLlmProposal(q, llm, today);
      if (fromLlm && (fromLlm.plan.calls.length > 0 || fromLlm.plan.missing.length > 0)) {
        built = fromLlm;
        nluProvider = llm.providerName;
      }
    }
  } catch {
    // LLM ixtiyoriy — rules qoladi
  }
  const denied: AiDenied[] = [];

  if (built.write) {
    return handleWriteAsk({
      app,
      actor,
      send,
      bad,
      built,
      denied,
      startedAt,
      permState,
      question: q
    });
  }

  const calls = built.plan.calls;
  if (!calls.length) {
    const answer = answerForEmptyPlan({
      intent: built.intent,
      missing: built.plan.missing,
      capabilities: listCapabilities(permState),
      durationMs: Date.now() - startedAt
    });
    void auditAi({
      actor,
      action: "ask",
      question: q,
      intent: built.intent,
      tools: ["help.capabilities"],
      status: built.intent === "help.capabilities" ? "ok" : "clarify",
      denied,
      detail: { nlu_source: built.plan.source, nlu_provider: nluProvider, voice: byVoice }
    });
    return send(answer);
  }

  const runs: Array<{ tool: string; run: AiToolRun }> = [];
  let defaultCashDeskId: string | undefined;
  for (const call of calls) {
    const tool = getTool(call.tool);
    if (!tool) continue;
    const params = { ...call.params };
    if (tool.id === "finance.cashflow" && !params.cash_desk_id && defaultCashDeskId) {
      params.cash_desk_id = defaultCashDeskId;
    }
    const run = await runTool(app, actor, tool, params);
    runs.push({ tool: tool.id, run });
    if (tool.id === "finance.cash_desks" && run.status === "ok") {
      const desks = pickRows(run.payload);
      const firstId = desks[0]?.id;
      if (firstId != null && firstId !== "") defaultCashDeskId = String(firstId);
    }
    if (run.status === "error" || run.status === "denied") break;
  }
  const previewRows = AI_CONFIG.chatPreviewRows;
  const last = runs[runs.length - 1];
  const first = answerFromRun({
    actor,
    toolId: last?.tool ?? "",
    run:
      last?.run ??
      ({
        tool: "",
        status: "error",
        statusCode: 404,
        message: "Buyruq bajarilmadi",
        durationMs: 0
      } satisfies AiToolRun),
    intent: built.intent,
    slots: {},
    maxRows: previewRows
  });
  const groups: AiTableResult[] = runs.flatMap((r) => {
    if (r.run.status !== "ok" || !r.run.payload) return [];
    const g = answerFromRun({
      actor,
      toolId: r.tool,
      run: r.run,
      intent: built.intent,
      slots: {},
      maxRows: previewRows
    }).groups?.[0];
    if (!g) return [];
    return [
      {
        title: g.title,
        summary: g.summary ?? "",
        columns: g.columns,
        rows: g.rows,
        truncated: Boolean(g.truncated)
      }
    ];
  });
  const firstGroups: AiTableResult[] = (first.groups ?? []).map((g) => ({
    title: g.title,
    summary: g.summary ?? "",
    columns: g.columns,
    rows: g.rows,
    truncated: Boolean(g.truncated)
  }));
  const answer: AiAnswer = {
    title: first.title,
    intent: built.intent,
    summary: first.lines ?? [],
    lines: first.lines ?? [],
    groups: groups.length ? groups : firstGroups,
    actions: [],
    denied,
    meta: {
      tools: runs.map((r) => r.tool),
      durationMs: Date.now() - startedAt,
      period: planPeriod(built.plan),
      truncated: groups.some((g) => Boolean(g.truncated)) || Boolean(first.truncated)
    }
  };
  /* 10+ qator yoki truncated → avtomatik Excel (batafsil). */
  const wantExport =
    Boolean(exportFormat) ||
    answer.meta.truncated ||
    answer.groups.some((g) => g.rows.length >= previewRows);
  if (wantExport && runs.length) {
    if (actor.userId == null) return bad(401, "InvalidAccessUser");
    const fmt = exportFormat ?? "xlsx";
    const exportPayload: TokenPayload = {
      kind: "export",
      jti: newJti(),
      sub: actor.userId,
      tid: actor.tenantId,
      tool: "__export__",
      params: { fmt },
      calls: runs.map((r) => ({ tool: r.tool, params: {} })),
      iat: Date.now(),
      exp: Date.now() + AI_CONFIG.exportTtlSec * 1000
    };
    answer.export = {
      format: fmt,
      url: `/api/${encodeURIComponent(actor.tenantSlug)}/ai/exports/${signToken(exportPayload)}`,
      rows: answer.groups.reduce((n, g) => n + g.rows.length, 0),
      truncated: answer.meta.truncated
    };
  }
  void auditAi({
    actor,
    action: "ask",
    question: q,
    intent: built.intent,
    tools: runs.map((r) => r.tool),
    status: "ok",
    rows: answer.groups.reduce((n, g) => n + g.rows.length, 0),
    detail: { nlu_source: built.plan.source, nlu_provider: nluProvider, voice: byVoice }
  });
  return send(answer);
}
