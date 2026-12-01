/** SalesDoc d0_* → локальный user id (агент и экспедитор раздельно, по филиалу). */

export function extractSalesDocPersonId(code: string | null | undefined): string | null {
  const m = /([a-z]\d+_\d+)/i.exec((code ?? "").trim());
  return m ? m[1].toLowerCase() : null;
}

/** `SD-And-ag-d0_8` → `and`; filial nomi `Namangan` → `nam`. */
export function salesDocBranchKey(value: string | null | undefined): string {
  const raw = (value ?? "").trim().toLowerCase().replace(/[''`ʻʼ‘’]/g, "");
  const fromCode = /^sd-([a-z]{3})-/.exec(raw);
  if (fromCode) return fromCode[1];
  if (raw.length >= 3) return raw.slice(0, 3);
  return raw;
}

export function buildSalesDocAgentExpeditorMaps(
  users: Array<{ id: number; code: string | null; role: string | null; branch?: string | null }>,
  branchHint: string
): { agentBySdId: Map<string, number>; expeditorBySdId: Map<string, number> } {
  const want = salesDocBranchKey(branchHint);
  const agentBySdId = new Map<string, number>();
  const expeditorBySdId = new Map<string, number>();
  for (const u of users) {
    const codeKey = salesDocBranchKey(u.code);
    const branchKey = salesDocBranchKey(u.branch);
    if (want && codeKey !== want && branchKey !== want) continue;
    const sd = extractSalesDocPersonId(u.code);
    if (!sd) continue;
    const code = (u.code ?? "").toLowerCase();
    const role = (u.role ?? "").toLowerCase();
    if (role === "expeditor" || code.includes("-ex-")) {
      if (!expeditorBySdId.has(sd)) expeditorBySdId.set(sd, u.id);
      continue;
    }
    if (role === "agent" || code.includes("-ag-")) {
      if (!agentBySdId.has(sd)) agentBySdId.set(sd, u.id);
    }
  }
  return { agentBySdId, expeditorBySdId };
}

/** Qatorlar ichidan eng ko‘p uchragan agent/exp SD id. */
export function majoritySalesDocStaffIds(
  lines: Array<{ agentId?: string; expId?: string }>
): { agentSdId: string; expSdId: string } {
  const agents = new Map<string, number>();
  const exps = new Map<string, number>();
  for (const line of lines) {
    const a = (line.agentId ?? "").trim().toLowerCase();
    const e = (line.expId ?? "").trim().toLowerCase();
    if (a) agents.set(a, (agents.get(a) ?? 0) + 1);
    if (e) exps.set(e, (exps.get(e) ?? 0) + 1);
  }
  const top = (m: Map<string, number>) =>
    [...m.entries()].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))[0]?.[0] ?? "";
  return { agentSdId: top(agents), expSdId: top(exps) };
}

export type SalesDocAgentSpan = { agentId: number; first: string; last: string };

/** Zakaz sanasi bo‘yicha agent oraliklari (bir xil agent biriktiriladi). */
export function buildSalesDocAgentSpans(
  rows: Array<{ agentId: number | null; day: string }>
): SalesDocAgentSpan[] {
  const by = new Map<number, SalesDocAgentSpan>();
  for (const row of rows) {
    if (!row.agentId || !/^\d{4}-\d{2}-\d{2}/.test(row.day)) continue;
    const day = row.day.slice(0, 10);
    const cur = by.get(row.agentId);
    if (!cur) {
      by.set(row.agentId, { agentId: row.agentId, first: day, last: day });
      continue;
    }
    if (day < cur.first) cur.first = day;
    if (day > cur.last) cur.last = day;
  }
  return [...by.values()].sort((a, b) => a.first.localeCompare(b.first) || a.last.localeCompare(b.last));
}

/** Oraliklar kesishmasa — ketma-ket; bitta ish joyi (oxirgi agent). */
export function isSequentialAgentSpans(spans: SalesDocAgentSpan[]): boolean {
  if (spans.length <= 1) return true;
  const sorted = [...spans].sort((a, b) => a.first.localeCompare(b.first) || a.last.localeCompare(b.last));
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i]!.first <= sorted[i - 1]!.last) return false;
  }
  return true;
}

export function pickWorkplaceAgentId(spans: SalesDocAgentSpan[]): number | null {
  if (!spans.length) return null;
  const sorted = [...spans].sort((a, b) => b.last.localeCompare(a.last) || b.first.localeCompare(a.first));
  return sorted[0]?.agentId ?? null;
}
