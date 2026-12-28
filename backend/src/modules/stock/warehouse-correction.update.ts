import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { invalidateStock } from "../../lib/redis-cache";
import { appendTenantAuditEvent, AuditEntityType } from "../../lib/tenant-audit";
import { applyStockAdjustmentInTx } from "./stock.service";
import { planCorrectionWarehouseEdit } from "./warehouse-correction.diff.pure";

export type UpdateWarehouseCorrectionInput = {
  warehouse_id?: number;
  comment?: string | null;
  items: { product_id: number; delta: number; price_unit?: number | null }[];
};

type HistoryLine = {
  product_id: number;
  name: string;
  qty_delta: string;
  price_unit: string | null;
};

function priceKey(value: Prisma.Decimal | number | null | undefined): string | null {
  if (value == null) return null;
  return new Prisma.Decimal(value).toString();
}

export async function updateWarehouseCorrection(
  tenantId: number,
  id: number,
  input: UpdateWarehouseCorrectionInput,
  actorUserId: number | null
): Promise<{ id: number; changed: boolean }> {
  if (!input.items.length) throw new Error("EMPTY_ITEMS");
  if (input.items.length > 500) throw new Error("TOO_MANY_LINES");

  const result = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: number }>>`
      SELECT id FROM warehouse_corrections
      WHERE id = ${id} AND tenant_id = ${tenantId}
      FOR UPDATE
    `;
    if (!locked.length) throw new Error("NOT_FOUND");

    const doc = await tx.warehouseCorrection.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        warehouse: { select: { name: true } },
        lines: {
          orderBy: { id: "asc" },
          include: { product: { select: { name: true } } }
        }
      }
    });
    if (!doc) throw new Error("NOT_FOUND");

    const previous = doc.lines.map((line) => ({
      product_id: line.product_id,
      qty_delta: line.qty_delta.toString()
    }));
    const next = input.items.map((item) => ({
      product_id: item.product_id,
      qty_delta: String(item.delta)
    }));
    const targetId =
      input.warehouse_id != null && input.warehouse_id > 0 ? input.warehouse_id : doc.warehouse_id;
    const warehouseChanged = targetId !== doc.warehouse_id;
    let targetName = doc.warehouse.name;
    if (warehouseChanged) {
      const target = await tx.warehouse.findFirst({
        where: { id: targetId, tenant_id: tenantId },
        select: { name: true }
      });
      if (!target) throw new Error("BAD_WAREHOUSE");
      targetName = target.name;
    }
    const plan = planCorrectionWarehouseEdit(previous, next, warehouseChanged);

    const commentNext =
      input.comment === undefined ? doc.comment : input.comment?.trim() || null;
    const oldPrice = new Map(doc.lines.map((line) => [line.product_id, priceKey(line.price_unit)]));
    const pricesSame =
      input.items.length === doc.lines.length &&
      input.items.every((item) => (oldPrice.get(item.product_id) ?? null) === priceKey(item.price_unit));
    if (!warehouseChanged && plan.moves.length === 0 && commentNext === doc.comment && pricesSame) {
      return { changed: false as const, warehouseIds: [doc.warehouse_id], history: null };
    }

    const products = await tx.product.findMany({
      where: { tenant_id: tenantId, id: { in: input.items.map((item) => item.product_id) } },
      select: { id: true, name: true, volume_m3: true }
    });
    if (products.length !== new Set(input.items.map((item) => item.product_id)).size) {
      throw new Error("BAD_PRODUCT");
    }
    const productById = new Map(products.map((product) => [product.id, product]));
    const productIds = [...new Set(plan.moves.map((move) => move.product_id))];
    if (productIds.length > 0) {
      await tx.$queryRaw`
        SELECT id FROM stock
        WHERE tenant_id = ${tenantId}
          AND warehouse_id IN (${doc.warehouse_id}, ${targetId})
          AND product_id IN (${Prisma.join(productIds)})
        FOR UPDATE
      `;
    }
    const keptBefore = new Map(doc.lines.map((line) => [line.product_id, line.qty_before]));
    const freshBefore = new Map<number, Prisma.Decimal>();
    if (!warehouseChanged) {
      for (const item of input.items) {
        if (keptBefore.has(item.product_id)) continue;
        const stock = await tx.stock.findUnique({
          where: {
            tenant_id_warehouse_id_product_id: {
              tenant_id: tenantId,
              warehouse_id: doc.warehouse_id,
              product_id: item.product_id
            }
          }
        });
        freshBefore.set(item.product_id, stock?.qty ?? new Prisma.Decimal(0));
      }
    }

    for (const move of plan.moves) {
      if (move.side !== "source") continue;
      await applyStockAdjustmentInTx(tx, tenantId, {
        warehouse_id: doc.warehouse_id,
        product_id: move.product_id,
        delta: Number(move.delta)
      });
    }

    const movedBefore = new Map<number, Prisma.Decimal>();
    if (warehouseChanged) {
      for (const item of input.items) {
        const stock = await tx.stock.findUnique({
          where: {
            tenant_id_warehouse_id_product_id: {
              tenant_id: tenantId,
              warehouse_id: targetId,
              product_id: item.product_id
            }
          }
        });
        movedBefore.set(item.product_id, stock?.qty ?? new Prisma.Decimal(0));
      }
    }

    for (const move of plan.moves) {
      if (move.side !== "target") continue;
      await applyStockAdjustmentInTx(tx, tenantId, {
        warehouse_id: targetId,
        product_id: move.product_id,
        delta: Number(move.delta)
      });
    }

    const beforeLines: HistoryLine[] = doc.lines.map((line) => ({
      product_id: line.product_id,
      name: line.product.name,
      qty_delta: line.qty_delta.toString(),
      price_unit: priceKey(line.price_unit)
    }));

    let totalQty = new Prisma.Decimal(0);
    let totalVol = new Prisma.Decimal(0);
    let totalAmt = new Prisma.Decimal(0);
    const afterLines: HistoryLine[] = [];
    const creates: {
      product_id: number;
      qty_before: Prisma.Decimal;
      qty_delta: Prisma.Decimal;
      price_unit: Prisma.Decimal | null;
      line_amount: Prisma.Decimal | null;
      volume_m3: Prisma.Decimal | null;
    }[] = [];

    for (const item of input.items) {
      const product = productById.get(item.product_id);
      if (!product) throw new Error("BAD_PRODUCT");
      const delta = new Prisma.Decimal(item.delta);
      totalQty = totalQty.add(delta);
      const volume = product.volume_m3 != null ? product.volume_m3.mul(delta) : null;
      if (volume) totalVol = totalVol.add(volume);
      const price = item.price_unit == null ? null : new Prisma.Decimal(item.price_unit);
      const amount = price == null ? null : price.mul(delta);
      if (amount) totalAmt = totalAmt.add(amount);
      creates.push({
        product_id: item.product_id,
        qty_before: warehouseChanged
          ? (movedBefore.get(item.product_id) ?? new Prisma.Decimal(0))
          : (keptBefore.get(item.product_id) ?? freshBefore.get(item.product_id) ?? new Prisma.Decimal(0)),
        qty_delta: delta,
        price_unit: price,
        line_amount: amount,
        volume_m3: volume
      });
      afterLines.push({
        product_id: item.product_id,
        name: product.name,
        qty_delta: delta.toString(),
        price_unit: priceKey(price)
      });
    }

    await tx.warehouseCorrectionLine.deleteMany({ where: { document_id: id } });
    await tx.warehouseCorrection.update({
      where: { id },
      data: {
        warehouse_id: targetId,
        comment: commentNext,
        total_qty_delta: totalQty,
        total_volume_m3: totalVol,
        total_amount: totalAmt,
        line_count: creates.length,
        lines: { create: creates }
      }
    });

    return {
      changed: true as const,
      warehouseIds: [...new Set([doc.warehouse_id, targetId])],
      history: {
        comment_before: doc.comment,
        comment_after: commentNext,
        warehouse_id_before: doc.warehouse_id,
        warehouse_id_after: targetId,
        warehouse_name_before: doc.warehouse.name,
        warehouse_name_after: targetName,
        before: beforeLines,
        after: afterLines
      }
    };
  });

  if (result.changed && result.history) {
    await appendTenantAuditEvent({
      tenantId,
      actorUserId,
      entityType: AuditEntityType.stock,
      entityId: id,
      action: "warehouse_correction.updated",
      payload: result.history
    });
    for (const warehouseId of result.warehouseIds) {
      void invalidateStock(tenantId, warehouseId);
    }
  }

  return { id, changed: result.changed };
}
