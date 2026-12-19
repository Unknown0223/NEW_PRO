/** SalesDoc 2.0 default client sheet columns (CS2 export + parity tests). */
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

function dash(v: string | undefined): string {
  const t = (v ?? "").trim();
  return t === "" ? "—" : t;
}

export function cs2ClientExportRow(r: Cs2ClientExportRowInput): (string | number)[] {
  const agent = r.agent_code ? `${r.agent_name} (${r.agent_code})` : r.agent_name;
  return [
    r.client_id,
    r.client_name,
    dash(r.firm_name),
    dash(r.phone),
    dash(r.address),
    r.category,
    Number.parseFloat(r.amount),
    Number.parseFloat(r.qty),
    Number.parseFloat(r.volume),
    agent,
    r.territory
  ];
}