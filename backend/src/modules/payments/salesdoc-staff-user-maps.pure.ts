/** SalesDoc d0_* → локальный user id (агент и экспедитор раздельно). */

export function extractSalesDocPersonId(code: string | null | undefined): string | null {
  const m = /([a-z]\d+_\d+)/i.exec((code ?? "").trim());
  return m ? m[1].toLowerCase() : null;
}

export function buildSalesDocAgentExpeditorMaps(
  users: Array<{ id: number; code: string | null; role: string | null }>
): { agentBySdId: Map<string, number>; expeditorBySdId: Map<string, number> } {
  const agentBySdId = new Map<string, number>();
  const expeditorBySdId = new Map<string, number>();
  for (const u of users) {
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
