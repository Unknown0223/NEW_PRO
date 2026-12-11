/** SD `code_agent` (PMAND…) → clients.agent_id. */
import type { PrismaClient } from "@prisma/client";
import type { loadSalesDoc } from "./salesdoc-andijon-load";
import {
  buildAgentCodeToUserId,
  planExcelAgentRemaps
} from "./salesdoc-excel-agent-sync.pure";

const TENANT = 1;

export async function syncSalesDocClientAgents(
  prisma: PrismaClient,
  clients: ReturnType<typeof loadSalesDoc>["clients"],
  clientIdByCode: Map<string, number>,
  warehouseId?: number | null
): Promise<{ planned: number; updated: number; missingAgentCodes: string[] }> {
  const allowedIds = new Set(
    [...clientIdByCode.values()].filter((id) => Number.isFinite(id) && id > 0)
  );
  const codes = [...clientIdByCode.keys()];
  if (codes.length === 0 || allowedIds.size === 0) {
    return { planned: 0, updated: 0, missingAgentCodes: [] };
  }
  const rows = await prisma.client.findMany({
    where: {
      tenant_id: TENANT,
      client_code: { in: codes },
      merged_into_client_id: null,
      ...(warehouseId != null ? { warehouse_id: warehouseId } : {}),
      id: { in: [...allowedIds] }
    },
    select: { id: true, client_code: true, agent_id: true }
  });
  const clientByCode = new Map<string, Array<{ id: number; agentId: number | null }>>();
  for (const c of rows) {
    if (!c.client_code || !allowedIds.has(c.id)) continue;
    const list = clientByCode.get(c.client_code) ?? [];
    list.push({ id: c.id, agentId: c.agent_id });
    clientByCode.set(c.client_code, list);
  }

  const users = await prisma.user.findMany({
    where: { tenant_id: TENANT },
    select: { id: true, code: true, is_active: true }
  });
  const agentByCode = buildAgentCodeToUserId(users);
  const excelRows = clients.map((c) => ({
    code: c.id.slice(0, 32),
    agentCode: c.agentCode ?? ""
  }));
  const plan = planExcelAgentRemaps(excelRows, clientByCode, agentByCode).filter((p) =>
    allowedIds.has(p.clientId)
  );

  const missing = new Set<string>();
  for (const r of excelRows) {
    const code = (r.agentCode ?? "").trim().toUpperCase();
    if (!code) continue;
    if (!agentByCode.has(code)) missing.add(code);
  }

  let updated = 0;
  for (const p of plan) {
    await prisma.client.update({
      where: { id: p.clientId },
      data: { agent_id: p.toAgentId }
    });
    updated += 1;
  }
  return {
    planned: plan.length,
    updated,
    missingAgentCodes: [...missing].sort()
  };
}
