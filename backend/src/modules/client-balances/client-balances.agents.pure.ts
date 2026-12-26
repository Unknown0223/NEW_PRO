type MoneyRow = {
  agent_id: number | null;
  is_active: boolean | null;
  clients_count: number;
  balance: string;
  legacy_debt: string;
  current_debt: string;
  payment_amounts: Array<{ label: string; amount: string }>;
  agent_name?: string | null;
  agent_code?: string | null;
};

function add(a: string, b: string): string {
  return String((Number(a) || 0) + (Number(b) || 0));
}

function mergePays(
  a: Array<{ label: string; amount: string }>,
  b: Array<{ label: string; amount: string }>
): Array<{ label: string; amount: string }> {
  const map = new Map<string, number>();
  for (const p of [...a, ...b]) {
    const label = p.label.trim() || "—";
    map.set(label, (map.get(label) ?? 0) + (Number(p.amount) || 0));
  }
  return [...map.entries()].map(([label, amount]) => ({ label, amount: String(amount) }));
}

/** Nofaol agentdagi mijoz «Без агента» ga o‘tadi. Jami qoldiq tushib ketmaydi. */
export function foldInactiveAgentsIntoUnassigned<T extends MoneyRow>(rows: T[]): T[] {
  const active = rows.filter((r) => r.agent_id == null || r.is_active === true);
  const dropped = rows.filter((r) => r.agent_id != null && r.is_active !== true);
  if (dropped.length === 0) return active;
  let bucket = active.find((r) => r.agent_id == null);
  if (!bucket) {
    const seed = dropped[0]!;
    bucket = {
      ...seed,
      agent_id: null,
      is_active: null,
      agent_name: null,
      agent_code: null,
      clients_count: 0,
      balance: "0",
      legacy_debt: "0",
      current_debt: "0",
      payment_amounts: []
    };
    active.push(bucket);
  }
  for (const row of dropped) {
    bucket.clients_count += row.clients_count;
    bucket.balance = add(bucket.balance, row.balance);
    bucket.legacy_debt = add(bucket.legacy_debt, row.legacy_debt);
    bucket.current_debt = add(bucket.current_debt, row.current_debt);
    bucket.payment_amounts = mergePays(bucket.payment_amounts, row.payment_amounts);
  }
  return active;
}
