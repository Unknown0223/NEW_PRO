/** Excel «Код агента» → SA user id bog‘lash (pure). */

import {
  NAMANGAN_AGENT_CODE_ALIASES,
  normalizeBranchAgentCode
} from "./salesdoc-branch-balance-sync.pure";

export type ExcelAgentRow = {
  code: string;
  agentCode: string;
};

/** «PMNAM003,PMNAM008» → birinchi kod + Namangan alias. */
export function primaryExcelAgentCode(raw: string): string {
  const first = raw.split(/[,;|/]/)[0]?.trim() ?? "";
  return normalizeBranchAgentCode(first, NAMANGAN_AGENT_CODE_ALIASES);
}

export function buildAgentCodeToUserId(
  users: Array<{ id: number; code: string | null; is_active?: boolean | null }>
): Map<string, number> {
  const out = new Map<string, number>();
  const ranked = [...users].sort((a, b) => {
    const aa = a.is_active === false ? 1 : 0;
    const bb = b.is_active === false ? 1 : 0;
    return aa - bb;
  });
  for (const u of ranked) {
    const c = (u.code ?? "").trim().toUpperCase();
    if (!c || out.has(c)) continue;
    out.set(c, u.id);
  }
  return out;
}

export type ClientAgentRef = { id: number; agentId: number | null };

/** Bir kod ostida bir nechta aktiv mijoz bo‘lishi mumkin. */
export function planExcelAgentRemaps(
  rows: ExcelAgentRow[],
  clientByCode: Map<string, ClientAgentRef | ClientAgentRef[]>,
  agentByCode: Map<string, number>
): Array<{ clientId: number; clientCode: string; fromAgentId: number | null; toAgentId: number }> {
  const out: Array<{
    clientId: number;
    clientCode: string;
    fromAgentId: number | null;
    toAgentId: number;
  }> = [];
  const seenExcelCode = new Set<string>();
  const plannedClient = new Set<number>();
  for (const r of rows) {
    const code = r.code.slice(0, 32);
    // Excel dublikat qator — birinchi agent kodi
    if (seenExcelCode.has(code)) continue;
    const agentCode = primaryExcelAgentCode(r.agentCode);
    if (!agentCode) continue;
    seenExcelCode.add(code);
    const raw = clientByCode.get(code);
    if (!raw) continue;
    const clients = Array.isArray(raw) ? raw : [raw];
    const toAgentId = agentByCode.get(agentCode);
    if (toAgentId == null) continue;
    for (const client of clients) {
      if (plannedClient.has(client.id)) continue;
      if (client.agentId === toAgentId) continue;
      plannedClient.add(client.id);
      out.push({
        clientId: client.id,
        clientCode: code,
        fromAgentId: client.agentId,
        toAgentId
      });
    }
  }
  return out;
}
