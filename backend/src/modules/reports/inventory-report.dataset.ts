import type { ReportActor } from "./client-sales-4-report.service";
import { getInventoryReport } from "./inventory.report";
import type { InventoryFilters, InventoryRow } from "./inventory.types";

export const INVENTORY_DATASET_CAP = 5000;

export type InventoryPivotFieldMeta = {
  id: string;
  label: string;
  dataType: "string" | "number" | "date";
};

/** Client grain — SalesDoc `/clients/Inventorization`. */
export const INVENTORY_PIVOT_FIELDS: InventoryPivotFieldMeta[] = [
  { id: "client_id", label: "ИД КЛИЕНТА", dataType: "number" },
  { id: "client_name", label: "КЛИЕНТ", dataType: "string" },
  { id: "phone", label: "ТЕЛЕФОН", dataType: "string" },
  { id: "address", label: "АДРЕС", dataType: "string" },
  { id: "city", label: "ГОРОД", dataType: "string" },
  { id: "agent_name", label: "АГЕНТ", dataType: "string" },
  { id: "supervisor_name", label: "СУПЕРВАЙЗЕР", dataType: "string" },
  { id: "inventory_types", label: "ТИП ИНВЕНТАРЯ", dataType: "string" },
  { id: "equipment_count", label: "ИНВЕНТАРЬ", dataType: "number" },
  { id: "order_count", label: "ЗАКАЗОВ", dataType: "number" },
  { id: "qty", label: "КОЛ-ВО", dataType: "number" },
  { id: "amount", label: "СУММА", dataType: "number" }
];

function num(v: string | number | null | undefined): number {
  if (v == null || v === "") return 0;
  const n = typeof v === "number" ? v : Number.parseFloat(String(v).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

function rowToRecord(r: InventoryRow): Record<string, unknown> {
  return {
    client_id: r.client_id,
    client_name: r.client_name,
    phone: r.phone,
    address: r.address,
    city: r.city,
    agent_name: r.agent_name,
    supervisor_name: r.supervisor_name,
    inventory_types: r.inventory_types,
    equipment_count: r.equipment_count,
    order_count: r.order_count,
    qty: num(r.qty),
    amount: num(r.amount)
  };
}

export async function getInventoryReportDataset(
  tenantId: number,
  f: InventoryFilters,
  actor?: ReportActor
) {
  const capped: InventoryFilters = { ...f, page: 1, limit: INVENTORY_DATASET_CAP };
  const report = await getInventoryReport(tenantId, capped, actor);
  const truncated = report.total > report.rows.length;
  return {
    fields: INVENTORY_PIVOT_FIELDS,
    rows: report.rows.map(rowToRecord),
    total: report.total,
    truncated,
    period_from: report.period_from,
    period_to: report.period_to
  };
}