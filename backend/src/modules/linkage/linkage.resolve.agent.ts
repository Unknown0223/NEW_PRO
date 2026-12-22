import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { env } from "../../config/env";
import {
  collectAllTrueCategoryIds,
  finalizeAgentProductScope,
  parseProductEntitlementRules
} from "./linkage.shared";
import { collectCashDeskIdsForUsers } from "./linkage.cash-desk-ids";
import { collectWarehouseIdsForUsers } from "./linkage.warehouse-ids";
import { resolveIdsPreferBindings } from "./workplace-bindings";
import { mergeAgentClientIds } from "./linkage.agent-clients";

export async function resolveByAgent(
  tenantId: number,
  selectedAgentId: number
): Promise<{
  client_ids: Set<number>;
  agent_ids: Set<number>;
  warehouse_ids: Set<number>;
  cash_desk_ids: Set<number>;
  expeditor_ids: Set<number>;
  product_ids: Set<number>;
  product_restricted: boolean;
}> {
  const [
    agentRow,
    clientsByPrimary,
    clientsBySlots,
    clientsByOrders,
    extraWh,
    whByOrders,
    cashDeskIds,
    slotEntRow,
    expByClientSlots,
    expByOrders
  ] = await Promise.all([
      prisma.user.findFirst({
        where: { tenant_id: tenantId, id: selectedAgentId, role: "agent", is_active: true },
        select: { id: true, agent_entitlements: true }
      }),
      prisma.client.findMany({
        where: {
          tenant_id: tenantId,
          merged_into_client_id: null,
          agent_id: selectedAgentId
        },
        select: { id: true }
      }),
      prisma.clientAgentAssignment.findMany({
        where: { tenant_id: tenantId, agent_id: selectedAgentId },
        distinct: ["client_id"],
        select: { client_id: true }
      }),
      /** resolveByClient tarix agentlarini qo‘shadi — simmetrik qaytish: agent→mijoz ham tarixdan. */
      prisma.order.findMany({
        where: { tenant_id: tenantId, agent_id: selectedAgentId },
        distinct: ["client_id"],
        select: { client_id: true }
      }),
      collectWarehouseIdsForUsers(tenantId, [selectedAgentId]),
      prisma.order.findMany({
        where: { tenant_id: tenantId, agent_id: selectedAgentId, warehouse_id: { not: null } },
        distinct: ["warehouse_id"],
        select: { warehouse_id: true }
      }),
      collectCashDeskIdsForUsers(tenantId, [selectedAgentId]),
      prisma.slotUserLink.findFirst({
        where: {
          tenant_id: tenantId,
          user_id: selectedAgentId,
          ended_at: null,
          slot: { tenant_id: tenantId, deleted_at: null }
        },
        select: { slot: { select: { entitlements: true } } }
      }),
      prisma.clientAgentAssignment.findMany({
        where: { tenant_id: tenantId, agent_id: selectedAgentId, expeditor_user_id: { not: null } },
        distinct: ["expeditor_user_id"],
        select: { expeditor_user_id: true }
      }),
      prisma.order.findMany({
        where: { tenant_id: tenantId, agent_id: selectedAgentId, expeditor_user_id: { not: null } },
        distinct: ["expeditor_user_id"],
        select: { expeditor_user_id: true }
      })
    ]);

  const client_ids = mergeAgentClientIds({
    primaryClientIds: clientsByPrimary.map((r) => r.id),
    assignmentClientIds: clientsBySlots.map((r) => r.client_id),
    orderHistoryClientIds: clientsByOrders.map((r) => r.client_id)
  });
  // Joy bog‘lamasi bo‘lsa — tarixdagi omborlar allow-listni kengaytirmasin.
  const warehouse_ids = new Set<number>(
    resolveIdsPreferBindings(
      extraWh,
      whByOrders.map((r) => r.warehouse_id).filter((id): id is number => id != null)
    )
  );
  const cash_desk_ids = new Set<number>(cashDeskIds);
  const expeditor_ids = new Set<number>();
  for (const r of expByClientSlots) {
    if (r.expeditor_user_id != null) expeditor_ids.add(r.expeditor_user_id);
  }
  for (const r of expByOrders) {
    if (r.expeditor_user_id != null) expeditor_ids.add(r.expeditor_user_id);
  }

  if (!agentRow) {
    return {
      client_ids,
      agent_ids: new Set<number>([selectedAgentId]),
      warehouse_ids,
      cash_desk_ids,
      expeditor_ids,
      product_ids: new Set<number>(),
      product_restricted: false
    };
  }

  // Work-slot entitlements — manba; user mirror eski bo‘lsa ham product_rules qo‘llansin.
  const entitlementsSource = slotEntRow?.slot.entitlements ?? agentRow.agent_entitlements;
  const parsedRules = parseProductEntitlementRules(entitlementsSource);
  const productIdSet = new Set<number>(parsedRules.productIds);
  if (parsedRules.allCategoryIds.length > 0) {
    const categoryRows = await prisma.productCategory.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, parent_id: true }
    });
    const expandIds = collectAllTrueCategoryIds(
      parsedRules.allCategoryIds,
      parsedRules.partialCategoryIds,
      categoryRows
    );
    if (expandIds.length > 0) {
      const rows = await prisma.product.findMany({
        where: { tenant_id: tenantId, category_id: { in: expandIds } },
        select: { id: true }
      });
      for (const r of rows) productIdSet.add(r.id);
    }
  }
  let product_ids = [...productIdSet];

  /**
   * Agent katalogi: avvalo `agent_entitlements.product_rules`.
   * Qoidalar bo‘lmasa — shu agentning savdo zakazlari (`order_type=order`) bo‘yicha sotilgan mahsulotlar.
   * `all: true` + qisman tanlov aralashganda sold-fallback ishlatilmaydi (aks holda
   * to‘liq belgilangan kategoriyalar yo‘qolardi).
   */
  if (product_ids.length === 0 && !parsedRules.restricted) {
    /** Prisma `distinct` + join katta jadvallarda sekin; PG `GROUP BY` + indeks yaxshiroq.
     * Faqat faol mahsulotlar — noaktiv sold SKU bo‘sh katalogga olib kelmasin. */
    const sold = await prisma.$queryRaw<{ product_id: number }[]>(Prisma.sql`
      SELECT oi.product_id AS product_id
      FROM order_items oi
      INNER JOIN orders o ON o.id = oi.order_id
      INNER JOIN products p ON p.id = oi.product_id AND p.tenant_id = ${tenantId}
      WHERE o.tenant_id = ${tenantId}
        AND o.agent_id = ${selectedAgentId}
        AND o.order_type = 'order'
        AND o.status <> 'cancelled'
        AND oi.is_bonus = false
        AND oi.product_id IS NOT NULL
        AND p.is_active = true
        AND COALESCE(p.is_blocked, false) = false
      GROUP BY oi.product_id
      LIMIT ${env.LINKAGE_AGENT_SOLD_PRODUCT_IDS_LIMIT}
    `);
    const uniq = new Set<number>();
    for (const r of sold) {
      const pid = Number(r.product_id);
      if (Number.isInteger(pid) && pid > 0) uniq.add(pid);
    }
    product_ids = [...uniq];
  }

  const finalized = finalizeAgentProductScope({
    rulesRestricted: parsedRules.restricted,
    productIds: product_ids
  });

  return {
    client_ids,
    agent_ids: new Set<number>([selectedAgentId]),
    warehouse_ids,
    cash_desk_ids,
    expeditor_ids,
    product_ids: new Set<number>(finalized.product_ids),
    product_restricted: finalized.product_restricted
  };
}

