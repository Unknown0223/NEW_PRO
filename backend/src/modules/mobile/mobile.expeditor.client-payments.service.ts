/**
 * Mobil ekspeditor — mijoz kartochkasidan to'lov:
 * umumiy (zakazsiz) yoki tanlangan yopilmagan zakaz.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { appendClientAuditLog } from "../clients/clients.service";
import { invalidateDashboard } from "../../lib/redis-cache";
import {
  paymentMethodStorageKey,
  paymentTypeStorageKeysFromMethodEntries
} from "../tenant-settings/finance-refs";
import { loadPaymentMethodEntriesForResolve } from "../tenant-settings/tenant-settings.profile.read";
import { loadDeliveryDebtByClient } from "../client-balances/client-balances.delivery";
import { listOpenOrdersForAllocation } from "../payments/payment-allocations.open";
import { loadExpeditorMobileConfig } from "./mobile.expeditor.orders.service";
import {
  expeditorPaymentsEnabled,
  filterExpeditorPaymentMethods,
  type ExpeditorPaymentMethodDto
} from "./mobile.expeditor.payments.service";
import {
  capExpeditorPaymentAmount,
  cashThenConsignmentRows
} from "./expeditor-client-scope.pure";

async function clientOutstandingDebt(tenantId: number, clientId: number): Promise<number> {
  const map = await loadDeliveryDebtByClient(tenantId, [clientId]);
  const info = map.get(clientId);
  return info ? Math.max(0, Number(info.debt)) : 0;
}

async function pendingClientPayments(tenantId: number, clientId: number): Promise<number> {
  const agg = await prisma.payment.aggregate({
    where: {
      tenant_id: tenantId,
      client_id: clientId,
      deleted_at: null,
      entry_kind: "payment",
      workflow_status: "pending_confirmation"
    },
    _sum: { amount: true }
  });
  return Number(agg._sum.amount ?? 0);
}

function mapMethods(
  entries: Awaited<ReturnType<typeof loadPaymentMethodEntriesForResolve>>
): ExpeditorPaymentMethodDto[] {
  return entries
    .filter((e) => e.active !== false)
    .map((e) => ({
      id: e.id,
      name: e.name,
      code: e.code,
      payment_type: paymentMethodStorageKey(e),
      currency_code: e.currency_code
    }));
}

export async function getMobileExpeditorClientPaymentContext(
  tenantId: number,
  expeditorUserId: number,
  clientId: number
) {
  const cfg = await loadExpeditorMobileConfig(tenantId, expeditorUserId);
  if (!expeditorPaymentsEnabled(cfg)) throw new Error("PAYMENT_DISABLED");

  const client = await prisma.client.findFirst({
    where: { id: clientId, tenant_id: tenantId },
    select: { id: true, name: true, agent_id: true }
  });
  if (!client) throw new Error("NOT_FOUND");

  const entries = await loadPaymentMethodEntriesForResolve(tenantId);
  const methods = filterExpeditorPaymentMethods(
    mapMethods(entries),
    cfg.expeditor?.allowed_payment_method_ids
  );

  const open = await listOpenOrdersForAllocation(tenantId, { client_id: clientId, mode: "none" });
  const unpaid_orders = cashThenConsignmentRows(open).map((o) => ({
      order_id: o.order_id,
      number: o.order_number,
      outstanding: Number(o.outstanding),
      is_consignment: o.is_consignment,
      created_at: o.created_at
    }));

  const clientDebt = await clientOutstandingDebt(tenantId, clientId);
  const pendingTotal = await pendingClientPayments(tenantId, clientId);
  const maxPayable = Math.max(0, clientDebt - pendingTotal);

  return {
    client_id: client.id,
    client_name: client.name,
    client_debt: clientDebt,
    pending_total: pendingTotal,
    max_payable: maxPayable,
    unpaid_orders,
    currency_symbol: cfg.expeditor?.currency_symbol ?? "so'm",
    payment_methods: methods,
    strict_payment_method: cfg.expeditor?.delivery_payment_method_strict === true
  };
}

export async function createMobileExpeditorClientPayment(
  tenantId: number,
  expeditorUserId: number,
  clientId: number,
  input: { payment_type: string; amount: number; note?: string | null; order_id?: number | null }
) {
  const cfg = await loadExpeditorMobileConfig(tenantId, expeditorUserId);
  if (!expeditorPaymentsEnabled(cfg)) throw new Error("PAYMENT_DISABLED");

  const client = await prisma.client.findFirst({
    where: { id: clientId, tenant_id: tenantId },
    select: { id: true, agent_id: true }
  });
  if (!client) throw new Error("NOT_FOUND");

  const entries = await loadPaymentMethodEntriesForResolve(tenantId);
  const allowedKeys = new Set(paymentTypeStorageKeysFromMethodEntries(entries));
  const methods = filterExpeditorPaymentMethods(
    mapMethods(entries),
    cfg.expeditor?.allowed_payment_method_ids
  );
  const pt = input.payment_type.trim();
  if (!pt || !allowedKeys.has(pt)) throw new Error("BAD_PAYMENT_TYPE");
  if (cfg.expeditor?.allowed_payment_method_ids?.length) {
    const methodOk = methods.some((m) => m.payment_type === pt);
    if (!methodOk) throw new Error("BAD_PAYMENT_TYPE");
  }

  const clientDebt = await clientOutstandingDebt(tenantId, clientId);
  const pendingTotal = await pendingClientPayments(tenantId, clientId);
  let maxPayable = Math.max(0, clientDebt - pendingTotal);

  let orderId: number | null = null;
  if (input.order_id != null && input.order_id > 0) {
    const open = await listOpenOrdersForAllocation(tenantId, { client_id: clientId, mode: "none" });
    const found = open.find((o) => o.order_id === input.order_id);
    if (!found) throw new Error("BAD_ORDER");
    orderId = found.order_id;
    maxPayable = Math.min(maxPayable, Number(found.outstanding));
  }

  const amount = capExpeditorPaymentAmount(input.amount, maxPayable);
  if (amount <= 0) throw new Error("BAD_AMOUNT");

  const { collectCashDeskIdsForUsers } = await import("../linkage/linkage.cash-desk-ids");
  const deskIds = await collectCashDeskIdsForUsers(tenantId, [expeditorUserId]);
  const now = new Date();
  const payment = await prisma.payment.create({
    data: {
      tenant_id: tenantId,
      client_id: clientId,
      order_id: orderId,
      amount: new Prisma.Decimal(amount),
      payment_type: pt,
      note: input.note?.trim() || null,
      created_by_user_id: expeditorUserId,
      cash_desk_id: deskIds[0] ?? null,
      workflow_status: "pending_confirmation",
      received_at: now,
      paid_at: null,
      confirmed_at: null,
      entry_kind: "payment",
      expeditor_user_id: expeditorUserId,
      ledger_agent_id: client.agent_id ?? null
    }
  });

  await appendClientAuditLog(tenantId, clientId, expeditorUserId, "client.payment", {
    payment_id: payment.id,
    amount,
    payment_type: pt,
    order_id: orderId,
    workflow_status: "pending_confirmation",
    source: "mobile_expeditor_client"
  });

  void invalidateDashboard(tenantId);

  return {
    payment_id: payment.id,
    amount,
    payment_type: pt,
    order_id: orderId,
    workflow_status: "pending_confirmation"
  };
}
