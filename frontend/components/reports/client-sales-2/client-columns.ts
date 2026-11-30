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