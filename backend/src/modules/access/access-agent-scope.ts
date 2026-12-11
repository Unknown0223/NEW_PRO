import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { buildClientAccessScopeWhereForActor } from "./access-client-scope.resolve";
import {
  EMPTY_ACCESS_SCOPE,
  actorHasUnrestrictedDataScope,
  buildClientAgentScopeWhere,
  buildScopedAgentWhere,
  buildScopedStaffDirectoryWhere,
  isOrderAgentAllowedForActor,
  resolveStaffVisibilityByDimensions,
  shouldRelaxTerritoryStaffFilter,
  uniquePositiveIds,
  type AccessAgentScope,
  type ScopedReportActor
} from "./access-staff-scope";
import {
  branchFieldMatchesKeys,
  composeBranchWarehouseStaffDimension,
  oblastBranchKeysFromTerritoryNames,
  mergeBranchCodesForScope,
  mergeCashDeskIdsForScope,
  mergeGeoStaffIds,
  mergeTerritoryTermsForScope,
  mergeWarehouseIdsForScope,
  normalizeBranchKey,
  warehouseMatchesBranchKeys
} from "./access-scope-from-slot";

export type { AccessAgentScope, ScopedReportActor } from "./access-staff-scope";
export { buildClientAccessScopeWhereForActor, resolveClientAccessScopeInput } from "./access-client-scope.resolve";
export {
  buildActorPaymentGrantOr,
  buildClientAgentScopeWhere,
  buildOrderAgentScopeWhere,
  buildScopedAgentDirectoryWhere,
  buildScopedAgentExistsSql,
  buildScopedAgentWhere,
  buildScopedStaffDirectoryWhere,
  intersectRequestedAgentIds,
  isOrderAgentAllowedForActor,
  resolveAllowedAgentIdsForActor,
  resolveStaffVisibilityByDimensions,
  resolveStaffVisibilityByExplicitAndGeo,
  resolveVisibleStaffIds,
  shouldRelaxTerritoryStaffFilter
} from "./access-staff-scope";

export type LoadAccessScopeOpts = {
  /** Staff katalogi — neaktiv qatorlar ham. Hisobotlar — faqat faol. */
  includeInactive?: boolean;
};

async function listStaffIdsLinkedToTerritories(
  tenantId: number,
  territoryIds: number[],
  opts: { includeInactive: boolean }
): Promise<number[]> {
  if (territoryIds.length === 0) return [];
  const [linkRows, territories] = await Promise.all([
    prisma.territoryUserLink.findMany({
      where: { territory_id: { in: territoryIds }, territory: { tenant_id: tenantId } },
      select: { user_id: true }
    }),
    prisma.territory.findMany({
      where: { tenant_id: tenantId, id: { in: territoryIds }, deleted_at: null },
      select: { name: true, code: true }
    })
  ]);
  const ids = new Set(uniquePositiveIds(linkRows.map((l) => l.user_id)));
  const terms = [
    ...new Set(
      territories.flatMap((t) => [t.name?.trim(), t.code?.trim()]).filter((s): s is string => Boolean(s))
    )
  ];
  if (terms.length > 0) {
    const stringMatches = await listStaffIdsByTerritoryTerms(tenantId, terms, opts);
    for (const id of stringMatches) ids.add(id);
  }
  const oblastKeys = new Set(oblastBranchKeysFromTerritoryNames(terms));
  if (oblastKeys.size > 0) {
    const branched = await prisma.user.findMany({
      where: {
        tenant_id: tenantId,
        branch: { not: null },
        ...(opts.includeInactive ? {} : { is_active: true })
      },
      select: { id: true, branch: true }
    });
    for (const u of branched) {
      if (branchFieldMatchesKeys(u.branch, oblastKeys)) ids.add(u.id);
    }
  }
  if (ids.size === 0) return [];
  const inTenant = await prisma.user.findMany({
    where: {
      tenant_id: tenantId,
      id: { in: [...ids] },
      ...(opts.includeInactive ? {} : { is_active: true })
    },
    select: { id: true }
  });
  return inTenant.map((u) => u.id);
}

