import { Prisma } from "@prisma/client";
import { supervisorDisplayNameOrNull } from "../access/access-supervisor-display";
import { agentInclude } from "./client-balances.constants";
import {
  mergeLedgerWithUnpaidDelivered,
  type DeliveryDebtInfo,
  type UnpaidDeliveredOrderRow
} from "./client-balances.delivery";
import type { ClientDebtSplit } from "./client-debt-by-agent";
import { paymentAmountsForOrderDebtByMethod } from "./client-balances.payments.util";
import type { ClientBalancePaymentTypeSummary, ClientBalanceRow } from "./client-balances.types";
import {
  resolvePaymentMethodRefToLabel,
  type PaymentMethodEntryDto
} from "../tenant-settings/finance-refs";
import { tradeDirectionDisplayFromRef } from "../sales-directions/trade-direction-display.pure";

function agentTradeDirectionLabel(
  ag: {
    trade_direction?: string | null;
    trade_direction_row?: { name: string; code?: string | null } | null;
  } | null
): string | null {
  return tradeDirectionDisplayFromRef(
    ag?.trade_direction_row
      ? { name: ag.trade_direction_row.name, code: ag.trade_direction_row.code ?? null }
      : null,
    ag?.trade_direction ?? null
  );
}

export function mapClientRow(
  c: {
    id: number;
    name: string;
    is_active: boolean;
    legal_name: string | null;
    client_code: string | null;
    inn: string | null;
    phone: string | null;
    license_until: Date | null;
    agent: Prisma.UserGetPayload<{ select: (typeof agentInclude)["select"] }> | null;
    client_balances: { balance: Prisma.Decimal }[];
  },
  paymentAmounts: ClientBalancePaymentTypeSummary[],
  lastPay: Date | undefined,
  lastOrd: Date | undefined,
  balanceOverride: Prisma.Decimal | null,
  deliveryOverride: DeliveryDebtInfo | null,
  /** «По клиентам»: yetkazilgan, lekin zakaz bo‘yicha to‘lanmagan — balans ustiga */
  unpaidDeliveredBlend?: DeliveryDebtInfo | null,
  debtSplit?: ClientDebtSplit | null,
  /** «Баланс на дату»: kechikish va to‘lovdan keyingi kunlar shu sanaga nisbatan. */
  asOf?: Date | null
): ClientBalanceRow {
  const ledgerBal = c.client_balances[0]?.balance ?? new Prisma.Decimal(0);
  let bal: Prisma.Decimal;
  if (deliveryOverride) {
    bal = deliveryOverride.debt.neg();
  } else {
    const base = balanceOverride ?? ledgerBal;
    bal = mergeLedgerWithUnpaidDelivered(base, unpaidDeliveredBlend ?? undefined);
  }
  const balStr = bal.toString();

  const ag = c.agent;
  const td = agentTradeDirectionLabel(ag);

  const clock = asOf?.getTime() ?? Date.now();
  const daySpan = (from: Date) => {
    const days = Math.floor((clock - from.getTime()) / 86400000);
    return days >= 0 ? days : null;
  };
  const onOrBefore = (d: Date | null | undefined) =>
    d != null && (asOf == null || d.getTime() <= asOf.getTime()) ? d : null;
  const firstDel =
    onOrBefore(deliveryOverride?.firstDel) ??
    (unpaidDeliveredBlend && unpaidDeliveredBlend.debt.gt(0) ? onOrBefore(unpaidDeliveredBlend.firstDel) : null);
  let daysOver: number | null = null;
  if (firstDel) daysOver = daySpan(firstDel);
  else if (c.license_until) daysOver = daySpan(c.license_until);

  let daysSincePay: number | null = null;
  if (lastPay) daysSincePay = daySpan(lastPay);

  const tags: string[] = [];
  if (ag?.name) tags.push(ag.name);

  const lastOrdOut =
    onOrBefore(deliveryOverride?.lastDel) ??
    (unpaidDeliveredBlend && unpaidDeliveredBlend.debt.gt(0) ? onOrBefore(unpaidDeliveredBlend.lastDel) : null) ??
    onOrBefore(lastOrd);

  return {
    client_id: c.id,
    client_code: c.client_code,
    name: c.name,
    is_active: c.is_active,
    legal_name: c.legal_name,
    agent_id: ag?.id ?? null,
    agent_name: ag?.name ?? null,
    agent_code: ag?.code ?? null,
    agent_tags: tags,
    supervisor_name: supervisorDisplayNameOrNull(ag?.supervisor),
    trade_direction: td,
    inn: c.inn,
    phone: c.phone,
    license_until: c.license_until?.toISOString() ?? null,
    days_overdue: daysOver,
    last_order_at: lastOrdOut?.toISOString() ?? null,
    last_payment_at: lastPay?.toISOString() ?? null,
    days_since_payment: daysSincePay,
    balance: balStr,
    legacy_debt: debtSplit ? debtSplit.legacy_debt.toString() : null,
    current_debt: debtSplit ? debtSplit.current_debt.toString() : null,
    legacy_agent_names: debtSplit?.legacy_agent_names ?? null,
    current_agent_name: debtSplit?.current_agent_name ?? null,
    payment_amounts: paymentAmounts
  };
}

export function mapDeliveryOrderRow(
  c: {
    id: number;
    name: string;
    is_active: boolean;
    legal_name: string | null;
    client_code: string | null;
    inn: string | null;
    phone: string | null;
    license_until: Date | null;
    agent: Prisma.UserGetPayload<{ select: (typeof agentInclude)["select"] }> | null;
    client_balances: { balance: Prisma.Decimal }[];
  },
  od: UnpaidDeliveredOrderRow,
  sprLabels: string[],
  paymentMethodEntries: PaymentMethodEntryDto[],
  lastPay: Date | undefined,
  asOf?: Date | null
): ClientBalanceRow {
  const ag = c.agent;
  const td = agentTradeDirectionLabel(ag);
  const tags: string[] = [];
  if (ag?.name) tags.push(ag.name);

  const clock = asOf?.getTime() ?? Date.now();
  const daySpan = (from: Date) => {
    const days = Math.floor((clock - from.getTime()) / 86400000);
    return days >= 0 ? days : null;
  };
  const daysOver = od.delivered_at ? daySpan(od.delivered_at) : null;
  const daysSincePay = lastPay ? daySpan(lastPay) : null;

  return {
    client_id: c.id,
    client_code: c.client_code,
    name: c.name,
    is_active: c.is_active,
    legal_name: c.legal_name,
    agent_id: ag?.id ?? null,
    agent_name: ag?.name ?? null,
    agent_code: ag?.code ?? null,
    agent_tags: tags,
    supervisor_name: supervisorDisplayNameOrNull(ag?.supervisor),
    trade_direction: td,
    inn: c.inn,
    phone: c.phone,
    license_until: c.license_until?.toISOString() ?? null,
    days_overdue: daysOver,
    last_order_at: od.delivered_at?.toISOString() ?? null,
    last_payment_at: lastPay?.toISOString() ?? null,
    days_since_payment: daysSincePay,
    balance: od.unpaid.neg().toString(),
    payment_amounts: paymentAmountsForOrderDebtByMethod(
      sprLabels,
      paymentMethodEntries,
      od.payment_method_ref,
      od.unpaid
    ),
    delivery_order_id: od.order_id,
    delivery_order_number: od.order_number,
    order_id: od.order_id
  };
}
