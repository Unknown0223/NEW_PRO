import { prisma } from "../../config/database";
import { resolveReturnWarehouseId } from "./returns-enhanced.warehouse.pure";

export type FindReturnWarehouseOpts = {
  /** Forma / API dan kelgan aniq ombor */
  warehouseId?: number | null;
  /** Po zakaz — manba savdo ombori */
  sourceOrderId?: number | null;
  clientId?: number | null;
  agentId?: number | null;
};

/**
 * Qaytarish ombori: aniq id → agent return → manba zakaz → agent/mijoz →
 * stock_purpose=return → birinchi faol.
 * Eski fallback «id ASC birinchi» Xorazm o‘rniga Fargona qo‘yib yuborardi.
 */
export async function findReturnWarehouse(
  tenantId: number,
  opts: FindReturnWarehouseOpts = {}
): Promise<number> {
  const explicit = opts.warehouseId != null && opts.warehouseId > 0 ? opts.warehouseId : null;

  let sourceOrderWarehouseId: number | null = null;
  let agentId = opts.agentId != null && opts.agentId > 0 ? opts.agentId : null;
  let clientWarehouseId: number | null = null;

  if (opts.sourceOrderId != null && opts.sourceOrderId > 0) {
    const ord = await prisma.order.findFirst({
      where: { id: opts.sourceOrderId, tenant_id: tenantId },
      select: { warehouse_id: true, agent_id: true, client_id: true }
    });
    if (ord?.warehouse_id != null && ord.warehouse_id > 0) {
      sourceOrderWarehouseId = ord.warehouse_id;
    }
    if (agentId == null && ord?.agent_id != null && ord.agent_id > 0) {
      agentId = ord.agent_id;
    }
    if (opts.clientId == null && ord?.client_id != null) {
      opts = { ...opts, clientId: ord.client_id };
    }
  }

  if (opts.clientId != null && opts.clientId > 0) {
    const client = await prisma.client.findFirst({
      where: { id: opts.clientId, tenant_id: tenantId },
      select: { warehouse_id: true, agent_id: true }
    });
    if (client?.warehouse_id != null && client.warehouse_id > 0) {
      clientWarehouseId = client.warehouse_id;
    }
    if (agentId == null && client?.agent_id != null && client.agent_id > 0) {
      agentId = client.agent_id;
    }
  }

  let agentReturnWarehouseId: number | null = null;
  let agentWarehouseId: number | null = null;
  if (agentId != null) {
    const agent = await prisma.user.findFirst({
      where: { id: agentId, tenant_id: tenantId },
      select: { warehouse_id: true, return_warehouse_id: true }
    });
    if (agent?.return_warehouse_id != null && agent.return_warehouse_id > 0) {
      agentReturnWarehouseId = agent.return_warehouse_id;
    }
    if (agent?.warehouse_id != null && agent.warehouse_id > 0) {
      agentWarehouseId = agent.warehouse_id;
    }
    // Slot return warehouse (joy) — user mirror bo‘sh bo‘lsa
    if (agentReturnWarehouseId == null) {
      const link = await prisma.slotUserLink.findFirst({
        where: { tenant_id: tenantId, user_id: agentId },
        select: { slot: { select: { return_warehouse_id: true, warehouse_id: true } } },
        orderBy: { id: "asc" }
      });
      const slotRet = link?.slot?.return_warehouse_id;
      if (slotRet != null && slotRet > 0) agentReturnWarehouseId = slotRet;
      if (agentWarehouseId == null) {
        const slotWh = link?.slot?.warehouse_id;
        if (slotWh != null && slotWh > 0) agentWarehouseId = slotWh;
      }
    }
  }

  const dedicated = await prisma.warehouse.findFirst({
    where: { tenant_id: tenantId, stock_purpose: "return", is_active: true },
    select: { id: true }
  });

  const fallback = await prisma.warehouse.findFirst({
    where: { tenant_id: tenantId, is_active: true },
    orderBy: { id: "asc" },
    select: { id: true }
  });

  const resolved = resolveReturnWarehouseId({
    explicitWarehouseId: explicit,
    agentReturnWarehouseId,
    sourceOrderWarehouseId,
    agentWarehouseId,
    clientWarehouseId,
    dedicatedReturnWarehouseId: dedicated?.id ?? null,
    fallbackFirstActiveWarehouseId: fallback?.id ?? null
  });
  if (resolved == null) throw new Error("NO_WAREHOUSE");
  return resolved;
}
