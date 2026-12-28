export type PaymentPlanExcelAgent = {
  user_id: number;
  name: string;
  code: string | null;
  branch: string | null;
  plan: number;
};

const HEADER = ["Код", "Агент", "Филиал", "План оплаты"];
const norm = (v: unknown) =>
  String(v ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

export function parsePlanAmount(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) && v >= 0 ? v : null;
  const s = String(v ?? "")
    .replace(/\s+/g, "")
    .replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function buildPaymentPlanTemplateAoa(
  agents: PaymentPlanExcelAgent[]
): (string | number)[][] {
  return [HEADER, ...agents.map((a) => [a.code ?? "", a.name, a.branch ?? "", a.plan])];
}

/** Ustunlar: Код, Агент, Филиал, План оплаты. Agent — avval kod, keyin to'liq ism bo'yicha. */
export function parsePaymentPlanMatrix(matrix: unknown[][], agents: PaymentPlanExcelAgent[]) {
  const byCode = new Map(agents.filter((a) => a.code).map((a) => [norm(a.code), a]));
  const byName = new Map(agents.map((a) => [norm(a.name), a]));
  const rows: Array<{ user_id: number; amount: number }> = [];
  const errors: string[] = [];
  const seen = new Set<number>();
  matrix.slice(1).forEach((line, i) => {
    const [code, name, , amountRaw] = line;
    if (!norm(code) && !norm(name)) return;
    const agent = (norm(code) && byCode.get(norm(code))) || byName.get(norm(name));
    const rowNo = i + 2;
    if (!agent) {
      errors.push(`Строка ${rowNo}: агент «${String(name || code)}» не найден`);
      return;
    }
    const amount = parsePlanAmount(amountRaw === "" || amountRaw == null ? 0 : amountRaw);
    if (amount == null) {
      errors.push(`Строка ${rowNo}: неверная сумма «${String(amountRaw)}»`);
      return;
    }
    if (seen.has(agent.user_id)) return;
    seen.add(agent.user_id);
    rows.push({ user_id: agent.user_id, amount });
  });
  return { rows, errors };
}
