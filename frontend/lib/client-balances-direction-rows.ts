import type { AgentBalanceRow, DirectionBalanceListRow } from "@/lib/client-balances-types";

/** «По направлениям» qatorlarini agents-jadval rendereriga moslash. */
export function mapDirectionRowsAsAgents(rows: DirectionBalanceListRow[]): AgentBalanceRow[] {
  return rows.map((r) => ({
    agent_id: r.trade_direction_id,
    agent_name: r.direction_name,
    agent_code: null,
    clients_count: r.clients_count,
    balance: r.balance,
    legacy_debt: r.legacy_debt,
    current_debt: r.current_debt,
    is_active: null,
    payment_amounts: r.payment_amounts
  }));
}
