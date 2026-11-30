import type { ReportActor } from "./client-sales-4-report.service";
import { getShelfReturnsReport } from "./shelf-returns.report";
import type { ShelfReturnsFilters, ShelfReturnsLineRow } from "./shelf-returns.types";

export const SHELF_RETURNS_DATASET_CAP = 5000;

export type ShelfReturnsPivotFieldMeta = {
  id: string;
  label: string;
  dataType: "string" | "number" | "date";
};

/** Line grain — SalesDoc `/pivot/defect` / FlatReport columns. */
export const SHELF_RETURNS_PIVOT_FIELDS: ShelfReturnsPivotFieldMeta[] = [
  { id: "client_name", label: "КЛИЕНТ", dataType: "string" },
  { id: "client_id", label: "ИД КЛИЕНТА", dataType: "number" },
  { id: "client_code", label: "КОД КЛИЕНТА", dataType: "string" },
  { id: "client_legal_name", label: "ЮР. НАЗ. КЛИЕНТА", dataType: "string" },
  { id: "client_category", label: "КАТ-Я КЛИЕНТА", dataType: "string" },
  { id: "territory", label: "ТЕРРИТОРИЯ", dataType: "string" },
  { id: "qty", label: "КОЛИЧЕСТВО", dataType: "number" },
  { id: "expeditor_name", label: "ЭКСПЕДИТОР", dataType: "string" },
  { id: "order_id", label: "ИД ЗАКАЗА", dataType: "number" },
  { id: "order_number", label: "НОМЕР ЗАКАЗА", dataType: "string" },
  { id: "payment_method", label: "СПОСОБ ОПЛАТЫ", dataType: "string" },
  { id: "price_type", label: "ТИП ЦЕНЫ", dataType: "string" },
  { id: "warehouse_name", label: "СКЛАД", dataType: "string" },
  { id: "order_date", label: "ДАТА ЗАЯВКИ", dataType: "date" },
  { id: "shipped_at", label: "ДАТА ОТГРУЗКИ", dataType: "date" },
  { id: "status_label", label: "СТАТУС", dataType: "string" },
  { id: "trade_direction", label: "НАПРАВЛЕНИЕ ТОРГОВЛИ", dataType: "string" },
  { id: "volume", label: "ОБЪЁМ", dataType: "number" },
  { id: "amount", label: "СУММА", dataType: "number" },
  { id: "agent_name", label: "АГЕНТ", dataType: "string" },
  { id: "agent_code", label: "КОД АГЕНТА", dataType: "string" },
  { id: "supervisor_name", label: "СУПЕРВАЙЗЕР", dataType: "string" },
  { id: "supervisor_code", label: "КОД СУПЕРВАЙЗЕРА", dataType: "string" },
  { id: "product_id", label: "ИД ТОВАРА", dataType: "number" },
  { id: "product_sku", label: "КОД ТОВАРА", dataType: "string" },
  { id: "product_name", label: "ТОВАР", dataType: "string" },
  { id: "product_group", label: "ГРУППА ТОВАРА", dataType: "string" },
  { id: "product_category", label: "КАТ-Я ТОВАРА", dataType: "string" },
  { id: "pack_qty", label: "КОЛ-ВО В УПАКОВКЕ", dataType: "number" },
  { id: "product_volume", label: "ОБЪЁМ ТОВАРА", dataType: "number" },
  { id: "return_reason", label: "ПРИЧИНА ВОЗВРАТА", dataType: "string" }
];

function num(v: string | number | null | undefined): number {
  if (v == null || v === "") return 0;
  const n = typeof v === "number" ? v : Number.parseFloat(v);
  return Number.isFinite(n) ? n : 0;
}

function isoDate(v: string | null | undefined): string | null {
  if (!v) return null;
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

function rowToRecord(r: ShelfReturnsLineRow): Record<string, unknown> {
  return {
    client_name: r.client_name,
    client_id: r.client_id,
    client_code: r.client_code,
    client_legal_name: r.client_legal_name,
    client_category: r.client_category,
    territory: r.territory,
    qty: num(r.qty),
    expeditor_name: r.expeditor_name,
    order_id: r.order_id,
    order_number: r.order_number,
    payment_method: r.payment_method,
    price_type: r.price_type,
    warehouse_name: r.warehouse_name,
    order_date: isoDate(r.order_date),
    shipped_at: isoDate(r.shipped_at),
    status_label: r.status_label,
    trade_direction: r.trade_direction,
    volume: num(r.volume),
    amount: num(r.amount),
    agent_name: r.agent_name,
    agent_code: r.agent_code,
    supervisor_name: r.supervisor_name,
    supervisor_code: r.supervisor_code,
    product_id: r.product_id,
    product_sku: r.product_sku,
    product_name: r.product_name,
    product_group: r.product_group,
    product_category: r.product_category,
    pack_qty: num(r.pack_qty),
    product_volume: num(r.product_volume),
    return_reason: r.return_reason
  };
}

/** Return order lines for Virtual Pivot (reuses flat report SQL, cap 5000). */
export async function getShelfReturnsReportDataset(
  tenantId: number,
  f: ShelfReturnsFilters,
  actor?: ReportActor
) {
  const capped: ShelfReturnsFilters = {
    ...f,
    page: 1,
    limit: SHELF_RETURNS_DATASET_CAP
  };
  const report = await getShelfReturnsReport(tenantId, capped, actor);
  const truncated = report.total > report.rows.length;
  return {
    fields: SHELF_RETURNS_PIVOT_FIELDS,
    rows: report.rows.map(rowToRecord),
    total: report.total,
    truncated,
    period_from: report.period_from,
    period_to: report.period_to,
    date_type: report.date_type
  };
}