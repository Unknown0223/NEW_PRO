import { ORDER_TYPE_LABELS } from "../orders/order-status";
import { ORDER_STATUS_LABEL_RU } from "../reports/expeditor-returns.helpers";
import { legacyPaymentDisplayLabel } from "../reports/pivot-display-labels.pure";
import {
  orderListPriceTypeLabel,
  resolvePaymentMethodRefToLabel,
  resolvePriceTypeKeyToLabel,
  type PaymentMethodEntryDto,
  type PriceTypeEntryDto
} from "../tenant-settings/finance-refs";

/** Tip ceny / to‘lov usuli — kod o‘rniga spravochnik nomi. */
export function resolveFinanceDisplayLabel(
  raw: unknown,
  pmEntries: PaymentMethodEntryDto[],
  ptEntries: PriceTypeEntryDto[]
): string {
  const key = String(raw ?? "").trim();
  if (!key) return "";
  const asPt = resolvePriceTypeKeyToLabel(key, ptEntries);
  if (asPt && asPt !== key) return asPt;
  return orderListPriceTypeLabel(key, pmEntries, ptEntries) ?? key;
}

function paymentMethodDisplayLabel(
  raw: unknown,
  pmEntries: PaymentMethodEntryDto[]
): string {
  const pmRaw = String(raw ?? "").trim();
  if (!pmRaw) return "";
  // resolvePaymentMethodRefToLabel topilmasa xom qiymatni qaytaradi (null emas).
  const fromCatalog = resolvePaymentMethodRefToLabel(pmRaw, pmEntries);
  if (fromCatalog && fromCatalog !== pmRaw) return fromCatalog;
  const legacy = legacyPaymentDisplayLabel(pmRaw);
  if (legacy !== pmRaw) return legacy;
  return fromCatalog || pmRaw;
}

/**
 * Dataset grain: enum/kod maydonlarini odam o‘qiydigan nomga aylantiradi
 * (order_status, order_type, payment_method, price_type_ref).
 */
export function applyReportBuilderRowDisplayLabels(
  rows: Record<string, unknown>[],
  pmEntries: PaymentMethodEntryDto[],
  ptEntries: PriceTypeEntryDto[]
): Record<string, unknown>[] {
  return rows.map((row) => {
    const next = { ...row };
    if ("order_status" in next) {
      const code = String(next.order_status ?? "").trim();
      next.order_status = code ? (ORDER_STATUS_LABEL_RU[code] ?? code) : "";
    }
    if ("order_type" in next) {
      const code = String(next.order_type ?? "").trim();
      const k = code as keyof typeof ORDER_TYPE_LABELS;
      next.order_type = code ? (ORDER_TYPE_LABELS[k] ?? code) : "";
    }
    if ("price_type_ref" in next) {
      next.price_type_ref = resolveFinanceDisplayLabel(
        next.price_type_ref,
        pmEntries,
        ptEntries
      );
    }
    if ("payment_method" in next) {
      next.payment_method = paymentMethodDisplayLabel(next.payment_method, pmEntries);
    }
    return next;
  });
}
