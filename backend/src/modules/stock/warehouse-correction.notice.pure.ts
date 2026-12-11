import { Prisma } from "@prisma/client";

export type StockShortageNotice = {
  code: "NEGATIVE_QTY" | "BELOW_RESERVED";
  productName: string;
  warehouseName: string;
  qty: string;
  reserved: string;
  delta: string;
};

function qtyText(value: Prisma.Decimal): string {
  return value.toDecimalPlaces(3).toString();
}

export function formatStockShortageNotice(input: StockShortageNotice): string {
  const qty = new Prisma.Decimal(input.qty);
  const reserved = new Prisma.Decimal(input.reserved);
  const need = new Prisma.Decimal(input.delta).abs();
  const free = Prisma.Decimal.max(qty.sub(reserved), 0);
  const product = `«${input.productName}»`;
  const warehouse = `«${input.warehouseName}»`;
  if (input.code === "BELOW_RESERVED") {
    return `На складе ${warehouse} нельзя списать ${product}: свободно ${qtyText(free)}, нужно ${qtyText(need)}, в резерве ${qtyText(reserved)}. Документ не изменён.`;
  }
  return `На складе ${warehouse} не хватает ${product}: есть ${qtyText(qty)}, нужно списать ${qtyText(need)}. Документ не изменён.`;
}

export function readStockShortage(error: unknown): StockShortageNotice | null {
  if (!(error instanceof Error)) return null;
  const detail = (error as Error & { shortage?: StockShortageNotice }).shortage;
  if (!detail) return null;
  if (detail.code !== "NEGATIVE_QTY" && detail.code !== "BELOW_RESERVED") return null;
  if (!detail.productName || !detail.warehouseName) return null;
  return detail;
}

const KNOWN: Record<string, { status: number; code: string; message: string }> = {
  NOT_FOUND: { status: 404, code: "NotFound", message: "Документ не найден." },
  BAD_WAREHOUSE: { status: 400, code: "BadWarehouse", message: "Склад не найден. Выберите склад из списка." },
  BAD_PRODUCT: { status: 400, code: "BadProduct", message: "Товар не найден или отключён." },
  BAD_DELTA: {
    status: 400,
    code: "BadDelta",
    message: "Количество должно быть числом и не равно нулю."
  },
  DUPLICATE_PRODUCT: {
    status: 400,
    code: "BadDelta",
    message: "Один товар указан дважды. Оставьте одну строку."
  },
  EMPTY_ITEMS: {
    status: 400,
    code: "EmptyItems",
    message: "Нет ни одной позиции с количеством. Укажите дельту хотя бы в одной строке."
  },
  TOO_MANY_LINES: { status: 400, code: "TooManyLines", message: "Слишком много позиций: максимум 500." },
  BAD_KIND: { status: 400, code: "BadKind", message: "Неизвестный тип документа." }
};

export function correctionFailure(
  error: unknown
): { status: number; code: string; message: string } | null {
  const shortage = readStockShortage(error);
  if (shortage) {
    return {
      status: 400,
      code: shortage.code === "BELOW_RESERVED" ? "BelowReserved" : "NegativeQty",
      message: formatStockShortageNotice(shortage)
    };
  }
  const msg = error instanceof Error ? error.message : "";
  return KNOWN[msg] ?? null;
}

export function stockShortageError(
  code: StockShortageNotice["code"],
  notice: Omit<StockShortageNotice, "code">
): Error {
  const error = new Error(code) as Error & { shortage: StockShortageNotice };
  error.shortage = { code, ...notice };
  return error;
}
