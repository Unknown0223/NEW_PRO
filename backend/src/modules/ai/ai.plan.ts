/**
 * AI Assistant — intent + slotlardan bajarilish planini tuzish (pure).
 *
 * Plan faqat registrdagi tool’lardan iborat bo‘ladi (allow-list).
 */
import { addDays, monthEnd, tashkentToday } from "./ai.dates";
import { detectIntent, extractSlots, isKnownIntent, isWriteIntent } from "./ai.intent";
import { pNum, pStr } from "./ai.tool";
import { buildWriteDraft } from "./ai.plan.write";
import type { AiParams, AiPlan, AiSlots, AiToolCall } from "./ai.types";

export type AiPlanResult = AiPlan & {
  /** Foydalanuvchidan so‘ralishi kerak bo‘lgan maydonlar. */
  missing: string[];
  /** Write tool uchun obyektni topish kerak: product | client | staff. */
  resolve?: { kind: "product" | "client" | "staff" | "order"; query: string };
};

const MAX_CALLS = 4;

function defaultPeriod(slots: AiSlots, days = 7): { from: string; to: string } {
  const today = tashkentToday();
  return { from: slots.from ?? addDays(slots.to ?? today, -(days - 1)), to: slots.to ?? today };
}

function withLimit(slots: AiSlots, fallback = 30): number {
  return Math.min(100, Math.max(1, slots.limit ?? fallback));
}

function readCall(tool: string, params: AiParams): AiToolCall {
  return { tool, params };
}

function buildReadCalls(intent: string, slots: AiSlots): AiToolCall[] {
  const period = defaultPeriod(slots);
  const limit = withLimit(slots);
  const search = slots.search;

  switch (intent) {
    case "overview":
      return [
        readCall("dashboard.stats", {}),
        readCall("sales.summary", { from: period.from, to: period.to }),
        readCall("finance.receivables", { limit: 20 }),
        readCall("finance.cash_desks", {})
      ];
    case "dashboard.stats":
      return [readCall("dashboard.stats", {})];
    case "dashboard.finance":
      return [readCall("dashboard.finance", {})];
    case "sales.summary":
      return [
        readCall("sales.summary", { from: period.from, to: period.to }),
        readCall("sales.trend", { from: period.from, to: period.to })
      ];
    case "sales.trend":
      return [readCall("sales.trend", { from: period.from, to: period.to })];
    case "sales.by_agent":
      return [readCall("sales.by_agent", { from: period.from, to: period.to, limit })];
    case "sales.by_product":
      return [readCall("sales.by_product", { from: period.from, to: period.to, limit })];
    case "sales.by_client":
      return [readCall("sales.by_client", { from: period.from, to: period.to, limit })];
    case "returns.list":
      return [readCall("returns.list", { from: period.from, to: period.to, limit })];
    case "orders.detail":
      return [readCall("orders.detail", { order_id: slots.order_id })];
    case "returns.detail":
      return [readCall("returns.detail", { return_id: slots.return_id })];
    case "consignment.list":
      return [readCall("consignment.list", { from: period.from, to: period.to, limit })];
    case "branch.stats":
      return [readCall("branch.stats", { branch_id: slots.branch_id, limit })];
    case "tabel.list": {
      const base = slots.to ?? tashkentToday();
      return [readCall("tabel.list", { year: slots.year ?? Number(base.slice(0, 4)), month: slots.month ?? Number(base.slice(5, 7)), search })];
    }
    case "kpi.plan":
      return [readCall("kpi.plan", { from: period.from, to: period.to, limit })];
    case "price.matrix":
      return [readCall("price.matrix", { search, limit })];
    case "price.as-of":
      return [readCall("price.as-of", { search, as_of: slots.from, limit })];
    case "inventory.turnover":
      return [readCall("inventory.turnover", { from: period.from, to: period.to, limit })];
    case "reports.visits":
      return [readCall("reports.visits", { from: period.from, to: period.to, limit })];
    case "tabel.marks":
      return [readCall("tabel.marks", { year: slots.year ?? Number(tashkentToday().slice(0, 4)), month: slots.month ?? Number(tashkentToday().slice(5, 7)), search })];
    case "stock.transfer":
      return [readCall("stock.transfer", { from: period.from, to: period.to, limit })];
    case "finance.receivables":
      return [readCall("finance.receivables", { limit, search })];
    case "finance.cashflow":
      /* API cash_desk_id talab qiladi — avval kassalar, keyin birinchi kassa bilan hisobot. */
      return [
        readCall("finance.cash_desks", {}),
        readCall("finance.cashflow", { from: period.from, to: period.to })
      ];
    case "finance.expenses":
      return [
        readCall("finance.expenses", { from: period.from, to: period.to, limit }),
        readCall("finance.expenses_summary", { from: period.from, to: period.to })
      ];
    case "finance.expenses_summary":
      return [readCall("finance.expenses_summary", { from: period.from, to: period.to })];
    case "finance.pnl":
      return [readCall("finance.pnl", { from: period.from, to: period.to })];
    case "finance.cash_desks":
      return [readCall("finance.cash_desks", {})];
    case "orders.list":
      return [readCall("orders.list", { limit, search, status: slots.status })];
    case "payments.list":
      return [readCall("payments.list", { limit, from: slots.from, to: slots.to })];
    case "clients.list":
      return [readCall("clients.list", { limit, search })];
    case "products.list":
      return [readCall("products.list", { limit, search })];
    case "stock.balances":
      return [readCall("stock.balances", { limit, search })];
    case "staff.list":
      return [readCall("staff.list", { limit, search, staffKind: slots.staffKind ?? "agent" })];
    case "tasks.list":
      return [readCall("tasks.list", { limit, search })];
    case "access.users":
      return [readCall("access.users", { limit, search })];
    case "bonus.rules":
      return [readCall("bonus.rules", { limit, search })];
    case "payroll.list": {
      const base = slots.to ?? tashkentToday();
      return [readCall("payroll.list", { year: Number(base.slice(0, 4)), month: Number(base.slice(5, 7)), search })];
    }
    case "export.table":
      return [readCall("sales.summary", { from: period.from, to: period.to })];
    default:
      return [];
  }
}


