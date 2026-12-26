/**
 * AI Agent — ruxsat berilgan tool’larni OpenAI function calling formatiga
 * o‘tkazish va tool natijalarini LLM uchun qisqartirish.
 */
import { zodToJsonSchema } from "zod-to-json-schema";
import { gateTool, gateWrite, type PermissionState } from "./ai.guard";
import { ALL_TOOLS } from "./ai.registry";
import type { AiToolSpec } from "./ai.tool";
import type { AiActor } from "./ai.types";

export type OpenAiToolDefinition = {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
};

export type AllowedAgentTools = {
  /** `tool.id` → `AiToolSpec` */
  specs: Map<string, AiToolSpec>;
  /** OpenAI `tools` massivi */
  definitions: OpenAiToolDefinition[];
};

/** OpenAI function name faqat `[a-zA-Z0-9_-]` qabul qiladi: `.` → `__`. */
export function encodeToolName(toolId: string): string {
  return toolId.replace(/\./g, "__");
}

export function decodeToolName(fnName: string): string {
  return fnName.replace(/__/g, ".");
}

function schemaToParams(tool: AiToolSpec): Record<string, unknown> {
  const toJson = zodToJsonSchema as (schema: unknown, opts?: Record<string, unknown>) => unknown;
  const raw = toJson(tool.schema, {
    target: "openApi3",
    $refStrategy: "none"
  }) as Record<string, unknown>;
  if (raw && typeof raw === "object" && raw.type === "object") {
    const out: Record<string, unknown> = {
      type: "object",
      properties: (raw.properties as Record<string, unknown>) ?? {}
    };
    if (Array.isArray(raw.required) && raw.required.length > 0) {
      out.required = raw.required;
    }
    return out;
  }
  return { type: "object", properties: {} };
}

/**
 * Faqat foydalanuvchiga ruxsat berilgan tool’larni qaytaradi.
 * Ruxsatsiz tool modelga umuman ko‘rsatilmaydi.
 */
export function buildAllowedAgentTools(
  permState: PermissionState,
  actor: AiActor,
  tools: ReadonlyArray<AiToolSpec> = ALL_TOOLS
): AllowedAgentTools {
  const specs = new Map<string, AiToolSpec>();
  const definitions: OpenAiToolDefinition[] = [];

  for (const tool of tools) {
    const gate = tool.kind === "write" ? gateWrite(tool, actor, permState) : gateTool(tool, permState);
    if (!gate.allowed) continue;
    specs.set(tool.id, tool);
    const prefix = tool.kind === "write" ? "[YOZISH — tasdiq oynasi chiqadi] " : "";
    definitions.push({
      type: "function",
      function: {
        name: encodeToolName(tool.id),
        description: `${prefix}${tool.title}: ${tool.description}`.slice(0, 300),
        parameters: schemaToParams(tool)
      }
    });
  }

  return { specs, definitions };
}

function compactValue(value: unknown, maxRows: number, depth: number): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    return value.length > 300 ? `${value.slice(0, 299)}…` : value;
  }
  if (typeof value !== "object") return value;
  if (depth >= 4) return "[nested]";
  if (Array.isArray(value)) {
    const sliced = value.slice(0, maxRows).map((item) => compactValue(item, maxRows, depth + 1));
    if (value.length > maxRows) {
      return { items: sliced, total: value.length, truncated: true };
    }
    return sliced;
  }
  const obj = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = compactValue(v, maxRows, depth + 1);
  }
  return out;
}

/** Tool natijasini LLM kontekstiga xavfsiz hajmda (≤ maxChars) tayyorlaydi. */
export function summarizeToolResultForLlm(
  payload: unknown,
  maxRows: number = 30,
  maxChars: number = 6000
): string {
  const compacted = compactValue(payload, maxRows, 0);
  let json = "";
  try {
    json = JSON.stringify(compacted);
  } catch {
    json = String(payload ?? "");
  }
  if (json.length <= maxChars) return json;
  return `${json.slice(0, Math.max(0, maxChars - 24))}… [truncated:${json.length}]`;
}
