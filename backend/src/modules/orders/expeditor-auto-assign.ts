import type { Prisma } from "@prisma/client";
import type { ExpeditorAssignmentRules } from "../staff/staff.service";
import { parseExpeditorAssignmentRules } from "../staff/staff.service";

/** 1 = dushanba … 7 = yakshanba (visit_weekdays bilan mos) */
function weekday1To7(d: Date): number {
  const j = d.getDay();
  if (j === 0) return 7;
  return j;
}

function norm(s: string | null | undefined): string {
  return (s ?? "").trim().toLowerCase();
}

export function clientTerritoryBlob(c: {
  region: string | null;
  city: string | null;
  district: string | null;
  zone: string | null;
  neighborhood: string | null;
  address: string | null;
}): string {
  return [c.region, c.city, c.district, c.zone, c.neighborhood, c.address].filter(Boolean).join(" ");
}

/**
 * Barcha berilgan (bo‘sh bo‘lmagan) shartlar bajarilishi kerak.
 * Bo‘sh massiv / undefined — shu o‘qda cheklov yo‘q.
 */
export function expeditorRulesMatch(
  rules: ExpeditorAssignmentRules,
  ctx: {
    /** Zakaz narxi qaysi turda hisoblangan (masalan retail) — qoidalardagi «тип цены» bilan mos */
    orderPriceTypes: string[];
    orderAgentId: number | null;
    warehouseId: number | null;
    agentTradeDirection: string | null;
    agentTradeDirectionAliases?: Array<string | null | undefined>;
    territoryBlob: string;
    weekday: number;
  }
): boolean {
  const pts = rules.price_types;
  if (pts?.length) {
    const orderPts = ctx.orderPriceTypes.map(norm).filter(Boolean);
    if (orderPts.length === 0) return false;
    const ok = pts.some((p) => orderPts.includes(norm(p)));
    if (!ok) return false;
  }

  const aids = rules.agent_ids;
  if (aids?.length) {
    if (ctx.orderAgentId == null || !aids.includes(ctx.orderAgentId)) return false;
  }

  const wids = rules.warehouse_ids;
  if (wids?.length) {
    if (ctx.warehouseId == null || !wids.includes(ctx.warehouseId)) return false;
  }

  const tds = rules.trade_directions;
  if (tds?.length) {
    const candidates = [ctx.agentTradeDirection, ...(ctx.agentTradeDirectionAliases ?? [])]
      .map(norm)
      .filter(Boolean);
    if (!candidates.length) return false;
    if (!tds.some((x) => candidates.includes(norm(x)))) return false;
  }

  const terrs = rules.territories;
  if (terrs?.length) {
    const blob = ctx.territoryBlob.toLowerCase();
    const ok = terrs.some((t) => blob.includes(norm(t)));
    if (!ok) return false;
  }

  const wdays = rules.weekdays;
  if (wdays?.length) {
    if (!wdays.includes(ctx.weekday)) return false;
  }

  return true;
}

export function hasExpeditorAssignmentConstraints(rules: ExpeditorAssignmentRules): boolean {
  return Boolean(
    rules.price_types?.length ||
      rules.agent_ids?.length ||
      rules.warehouse_ids?.length ||
      rules.trade_directions?.length ||
      rules.territories?.length ||
      rules.weekdays?.length
  );
}

/** Ishchi o‘rin qoidalari User nusxasidan ustun (joyda bor bo‘lsa). */
export function pickExpeditorAssignmentRules(
  slotRules: unknown,
  userRules: unknown
): ExpeditorAssignmentRules {
  const fromSlot = parseExpeditorAssignmentRules(slotRules);
  if (hasExpeditorAssignmentConstraints(fromSlot)) return fromSlot;
  return parseExpeditorAssignmentRules(userRules);
}

/** Tenant dastavchik slot ishlatsa — joyga bog‘lanmaganlar avto-tanlovdan chiqadi. */
export function expeditorEligibleForAutoAssign(args: {
  usesExpeditorWorkSlots: boolean;
  hasActiveSlot: boolean;
}): boolean {
  if (!args.usesExpeditorWorkSlots) return true;
  return args.hasActiveSlot;
}

