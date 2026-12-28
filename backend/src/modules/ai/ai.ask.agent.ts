/** AI Assistant — agent sikli orqali javob berish (fallback: null). */
import type { FastifyInstance, FastifyReply } from "fastify";
import { AI_CONFIG } from "./ai.config";
import { runAgentLoop } from "./ai.agent";
import { answerFromRun } from "./ai.answer";
import { buildWritePreviewForTool } from "./ai.ask.write";
import { auditAi } from "./ai.audit";
import type { PermissionState } from "./ai.guard";
import { appendConversationTurn, compactAssistantSummary, loadConversationMemory } from "./ai.memory";
import type { AiActor, AiAnswer, AiTableResult } from "./ai.types";

export async function tryAgentAsk(input: {
  app: FastifyInstance;
  reply: FastifyReply;
  actor: AiActor;
  permState: PermissionState;
  question: string;
  today: string;
  locale: "uz" | "ru";
  conversationId?: string;
  startedAt: number;
  bad: (status: number, code: string, message?: string) => unknown;
}): Promise<{ handled: true; sent: unknown } | { handled: false }> {
  if (!AI_CONFIG.agentEnabled) return { handled: false };
  const { app, reply, actor, permState, question, today, locale, conversationId, startedAt, bad } = input;
  try {
    const history = await loadConversationMemory(actor.tenantId, actor.userId, conversationId);
    const agent = await runAgentLoop({
      app,
      actor,
      permState,
      question,
      today,
      locale,
      history
    });
    if (!agent) return { handled: false };

    if (agent.kind === "write") {
      const { answer: previewAns, sent } = await buildWritePreviewForTool({
        app,
        actor,
        reply,
        bad,
        tool: agent.tool,
        params: agent.params,
        intent: agent.tool.id,
        denied: agent.denied,
        startedAt,
        permState,
        nluSource: "agent",
        detail: { nlu_source: "agent", nlu_provider: agent.providerName, steps: agent.steps }
      });
      if (previewAns) {
        void appendConversationTurn(actor.tenantId, actor.userId, conversationId, {
          user: question,
          assistant: compactAssistantSummary({ ...previewAns, tools: [agent.tool.id] }),
          tools: [agent.tool.id]
        });
      }
      return { handled: true, sent };
    }

    const previewRows = AI_CONFIG.chatPreviewRows;
    const groups: AiTableResult[] = agent.readRuns.flatMap((r) => {
      if (r.run.status !== "ok" || !r.run.payload) return [];
      const g = answerFromRun({
        actor,
        toolId: r.tool,
        run: r.run,
        intent: r.tool,
        slots: { ...r.params, raw: question },
        question,
        maxRows: previewRows
      }).groups?.[0];
      return g
        ? [{ title: g.title, summary: g.summary ?? "", columns: g.columns, rows: g.rows, truncated: Boolean(g.truncated) }]
        : [];
    });
    const lines = agent.text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const toolsUsed = agent.readRuns.map((r) => r.tool);
    const answer: AiAnswer = {
      title: groups[0]?.title || "AI Yordamchi",
      intent: toolsUsed[0] ?? "agent.chat",
      summary: lines.slice(0, 3),
      lines: lines.length ? lines : ["Ma’lumot olindi."],
      groups,
      actions: [],
      denied: agent.denied,
      meta: {
        tools: toolsUsed,
        durationMs: Date.now() - startedAt,
        period: {},
        truncated: groups.some((g) => Boolean(g.truncated)),
        nlu_source: "agent"
      }
    };
    void appendConversationTurn(actor.tenantId, actor.userId, conversationId, {
      user: question,
      assistant: compactAssistantSummary({ ...answer, tools: toolsUsed }),
      tools: toolsUsed
    });
    void auditAi({
      actor,
      action: "ask",
      intent: answer.intent,
      tools: toolsUsed,
      status: "ok",
      rows: groups.reduce((n, g) => n + g.rows.length, 0),
      detail: { nlu_source: "agent", nlu_provider: agent.providerName, steps: agent.steps }
    });
    return { handled: true, sent: reply.send(answer) };
  } catch {
    return { handled: false };
  }
}
