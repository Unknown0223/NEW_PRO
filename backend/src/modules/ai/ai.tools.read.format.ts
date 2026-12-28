/**
 * AI Assistant — savdo yakuni, qarzdorlik, kassa oqimi formatlari (uz/ru).
 */
import { formatPeriodLabel } from "./ai.dates";
import { genericTable, pickRows, rawTable } from "./ai.format";
import { answerLocale } from "./ai.locale";
import { money, truncate } from "./ai.text";
import { pStr } from "./ai.tool";

function periodLabel(params: Record<string, unknown>): string {
  return formatPeriodLabel({ from: pStr(params, "from"), to: pStr(params, "to") });
}

function salesCopy() {
  if (answerLocale() === "ru") {
    return {
      title: "Итог продаж",
      orders: "Заказы",
      sales: "Продажи",
      pay: "Оплата",
      ret: "Возврат",
      net: "Чистая выручка",
      agent: "Агент",
      metric: "Показатель",
      value: "Значение",
      summary: (orders: unknown, sales: string, net: string) =>
        `Заказы: ${orders ?? 0} · продажи: ${sales} · чистые: ${net}`
    };
  }
  return {
    title: "Savdo yakuni",
    orders: "Buyurtma",
    sales: "Savdo",
    pay: "To‘lov",
    ret: "Vozvrat",
    net: "Sof tushum",
    agent: "Agent",
    metric: "Ko‘rsatkich",
    value: "Qiymat",
    summary: (orders: unknown, sales: string, net: string) =>
      `Buyurtma: ${orders ?? 0} ta · savdo: ${sales} · sof: ${net}`
  };
}

/** `{data:[total], agents:[...]}` — savdo yakuni. Agent yo‘q bo‘lsa ko‘rsatkichlar. */
export function formatSalesSummary(payload: unknown): ReturnType<typeof rawTable> {
  const copy = salesCopy();
  const obj = (payload ?? {}) as {
    data?: Array<Record<string, unknown>>;
    agents?: Array<Record<string, unknown>>;
  };
  const total = obj.data?.[0] ?? {};
  const metrics: Array<[string, string]> = [
    [copy.orders, String(total.order_count ?? 0)],
    [copy.sales, money(total.total_sum)],
    [copy.pay, money(total.payment_sum)],
    [copy.ret, money(total.return_amount)],
    [copy.net, money(total.net_revenue)]
  ];
  const agents = (obj.agents ?? []).slice(0, 10);
  const summary = copy.summary(total.order_count ?? 0, money(total.total_sum), money(total.net_revenue));
  if (!agents.length) {
    return {
      title: copy.title,
      summary,
      columns: [copy.metric, copy.value],
      rows: metrics.map(([label, value]) => [label, value]),
      metrics,
      source: "/reports/sales"
    };
  }
  return {
    title: copy.title,
    summary,
    columns: [copy.agent, copy.orders, copy.sales],
    rows: agents.map((agent) => [
      String(agent.agent_name ?? "—"),
      String(agent.order_count ?? 0),
      money(agent.total_sum)
    ]),
    metrics,
    source: "/reports/sales"
  };
}

export function formatSalesSummaryPeriod(payload: unknown, params: Record<string, unknown>): ReturnType<typeof rawTable> {
  const table = formatSalesSummary(payload);
  const period = periodLabel(params);
  return { ...table, summary: `${table.summary}${period ? ` (${period})` : ""}` };
}

export function formatReceivables(payload: unknown, maxRows = 50): ReturnType<typeof rawTable> {
  const ru = answerLocale() === "ru";
  const rows = pickRows(payload);
  const debtors = rows.filter((row) => Number(row.outstanding ?? 0) > 0);
  const total = debtors.reduce((acc, row) => acc + Number(row.outstanding ?? 0), 0);
  return rawTable({
    title: ru ? "Должники" : "Qarzdorlik",
    summary: ru
      ? `Всего долг: ${money(total)} · ${debtors.length} клиентов`
      : `Jami qarz: ${money(total)} · ${debtors.length} ta mijoz`,
    columns: ru ? ["Клиент", "Телефон", "Долг", "Кредитный лимит"] : ["Mijoz", "Telefon", "Qarz", "Kredit limiti"],
    rows: debtors.map((row) => [
      truncate(String(row.name ?? "—"), 40),
      String(row.phone ?? "—"),
      money(row.outstanding),
      money(row.credit_limit)
    ]),
    maxRows,
    source: "/reports/client-receivables"
  });
}

/** Kassa pul oqimi hisoboti → ochilish / kirim / chiqim / yopilish. */
export function formatCashFlow(payload: unknown): ReturnType<typeof rawTable> {
  const ru = answerLocale() === "ru";
  const p = (payload ?? {}) as {
    date_from?: string;
    date_to?: string;
    cash_desk?: { name?: string };
    summary?: Record<string, { terminal?: string; cash?: string; total?: string }>;
    rows?: Array<{ label?: string; terminal?: string; cash?: string; total?: string }>;
  };
  const desk = p.cash_desk?.name ? ` — ${p.cash_desk.name}` : "";
  const period =
    p.date_from && p.date_to ? `${p.date_from} — ${p.date_to}` : periodLabel({ from: p.date_from, to: p.date_to });
  const title = `${ru ? "Движение денег" : "Pul oqimi"}${desk}`;
  const columns = ru
    ? ["Показатель", "Терминал", "Наличные", "Итого"]
    : ["Ko‘rsatkich", "Terminal", "Naqd", "Jami"];
  const labels = ru
    ? { opening: "Открытие", income: "Приход", expense: "Расход", closing: "Закрытие", fallback: "Движение кассы" }
    : { opening: "Ochilish", income: "Kirim", expense: "Chiqim", closing: "Yopilish", fallback: "Kassa oqimi" };
  const moneyRow = (label: string, m?: { terminal?: string; cash?: string; total?: string }) => [
    label,
    money(m?.terminal),
    money(m?.cash),
    money(m?.total)
  ];
  if (p.summary) {
    return rawTable({
      title,
      summary: period || labels.fallback,
      columns,
      rows: [
        moneyRow(labels.opening, p.summary.opening),
        moneyRow(labels.income, p.summary.income),
        moneyRow(labels.expense, p.summary.expense),
        moneyRow(labels.closing, p.summary.closing)
      ],
      source: "/reports/cash-flow"
    });
  }
  if (Array.isArray(p.rows) && p.rows.length) {
    return rawTable({
      title,
      summary: period || labels.fallback,
      columns,
      rows: p.rows.map((r) => [String(r.label ?? "—"), money(r.terminal), money(r.cash), money(r.total)]),
      source: "/reports/cash-flow"
    });
  }
  return genericTable(payload, { title, maxRows: 50, source: "/reports/cash-flow" });
}