/**
 * Klient «Команда» dagi dostavchik: avval zakaz agentiga mos qator,
 * yo‘q bo‘lsa — slot bo‘yicha birinchi to‘ldirilgan qator.
 */
export function pickClientLinkedExpeditorUserId(
  rows: Array<{
    slot: number;
    agent_id: number | null;
    expeditor_user_id: number | null;
  }>,
  orderAgentId: number | null
): number | null {
  const withEx = rows
    .filter((r) => r.expeditor_user_id != null && r.expeditor_user_id > 0)
    .slice()
    .sort((a, b) => a.slot - b.slot);
  if (withEx.length === 0) return null;
  if (orderAgentId != null) {
    const match = withEx.find((r) => r.agent_id === orderAgentId);
    if (match?.expeditor_user_id != null) return match.expeditor_user_id;
  }
  return withEx[0]!.expeditor_user_id!;
}

export async function resolveAutoExpeditorUserId(
  tx: Prisma.TransactionClient,
  tenantId: number,
  params: {
    clientId: number;
    client: {
      category: string | null;
      sales_channel: string | null;
      product_category_ref: string | null;
      region: string | null;
      city: string | null;
      district: string | null;
      zone: string | null;
      neighborhood: string | null;
      address: string | null;
    };
    orderAgentId: number | null;
    warehouseId: number | null;
    /** Masalan `["retail"]` — `createOrder` chakana narx bilan mos */
    orderPriceTypes: string[];
    at: Date;
  }
): Promise<number | null> {
  const assignments = await tx.clientAgentAssignment.findMany({
    where: { tenant_id: tenantId, client_id: params.clientId },
    select: { slot: true, agent_id: true, expeditor_user_id: true },
    orderBy: { slot: "asc" }
  });
  const fromClient = pickClientLinkedExpeditorUserId(assignments, params.orderAgentId);
  if (fromClient != null) {
    const ex = await tx.user.findFirst({
      where: {
        id: fromClient,
        tenant_id: tenantId,
        role: "expeditor",
        is_active: true
      },
      select: { id: true }
    });
    if (ex) return ex.id;
  }

  const usesExpeditorWorkSlots =
    (await tx.workSlot.count({
      where: {
        tenant_id: tenantId,
        slot_type: "expeditor",
        is_active: true,
        deleted_at: null
      }
    })) > 0;

  const editors = await tx.user.findMany({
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

  let agentTradeDirection: string | null = null;
  let agentTradeDirectionAliases: string[] = [];
  if (params.orderAgentId != null) {
    const ag = await tx.user.findFirst({
      where: {
        id: params.orderAgentId,
        tenant_id: tenantId,
        role: "agent",
        is_active: true
      },
      select: {
        trade_direction: true,
        trade_direction_row: { select: { name: true, code: true } }
      }
    });
    agentTradeDirection = ag?.trade_direction ?? null;
    agentTradeDirectionAliases = [ag?.trade_direction_row?.name, ag?.trade_direction_row?.code].filter(
      (x): x is string => Boolean(x?.trim())
    );
  }

  const orderPriceTypes = params.orderPriceTypes.filter(
    (x): x is string => typeof x === "string" && x.trim() !== ""
  );

  const territoryBlob = clientTerritoryBlob(params.client);
  const weekday = weekday1To7(params.at);

  for (const e of editors) {
    if (
      !expeditorEligibleForAutoAssign({
        usesExpeditorWorkSlots,
        hasActiveSlot: e.slot_user_links.length > 0
      })
    ) {
      continue;
    }
    const rules = pickExpeditorAssignmentRules(
      e.slot_user_links[0]?.slot.expeditor_assignment_rules,
      e.expeditor_assignment_rules
    );
    if (!hasExpeditorAssignmentConstraints(rules)) {
      continue;
    }
    if (
      expeditorRulesMatch(rules, {
        orderPriceTypes,
        orderAgentId: params.orderAgentId,
        warehouseId: params.warehouseId,
        agentTradeDirection,
        agentTradeDirectionAliases,
        territoryBlob,
        weekday
      })
    ) {
      return e.id;
    }
  }

  return null;
}