async function listStaffIdsByTerritoryTerms(
  tenantId: number,
  terms: string[],
  opts: { includeInactive: boolean }
): Promise<number[]> {
  const cleaned = [...new Set(terms.map((t) => t.trim()).filter((t) => t.length >= 2))];
  if (cleaned.length === 0) return [];
  // Juda ko‘p termin (201 shahar) — OR portlashini cheklaymiz
  const limited = cleaned.slice(0, 80);
  const [byUserField, slotRows] = await Promise.all([
    prisma.user.findMany({
      where: {
        tenant_id: tenantId,
        ...(opts.includeInactive ? {} : { is_active: true }),
        OR: limited.flatMap((term) => [
          { territory: { equals: term, mode: "insensitive" as const } },
          { territory: { contains: term, mode: "insensitive" as const } }
        ])
      },
      select: { id: true }
    }),
    // Faqat terminlarga mos slotlar — barcha territories[] tortilmasin
    prisma.workSlot.findMany({
      where: {
        tenant_id: tenantId,
        deleted_at: null,
        OR: limited.flatMap((term) => [
          { territory: { equals: term, mode: "insensitive" as const } },
          { territory: { contains: term, mode: "insensitive" as const } },
          { territories: { has: term } }
        ])
      },
      select: {
        territory: true,
        territories: true,
        user_links: {
          where: { ended_at: null },
          select: { user_id: true }
        }
      }
    })
  ]);
  const ids = new Set<number>(byUserField.map((r) => r.id));
  const termLower = limited.map((t) => t.toLowerCase());
  for (const slot of slotRows) {
    const blob = [slot.territory ?? "", ...(slot.territories ?? [])].join(" | ").toLowerCase();
    const hit = termLower.some((t) => t.length >= 3 && blob.includes(t));
    if (!hit) continue;
    for (const link of slot.user_links) ids.add(link.user_id);
  }
  if (ids.size === 0) return [];
  const inTenant = await prisma.user.findMany({
    where: {
      tenant_id: tenantId,
      id: { in: [...ids] },
      ...(opts.includeInactive ? {} : { is_active: true })
    },
    select: { id: true }
  });
  return inTenant.map((u) => u.id);
}

async function listStaffIdsLinkedToWarehouses(
  tenantId: number,
  warehouseIds: number[],
  opts: { includeInactive: boolean }
): Promise<number[]> {
  const ids = uniquePositiveIds(warehouseIds);
  if (ids.length === 0) return [];
  const [byField, byLink] = await Promise.all([
    prisma.user.findMany({
      where: {
        tenant_id: tenantId,
        warehouse_id: { in: ids },
        ...(opts.includeInactive ? {} : { is_active: true })
      },
      select: { id: true }
    }),
    prisma.warehouseUserLink.findMany({
      where: { warehouse_id: { in: ids }, user: { tenant_id: tenantId } },
      select: { user_id: true }
    })
  ]);
  const merged = uniquePositiveIds([...byField.map((u) => u.id), ...byLink.map((l) => l.user_id)]);
  if (merged.length === 0) return [];
  if (opts.includeInactive) return merged;
  const active = await prisma.user.findMany({
    where: { tenant_id: tenantId, id: { in: merged }, is_active: true },
    select: { id: true }
  });
  return active.map((u) => u.id);
}

