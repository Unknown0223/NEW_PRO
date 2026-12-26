/** SD pull client-balances.json + clients.json → sync reja (pure). */

export type SdBalanceRow = {
  code: string;
  sd: number;
  agentCode: string;
};

export const NAMANGAN_AGENT_CODE_ALIASES: Record<string, string> = {
  PMNM002: "PMNAM002",
  PMNM004: "PMNAM004",
  PMNM005: "PMNAM005",
  PMNAM008: "PMNAM007",
  PMNAM009: "PMNAM007",
  PMNAM011: "PMNAM007"
};

export function normalizeBranchAgentCode(
  raw: string,
  aliases: Record<string, string> = NAMANGAN_AGENT_CODE_ALIASES
): string {
  const c = raw.trim().toUpperCase();
  if (!c) return "";
  return aliases[c] ?? c;
}

export function mapSdClientBalanceRows(
  balances: Array<{ id?: string; balance?: number }>,
  agentByClientCode: Map<string, string>,
  aliases: Record<string, string> = NAMANGAN_AGENT_CODE_ALIASES
): SdBalanceRow[] {
  const out: SdBalanceRow[] = [];
  const seen = new Set<string>();
  for (const row of balances) {
    const code = String(row.id ?? "")
      .trim()
      .slice(0, 32);
    if (!code || seen.has(code)) continue;
    if (!Number.isFinite(row.balance)) continue;
    seen.add(code);
    out.push({
      code,
      sd: Math.round(Number(row.balance) * 100) / 100,
      agentCode: normalizeBranchAgentCode(
        agentByClientCode.get(code) ?? "",
        aliases
      )
    });
  }
  return out;
}

export function buildClientAgentCodeMap(
  rows: unknown[][],
  clientIdCol: number,
  agentCodeCol: number,
  aliases: Record<string, string> = NAMANGAN_AGENT_CODE_ALIASES
): Map<string, string> {
  const out = new Map<string, string>();
  for (const row of rows) {
    const code = String(row[clientIdCol] ?? "")
      .trim()
      .slice(0, 32);
    const ag = normalizeBranchAgentCode(
      String(row[agentCodeCol] ?? ""),
      aliases
    );
    if (!code || !ag) continue;
    if (!out.has(code)) out.set(code, ag);
  }
  return out;
}
