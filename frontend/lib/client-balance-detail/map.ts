import type { ClientBalanceLedgerResponse, ClientLedgerRow } from "@/lib/client-balance-ledger-types";
import type { BalanceDetailCard, BalanceDetailCustomer, BalanceDetailRow } from "./types";
import { parseLedgerKpiAmount } from "@/lib/ledger-kpi-payment-triple";

function paymentMethodLabel(r: ClientLedgerRow): string {
  const pay = (r.payment_type ?? "").trim();
  const ord = (r.order_payment_method_label ?? "").trim();
  if (r.row_kind === "payment" && ord && pay && pay !== ord) return `${pay} · заказ: ${ord}`;
  return pay || ord;
}

export function mapCustomer(data: ClientBalanceLedgerResponse): BalanceDetailCustomer {
  const c = data.client;
  return {
    id: c.id,
    name: c.name,
    phone: c.phone?.trim() ?? "",
    territory: c.territory_label?.trim() ?? "—"
  };
}

function parseAmount(s: string | null | undefined): number {
  return parseLedgerKpiAmount(s);
}

/** «Оплата (1691)» / kod emas — ekranda faqat tur nomi. */
function ledgerTypeName(label: string | null | undefined): string {
  const raw = (label ?? "").trim();
  const stripped = raw.replace(/\s*[\[(][^)\]]+[)\]]\s*$/, "").trim();
  return stripped || raw || "—";
}

function cardFromPaymentTypes(
  id: string,
  title: string,
  amount: number,
  paymentByType: { label: string; amount: string }[],
  agentId: number | null,
  directionId: number | null = null
): BalanceDetailCard {
  const paymentSubLines = paymentByType
    .map((line) => ({ label: line.label.trim() || "—", amount: parseAmount(line.amount) }))
    .filter((line) => Math.abs(line.amount) > 0.009);
  let cash = 0;
  let transfer = 0;
  let terminal = 0;
  for (const line of paymentSubLines) {
    const t = line.label.toLowerCase();
    if (t.includes("naqd") || t.includes("налич") || t.includes("cash") || t.includes("нал")) cash += line.amount;
    else if (t.includes("perech") || t.includes("переч") || t.includes("transfer")) transfer += line.amount;
    else if (t.includes("terminal") || t.includes("термин") || t.includes("пласт") || t.includes("карт"))
      terminal += line.amount;
  }
  return { id, title, amount, oldDebtIncome: 0, cash, transfer, terminal, paymentSubLines, agentId, directionId };
}

function mapAgentSourceCards(data: ClientBalanceLedgerResponse) {
  return data.agent_cards.map((ac) => ({
    key: String(ac.agent_id ?? "null"),
    title: ac.agent_name,
    debt: ac.ledger_general_debt_total,
    pay: ac.ledger_general_payment_total,
    payment_by_type: ac.payment_by_type,
    agentId: ac.agent_id,
    directionId: null as number | null
  }));
}

function mapDirectionSourceCards(
  directionCards: NonNullable<ClientBalanceLedgerResponse["direction_cards"]>
) {
  return directionCards.map((dc) => ({
    key: `dir:${dc.trade_direction_id ?? "null"}`,
    title: dc.direction_name,
    debt: dc.ledger_general_debt_total,
    pay: dc.ledger_general_payment_total,
    payment_by_type: dc.payment_by_type,
    agentId: null as number | null,
    directionId: dc.trade_direction_id
  }));
}

/** Soxta «Наличные = net» qatorini yashirish — asosiy summani takrorlaydi. */
function realPaymentSubLines(
  paymentByType: { label: string; amount: string }[],
  cardNet: number
): { label: string; amount: string }[] {
  return paymentByType.filter((line) => {
    const label = line.label.trim().toLowerCase();
    const amt = parseAmount(line.amount);
    if (Math.abs(amt) < 0.009) return false;
    const fakeCash =
      (label.includes("налич") || label === "naxt" || label === "naqd") &&
      Math.abs(amt - cardNet) < 0.009;
    return !fakeCash;
  });
}