async function listStaffIdsLinkedToBranches(
  tenantId: number,
  branchCodes: string[],
  opts: { includeInactive: boolean }
): Promise<number[]> {
  const keys = new Set(branchCodes.map((c) => normalizeBranchKey(c)).filter(Boolean));
  if (keys.size === 0) return [];
  // Apostrof / registr farqi («Farg'ona» vs «Fargona») — JS da solishtiriladi.
  // «001» / «f5-WH» kabi kodlar ombor orqali ham topiladi.
  const [byField, byLink, bySlot, warehouses] = await Promise.all([
    prisma.user.findMany({
      where: {
        tenant_id: tenantId,
        ...(opts.includeInactive ? {} : { is_active: true }),
        branch: { not: null }
      },
      select: { id: true, branch: true }
    }),
    prisma.userBranchLink.findMany({
      where: { tenant_id: tenantId },
      select: { user_id: true, branch_code: true }
    }),
    prisma.workSlot.findMany({
      where: { tenant_id: tenantId, deleted_at: null },
      select: {
        branch_code: true,
        branch_codes: true,
        user_links: {
          where: { ended_at: null },
          select: { user_id: true }
        }
      }
    }),
    prisma.warehouse.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, code: true, name: true }
    })
  ]);
  const ids = new Set<number>();
  for (const u of byField) {
    if (branchFieldMatchesKeys(u.branch, keys)) ids.add(u.id);
  }
  for (const l of byLink) {
    if (keys.has(normalizeBranchKey(l.branch_code))) ids.add(l.user_id);
  }
  for (const slot of bySlot) {
    const slotKeys = [slot.branch_code, ...(slot.branch_codes ?? [])].map((c) => normalizeBranchKey(c));
    if (!slotKeys.some((k) => k && keys.has(k))) continue;
    for (const link of slot.user_links) ids.add(link.user_id);
  }
  const matchedWhIds = warehouses
    .filter((w) => warehouseMatchesBranchKeys(w, keys))
    .map((w) => w.id);
  if (matchedWhIds.length > 0) {
    const byWh = await listStaffIdsLinkedToWarehouses(tenantId, matchedWhIds, opts);
    for (const id of byWh) ids.add(id);
  }
  if (ids.size === 0) return [];
  const inTenant = await prisma.user.findMany({
    where: {
      tenant_id: tenantId,
      id: { in: [...ids] },
      ...(opts.includeInactive ? {} : { is_active: true })
    },
    select: { id: true }
  });
  return inTenant.map((u) => u.id);
}

/** Hisobotlar uchun (faqat faol agentlar). */
export async function loadAccessAgentScope(tenantId: number, userId: number): Promise<AccessAgentScope> {
  return loadAccessDataScope(tenantId, userId, { includeInactive: false });
}

