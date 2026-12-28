import { ORDER_TYPE_LABELS } from "../orders/order-status";
import { ORDER_STATUS_LABEL_RU } from "../reports/expeditor-returns.helpers";
import {
  clientRefDisplayLabel,
  resolvePivotPaymentMethodLabel,
  type PivotClientRefEntry
} from "../reports/pivot-display-labels.pure";
import {
  orderListPriceTypeLabel,
  resolvePriceTypeKeyToLabel,
  type PaymentMethodEntryDto,
  type PriceTypeEntryDto
} from "../tenant-settings/finance-refs";
import {
  salesChannelLabelFromStored,
  tradeDirectionLabelFromStored,
  type ReportCatalogNameRow
} from "../reports/report-display-labels.pure";

export type ReportBuilderRefLabelCatalogs = {
  requestTypes?: PivotClientRefEntry[];
  refusalReasons?: PivotClientRefEntry[];
  salesChannels?: ReportCatalogNameRow[];
  tradeDirections?: ReportCatalogNameRow[];
};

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
  const viaList = orderListPriceTypeLabel(key, pmEntries, ptEntries);
  if (viaList) return viaList;
  const viaPm = resolvePivotPaymentMethodLabel(key, pmEntries);
  if (viaPm) return viaPm;
  if (/^\d+$/.test(key)) return "";
  return key;
}

/**
 * Dataset grain: enum/kod maydonlarini odam o‘qiydigan nomga aylantiradi
 * (order_status, order_type, payment_method, price_type_ref, reasons).
 */
export function applyReportBuilderRowDisplayLabels(
  rows: Record<string, unknown>[],
  pmEntries: PaymentMethodEntryDto[],
  ptEntries: PriceTypeEntryDto[],
  refs: ReportBuilderRefLabelCatalogs = {}
): Record<string, unknown>[] {
  const requestTypes = refs.requestTypes ?? [];
  const refusalReasons = refs.refusalReasons ?? [];
  const salesChannels = refs.salesChannels ?? [];
  const tradeDirections = refs.tradeDirections ?? [];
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
      next.payment_method = resolvePivotPaymentMethodLabel(
        String(next.payment_method ?? ""),
        pmEntries
      );
    }
    if ("order_cancel_reason" in next) {
      next.order_cancel_reason = clientRefDisplayLabel(
        String(next.order_cancel_reason ?? ""),
        requestTypes
      );
    }
    if ("return_reason" in next) {
      next.return_reason = clientRefDisplayLabel(
        String(next.return_reason ?? ""),
        refusalReasons.length ? refusalReasons : requestTypes
      );
    }
    if ("sales_channel" in next && salesChannels.length) {
      next.sales_channel = salesChannelLabelFromStored(String(next.sales_channel ?? ""), salesChannels);
    }
    if ("trade_direction" in next && tradeDirections.length) {
      next.trade_direction = tradeDirectionLabelFromStored(
        String(next.trade_direction ?? ""),
        tradeDirections
      );
    }
    return next;
  });
}
