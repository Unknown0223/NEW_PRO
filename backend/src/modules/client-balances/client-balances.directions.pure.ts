export type DirectionBalanceAggInput = {
  trade_direction_id: number | null;
  direction_name: string;
  balance: string;
  legacy_debt: string;
  current_debt: string;
  payment_amounts: Array<{ label: string; amount: string }>;
};

export type DirectionBalanceRow = {
  trade_direction_id: number | null;
  direction_name: string;
  clients_count: number;
  balance: string;
  legacy_debt: string;
  current_debt: string;
  payment_amounts: Array<{ label: string; amount: string }>;
};

function dirKey(id: number | null): string {
  return id == null ? "null" : String(id);
}

function addMoney(a: string, b: string): string {
  return String((Number(a) || 0) + (Number(b) || 0));
}

/** Mijoz qatorlarini snapshot/workplace direction bo‘yicha guruhlash. */
export function aggregateBalancesByDirection(
  inputs: DirectionBalanceAggInput[],
  unassignedDirection: { id: number; name: string } | null = null
): DirectionBalanceRow[] {
  const byKey = new Map<
    string,
    {
      trade_direction_id: number | null;
      direction_name: string;
      clients_count: number;
      balance: string;
      legacy_debt: string;
      current_debt: string;
      payAgg: Map<string, number>;
    }
  >();

  for (const row of inputs) {
    const folded =
      row.trade_direction_id == null && unassignedDirection
        ? {
            ...row,
            trade_direction_id: unassignedDirection.id,
            direction_name: unassignedDirection.name
          }
        : row;
    const k = dirKey(folded.trade_direction_id);
    let cur = byKey.get(k);
    if (!cur) {
      cur = {
        trade_direction_id: folded.trade_direction_id,
        direction_name: folded.direction_name.trim() || "Без направления",
        clients_count: 0,
        balance: "0",
        legacy_debt: "0",
        current_debt: "0",
        payAgg: new Map()
      };
      byKey.set(k, cur);
    }
    cur.clients_count += 1;
    cur.balance = addMoney(cur.balance, folded.balance);
    cur.legacy_debt = addMoney(cur.legacy_debt, folded.legacy_debt);
    cur.current_debt = addMoney(cur.current_debt, folded.current_debt);
    for (const p of folded.payment_amounts) {
      const label = p.label.trim() || "—";
      cur.payAgg.set(label, (cur.payAgg.get(label) ?? 0) + (Number(p.amount) || 0));
    }
  }

  return Array.from(byKey.values())
    .map((v) => ({
      trade_direction_id: v.trade_direction_id,
      direction_name: v.direction_name,
      clients_count: v.clients_count,
      balance: v.balance,
      legacy_debt: v.legacy_debt,
      current_debt: v.current_debt,
      payment_amounts: [...v.payAgg.entries()].map(([label, amount]) => ({
        label,
        amount: String(amount)
      }))
    }))
    .sort((a, b) => {
      if (a.trade_direction_id == null && b.trade_direction_id != null) return 1;
      if (a.trade_direction_id != null && b.trade_direction_id == null) return -1;
      return a.direction_name.localeCompare(b.direction_name, "ru", { sensitivity: "base" });
    });
}
