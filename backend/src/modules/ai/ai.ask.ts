/** AI Assistant — POST /ai/ask asosiy oqim. */
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { AI_CONFIG } from "./ai.config";
import { scopeSignature } from "./ai.cache.pure";
import { answerCacheKey, lookupCachedAnswer, storeCachedAnswer } from "./ai.ask.cache";
import { planFromLlmProposal, planFromQuestion, planPeriod } from "./ai.plan";
import { tashkentToday } from "./ai.dates";
import { runTool } from "./ai.exec";
import { signToken, newJti, type TokenPayload } from "./ai.token";
import { auditAi } from "./ai.audit";
import { answerForEmptyPlan, answerFromRun } from "./ai.answer";
import { keepTrendBlock, missingReadAsk } from "./ai.answer.ux";
import { chrome } from "./ai.labels";
import { pickRows } from "./ai.format";
import { getTool, listCapabilities } from "./ai.registry";
import { gateTool, loadPermissionState } from "./ai.guard";
import { ALL_INTENT_NAMES } from "./ai.intent";
import { proposePlanFromLlm } from "./ai.llm";
import { handleWriteAsk } from "./ai.ask.write";
import { withAnswerLocale } from "./ai.locale";
import { understand } from "./ai.understand";
import { tryFaqRagAnswer } from "./ai.rag";
import {
  AI_DELETE_REFUSED,
  AI_DISABLED_MESSAGE,
  assistantKillSwitchOn,
  isDestructiveDeleteAsk
} from "./ai.security.pure";
import type { AiActor, AiAnswer, AiDenied, AiTableResult, AiToolRun } from "./ai.types";

function nluSourceOf(source: "rules" | "llm" | "local"): "rules" | "llm" | "mixed" | "local" {
  return source;
}

export async function handleAiAsk(input: {
  app: FastifyInstance;
  request: FastifyRequest;
  reply: FastifyReply;
  actor: AiActor;
  question: string;
  locale?: string;
  exportFormat?: "xlsx" | "csv";
  /** 80% chegara ogohlantirishi (javob oxirida ko‘rsatiladi). */
  quotaWarning?: string;
  bad: (status: number, code: string, message?: string) => unknown;
}): Promise<unknown> {
  return withAnswerLocale(understand(input.question, { locale: input.locale }).locale, () => runAsk(input));
}

