export type ClientBalanceViewMode =
  | "clients"
  | "agents"
  | "directions"
  | "clients_delivery"
  | "clients_legacy"
  | "clients_consignment";

export type ClientBalancePaymentTypeSummary = {
  label: string;
  amount: string;
};

export type ClientBalanceRow = {
  client_id: number;
  client_code: string | null;
  name: string;
  is_active: boolean;
  legal_name: string | null;
  agent_id: number | null;
  agent_name: string | null;
  agent_code: string | null;
  agent_tags: string[];
  supervisor_name: string | null;
  trade_direction: string | null;
  inn: string | null;
  phone: string | null;
  license_until: string | null;
  days_overdue: number | null;
  last_order_at: string | null;
  last_payment_at: string | null;
  days_since_payment: number | null;
  balance: string;
  legacy_debt?: string | null;
  current_debt?: string | null;
  legacy_agent_names?: string | null;
  current_agent_name?: string | null;
  /** Те же способы оплаты и порядок, что в summary.payment_by_type */
  payment_amounts: ClientBalancePaymentTypeSummary[];
  /** Вкладка «По доставке»: одна строка — один заказ */
  delivery_order_id?: number | null;
  delivery_order_number?: string | null;
  /** То же, что delivery_order_id (на случай расхождений сериализации) */
  order_id?: number | null;
};

export type AgentBalanceRow = {
  agent_id: number | null;
  agent_name: string | null;
  agent_code: string | null;
  clients_count: number;
  balance: string;
  /** Joriy agent mijozlaridagi eski qarz yig‘indisi. */
  legacy_debt?: string;
  current_debt?: string;
  is_active?: boolean | null;
  payment_amounts: ClientBalancePaymentTypeSummary[];
};

export type DirectionBalanceListRow = {
  trade_direction_id: number | null;
  direction_name: string;
  clients_count: number;
  balance: string;
  legacy_debt?: string;
  current_debt?: string;
  payment_amounts: ClientBalancePaymentTypeSummary[];
};

export type ClientBalanceListResponse = {
  view: ClientBalanceViewMode;
  data: ClientBalanceRow[] | AgentBalanceRow[] | DirectionBalanceListRow[];
  total: number;
  page: number;
  limit: number;
  summary: {
    balance: string;
    payment_by_type: ClientBalancePaymentTypeSummary[];
  };
};

export type ClientBalanceTerritoryOptions = {
  regions: string[];
  cities: string[];
  districts: string[];
  /** Mijoz `zone` maydoni (masalan «Зона» darajasi) */
  zones: string[];
  /** Mijoz `neighborhood` (махалля) */
  neighborhoods: string[];
  branches: string[];
};
