/** Sklad / pol nakladnoy — guruhlash va mijozni yashirish (pure). */

export type InvoiceFloorGroupBy =
  | "none"
  | "expeditor"
  | "block"
  | "gruzchik"
  | "trade_direction";

export type InvoiceFloorRow = {
  id: number;
  number: string;
  client_name?: string | null;
  warehouse_name?: string | null;
  warehouse_block_id?: number | null;
  warehouse_block_name?: string | null;
  gruzchik_display?: string | null;
  expeditor_display?: string | null;
  agent_trade_direction?: string | null;
  region?: string | null;
  status: string;
  qty: string;
  shipped_at?: string | null;
  created_at?: string | null;
};

export const INVOICE_FLOOR_GROUP_OPTIONS: Array<{ id: InvoiceFloorGroupBy; label: string }> = [
  { id: "none", label: "Без группировки" },
  { id: "expeditor", label: "Экспедитор" },
  { id: "block", label: "Блок склада" },
  { id: "gruzchik", label: "Грузчик" },
  { id: "trade_direction", label: "Направление" }
];

/** Ombor pol rollari — mijoz kerak emas. */
export function isInvoiceFloorWarehouseRole(role: string | null | undefined): boolean {
  const r = (role ?? "").trim().toLowerCase();
  return r === "skladchik" || r === "storekeeper" || r === "gruzchik";
}

export function invoiceFloorGroupKey(
  row: InvoiceFloorRow,
  groupBy: InvoiceFloorGroupBy
): string {
  switch (groupBy) {
    case "expeditor":
      return (row.expeditor_display ?? "").trim() || "—";
    case "block":
      return (row.warehouse_block_name ?? "").trim() || "—";
    case "gruzchik":
      return (row.gruzchik_display ?? "").trim() || "—";
    case "trade_direction":
      return (
        (row.agent_trade_direction ?? "").trim() ||
        (row.region ?? "").trim() ||
        "—"
      );
    case "none":
    default:
      return "";
  }
}

export type InvoiceFloorGroup = {
  key: string;
  label: string;
  rows: InvoiceFloorRow[];
  docs: number;
  qty: number;
};

export function groupInvoiceFloorRows(
  rows: InvoiceFloorRow[],
  groupBy: InvoiceFloorGroupBy
): InvoiceFloorGroup[] {
  if (groupBy === "none") {
    return [
      {
        key: "",
        label: "",
        rows,
        docs: rows.length,
        qty: rows.reduce((s, r) => s + (Number.parseFloat(r.qty) || 0), 0)
      }
    ];
  }
  const map = new Map<string, InvoiceFloorRow[]>();
  for (const row of rows) {
    const key = invoiceFloorGroupKey(row, groupBy);
    const list = map.get(key);
    if (list) list.push(row);
    else map.set(key, [row]);
  }
  return [...map.entries()]
    .map(([key, groupRows]) => ({
      key,
      label: key,
      rows: groupRows,
      docs: groupRows.length,
      qty: groupRows.reduce((s, r) => s + (Number.parseFloat(r.qty) || 0), 0)
    }))
    .sort((a, b) => b.docs - a.docs || a.label.localeCompare(b.label, "ru"));
}
