import { Prisma } from "@prisma/client";
import { resolveAutoExpeditorUserId } from "../expeditor-auto-assign";
import { buildAppliedBonusRulesSnapshotForOrder } from "../order-bonus-snapshot.persist";
import { resolveStoredPaymentMethodRef } from "../../tenant-settings/finance-refs";
import {
  loadPaymentMethodEntriesForResolve,
  loadPriceTypeEntriesForResolve
} from "../../tenant-settings/tenant-settings.service";
import { bonusGiftMapToJson } from "./order.detail-mappers";
import { orderDetailInclude } from "./order.types";
import type { CreateOrderLimitsResult } from "./order.create-tx.limits";
import type { CreateOrderPaidBundle } from "./order.create-tx.bonus";
import type { DiscountAlertCode } from "../order-discount-alert";
import type { BonusAlertCode } from "../order-bonus-stock-cap";

import type { CreateOrderTxParams } from "./order.create-tx.types";

async function paymentMethodRefForCreateOrder(
  tenantId: number,
  orderType: string,
  paymentMethodRef: string | null | undefined,
  priceType: string
): Promise<string | null> {
  if (orderType !== "order") return null;
  const [priceTypeEntries, paymentMethodEntries] = await Promise.all([
    loadPriceTypeEntriesForResolve(tenantId),
    loadPaymentMethodEntriesForResolve(tenantId)
  ]);
  return resolveStoredPaymentMethodRef({
    paymentMethodRef,
    priceType,
    priceTypeEntries,
    paymentMethodEntries
  });
}

