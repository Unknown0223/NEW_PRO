import { Prisma } from "@prisma/client";

export type CorrectionQtyLine = {
  product_id: number;
  qty_delta: string;
};

export type CorrectionStockMove = {
  product_id: number;
  delta: string;
};

export type CorrectionWarehouseMove = CorrectionStockMove & {
  side: "source" | "target";
};

function indexLines(lines: CorrectionQtyLine[]): Map<number, Prisma.Decimal> {
  const map = new Map<number, Prisma.Decimal>();
  for (const line of lines) {
    if (map.has(line.product_id)) throw new Error("DUPLICATE_PRODUCT");
    const delta = new Prisma.Decimal(line.qty_delta);
    if (delta.isZero()) throw new Error("BAD_DELTA");
    map.set(line.product_id, delta);
  }
  return map;
}

/**
 * Eski va yangi qatorlar orasidagi qoldiq farqi.
 * Olib tashlangan tovar manfiy, yangi tovar musbat delta beradi.
 */
export function planCorrectionEdit(
  previous: CorrectionQtyLine[],
  next: CorrectionQtyLine[]
): { moves: CorrectionStockMove[] } {
  const before = indexLines(previous);
  const after = indexLines(next);
  const ids = [...new Set([...before.keys(), ...after.keys()])].sort((a, b) => a - b);
  const moves: CorrectionStockMove[] = [];
  for (const productId of ids) {
    const from = before.get(productId) ?? new Prisma.Decimal(0);
    const to = after.get(productId) ?? new Prisma.Decimal(0);
    const delta = to.sub(from);
    if (!delta.isZero()) {
      moves.push({ product_id: productId, delta: delta.toString() });
    }
  }
  return { moves };
}

/**
 * Ombor o‘zgarmasa — faqat miqdor farqi shu omborda.
 * Ombor almashsa — eski hujjat miqdori manbadan to‘liq yechiladi, yangi miqdor yangi omborga yoziladi.
 */
export function planCorrectionWarehouseEdit(
  previous: CorrectionQtyLine[],
  next: CorrectionQtyLine[],
  warehouseChanged: boolean
): { moves: CorrectionWarehouseMove[] } {
  if (!warehouseChanged) {
    return {
      moves: planCorrectionEdit(previous, next).moves.map((move) => ({
        side: "target",
        ...move
      }))
    };
  }
  const takeBack = planCorrectionEdit(previous, []).moves.map((move) => ({
    side: "source" as const,
    ...move
  }));
  const putOnTarget = planCorrectionEdit([], next).moves.map((move) => ({
    side: "target" as const,
    ...move
  }));
  return { moves: [...takeBack, ...putOnTarget] };
}
