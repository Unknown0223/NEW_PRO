/**
 * Domain: Payments (kirim/chiqim, allocatsiya, batch).
 * Boundary: route → Zod + RBAC; servis → tranzaksiya, client audit, dashboard invalidatsiya.
 * Bog‘liq: `payments.route.ts`, `contracts/payments.schemas.ts`, `docs/domain-boundary.md`.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { appendClientAuditLog } from "../clients/clients.service";
import { appendTenantAuditEvent, AuditEntityType } from "../../lib/tenant-audit";
import { invalidateDashboard } from "../../lib/redis-cache";
import {
  allocatePayment,
  getPaymentAllocations,
  type AllocationMode,
  type PaymentAllocationRow
} from "./payment-allocations.service";
import { buildDiscountSettlementNote } from "./payment.discount-note";
import { notifyClientPayment, soon } from "../tg-app/tg-notify";
import { markPaymentAgentsDirty } from "../payroll/payroll-payment";

import type { CreatePaymentInput, PaymentListRow } from "./payment.query";
import {
  getPaymentDetail,
  mapPaymentToListRow,
  paymentListInclude,
  resolveLedgerAgentId
} from "./payment.query";
import {
  assertCashDeskAcceptsPurpose,
  finalizePaymentNumber,
  resolvePaymentDocNumber
} from "./payment.create.helpers";
import { postConfirmedPaymentAmount } from "./payment-balance.adapters";
export { createClientExpense } from "./payment.create.expense";
import { createClientExpense } from "./payment.create.expense";
import { resolveTradeDirectionIdForAgent } from "./payment-allocations.direction.pure";
import { resolveRequiredTradeDirectionForTenant } from "./trade-direction-tenant";

export async function createPayment(
  tenantId: number,
  input: CreatePaymentInput,
  actorUserId: number | null
): Promise<PaymentListRow> {
  const { normalizeClientUuid } = await import("../orders/domain/order-idempotency.pure");
  const clientUuid = normalizeClientUuid(input.client_uuid);
  if (clientUuid) {
    const existing = await prisma.payment.findFirst({
      where: { tenant_id: tenantId, client_uuid: clientUuid, deleted_at: null },
      include: paymentListInclude(tenantId)
    });
    if (existing) return mapPaymentToListRow(existing, tenantId);
  }

  const kind = input.entry_kind ?? "payment";
  if (kind === "client_expense") {
    return createClientExpense(tenantId, { ...input, client_uuid: clientUuid }, actorUserId);
  }

  const isDiscountSettlement = kind === "discount_settlement";

  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error("BAD_AMOUNT");
  }
  const pt = input.payment_type.trim();
  if (!pt) throw new Error("BAD_PAYMENT_TYPE");

  const client = await prisma.client.findFirst({
    where: { id: input.client_id, tenant_id: tenantId, merged_into_client_id: null }
  });
  if (!client) throw new Error("BAD_CLIENT");

  if (!isDiscountSettlement && input.order_id != null && input.order_id > 0) {
    const ord = await prisma.order.findFirst({
      where: { id: input.order_id, tenant_id: tenantId, client_id: input.client_id }
    });
    if (!ord) throw new Error("BAD_ORDER");
  }

  let cashDeskId: number | null = null;
  if (input.cash_desk_id != null && input.cash_desk_id > 0) {
    await assertCashDeskAcceptsPurpose(
      tenantId,
      input.cash_desk_id,
      isDiscountSettlement ? "discount_payment" : "client_payment"
    );
    cashDeskId = input.cash_desk_id;
  } else if (!isDiscountSettlement) {
    // Web «Оплаты клиентов» kassasiz saqlamasin — ro‘yxatda «—» chiqardi.
    throw new Error("CASH_DESK_REQUIRED");
  }

  let expeditorId: number | null = null;
  if (!isDiscountSettlement && input.expeditor_user_id != null && input.expeditor_user_id > 0) {
    const ex = await prisma.user.findFirst({ where: { id: input.expeditor_user_id, tenant_id: tenantId, is_active: true } });
    if (!ex) throw new Error("BAD_EXPEDITOR");
    expeditorId = ex.id;
  }

  const amountDec = new Prisma.Decimal(input.amount);
  const uid =
    actorUserId != null && Number.isFinite(actorUserId) && actorUserId > 0 ? actorUserId : null;

  let eventAt = new Date();
  if (input.paid_at != null && String(input.paid_at).trim()) {
    const parsed = new Date(String(input.paid_at).trim());
    if (!Number.isNaN(parsed.getTime())) {
      eventAt = parsed;
    }
  }

  let ledgerAgentId = await resolveLedgerAgentId(tenantId, input.ledger_agent_id, undefined, {
    requireActive: input.ledger_agent_allow_inactive ? false : true
  });
  const allocationAgentId = await resolveLedgerAgentId(tenantId, input.allocation_agent_id);

  const allocationOrderIds = (input.allocation_order_ids ?? []).filter(
    (id) => Number.isFinite(id) && id > 0
  );

  let orderAgentId: number | null = null;
  if (input.order_id != null && input.order_id > 0) {
    const ordAgent = await prisma.order.findFirst({
      where: { id: input.order_id, tenant_id: tenantId, client_id: input.client_id },
      select: { agent_id: true }
    });
    orderAgentId = ordAgent?.agent_id ?? null;
  }

  // ledger_agent berilmasa: avvalo zakaz/allocation agenti, oxirida mijoz agenti (muzlatiladi).
  if (ledgerAgentId == null) {
    if (orderAgentId != null && orderAgentId > 0) {
      ledgerAgentId = orderAgentId;
    } else if (allocationOrderIds.length > 0) {
      const ords = await prisma.order.findMany({
        where: {
          tenant_id: tenantId,
          client_id: input.client_id,
          id: { in: allocationOrderIds }
        },
        select: { agent_id: true }
      });
      const agents = [
        ...new Set(
          ords
            .map((o) => o.agent_id)
            .filter((id): id is number => id != null && Number.isFinite(id) && id > 0)
        )
      ];
      if (agents.length === 1) ledgerAgentId = agents[0]!;
    }
    if (ledgerAgentId == null && client.agent_id != null && client.agent_id > 0) {
      ledgerAgentId = client.agent_id;
    }
  }

  if (ledgerAgentId == null || ledgerAgentId < 1) {
    throw new Error("LEDGER_AGENT_REQUIRED");
  }

  let tradeDirectionId: number | null;
  if (input.trade_direction_id !== undefined) {
    tradeDirectionId = await resolveRequiredTradeDirectionForTenant(
      tenantId,
      input.trade_direction_id
    );
  } else {
    const ledgerAgent = await prisma.user.findFirst({
      where: { id: ledgerAgentId, tenant_id: tenantId },
      select: { trade_direction_id: true }
    });
    tradeDirectionId = resolveTradeDirectionIdForAgent(ledgerAgent);
  }

  const { assertFieldStaffBranchScopeForActor } = await import("../work-slots/work-slots.branch-scope");
  await assertFieldStaffBranchScopeForActor(tenantId, actorUserId, [
    client.agent_id,
    ledgerAgentId,
    allocationAgentId,
    orderAgentId
  ]);
  const allocationMode: AllocationMode =
    input.allocation_mode === "cash" || input.allocation_mode === "consignment"
      ? input.allocation_mode
      : "none";

  const autoDiscountNote = isDiscountSettlement
    ? await buildDiscountSettlementNote(tenantId, input.client_id, {
        order_id: input.order_id,
        allocation_order_ids: allocationOrderIds
      })
    : "";
  const userNote = input.note?.trim() || "";
  const paymentNote =
    isDiscountSettlement
      ? userNote && autoDiscountNote
        ? `${autoDiscountNote}. ${userNote}`
        : autoDiscountNote || userNote || null
      : userNote || null;

  const requestedNumber = resolvePaymentDocNumber(input.number);

  let row;
  try {
    row = await prisma.$transaction(async (tx) => {
      const p = await tx.payment.create({
        data: {
          tenant_id: tenantId,
          client_id: input.client_id,
          order_id: input.order_id != null && input.order_id > 0 ? input.order_id : null,
          amount: amountDec,
          payment_type: pt,
          note: paymentNote,
          created_by_user_id: uid,
          cash_desk_id: cashDeskId,
          workflow_status: "confirmed",
          paid_at: eventAt,
          received_at: eventAt,
          confirmed_at: eventAt,
          entry_kind: isDiscountSettlement ? "discount_settlement" : "payment",
          ledger_agent_id: ledgerAgentId,
          expeditor_user_id: expeditorId,
          number: requestedNumber,
          client_uuid: clientUuid,
          trade_direction_id: tradeDirectionId
        }
      });

      await finalizePaymentNumber(tx, p.id, requestedNumber);

      await postConfirmedPaymentAmount(tx, {
        tenantId,
        payment: p,
        note: isDiscountSettlement
          ? paymentNote ?? `Оплата скидки #${p.id}`
          : `Оплата #${p.id}${input.order_id ? ` (заказ #${input.order_id})` : ""}`,
        userId: uid
      });

      return tx.payment.findFirstOrThrow({
        where: { id: p.id },
        include: paymentListInclude(tenantId)
      });
    });
  } catch (e) {
    if (
      clientUuid &&
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      const existing = await prisma.payment.findFirst({
        where: { tenant_id: tenantId, client_uuid: clientUuid, deleted_at: null },
        include: paymentListInclude(tenantId)
      });
      if (existing) return mapPaymentToListRow(existing, tenantId);
    }
    throw e;
  }

  await appendClientAuditLog(
    tenantId,
    input.client_id,
    actorUserId,
    isDiscountSettlement ? "client.discount_payment" : "client.payment",
    {
      payment_id: row.id,
      amount: input.amount,
      payment_type: pt,
      order_id: input.order_id ?? null
    }
  );

  await appendTenantAuditEvent({
    tenantId,
    actorUserId,
    entityType: AuditEntityType.finance,
    entityId: String(row.id),
    action: "payment.create",
    payload: {
      payment_id: row.id,
      client_id: input.client_id,
      amount: input.amount,
      payment_type: pt,
      order_id: input.order_id ?? null,
      entry_kind: isDiscountSettlement ? "discount_settlement" : "payment"
    }
  });

  if (!isDiscountSettlement) {
    const explicitAllocAgent =
      allocationAgentId != null && Number.isFinite(allocationAgentId) && allocationAgentId > 0;
    const hasExplicitOrders =
      allocationOrderIds.length > 0 || (input.order_id != null && input.order_id > 0);
    const useLegacyFirst = !explicitAllocAgent && !hasExplicitOrders;
    await allocatePayment(tenantId, row.id, uid, {
      mode: allocationMode,
      agent_id: explicitAllocAgent ? allocationAgentId : useLegacyFirst ? null : (ledgerAgentId ?? null),
      order_ids: allocationOrderIds,
      trade_direction_id: tradeDirectionId,
      ...(useLegacyFirst
        ? {
            priority: "legacy_first" as const,
            current_agent_id: client.agent_id ?? ledgerAgentId ?? null
          }
        : {})
    });
  }

  void invalidateDashboard(tenantId);
  if (!isDiscountSettlement) void markPaymentAgentsDirty(tenantId, [row.id]);
  if (!isDiscountSettlement) soon(() => notifyClientPayment(tenantId, input.client_id, input.amount, row.id));

  return mapPaymentToListRow(row, tenantId);
}