/** Faqat bog‘langan направление (id != null) bo‘lsa direction cards; aks holda agent. */
export function mapBalanceCards(
  data: ClientBalanceLedgerResponse,
  showGeneral: boolean
): BalanceDetailCard[] {
  const cards: BalanceDetailCard[] = [];
  const directionCards = data.direction_cards;
  const hasLinkedDirection =
    Array.isArray(directionCards) &&
    directionCards.some((dc) => dc.trade_direction_id != null);
  const sourceCards = hasLinkedDirection
    ? mapDirectionSourceCards(directionCards)
    : mapAgentSourceCards(data);

  const generalNet = parseAmount(data.ledger_net_balance ?? data.account_balance);

  if (showGeneral) {
    const byType = new Map<string, number>();
    for (const ac of sourceCards) {
      const acNet = parseAmount(ac.pay) - parseAmount(ac.debt);
      for (const line of realPaymentSubLines(ac.payment_by_type, acNet)) {
        const label = line.label.trim() || "Naxt";
        byType.set(label, (byType.get(label) ?? 0) + parseAmount(line.amount));
      }
    }
    const typeLines = [...byType.entries()].map(([label, amount]) => ({ label, amount: String(amount) }));
    cards.push(cardFromPaymentTypes("main", "Общий", generalNet, typeLines, null, null));
  }

  for (const ac of sourceCards) {
    const gd = parseAmount(ac.debt);
    const gp = parseAmount(ac.pay);
    const net = gp - gd;
    cards.push(
      cardFromPaymentTypes(
        ac.key,
        ac.title,
        net,
        realPaymentSubLines(ac.payment_by_type, net),
        ac.agentId,
        ac.directionId
      )
    );
  }
  return cards;
}

export function mapLedgerRow(r: ClientLedgerRow, tab: "overall" | "detailed"): BalanceDetailRow {
  const debtRaw = parseAmount(r.debt_amount);
  const payRaw = parseAmount(r.payment_amount);
  const debt = tab === "overall" ? (debtRaw !== 0 ? Math.abs(debtRaw) : 0) : debtRaw;
  // Manfiy to'lov ham «Оплата» da turadi. Oldin 0 qilinib, qator bo'sh chiqardi.
  const payment = payRaw;

  return {
    key: `${r.row_kind}-${r.order_id ?? ""}-${r.payment_id ?? ""}-${r.sort_at}`,
    raw: r,
    createdAt: r.sort_at,
    typeLabel: ledgerTypeName(r.type_label),
    docNumber: r.order_number?.trim() ?? "",
    operationName: ledgerTypeName(r.type_label),
    orderType:
      r.order_kind_label ??
      (r.entry_kind === "refund" || (r.type_label ?? "").startsWith("Возврат")
        ? "Возврат"
        : r.row_kind === "payment"
          ? "Оплата"
          : "Заказ"),
    consignment: r.is_consignment === true,
    debt,
    payment,
    balanceAfter: r.balance_after != null ? parseAmount(r.balance_after) : null,
    paymentMethod: paymentMethodLabel(r),
    agent: r.agent_name?.trim() ?? "",
    expeditor: r.expeditor_name?.trim() ?? "",
    cashbox: r.cash_desk_name?.trim() ?? "",
    comment: r.note?.trim() ?? "",
    txComment: r.comment_transaction?.trim() ?? "",
    createdBy: r.created_by_display?.trim() ?? r.created_by_login?.trim() ?? "",
    isSystem: r.entry_kind === "client_expense" || r.operation_type_code === "2"
  };
}

export function ledgerTotalsFromRows(rows: BalanceDetailRow[]) {
  let debt = 0;
  let payment = 0;
  for (const r of rows) {
    if (r.debt !== 0) debt -= Math.abs(r.debt);
    if (r.payment > 0) payment += r.payment;
  }
  return { debt, payment, net: debt + payment };
}

export function filterOptionsFromRows(rows: ClientLedgerRow[]) {
  const agents = new Set<string>();
  const expeditors = new Set<string>();
  const cashboxes = new Set<string>();
  const creators = new Set<string>();
  for (const r of rows) {
    if (r.agent_name?.trim()) agents.add(r.agent_name.trim());
    if (r.expeditor_name?.trim()) expeditors.add(r.expeditor_name.trim());
    if (r.cash_desk_name?.trim()) cashboxes.add(r.cash_desk_name.trim());
    const cb = r.created_by_display?.trim() || r.created_by_login?.trim();
    if (cb) creators.add(cb);
  }
  return {
    agents: [...agents].sort(),
    expeditors: [...expeditors].sort(),
    cashboxes: [...cashboxes].sort(),
    creators: [...creators].sort()
  };
}
