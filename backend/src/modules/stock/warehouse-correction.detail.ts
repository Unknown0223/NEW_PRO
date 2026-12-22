import { prisma } from "../../config/database";
import { AuditEntityType } from "../../lib/tenant-audit";

const HISTORY_ACTIONS = [
  "warehouse_correction.bulk",
  "warehouse_correction.updated",
  "warehouse_correction.move_warehouse"
] as const;

type Person = {
  name: string;
  first_name: string | null;
  last_name: string | null;
} | null;

export function correctionActorName(user: Person): string | null {
  if (!user) return null;
  const full = [user.last_name, user.first_name].filter(Boolean).join(" ").trim();
  return full || user.name;
}

export async function getWarehouseCorrectionDetail(tenantId: number, id: number) {
  const doc = await prisma.warehouseCorrection.findFirst({
    where: { id, tenant_id: tenantId },
    include: {
      warehouse: { select: { name: true } },
      created_by: { select: { name: true, first_name: true, last_name: true } },
      lines: {
        orderBy: { id: "asc" },
        include: { product: { select: { name: true, sku: true, unit: true } } }
      }
    }
  });
  if (!doc) throw new Error("NOT_FOUND");

  return {
    id: doc.id,
    occurred_at: doc.occurred_at.toISOString(),
    created_at: doc.created_at.toISOString(),
    kind: doc.kind,
    warehouse_id: doc.warehouse_id,
    warehouse_name: doc.warehouse.name,
    created_by_name: correctionActorName(doc.created_by),
    comment: doc.comment,
    currency: doc.currency,
    price_type: doc.price_type,
    total_qty_delta: doc.total_qty_delta.toString(),
    total_volume_m3: doc.total_volume_m3.toString(),
    total_amount: doc.total_amount.toString(),
    line_count: doc.line_count,
    lines: doc.lines.map((line) => ({
      id: line.id,
      product_id: line.product_id,
      sku: line.product.sku,
      name: line.product.name,
      unit: line.product.unit,
      qty_before: line.qty_before.toString(),
      qty_delta: line.qty_delta.toString(),
      price_unit: line.price_unit?.toString() ?? null,
      line_amount: line.line_amount?.toString() ?? null,
      volume_m3: line.volume_m3?.toString() ?? null
    }))
  };
}

export async function listWarehouseCorrectionHistory(tenantId: number, id: number) {
  const doc = await prisma.warehouseCorrection.findFirst({
    where: { id, tenant_id: tenantId },
    select: { id: true }
  });
  if (!doc) throw new Error("NOT_FOUND");

  const rows = await prisma.tenantAuditEvent.findMany({
    where: {
      tenant_id: tenantId,
      entity_type: AuditEntityType.stock,
      entity_id: String(id),
      action: { in: [...HISTORY_ACTIONS] }
    },
    orderBy: { created_at: "desc" },
    take: 100,
    include: { actor: { select: { name: true, first_name: true, last_name: true } } }
  });

  return {
    data: rows.map((row) => ({
      id: row.id,
      action: row.action,
      created_at: row.created_at.toISOString(),
      actor_name: correctionActorName(row.actor),
      payload: row.payload
    }))
  };
}
