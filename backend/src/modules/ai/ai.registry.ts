/** AI Assistant — tool registri (allow-list). */
import { READ_TOOLS_FINANCE } from "./ai.tools.read";
import { READ_TOOLS_OPS } from "./ai.tools.read.ops";
import { READ_TOOLS_EXTRA } from "./ai.tools.read.extra";
import { READ_TOOLS_PHASE1 } from "./ai.tools.read.phase1";
import { READ_TOOLS_ORDER_CREATE } from "./ai.tools.read.order-create";
import { WRITE_TOOLS } from "./ai.tools.write";
import { WRITE_TOOLS_OPS } from "./ai.tools.write.ops";
import { gateTool, gateWrite } from "./ai.guard";
import type { PermissionState } from "./ai.guard";
import type { AiActor } from "./ai.types";
import type { AiToolSpec } from "./ai.tool";

const ALL: AiToolSpec[] = [
  ...READ_TOOLS_FINANCE,
  ...READ_TOOLS_OPS,
  ...READ_TOOLS_EXTRA,
  ...READ_TOOLS_PHASE1,
  ...READ_TOOLS_ORDER_CREATE,
  ...WRITE_TOOLS,
  ...WRITE_TOOLS_OPS
];

const BY_ID = new Map<string, AiToolSpec>(ALL.map((tool) => [tool.id, tool]));

export const ALL_TOOLS: ReadonlyArray<AiToolSpec> = ALL;
export const READ_TOOLS: ReadonlyArray<AiToolSpec> = ALL.filter((tool) => tool.kind === "read");
export const WRITE_TOOL_LIST: ReadonlyArray<AiToolSpec> = ALL.filter((tool) => tool.kind === "write");

export function getTool(id: string): AiToolSpec | undefined {
  return BY_ID.get(id);
}

export type CapabilityItem = {
  id: string;
  kind: "read" | "write";
  domain: string;
  title: string;
  description: string;
  allowed: boolean;
  reason?: string;
};

function gateFor(tool: AiToolSpec, state: PermissionState, actor?: AiActor) {
  if (tool.kind === "write" && actor) return gateWrite(tool, actor, state);
  return gateTool(tool, state);
}

/** Foydalanuvchi uchun ruxsat etilgan imkoniyatlar ro'yxati. */
export function listCapabilities(state: PermissionState, actor?: AiActor): CapabilityItem[] {
  return ALL.map((tool) => {
    const gate = gateFor(tool, state, actor);
    return {
      id: tool.id,
      kind: tool.kind,
      domain: tool.domain,
      title: tool.title,
      description: tool.description,
      allowed: gate.allowed,
      reason: gate.reason
    };
  });
}

export type AiExample = { question: string; hint: string; tools: string[] };

/** UI uchun tayyor savol namunalari (uz/ru). */
export const AI_EXAMPLES: ReadonlyArray<AiExample> = [
  { question: "Umumiy holat: savdo, qarz, kassa", hint: "Boshlang‘ich umumiy ma’lumot", tools: ["dashboard.stats", "sales.summary", "finance.receivables", "finance.cash_desks"] },
  { question: "Bugun savdo qancha bo‘ldi?", hint: "Bugungi savdo yakuni", tools: ["sales.summary"] },
  { question: "Shu oy savdo va top agentlar", hint: "Oy bo‘yicha savdo", tools: ["sales.summary", "sales.by_agent"] },
  { question: "Qarzdorlar ro‘yxati Excelda", hint: "Qarzdorlik + fayl", tools: ["finance.receivables"] },
  { question: "Oxirgi 7 kun to‘lovlar", hint: "To‘lovlar ro‘yxati", tools: ["payments.list"] },
  { question: "Rasxodlar va foyda shu oy", hint: "Moliya", tools: ["finance.expenses", "finance.pnl"] },
  { question: "Ombordagi qoldiq", hint: "Ombor", tools: ["stock.balances"] },
  { question: "Agentlar ro‘yxati", hint: "Xodimlar", tools: ["staff.list"] },
  { question: "Ish haqi shu oy", hint: "Payroll", tools: ["payroll.list"] },
  { question: "SKU-001 narxini 150000 qil", hint: "Narx o‘zgartirish (tasdiqlash bilan)", tools: ["write.set_price"] },
  { question: "Buyurtma #123 tafsilotlari", hint: "Buyurtma haqiqiyligi", tools: ["orders.detail"] },
  { question: "Konsignatsiya qarzlari", hint: "Konsignatsiya", tools: ["consignment.list"] },
  { question: "Filial bo'yicha statistika", hint: "Filial", tools: ["branch.stats"] },
  { question: "Tabel shu oy", hint: "Ish kunlari", tools: ["tabel.list"] },
  { question: "Reja bajarilishi", hint: "Reja va fakt", tools: ["kpi.plan"] },
  { question: "Narx matritsasi", hint: "Mahsulot narxlari", tools: ["price.matrix"] },
  { question: "Ombor aylanishi", hint: "Ombor aylanishi", tools: ["inventory.turnover"] }
];

function exampleAllowed(example: AiExample, allowed: Set<string>): boolean {
  if (!example.tools.length) return allowed.size > 0;
  return example.tools.some((id) => allowed.has(id));
}

/** Faqat foydalanuvchi bajara oladigan misollar. */
export function listExamples(state: PermissionState, actor?: AiActor): Array<{ question: string; hint: string }> {
  const allowed = new Set(listCapabilities(state, actor).filter((c) => c.allowed).map((c) => c.id));
  return AI_EXAMPLES.filter((example) => exampleAllowed(example, allowed)).map(({ question, hint }) => ({
    question,
    hint
  }));
}

export function examplesForCapabilities(capabilities: CapabilityItem[]): string[] {
  const allowed = new Set(capabilities.filter((c) => c.allowed).map((c) => c.id));
  return AI_EXAMPLES.filter((example) => exampleAllowed(example, allowed)).map((example) => example.question);
}