export async function loadAccessDataScope(
  tenantId: number,
  userId: number,
  opts?: LoadAccessScopeOpts
): Promise<AccessAgentScope> {
  const includeInactive = opts?.includeInactive === true;
  const activeClause = includeInactive ? {} : { is_active: true };

  const [
    u,
    supervisees,
    staffLinks,
    territoryLinks,
    warehouseLinks,
    cashLinks,
    branchLinks,
    paymentMethodLinks,
    activeSlotLink
  ] = await Promise.all([
      prisma.user.findFirst({
        where: { id: userId, tenant_id: tenantId },
        select: {
          territory: true,
          trade_direction_links: { select: { trade_direction_id: true } }
        }
      }),
      prisma.user.findMany({
        where: { tenant_id: tenantId, supervisor_user_id: userId },
        select: { id: true }
      }),
      prisma.userStaffLink.findMany({
        where: { tenant_id: tenantId, user_id: userId },
        select: { staff_user_id: true }
      }),
      prisma.territoryUserLink.findMany({
        where: { user_id: userId, territory: { tenant_id: tenantId, deleted_at: null } },
        select: { territory_id: true }
      }),
      prisma.warehouseUserLink.findMany({
        where: { user_id: userId },
        select: { warehouse_id: true }
      }),
      prisma.cashDeskUserLink.findMany({
        where: { user_id: userId },
        select: { cash_desk_id: true }
      }),
      prisma.userBranchLink.findMany({
        where: { user_id: userId, tenant_id: tenantId },
        select: { branch_code: true }
      }),
      prisma.userPaymentMethodLink.findMany({
        where: { user_id: userId, tenant_id: tenantId },
        select: { payment_method: true }
      }),
      prisma.slotUserLink.findFirst({
        where: { user_id: userId, ended_at: null },
        select: {
          slot: {
            select: {
              slot_type: true,
              supervisee_agent_slot_ids: true,
              branch_code: true,
              branch_codes: true,
              territory: true,
              territories: true,
              warehouse_id: true,
              warehouse_ids: true,
              cash_desk_id: true,
              cash_desk_ids: true
            }
          }
        }
      })
    ]);

  const slot = activeSlotLink?.slot ?? null;
  const branchCodes = mergeBranchCodesForScope(
    branchLinks.map((b) => b.branch_code),
    slot
  );
  const territoryTerms = mergeTerritoryTermsForScope(u?.territory, slot);

  const territory_ids = uniquePositiveIds(territoryLinks.map((l) => l.territory_id));
  const teamSlotIds =
    slot?.slot_type === "supervisor"
      ? uniquePositiveIds(slot.supervisee_agent_slot_ids ?? [])
      : [];
  const warehouse_ids = mergeWarehouseIdsForScope(
    warehouseLinks.map((l) => l.warehouse_id),
    slot
  );
  const [territoryStaffIds, branchStaffIds, warehouseStaffIds, termStaffIds, teamUserIds, linkedTerritories] =
    await Promise.all([
      listStaffIdsLinkedToTerritories(tenantId, territory_ids, { includeInactive }),
      listStaffIdsLinkedToBranches(tenantId, branchCodes, { includeInactive }),
      listStaffIdsLinkedToWarehouses(tenantId, warehouse_ids, { includeInactive }),
      listStaffIdsByTerritoryTerms(tenantId, territoryTerms, { includeInactive }),
      teamSlotIds.length === 0
        ? Promise.resolve([] as number[])
        : prisma.slotUserLink
            .findMany({
              where: { slot_id: { in: teamSlotIds }, ended_at: null },
              select: { user_id: true }
            })
            .then((rows) => uniquePositiveIds(rows.map((r) => r.user_id))),
      territory_ids.length === 0
        ? Promise.resolve([] as { name: string | null; code: string | null }[])
        : prisma.territory.findMany({
            where: { tenant_id: tenantId, id: { in: territory_ids }, deleted_at: null },
            select: { name: true, code: true }
          })
    ]);

  const territory_terms = [
    ...new Set([
      ...territoryTerms,
      ...linkedTerritories.flatMap((t) => [t.name?.trim(), t.code?.trim()]).filter((s): s is string => Boolean(s))
    ])
  ];
  const payment_methods = [
    ...new Set(paymentMethodLinks.map((l) => l.payment_method.trim()).filter(Boolean))
  ];

  // Dostup + ish o‘rni: hudud, filial∪ombor va hodimlar — alohida filtrlar, hammasi kesishadi.
  // SVR slotda jamoa bo‘sh ([]) — faqat geo; eski supervisor_user_id qoldiqlari «hamma» qilib yubormasin.
  const isSupervisorSlot = slot?.slot_type === "supervisor";
  const explicitIds = uniquePositiveIds(
    isSupervisorSlot && teamSlotIds.length === 0
      ? []
      : [...supervisees.map((s) => s.id), ...staffLinks.map((l) => l.staff_user_id), ...teamUserIds]
  );
  const territoryStaff = mergeGeoStaffIds(territoryStaffIds, termStaffIds);
  const branchWhDim = composeBranchWarehouseStaffDimension({
    branchCodes,
    branchStaffIds,
    warehouseIds: warehouse_ids,
    warehouseStaffIds
  });
  let territoryRestricts = territory_ids.length > 0 || territoryTerms.length > 0;
  // Hudud katalogining deyarli hammasi yoki geo orqali deyarli barcha hodimlar —
  // shaxsiy filtr emas (profil «ANDIJON…» + 100% hudud bog‘lanishi jamoani siqmasin).
  if (territoryRestricts) {
    const [activeStaff, totalTerritories] = await Promise.all([
      prisma.user.count({ where: { tenant_id: tenantId, is_active: true } }),
      territory_ids.length > 0
        ? prisma.territory.count({ where: { tenant_id: tenantId, deleted_at: null } })
        : Promise.resolve(0)
    ]);
    if (
      shouldRelaxTerritoryStaffFilter({
        linkedTerritoryCount: territory_ids.length,
        totalTerritoryCount: totalTerritories,
        territoryStaffCount: territoryStaff.length,
        activeStaffCount: activeStaff,
        hasBranchBinding: branchWhDim.bound && branchWhDim.staffIds.length > 0
      })
    ) {
      territoryRestricts = false;
    }
  }
  const intersected = resolveStaffVisibilityByDimensions([
    {
      bound: territoryRestricts,
      staffIds: territoryStaff
    },
    branchWhDim,
    { bound: explicitIds.length > 0, staffIds: explicitIds }
  ]);
  const bound_staff_ids =
    includeInactive || intersected.length === 0
      ? intersected
      : (
          await prisma.user.findMany({
            where: { tenant_id: tenantId, id: { in: intersected }, is_active: true },
            select: { id: true }
          })
        ).map((r) => r.id);

  const bound_agent_ids =
    bound_staff_ids.length === 0
      ? []
      : (
          await prisma.user.findMany({
            where: {
              tenant_id: tenantId,
              id: { in: bound_staff_ids },
              role: "agent",
              ...activeClause
            },
            select: { id: true }
          })
        ).map((a) => a.id);

  return {
    bound_agent_ids,
    bound_staff_ids,
    territory_ids,
    warehouse_ids,
    cash_desk_ids: mergeCashDeskIdsForScope(
      cashLinks.map((l) => l.cash_desk_id),
      slot
    ),
    trade_direction_ids: u?.trade_direction_links.map((x) => x.trade_direction_id) ?? [],
    branch_codes: branchCodes,
    territory_terms,
    staff_dimension_bound: explicitIds.length > 0,
    payment_methods
  };
}