export async function persistCreateOrderInTransaction(
  tx: Prisma.TransactionClient,
  p: CreateOrderTxParams,
  paid: CreateOrderPaidBundle,
  limits: CreateOrderLimitsResult,
  discountAlert: DiscountAlertCode | null = null,
  bonusAlert: BonusAlertCode | null = null
) {
  const { tenantId, input, client, orderType, priceType, exchangeMetaJson, validatedGiftOverrides, tempOrderNumber, isInboundShelfReturn } =
    p;
  const { paidAfterDisc, paidTotal, bonusCreates, bonusSum, discountSum, appliedAutoBonusRuleIds } = paid;
  const { isConsignmentOrder, consignmentDueDate } = limits;
  const whId = input.warehouse_id;

  let expeditorUserId: number | null;
  if (input.expeditor_user_id !== undefined && input.expeditor_user_id !== null) {
    const ex = await tx.user.findFirst({
      where: {
        id: input.expeditor_user_id,
        tenant_id: tenantId,
        role: "expeditor",
        is_active: true
      },
      select: { id: true }
    });
    if (!ex) {
      throw new Error("BAD_EXPEDITOR");
    }
    expeditorUserId = ex.id;
  } else if (input.expeditor_user_id === null) {
    expeditorUserId = null;
  } else {
    expeditorUserId = await resolveAutoExpeditorUserId(tx, tenantId, {
      clientId: client.id,
      client: {
        category: client.category,
        sales_channel: client.sales_channel,
        product_category_ref: client.product_category_ref,
        region: client.region,
        city: client.city,
        district: client.district,
        zone: client.zone,
        neighborhood: client.neighborhood,
        address: client.address
      },
      orderAgentId: input.agent_id ?? null,
      warehouseId: input.warehouse_id ?? null,
      orderPriceTypes: [priceType],
      at: new Date()
    });
  }

  if (expeditorUserId != null) {
    const { assertExpeditorCanTakeNewWork } = await import(
      "../../work-slots/work-slots.expeditor-gate"
    );
    await assertExpeditorCanTakeNewWork(tenantId, expeditorUserId);
  }

  const { resolveAutoWarehouseBlockId } = await import(
    "../../stock/warehouse-block-assign.lookup"
  );
  const warehouseBlockId = await resolveAutoWarehouseBlockId({
    tenantId,
    prevBlockId: null,
    warehouseId: input.warehouse_id ?? null,
    expeditorUserId,
    warehouseChanged: false,
    expeditorChanged: true,
    hasExplicitBlockPatch: false,
    explicitBlockId: null,
    tx
  });

  const commentTrim =
    input.comment === undefined || input.comment === null ? null : input.comment.trim() || null;

  const requestTypeRefTrim =
    input.request_type_ref === undefined || input.request_type_ref === null
      ? null
      : input.request_type_ref.trim().slice(0, 128) || null;

  const statusForType =
    orderType === "order"
      ? "new"
      : orderType === "return" || orderType === "return_by_order"
        ? "returned"
        : "new";

  const bonusSnapshot =
    appliedAutoBonusRuleIds.length > 0
      ? await buildAppliedBonusRulesSnapshotForOrder(tx, tenantId, appliedAutoBonusRuleIds)
      : [];

  let workSlotId: number | null = null;
  let slotDirectionId: number | null = null;
  if (input.agent_id != null && input.agent_id > 0) {
    const link = await tx.slotUserLink.findFirst({
      where: { tenant_id: tenantId, user_id: input.agent_id, ended_at: null },
      select: { slot_id: true, slot: { select: { direction_id: true } } }
    });
    workSlotId = link?.slot_id ?? null;
    slotDirectionId = link?.slot?.direction_id ?? null;
  }

  let agentDirectionId: number | null = null;
  if (input.agent_id != null && input.agent_id > 0) {
    const agentRow = await tx.user.findFirst({
      where: { id: input.agent_id, tenant_id: tenantId },
      select: { trade_direction_id: true }
    });
    agentDirectionId = agentRow?.trade_direction_id ?? null;
  }

  const { resolveOrderTradeDirectionId } = await import(
    "../../payments/trade-direction-snapshot.pure"
  );
  const tradeDirectionId = resolveOrderTradeDirectionId({
    explicit: (input as { trade_direction_id?: number | null }).trade_direction_id,
    slotDirectionId,
    agentDirectionId
  });

  const createdAtRaw = (input.created_at ?? "").trim();
  const createdAtParsed = createdAtRaw ? new Date(createdAtRaw) : null;
  const createdAt =
    createdAtParsed != null && !Number.isNaN(createdAtParsed.getTime()) ? createdAtParsed : null;

  const created = await tx.order.create({
    data: {
      tenant_id: tenantId,
      number: tempOrderNumber,
      client_id: input.client_id,
      warehouse_id: input.warehouse_id,
      agent_id: input.agent_id ?? null,
      work_slot_id: workSlotId,
      trade_direction_id: tradeDirectionId,
      client_uuid: input.client_uuid?.trim() || null,
      creation_channel: p.creationChannel,
      expeditor_user_id: expeditorUserId,
      warehouse_block_id: warehouseBlockId,
      order_type: orderType,
      status: statusForType,
      ...(createdAt ? { created_at: createdAt } : {}),
      total_sum: paidTotal,
      bonus_sum: bonusSum,
      discount_sum: discountSum,
      discount_alert: discountAlert,
      bonus_alert: bonusAlert,
      applied_auto_bonus_rule_ids: appliedAutoBonusRuleIds,
      applied_bonus_rules_snapshot: bonusSnapshot as Prisma.InputJsonValue,
      bonus_gift_selections: bonusGiftMapToJson(new Map(validatedGiftOverrides)),
      comment: commentTrim,
      request_type_ref: requestTypeRefTrim,
      is_consignment: isConsignmentOrder,
      consignment_due_date: isConsignmentOrder ? consignmentDueDate : null,
      payment_method_ref: await paymentMethodRefForCreateOrder(
        tenantId,
        orderType,
        input.payment_method_ref,
        priceType
      ),
      price_type: priceType.trim().slice(0, 128) || null,
      ...(orderType === "exchange" && exchangeMetaJson != null ? { exchange_meta: exchangeMetaJson } : {}),
      items: {
        create: [
          ...paidAfterDisc.map((l) => ({
            product_id: l.product_id,
            qty: l.qty,
            price: l.price,
            total: l.total,
            is_bonus: false,
            exchange_line_kind: l.exchange_line_kind ?? null
          })),
          ...bonusCreates
        ]
      }
    },
    include: orderDetailInclude
  });

  if (isInboundShelfReturn) {
    const inboundByProduct = new Map<number, Prisma.Decimal>();
    const addIn = (productId: number, q: Prisma.Decimal) => {
      const cur = inboundByProduct.get(productId) ?? new Prisma.Decimal(0);
      inboundByProduct.set(productId, cur.add(q));
    };
    for (const l of paidAfterDisc) {
      addIn(l.product_id, l.qty);
    }
    for (const b of bonusCreates) {
      addIn(b.product_id, b.qty);
    }
    for (const [productId, dq] of inboundByProduct) {
      if (!dq.gt(0)) continue;
      await tx.stock.upsert({
        where: {
          tenant_id_warehouse_id_product_id: {
            tenant_id: tenantId,
            warehouse_id: whId,
            product_id: productId
          }
        },
        create: {
          tenant_id: tenantId,
          warehouse_id: whId,
          product_id: productId,
          qty: dq
        },
        update: { qty: { increment: dq } }
      });
    }
  } else if (orderType === "exchange") {
    const inboundByProduct = new Map<number, Prisma.Decimal>();
    const addInEx = (productId: number, q: Prisma.Decimal) => {
      const cur = inboundByProduct.get(productId) ?? new Prisma.Decimal(0);
      inboundByProduct.set(productId, cur.add(q));
    };
    for (const l of paidAfterDisc) {
      if (l.exchange_line_kind === "minus") addInEx(l.product_id, l.qty);
    }
    for (const [productId, dq] of inboundByProduct) {
      if (!dq.gt(0)) continue;
      await tx.stock.upsert({
        where: {
          tenant_id_warehouse_id_product_id: {
            tenant_id: tenantId,
            warehouse_id: whId,
            product_id: productId
          }
        },
        create: {
          tenant_id: tenantId,
          warehouse_id: whId,
          product_id: productId,
          qty: dq
        },
        update: { qty: { increment: dq } }
      });
    }
  }

  return tx.order.update({
    where: { id: created.id },
    data: {
      number: (() => {
        const custom =
          input.number != null ? String(input.number).trim().replace(/\u00a0/g, " ") : "";
        return custom ? custom.slice(0, 64) : String(created.id);
      })(),
      comment:
        commentTrim != null
          ? commentTrim.replace(/заказ \(новый\)/g, `заказ #${created.id}`)
          : null
    },
    include: orderDetailInclude
  });
}
