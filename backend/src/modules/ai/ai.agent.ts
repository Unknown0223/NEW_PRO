/**
 * AI Agent — OpenAI-compatible tool calling sikli.
 *
 * Model faqat foydalanuvchiga ruxsat berilgan tool’larni ko‘radi.
 * - read tool → darhol `runTool` bilan bajariladi, natija modelga qaytadi.
 * - write tool → sikl to‘xtaydi va tasdiq oynasi (preview + token) qaytadi.
 * - provayder yo‘q / tool calling qo‘llanmaydi → `null` (rules fallback).
 */
import type { FastifyInstance } from "fastify";
import { AI_CONFIG } from "./ai.config";
import {
  buildAgentSystemPrompt,
  defaultAgentChat,
  type AgentChatFn,
  type AgentMessage
} from "./ai.agent.chat";
import {
  buildAllowedAgentTools,
  decodeToolName,
  summarizeToolResultForLlm
} from "./ai.agent.tools";
import { runTool } from "./ai.exec";
import { gateTool, gateWrite, type PermissionState } from "./ai.guard";
import { orderedProviders } from "./ai.llm";
import type { ConversationTurn } from "./ai.memory";
import { updateProviderHealth } from "./ai.providers.store";
import type { AiProviderRuntime } from "./ai.providers.types";
import { redactLlmQuestion } from "./ai.security.pure";
import type { AiToolSpec } from "./ai.tool";
import type { AiActor, AiDenied, AiToolRun } from "./ai.types";

export type { AgentChatFn, AgentChatResult, AgentMessage, AgentToolCall } from "./ai.agent.chat";
export { buildAgentSystemPrompt } from "./ai.agent.chat";

export type AgentRunToolFn = (
  app: FastifyInstance,
  actor: AiActor,
  tool: AiToolSpec,
  params: Record<string, unknown>
) => Promise<AiToolRun>;

export type AgentReadRun = {
  tool: string;
  params: Record<string, unknown>;
  run: AiToolRun;
};

export type AgentLoopResult =
  | {
      kind: "text";
      text: string;
      providerId: string;
      providerName: string;
      steps: number;
      readRuns: AgentReadRun[];
      denied: AiDenied[];
    }
  | {
      kind: "write";
      tool: AiToolSpec;
      params: Record<string, unknown>;
      providerId: string;
      providerName: string;
      steps: number;
      readRuns: AgentReadRun[];
      denied: AiDenied[];
    };

function parseArgs(raw: string): { ok: true; value: Record<string, unknown> } | { ok: false; error: string } {
  try {
    const parsed = raw.trim() ? JSON.parse(raw) : {};
    if (parsed == null || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, error: "Argumentlar JSON obyekt bo‘lishi kerak" };
    }
    return { ok: true, value: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, error: "Argumentlar yaroqli JSON emas" };
  }
}

