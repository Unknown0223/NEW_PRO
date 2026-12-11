import type { ColumnDefItem } from "@/components/data-table/table-column-settings-dialog";

export type ClientColId =
  | "client_id"
  | "client_name"
  | "firm_name"
  | "phone"
  | "address"
  | "created_at"
  | "category"
  | "amount"
  | "qty"
  | "volume"
  | "agent"
  | "territory";

export const CS2_CLIENT_TABLE_COLUMN_IDS: ClientColId[] = [
  "client_id",
  "client_name",
  "firm_name",
  "phone",
  "address",
  "category",
  "amount",
  "qty",
  "volume",
  "agent",
  "territory",
  "created_at"
];

export const CS2_CLIENT_DEFAULT_HIDDEN_IDS: ClientColId[] = ["created_at"];

export const CS2_CLIENT_EXPORT_HEADER_LABELS = [
  "ID",
  "Название",
  "Фирма",
  "Телефон",
  "Адрес",
  "Категория",
  "Сумма",
  "Кол-во",
  "Объем",
  "Агент",
  "Территория"
] as const;

export const CLIENT_COLUMNS: ColumnDefItem[] = [
  { id: "client_id", label: "ID" },
  { id: "client_name", label: "Название" },
  { id: "firm_name", label: "Фирма" },
  { id: "phone", label: "Телефон" },
  { id: "address", label: "Адрес" },
  { id: "category", label: "Категория" },
  { id: "amount", label: "Сумма" },
  { id: "qty", label: "Кол-во" },
  { id: "volume", label: "Объем" },
  { id: "agent", label: "Агент" },
  { id: "territory", label: "Территория" },
  { id: "created_at", label: "Дата создания" }
];

const labelById = new Map(CLIENT_COLUMNS.map((c) => [c.id, c.label]));

export function clientColumnLabel(id: string): string {
  return labelById.get(id) ?? id;
}

export type Cs2ClientExportRowInput = {
  client_id: number;
  client_name: string;
  firm_name?: string;
  phone?: string;
  address?: string;
  category: string;
  amount: string;
  qty: string;
  volume: string;
  agent_name: string;
  agent_code: string;
  territory: string;
};

function dashExportCell(v: string | undefined): string {
  const t = (v ?? "").trim();
  return t === "" ? "—" : t;
}

/** Client Excel sheet row (SD 2.0 columns; matches backend cs2ClientExportRow). */
export function cs2ClientExportRow(r: Cs2ClientExportRowInput): (string | number)[] {
  const agent = r.agent_code ? `${r.agent_name} (${r.agent_code})` : r.agent_name;
  return [
    r.client_id,
    r.client_name,
    dashExportCell(r.firm_name),
    dashExportCell(r.phone),
    dashExportCell(r.address),
    r.category,
    Number.parseFloat(r.amount) || 0,
    Number.parseFloat(r.qty) || 0,
    Number.parseFloat(r.volume) || 0,
    agent,
    r.territory
  ];
}