import type { FastifyReply, FastifyRequest } from "fastify";
import { sendApiError } from "../../lib/api-error";

/** Nakladnoy eksport/preview servis xatolarini HTTP javobiga aylantirish (pure — testlanadi). */
export type NakladnoyHttpError = {
  status: number;
  code: string;
  message?: string;
  extras?: Record<string, unknown>;
};

export const NAKLADNOY_TEMPLATE_MISSING_MESSAGE =
  "Шаблон Excel для этой накладной не найден на сервере.";

const EXPORT_INVALID: Record<string, string> = {
  INVALID_NAKLADNOY_TEMPLATE: "InvalidNakladnoyTemplate",
  INVALID_WAREHOUSE_LAYOUT: "InvalidWarehouseLayout",
  WAREHOUSE_LAYOUT_XLSX_ONLY: "InvalidWarehouseLayout",
  INVALID_EXPEDITOR_LOADING_LAYOUT: "InvalidExpeditorLoadingLayout",
  EXPEDITOR_LOADING_LAYOUT_XLSX_ONLY: "InvalidExpeditorLoadingLayout"
};

const PREVIEW_INVALID = new Set(Object.keys(EXPORT_INVALID));

const SIMPLE_400: Record<string, string> = {
  EMPTY_ORDER_IDS: "EmptyOrderIds",
  TOO_MANY_ORDERS: "TooManyOrders"
};

/** Tanilmagan xato → `null` (route uni qayta tashlaydi). */
export function mapNakladnoyExportError(
  e: unknown,
  mode: "export" | "preview"
): NakladnoyHttpError | null {
  if (!(e instanceof Error)) return null;
  const msg = e.message;
  if (msg === "ORDERS_NOT_FOUND") {
    const missing = (e as Error & { missing_ids?: number[] }).missing_ids ?? [];
    return { status: 400, code: "OrdersNotFound", extras: { missing_ids: missing } };
  }
  const simple = SIMPLE_400[msg];
  if (simple) return { status: 400, code: simple };
  if (
    msg.startsWith("WAREHOUSE_TEMPLATE_ASSET_MISSING:") ||
    msg.startsWith("EXPEDITOR_LOADING_TEMPLATE_ASSET_MISSING:")
  ) {
    return {
      status: 500,
      code: "NakladnoyTemplateMissing",
      message: NAKLADNOY_TEMPLATE_MISSING_MESSAGE
    };
  }
  if (mode === "preview") {
    if (msg === "PREVIEW_LAYOUT_NOT_SUPPORTED" || msg === "PREVIEW_PDF_NOT_SUPPORTED") {
      return { status: 400, code: "PreviewNotSupported" };
    }
    if (PREVIEW_INVALID.has(msg)) return { status: 400, code: "InvalidNakladnoyPreview" };
    return null;
  }
  const invalid = EXPORT_INVALID[msg];
  return invalid ? { status: 400, code: invalid } : null;
}

/** `true` — javob yuborildi; `false` — xato tanilmadi (chaqiruvchi `throw e` qiladi). */
export function replyNakladnoyExportError(
  reply: FastifyReply,
  request: FastifyRequest,
  e: unknown,
  mode: "export" | "preview"
): boolean {
  const mapped = mapNakladnoyExportError(e, mode);
  if (!mapped) return false;
  sendApiError(reply, request, mapped.status, mapped.code, mapped.message, mapped.extras);
  return true;
}