export async function runAgentLoop(input: {
  app: FastifyInstance;
  actor: AiActor;
  permState: PermissionState;
  question: string;
  today: string;
  locale: "uz" | "ru";
  history?: ConversationTurn[];
  providers?: AiProviderRuntime[];
  maxSteps?: number;
  maxResultChars?: number;
  chatFn?: AgentChatFn;
  runToolFn?: AgentRunToolFn;
  skipHealthUpdate?: boolean;
}): Promise<AgentLoopResult | null> {
  const providers = input.providers ?? (await orderedProviders(input.actor.tenantId, input.actor.userId));
  if (!providers.length) return null;

  const allowed = buildAllowedAgentTools(input.permState, input.actor);
  if (allowed.definitions.length === 0) return null;

  const chatFn = input.chatFn ?? defaultAgentChat;
  const runToolFn: AgentRunToolFn =
    input.runToolFn ?? ((app, actor, tool, params) => runTool(app, actor, tool, params));
  const maxSteps = input.maxSteps ?? AI_CONFIG.agentMaxSteps;
  const maxResultChars = input.maxResultChars ?? AI_CONFIG.agentMaxResultChars;

  const baseMessages: AgentMessage[] = [
    {
      role: "system",
      content: buildAgentSystemPrompt({
        today: input.today,
        role: input.actor.role,
        locale: input.locale
      })
    }
  ];
  for (const turn of input.history ?? []) {
    baseMessages.push({ role: "user", content: turn.user });
    baseMessages.push({ role: "assistant", content: turn.assistant });
  }
  baseMessages.push({ role: "user", content: redactLlmQuestion(input.question).slice(0, 1000) });

  for (const provider of providers) {
    const messages: AgentMessage[] = [...baseMessages];
    const readRuns: AgentReadRun[] = [];
    const denied: AiDenied[] = [];
    let failedProvider = false;

    for (let step = 1; step <= maxSteps; step++) {
      const res = await chatFn(provider, messages, allowed.definitions);
      if (!res.ok) {
        if (!input.skipHealthUpdate) {
          await updateProviderHealth(input.actor.tenantId, provider.id, { ok: false, error: res.error });
        }
        failedProvider = true;
        break;
      }

      if (res.toolCalls.length === 0) {
        if (!input.skipHealthUpdate) {
          await updateProviderHealth(input.actor.tenantId, provider.id, { ok: true });
        }
        return {
          kind: "text",
          text: res.content ?? "",
          providerId: provider.id,
          providerName: provider.name,
          steps: step,
          readRuns,
          denied
        };
      }

      messages.push({
        role: "assistant",
        content: res.content,
        tool_calls: res.toolCalls
      });

      for (const tc of res.toolCalls) {
        const toolId = decodeToolName(tc.name);
        const spec = allowed.specs.get(toolId);
        if (!spec) {
          const reason = `Ruxsat yo‘q: ${toolId}`;
          denied.push({ tool: toolId, reason });
          messages.push({
            role: "tool",
            tool_call_id: tc.id,
            content: JSON.stringify({ ok: false, error: reason })
          });
          continue;
        }

        const argsParsed = parseArgs(tc.arguments);
        if (!argsParsed.ok) {
          messages.push({
            role: "tool",
            tool_call_id: tc.id,
            content: JSON.stringify({ ok: false, error: argsParsed.error })
          });
          continue;
        }

        if (spec.kind === "write") {
          const writeGate = gateWrite(spec, input.actor, input.permState);
          if (!writeGate.allowed) {
            const reason = writeGate.reason ?? "Yozishga ruxsat yo‘q";
            denied.push({ tool: spec.id, reason });
            messages.push({
              role: "tool",
              tool_call_id: tc.id,
              content: JSON.stringify({ ok: false, error: reason })
            });
            continue;
          }
          const valid = spec.schema.safeParse(argsParsed.value);
          if (!valid.success) {
            messages.push({
              role: "tool",
              tool_call_id: tc.id,
              content: JSON.stringify({
                ok: false,
                error: "Parametrlar to‘liq emas",
                issues: valid.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`)
              })
            });
            continue;
          }
          if (!input.skipHealthUpdate) {
            await updateProviderHealth(input.actor.tenantId, provider.id, { ok: true });
          }
          return {
            kind: "write",
            tool: spec,
            params: valid.data as Record<string, unknown>,
            providerId: provider.id,
            providerName: provider.name,
            steps: step,
            readRuns,
            denied
          };
        }

        const readGate = gateTool(spec, input.permState);
        if (!readGate.allowed) {
          const reason = readGate.reason ?? "Ruxsat yo‘q";
          denied.push({ tool: spec.id, reason });
          messages.push({
            role: "tool",
            tool_call_id: tc.id,
            content: JSON.stringify({ ok: false, error: reason })
          });
          continue;
        }

        const run = await runToolFn(input.app, input.actor, spec, argsParsed.value);
        readRuns.push({ tool: spec.id, params: argsParsed.value, run });
        if (run.status === "denied") {
          denied.push({ tool: spec.id, reason: run.message ?? "Ruxsat yo‘q" });
          messages.push({
            role: "tool",
            tool_call_id: tc.id,
            content: JSON.stringify({ ok: false, error: run.message ?? "Ruxsat yo‘q" })
          });
        } else if (run.status === "error") {
          messages.push({
            role: "tool",
            tool_call_id: tc.id,
            content: JSON.stringify({ ok: false, error: run.message ?? "Xatolik" })
          });
        } else {
          messages.push({
            role: "tool",
            tool_call_id: tc.id,
            content: summarizeToolResultForLlm(spec.forLlm ? spec.forLlm(run.payload) : run.payload, 30, maxResultChars)
          });
        }
      }
    }

    if (!failedProvider) {
      if (readRuns.length > 0) {
        return {
          kind: "text",
          text: "Ma’lumotlar olindi.",
          providerId: provider.id,
          providerName: provider.name,
          steps: maxSteps,
          readRuns,
          denied
        };
      }
      return null;
    }
  }

  return null;
}
