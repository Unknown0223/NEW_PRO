import type { ExpeditorAssignmentRules } from "../staff/staff.service";
import {
  clientTerritoryBlob,
  expeditorRulesMatch,
  hasExpeditorAssignmentConstraints
} from "../orders/expeditor-auto-assign";

export type ExpeditorDebtRuleClient = {
  priceType: string | null;
  warehouseId: number | null;
  territory: {
    region: string | null;
    city: string | null;
    district: string | null;
    zone: string | null;
    neighborhood: string | null;
    address: string | null;
  };
  agents: Array<{
    id: number;
    tradeDirection: string | null;
    tradeDirectionAliases?: Array<string | null | undefined>;
  }>;
  visitWeekdays: number[];
};

export type ExpeditorDebtRuleContestant = {
  expeditorUserId: number;
  eligible: boolean;
  rules: ExpeditorAssignmentRules;
};

export function clientHasNamedExpeditor(
  expeditorUserIds: Array<number | null | undefined>
): boolean {
  return expeditorUserIds.some((id) => id != null && Number(id) > 0);
}

function filledBlockCount(rules: ExpeditorAssignmentRules): number {
  let n = 0;
  if (rules.price_types?.length) n++;
  if (rules.agent_ids?.length) n++;
  if (rules.warehouse_ids?.length) n++;
  if (rules.trade_directions?.length) n++;
  if (rules.territories?.length) n++;
  if (rules.weekdays?.length) n++;
  return n;
}

function weekdayForMatch(rules: ExpeditorAssignmentRules, visitWeekdays: number[]): number | null {
  const want = rules.weekdays;
  if (!want?.length) return 1;
  const hit = visitWeekdays.find((d) => want.includes(d));
  return hit ?? null;
}

export function clientMatchesExpeditorDebtRules(
  rules: ExpeditorAssignmentRules,
  client: ExpeditorDebtRuleClient
): boolean {
  if (!hasExpeditorAssignmentConstraints(rules)) return false;
  const weekday = weekdayForMatch(rules, client.visitWeekdays);
  if (weekday == null) return false;

  const territoryBlob = clientTerritoryBlob(client.territory);
  const orderPriceTypes = client.priceType?.trim() ? [client.priceType.trim()] : [];

  const agentsToTry =
    rules.agent_ids?.length ?
      client.agents.filter((a) => rules.agent_ids!.includes(a.id))
    : client.agents;

  const attempts =
    agentsToTry.length > 0 ?
      agentsToTry.map((a) => ({
        orderAgentId: a.id as number | null,
        agentTradeDirection: a.tradeDirection,
        agentTradeDirectionAliases: a.tradeDirectionAliases
      }))
    : [
        {
          orderAgentId: null as number | null,
          agentTradeDirection: null as string | null,
          agentTradeDirectionAliases: undefined as Array<string | null | undefined> | undefined
        }
      ];

  for (const attempt of attempts) {
    if (
      expeditorRulesMatch(rules, {
        orderPriceTypes,
        orderAgentId: attempt.orderAgentId,
        warehouseId: client.warehouseId,
        agentTradeDirection: attempt.agentTradeDirection,
        agentTradeDirectionAliases: attempt.agentTradeDirectionAliases,
        territoryBlob,
        weekday
      })
    ) {
      return true;
    }
  }
  return false;
}

export function selectExpeditorRuleDebtClientIds(
  rules: ExpeditorAssignmentRules,
  clients: Array<ExpeditorDebtRuleClient & { id: number }>
): number[] {
  const out: number[] = [];
  const seen = new Set<number>();
  for (const c of clients) {
    if (!clientMatchesExpeditorDebtRules(rules, c)) continue;
    if (seen.has(c.id)) continue;
    seen.add(c.id);
    out.push(c.id);
  }
  return out;
}

export function winningExpeditorIdForDebtRules(
  client: ExpeditorDebtRuleClient,
  contestants: ExpeditorDebtRuleContestant[]
): number | null {
  const ranked = contestants
    .filter(
      (c) =>
        c.eligible &&
        hasExpeditorAssignmentConstraints(c.rules) &&
        clientMatchesExpeditorDebtRules(c.rules, client)
    )
    .map((c) => ({ id: c.expeditorUserId, blocks: filledBlockCount(c.rules) }))
    .sort((a, b) => b.blocks - a.blocks || a.id - b.id);
  return ranked[0]?.id ?? null;
}