async function runAsk(input: {
  app: FastifyInstance;
  request: FastifyRequest;
  reply: FastifyReply;
  actor: AiActor;
  question: string;
  locale?: string;
  exportFormat?: "xlsx" | "csv";
  quotaWarning?: string;
  bad: (status: number, code: string, message?: string) => unknown;
}): Promise<unknown> {
  const { app, request: _request, reply, actor, question, exportFormat, quotaWarning, bad } = input;
  if (assistantKillSwitchOn()) {
    return bad(503, "AiAssistantDisabled", AI_DISABLED_MESSAGE);
  }
  const permState = await loadPermissionState(actor);
  const startedAt = Date.now();
  const today = tashkentToday();
  const q = question;
  if (isDestructiveDeleteAsk(q)) {
    const answer: AiAnswer = {
      title: "Rad etildi",
      intent: "help.capabilities",
      summary: [AI_DELETE_REFUSED],
      lines: [AI_DELETE_REFUSED],
      groups: [],
      actions: [],
      denied: [{ tool: "delete", reason: AI_DELETE_REFUSED }],
      meta: {
        tools: [],
        durationMs: Date.now() - startedAt,
        period: {},
        truncated: false,
        nlu_source: "rules"
      }
    };
    void auditAi({ actor, action: "ask", intent: "delete", status: "denied", denied: answer.denied });
    return reply.send(answer);
  }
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

  const nluSource = nluSourceOf(built.plan.source);

  if (built.write) {
    return handleWriteAsk({ app, actor, reply, bad, built, denied, startedAt, permState, nluSource });
  }

  const slotAsk = missingReadAsk(built.intent, built.slots);
  if (slotAsk) {
    const ui = chrome();
    const answer: AiAnswer = {
      title: ui.clarifyTitle,
      intent: built.intent,
      summary: [slotAsk],
      lines: [slotAsk],
      groups: [],
      actions: [],
      denied,
      meta: {
        tools: [],
        durationMs: Date.now() - startedAt,
        period: {},
        truncated: false,
        nlu_source: nluSource
      }
    };
    void auditAi({ actor, action: "ask", intent: built.intent, status: "clarify", denied });
    return reply.send(answer);
  }

  const calls = built.plan.calls;
  if (!calls.length) {
    const faq = await tryFaqRagAnswer({
      question: q,
      intent: built.intent,
      durationMs: Date.now() - startedAt,
      nluSource
    });
    if (faq) {
      void auditAi({
        actor,
        action: "ask",
        intent: built.intent,
        tools: ["rag.faq"],
        status: "ok",
        denied,
        detail: { nlu_source: built.plan.source, rag_source: faq.meta.rag_source }
      });
      return reply.send(faq);
    }
    const answer = answerForEmptyPlan({
      intent: built.intent,
      missing: built.plan.missing,
      capabilities: listCapabilities(permState, actor),
      durationMs: Date.now() - startedAt,
      question: q
    });
    answer.meta.nlu_source = nluSource;
    void auditAi({
      actor,
      action: "ask",
      intent: built.intent,
      tools: ["help.capabilities"],
      status: built.intent === "help.capabilities" ? "ok" : "clarify",
      denied,
      detail: { nlu_source: built.plan.source, nlu_provider: nluProvider }
    });
    return reply.send(answer);
  }

  /* Javob keshi (Faza 3.4): faqat o‘qish so‘rovlari, bir xil ruxsat bilan. */
  const cacheKeyValue = answerCacheKey({
    tenantId: actor.tenantId,
    day: today,
    /* Ma’lumot akkauntga bog‘liq (agent — o‘z mijozlari), shuning uchun kesh foydalanuvchi bo‘yicha. */
    scope: `${scopeSignature(permState.keys, Boolean(permState.unrestricted))}|u:${actor.userId ?? 0}`,
    question: q,
    calls
  });
  const cachedAnswer = await lookupCachedAnswer(cacheKeyValue, q.length);
  if (cachedAnswer) {
    const answer: AiAnswer = {
      ...cachedAnswer,
      meta: { ...cachedAnswer.meta, durationMs: Date.now() - startedAt, cached: true }
    };
    void auditAi({
      actor,
      action: "ask",
      intent: built.intent,
      tools: runsToolsOf(calls),
      status: "cache",
      rows: answer.groups?.reduce((n, g) => n + g.rows.length, 0),
      detail: { cache: true }
    });
    return reply.send(answer);
  }

  const runs: Array<{ tool: string; params: Record<string, unknown>; run: AiToolRun }> = [];
  let defaultCashDeskId: string | undefined;
  for (const call of calls) {
    const tool = getTool(call.tool);
    if (!tool) {
      const reason = `Tool topilmadi: ${call.tool}`;
      denied.push({ tool: call.tool, reason });
      runs.push({
        tool: call.tool,
        params: { ...call.params },
        run: { tool: call.tool, status: "error", statusCode: 404, message: reason, durationMs: 0 }
      });
      break;
    }
    const params = { ...call.params };
    if (tool.id === "finance.cashflow" && !params.cash_desk_id && defaultCashDeskId) {
      params.cash_desk_id = defaultCashDeskId;
    }
    const gate = gateTool(tool, permState);
    if (!gate.allowed) {
      const reason = gate.reason ?? chrome().deniedLine;
      denied.push({ tool: tool.id, reason });
      runs.push({
        tool: tool.id,
        params,
        run: { tool: tool.id, status: "denied", statusCode: 403, message: reason, durationMs: 0 }
      });
      continue;
    }
    const run = await runTool(app, actor, tool, params);
    runs.push({ tool: tool.id, params, run });
    if (tool.id === "finance.cash_desks" && run.status === "ok") {
      const desks = pickRows(run.payload);
      const firstId = desks[0]?.id;
      if (firstId != null && firstId !== "") defaultCashDeskId = String(firstId);
    }
    if (run.status === "error") break;
    if (run.status === "denied") {
      denied.push({ tool: tool.id, reason: run.message ?? chrome().deniedLine });
    }
  }
  if (runs.length && runs.every((r) => r.run.status === "denied")) {
    const ui = chrome();
    const lines = denied.map((d) => d.reason).filter(Boolean);
    const answer: AiAnswer = {
      title: ui.deniedTitle,
      intent: built.intent,
      summary: lines.length ? lines : [ui.deniedLine],
      lines: lines.length ? lines : [ui.deniedLine],
      groups: [],
      actions: [],
      denied,
      meta: {
        tools: runs.map((r) => r.tool),
        durationMs: Date.now() - startedAt,
        period: planPeriod(built.plan),
        truncated: false,
        nlu_source: nluSource
      }
    };
    void auditAi({ actor, action: "ask", intent: built.intent, tools: runs.map((r) => r.tool), status: "denied", denied });
    return reply.send(answer);
  }
  const previewRows = AI_CONFIG.chatPreviewRows;
  const leadRun = runs.find((r) => r.run.status === "ok") ?? runs[0];
  const first = answerFromRun({
    actor,
    toolId: leadRun?.tool ?? "",
    run:
      leadRun?.run ??
      ({ tool: "", status: "error", statusCode: 404, message: "Buyruq bajarilmadi", durationMs: 0 } satisfies AiToolRun),
    intent: built.intent,
    slots: { ...built.slots, ...(leadRun?.params ?? {}) },
    question: q,
    maxRows: previewRows
  });
  const groups: AiTableResult[] = runs.flatMap((r) => {
    if (r.run.status !== "ok" || !r.run.payload) return [];
    const g = answerFromRun({
      actor,
      toolId: r.tool,
      run: r.run,
      intent: built.intent,
      slots: { ...built.slots, ...r.params },
      question: q,
      maxRows: previewRows
    }).groups?.[0];
    if (!g) return [];
    if (
      r.tool === "sales.trend" &&
      built.intent === "sales.summary" &&
      !keepTrendBlock({
        from: String(r.params.from ?? built.slots.from ?? ""),
        to: String(r.params.to ?? built.slots.to ?? ""),
        rowCount: g.rows.length
      })
    ) {
      return [];
    }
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
      truncated: groups.some((g) => Boolean(g.truncated)) || Boolean(first.truncated),
      nlu_source: nluSource
    }
  };
  /* 10+ qator yoki truncated → avtomatik Excel (batafsil). */
  const wantExport = Boolean(exportFormat) || answer.meta.truncated || answer.groups.some((g) => g.rows.length >= previewRows);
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
      calls: runs.filter((r) => r.run.status === "ok").map((r) => ({ tool: r.tool, params: r.params })),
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
  /* Keshga yozamiz (faqat o‘qish, amal/eksportsiz). */
  void storeCachedAnswer(cacheKeyValue, answer, q.length);
  /* 80% chegara: javob oxirida eslatma (3 tilda, hozircha uz). */
  if (quotaWarning && !answer.lines.includes(quotaWarning)) {
    answer.lines = [...answer.lines, quotaWarning];
  }
  void auditAi({
    actor,
    action: "ask",
    intent: built.intent,
    tools: runs.map((r) => r.tool),
    status: "ok",
    rows: answer.groups.reduce((n, g) => n + g.rows.length, 0),
    detail: {
      nlu_source: built.plan.source,
      nlu_provider: nluProvider,
      question: q.slice(0, 200)
    }
  });
  return reply.send(answer);
}

/** Kesh auditida ishlatiladigan tool ro‘yxati. */
function runsToolsOf(calls: ReadonlyArray<{ tool: string }>): string[] {
  return calls.map((call) => call.tool);
}
