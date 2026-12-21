import type { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { expandTradeDirectionMatchTokens } from "../sales-directions/trade-direction-display.pure";
import {
  expeditorEligibleForAutoAssign,
  hasExpeditorAssignmentConstraints,
  pickExpeditorAssignmentRules
} from "../orders/expeditor-auto-assign";
import {
  clientHasNamedExpeditor,
  winningExpeditorIdForDebtRules,
  type ExpeditorDebtRuleClient,
  type ExpeditorDebtRuleContestant
} from "./expeditor-debtor-rule-match.pure";

function parseVisitWeekdays(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  for (const x of raw) {
    const n = typeof x === "number" ? x : Number(x);
    if (Number.isInteger(n) && n >= 1 && n <= 7 && !out.includes(n)) out.push(n);
  }
  return out;
}

function territoryOrFilters(territories: string[]): Prisma.ClientWhereInput[] {
  const out: Prisma.ClientWhereInput[] = [];
  for (const raw of territories) {
    const t = raw.trim();
    if (!t) continue;
    out.push({
      OR: [
        { region: { contains: t, mode: "insensitive" } },
        { city: { contains: t, mode: "insensitive" } },
        { district: { contains: t, mode: "insensitive" } },
        { zone: { contains: t, mode: "insensitive" } },
        { neighborhood: { contains: t, mode: "insensitive" } },
        { address: { contains: t, mode: "insensitive" } }
      ]
    });
  }
  return out;
}

/** Qoida navbati: kartada dastavchigi yo‘q va shu odam g‘olib bo‘lgan mijozlar. */
export async function loadExpeditorRuleDebtClientIds(
  tenantId: number,
  expeditorUserId: number
): Promise<number[]> {
  const usesExpeditorWorkSlots =
    (await prisma.workSlot.count({
      where: {
        tenant_id: tenantId,
        slot_type: "expeditor",
        is_active: true,
        deleted_at: null
      }
    })) > 0;

  const expeditors = await prisma.user.findMany({
    where: { tenant_id: tenantId, role: "expeditor", is_active: true },
    select: {
      id: true,
      expeditor_assignment_rules: true,
      slot_user_links: {
        where: { ended_at: null },
        select: { slot: { select: { expeditor_assignment_rules: true } } },
        take: 1
      }
    },
    orderBy: { id: "asc" }
  });

  const contestants: ExpeditorDebtRuleContestant[] = expeditors.map((e) => {
    const eligible = expeditorEligibleForAutoAssign({
      usesExpeditorWorkSlots,
      hasActiveSlot: e.slot_user_links.length > 0
    });
    const rules = pickExpeditorAssignmentRules(
      e.slot_user_links[0]?.slot.expeditor_assignment_rules,
      e.expeditor_assignment_rules
    );
    return { expeditorUserId: e.id, eligible, rules };
  });

  const self = contestants.find((c) => c.expeditorUserId === expeditorUserId);
  if (!self || !self.eligible || !hasExpeditorAssignmentConstraints(self.rules)) {
    return [];
  }

  const rules = self.rules;
  const andParts: Prisma.ClientWhereInput[] = [
    { tenant_id: tenantId },
    { is_active: true },
    { merged_into_client_id: null },
    {
      NOT: {
        agent_assignments: { some: { expeditor_user_id: { gt: 0 } } }
      }
    }
  ];

  if (rules.price_types?.length) {
    andParts.push({
      OR: rules.price_types.map((p) => ({
        price_type: { equals: p, mode: "insensitive" }
      }))
    });
  }
  if (rules.warehouse_ids?.length) {
    andParts.push({ warehouse_id: { in: rules.warehouse_ids } });
  }
  if (rules.agent_ids?.length) {
    andParts.push({
      OR: [
        { agent_id: { in: rules.agent_ids } },
        { agent_assignments: { some: { agent_id: { in: rules.agent_ids } } } }
      ]
    });
  }
  if (rules.trade_directions?.length) {
    const catalog = await prisma.tradeDirection.findMany({
      where: { tenant_id: tenantId },
      select: { name: true, code: true }
    });
    const directionEquals = expandTradeDirectionMatchTokens(rules.trade_directions, catalog).map((d) => ({
      trade_direction: { equals: d, mode: "insensitive" as const }
    }));
    andParts.push({
      OR: [
        { agent: { is: { OR: directionEquals } } },
        { agent_assignments: { some: { agent: { OR: directionEquals } } } }
      ]
    });
  }
  if (rules.territories?.length) {
    const terr = territoryOrFilters(rules.territories);
    if (terr.length) andParts.push({ OR: terr });
  }

  const rows = await prisma.client.findMany({
    where: { AND: andParts },
    select: {
      id: true,
      price_type: true,
      warehouse_id: true,
      agent_id: true,
      region: true,
      city: true,
      district: true,
      zone: true,
      neighborhood: true,
      address: true,
      agent: {
        select: {
          id: true,
          trade_direction: true,
          trade_direction_row: { select: { name: true, code: true } }
        }
      },
      agent_assignments: {
        select: {
          agent_id: true,
          expeditor_user_id: true,
          visit_weekdays: true,
          agent: {
            select: {
              id: true,
              trade_direction: true,
              trade_direction_row: { select: { name: true, code: true } }
            }
          }
        }
      }
    }
  });

  const out: number[] = [];
  for (const row of rows) {
    const named = row.agent_assignments.map((a) => a.expeditor_user_id);
    if (clientHasNamedExpeditor(named)) continue;

    const agentsById = new Map<
      number,
      { id: number; tradeDirection: string | null; tradeDirectionAliases: string[] }
    >();
    const aliasesOf = (agent: {
      trade_direction_row?: { name: string; code: string | null } | null;
    } | null) =>
      [agent?.trade_direction_row?.name, agent?.trade_direction_row?.code].filter(
        (x): x is string => Boolean(x?.trim())
      );
    if (row.agent_id != null && row.agent_id > 0) {
      agentsById.set(row.agent_id, {
        id: row.agent_id,
        tradeDirection: row.agent?.trade_direction ?? null,
        tradeDirectionAliases: aliasesOf(row.agent)
      });
    }
    for (const a of row.agent_assignments) {
      if (a.agent_id == null || a.agent_id <= 0) continue;
      agentsById.set(a.agent_id, {
        id: a.agent_id,
        tradeDirection: a.agent?.trade_direction ?? null,
        tradeDirectionAliases: aliasesOf(a.agent)
      });
    }

    const visitWeekdays: number[] = [];
    for (const a of row.agent_assignments) {
      for (const d of parseVisitWeekdays(a.visit_weekdays)) {
        if (!visitWeekdays.includes(d)) visitWeekdays.push(d);
      }
    }

    const client: ExpeditorDebtRuleClient = {
      priceType: row.price_type,
      warehouseId: row.warehouse_id,
      territory: {
        region: row.region,
        city: row.city,
        district: row.district,
        zone: row.zone,
        neighborhood: row.neighborhood,
        address: row.address
      },
      agents: [...agentsById.values()],
      visitWeekdays
    };

    if (winningExpeditorIdForDebtRules(client, contestants) === expeditorUserId) {
      out.push(row.id);
    }
  }
  return out;
}
