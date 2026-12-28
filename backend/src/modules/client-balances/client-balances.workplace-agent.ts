import { prisma } from "../../config/database";
import { supervisorDisplayNameOrNull } from "../access/access-supervisor-display";
import { agentInclude } from "./client-balances.constants";
import { agentForBalanceRow } from "./client-balances.workplace-agent.pure";
import { loadWorkplaceAgentByClient } from "./client-debt-by-agent";

type CardAgent = {
  id: number;
  name: string | null;
  code: string | null;
  supervisor: { name: string | null; role: string | null } | null;
};

export type WorkplaceAgentLabel = {
  name: string;
  code: string;
  supervisor: string;
};

/**
 * Tanlangan agentlar: faqat ish o‘rni shu agent bo‘lgan mijozlar.
 * Karta agenti boshqa bo‘lsa, filtrga tushmaydi.
 */
export async function listClientIdsByWorkplaceAgents(
  tenantId: number,
  agentIds: number[]
): Promise<number[]> {
  const selected = [...new Set(agentIds.filter((id) => Number.isInteger(id) && id > 0))];
  if (selected.length === 0) return [];

  const [cardClients, slotRows, slotLinks] = await Promise.all([
    prisma.client.findMany({
      where: { tenant_id: tenantId, merged_into_client_id: null, agent_id: { in: selected } },
      select: { id: true }
    }),
    prisma.clientAgentAssignment.findMany({
      where: {
        tenant_id: tenantId,
        slot: 1,
        agent_id: { in: selected },
        client: { merged_into_client_id: null }
      },
      select: { client_id: true }
    }),
    prisma.slotUserLink.findMany({
      where: { tenant_id: tenantId, ended_at: null, user_id: { in: selected } },
      select: { slot_id: true }
    })
  ]);

  const slotIds = [...new Set(slotLinks.map((link) => link.slot_id).filter((id) => id > 0))];
  const slotUserRows =
    slotIds.length === 0
      ? []
      : await prisma.clientAgentAssignment.findMany({
          where: {
            tenant_id: tenantId,
            slot: 1,
            work_slot_id: { in: slotIds },
            client: { merged_into_client_id: null }
          },
          select: { client_id: true }
        });

  const candidateIds = [
    ...new Set([
      ...cardClients.map((client) => client.id),
      ...slotRows.map((row) => row.client_id),
      ...slotUserRows.map((row) => row.client_id)
    ])
  ];
  if (candidateIds.length === 0) return [];

  const clients = await prisma.client.findMany({
    where: { tenant_id: tenantId, id: { in: candidateIds }, merged_into_client_id: null },
    select: { id: true, agent_id: true }
  });
  const fallback = new Map(clients.map((client) => [client.id, client.agent_id]));
  const workplaceByClient = await loadWorkplaceAgentByClient(
    tenantId,
    clients.map((client) => client.id),
    fallback
  );
  const want = new Set(selected);
  return clients
    .map((client) => client.id)
    .filter((id) => {
      const workplaceId = workplaceByClient.get(id) ?? null;
      return workplaceId != null && want.has(workplaceId);
    });
}

export async function loadWorkplaceAgentLabels(
  tenantId: number,
  clients: Array<{ id: number; agent_id?: number | null; agent: CardAgent | null }>
): Promise<Map<number, WorkplaceAgentLabel>> {
  const labels = new Map<number, WorkplaceAgentLabel>();
  if (clients.length === 0) return labels;

  const fallback = new Map(
    clients.map((client) => [client.id, client.agent?.id ?? client.agent_id ?? null])
  );
  const workplaceByClient = await loadWorkplaceAgentByClient(
    tenantId,
    clients.map((client) => client.id),
    fallback
  );
  const missing = new Set<number>();
  for (const client of clients) {
    const workplaceId = workplaceByClient.get(client.id) ?? null;
    if (workplaceId != null && workplaceId > 0 && client.agent?.id !== workplaceId) {
      missing.add(workplaceId);
    }
  }
  const extra =
    missing.size === 0
      ? []
      : await prisma.user.findMany({
          where: { tenant_id: tenantId, id: { in: [...missing] } },
          select: {
            id: true,
            name: true,
            code: true,
            supervisor: { select: { name: true, role: true } }
          }
        });
  const extraById = new Map(extra.map((user) => [user.id, user]));

  for (const client of clients) {
    const workplaceId = workplaceByClient.get(client.id) ?? null;
    const source =
      workplaceId != null && client.agent?.id === workplaceId
        ? client.agent
        : workplaceId != null
          ? (extraById.get(workplaceId) ?? client.agent)
          : client.agent;
    labels.set(client.id, {
      name: (source?.name ?? "").trim(),
      code: (source?.code ?? "").trim(),
      supervisor: (supervisorDisplayNameOrNull(source?.supervisor ?? null) ?? "").trim()
    });
  }
  return labels;
}

export async function withWorkplaceBalanceAgents<
  C extends { id: number; agent: { id: number } | null }
>(tenantId: number, clients: C[]): Promise<C[]> {
  if (clients.length === 0) return clients;
  const fallback = new Map(clients.map((client) => [client.id, client.agent?.id ?? null]));
  const workplaceByClient = await loadWorkplaceAgentByClient(
    tenantId,
    clients.map((client) => client.id),
    fallback
  );
  const missing = new Set<number>();
  for (const client of clients) {
    const workplaceId = workplaceByClient.get(client.id) ?? null;
    if (workplaceId != null && workplaceId > 0 && client.agent?.id !== workplaceId) {
      missing.add(workplaceId);
    }
  }
  const extra =
    missing.size === 0
      ? []
      : await prisma.user.findMany({
          where: { tenant_id: tenantId, id: { in: [...missing] } },
          select: agentInclude.select
        });
  const extraById = new Map(extra.map((user) => [user.id, user]));
  return clients.map((client) => {
    const workplaceId = workplaceByClient.get(client.id) ?? null;
    const agent = agentForBalanceRow(client.agent, workplaceId, extraById);
    if (agent === client.agent) return client;
    return { ...client, agent: agent as C["agent"] };
  });
}
