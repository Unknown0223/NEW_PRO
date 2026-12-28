/** «Накладные» ro‘yxat sahifalari (assembly / shipment / returns) uchun pure yordamchilar. */

/**
 * Sborochnye/otgruzochnye nakladnoy — oddiy buyurtma hujjatlari.
 * `return` / `return_by_order` «Возвратные накладные» (kunlik yaxlit) ga tegishli — bu ro‘yxatlarga aralashmaydi.
 */
export const INVOICE_ORDER_TYPES = "order,exchange,partial_return";

export const INVOICE_PAGE_SIZES = [25, 50, 100] as const;

const STATUS_LABELS: Record<string, string> = {
  new: "Новый",
  confirmed: "Подтвержден",
  picking: "В ожидании сборки",
  delivering: "Отгружен",
  delivered: "Доставлен",
  cancelled: "Отменен",
  returned: "Возврат"
};

export function invoiceStatusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

export type InvoiceOrdersFilters = {
  status: string;
  warehouse: string;
  expeditor: string;
  search: string;
  dateFrom: string;
  dateTo: string;
  page: number;
  limit: number;
};

/** `GET /orders` query — `"all"` va bo‘sh qiymatlar yuborilmaydi. */
export function buildInvoiceOrdersQuery(f: InvoiceOrdersFilters): URLSearchParams {
  const params = new URLSearchParams({
    page: String(f.page),
    limit: String(f.limit),
    order_type: INVOICE_ORDER_TYPES
  });
  if (f.status !== "all") params.set("status", f.status);
  if (f.warehouse !== "all") params.set("warehouse_id", f.warehouse);
  if (f.expeditor !== "all") params.set("expeditor_id", f.expeditor);
  const search = f.search.trim();
  if (search) params.set("search", search);
  if (f.dateFrom) params.set("date_from", f.dateFrom);
  if (f.dateTo) params.set("date_to", f.dateTo);
  return params;
}

/** `GET /returns/daily-waybills` query — ekspeditor serverda filtrlanadi. */
export function returnInvoicesQuery(f: {
  warehouse: string;
  status: string;
  expeditor: string;
  dateFrom: string;
  dateTo: string;
}): URLSearchParams {
  const params = new URLSearchParams();
  if (f.warehouse !== "all") params.set("warehouse_id", f.warehouse);
  if (f.expeditor !== "all") params.set("expeditor_id", f.expeditor);
  if (f.status !== "all") params.set("status", f.status);
  if (f.dateFrom) params.set("date_from", f.dateFrom);
  if (f.dateTo) params.set("date_to", f.dateTo);
  return params;
}

export function invoicePageCount(total: number, limit: number): number {
  if (!Number.isFinite(total) || !Number.isFinite(limit) || limit <= 0) return 1;
  return Math.max(1, Math.ceil(total / limit));
}