/**
 * Admin — to‘liq katalog. Qolgan rollar — Dostup biriktirishlari.
 * Agent — faqat o‘zi.
 */
export async function enrichScopedReportActor(
  tenantId: number,
  actor: { userId: number | null; role: string }
): Promise<ScopedReportActor> {
  if (!actor.userId) {
    return { ...actor, ...EMPTY_ACCESS_SCOPE };
  }
  if (actorHasUnrestrictedDataScope(actor.role)) {
    return { ...actor, ...EMPTY_ACCESS_SCOPE };
  }
  const scope = await loadAccessDataScope(tenantId, actor.userId, { includeInactive: false });
  if (actor.role === "agent") {
    return {
      ...actor,
      ...scope,
      bound_agent_ids: [actor.userId],
      bound_staff_ids: [actor.userId]
    };
  }
  return { ...actor, ...scope };
}

export async function buildScopedAgentWhereForActor(
  tenantId: number,
  actor?: { userId: number | null; role: string }
): Promise<Prisma.UserWhereInput> {
  if (!actor) return buildScopedAgentWhere(tenantId);
  const enriched = await enrichScopedReportActor(tenantId, actor);
  return buildScopedAgentWhere(tenantId, enriched);
}

export async function buildScopedStaffDirectoryWhereForActor(
  tenantId: number,
  actor?: { userId: number | null; role: string }
): Promise<Prisma.UserWhereInput | null> {
  if (!actor?.userId) return null;
  if (actorHasUnrestrictedDataScope(actor.role)) return null;
  if (actor.role === "agent") return { id: actor.userId };
  const scope = await loadAccessDataScope(tenantId, actor.userId, { includeInactive: true });
  return buildScopedStaffDirectoryWhere({ ...actor, ...scope });
}

export async function buildScopedAgentDirectoryWhereForActor(
  tenantId: number,
  actor?: { userId: number | null; role: string }
): Promise<Prisma.UserWhereInput | null> {
  return buildScopedStaffDirectoryWhereForActor(tenantId, actor);
}

export async function assertClientAllowedForActor(
  tenantId: number,
  clientId: number,
  actor: { userId: number | null; role: string }
): Promise<void> {
  const enriched = await enrichScopedReportActor(tenantId, actor);
  const scopeWhere = await buildClientAccessScopeWhereForActor(tenantId, enriched);
  if (scopeWhere === null) return;
  const found = await prisma.client.findFirst({
    where: { id: clientId, tenant_id: tenantId, AND: [scopeWhere] },
    select: { id: true }
  });
  if (!found) {
    throw new Error("CLIENT_OUT_OF_SCOPE");
  }
}

export async function assertOrderAgentAllowedForActor(
  tenantId: number,
  agentId: number | null | undefined,
  actor: { userId: number | null; role: string }
): Promise<void> {
  const enriched = await enrichScopedReportActor(tenantId, actor);
  if (!isOrderAgentAllowedForActor(agentId, enriched)) {
    throw new Error("AGENT_OUT_OF_SCOPE");
  }
}