function buildBuiltPlan(
  intent: string,
  slots: AiSlots,
  question: string,
  source: "rules" | "llm"
): BuiltPlan {
  const write = isWriteIntent(intent);
  if (write) {
    const draft = buildWriteDraft(intent, slots, question);
    const params = Object.fromEntries(Object.entries(draft.params).filter(([, value]) => value !== undefined));
    return {
      intent,
      slots,
      write: true,
      plan: {
        intent,
        source,
        calls: draft.tool ? [{ tool: draft.tool, params }] : [],
        missing: draft.missing,
        resolve: draft.resolve,
        note: draft.missing.length ? `Aniqlashtirish kerak: ${draft.missing.join(", ")}` : undefined
      }
    };
  }
  const calls = buildReadCalls(intent, slots).slice(0, MAX_CALLS);
  return {
    intent,
    slots,
    write: false,
    plan: {
      intent,
      source,
      calls,
      missing: calls.length ? [] : ["savol mavzusi (savdo, qarz, mijoz, xodim va h.k.)"]
    }
  };
}

/** Savol → intent + slot + plan. */
export function planFromQuestion(question: string, today: string = tashkentToday()): BuiltPlan {
  const match = detectIntent(question);
  const slots = extractSlots(question, today);
  return buildBuiltPlan(match.intent, slots, question, "rules");
}

/** LLM taklifini rules builder orqali tekshirilgan planga aylantiradi. */
export function planFromLlmProposal(
  question: string,
  proposal: { intent: string; params: Record<string, unknown> },
  today: string = tashkentToday()
): BuiltPlan | null {
  if (!isKnownIntent(proposal.intent)) return null;
  const slots = slotsFromParams(extractSlots(question, today), proposal.params);
  return buildBuiltPlan(proposal.intent, slots, question, "llm");
}

/** Plan parametrlarini tekshirish (write uchun qo‘shimcha). */
export function planPeriod(plan: AiPlanResult): { from?: string; to?: string } {
  for (const call of plan.calls) {
    const from = pStr(call.params, "from");
    const to = pStr(call.params, "to");
    if (from || to) return { from, to };
  }
  const year = pNum(plan.calls[0]?.params ?? {}, "year");
  const month = pNum(plan.calls[0]?.params ?? {}, "month");
  if (year && month) {
    const from = `${year}-${String(month).padStart(2, "0")}-01`;
    return { from, to: monthEnd(from) };
  }
  return {};
}
