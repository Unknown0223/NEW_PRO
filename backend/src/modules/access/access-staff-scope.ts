import { Prisma } from "@prisma/client";
import {
  buildClientAccessScopeWhere,
  type ClientAccessScopeInput
} from "./access-client-scope.pure";

/** Foydalanuvchi uchun Dostup ko‘rinish cheklovi (hodim / hudud / ombor / kassa). */
export type AccessAgentScope = {
  bound_agent_ids: number[];
  bound_staff_ids: number[];
  territory_ids: number[];
  warehouse_ids: number[];
  cash_desk_ids: number[];
  trade_direction_ids: number[];
  branch_codes: string[];
  territory_terms: string[];
  staff_dimension_bound: boolean;
  payment_methods: string[];
};

export type ScopedReportActor = {
  userId: number | null;
  role: string;
  bound_agent_ids?: number[];
  bound_staff_ids?: number[];
  territory_ids?: number[];
  warehouse_ids?: number[];
  cash_desk_ids?: number[];
  trade_direction_ids?: number[];
  branch_codes?: string[];
  territory_terms?: string[];
  staff_dimension_bound?: boolean;
  payment_methods?: string[];
};

export const EMPTY_ACCESS_SCOPE: AccessAgentScope = {
  bound_agent_ids: [],
  bound_staff_ids: [],
  territory_ids: [],
  warehouse_ids: [],
  cash_desk_ids: [],
  trade_direction_ids: [],
  branch_codes: [],
  territory_terms: [],
  staff_dimension_bound: false,
  payment_methods: []
};

export function uniquePositiveIds(ids: number[]): number[] {
  return [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))];
}

function uniqueNonEmptyStrings(values: string[]): string[] {
  return [...new Set(values.map((s) => s.trim()).filter((s) => s.length > 0))];
}

/** Bog‘langan to‘lov o‘lchamlari (kassa / ombor / usul) — faqat biriktirilganlar, AND. */
function buildActorPaymentDimensionGrant(actor: ScopedReportActor): Prisma.PaymentWhereInput | null {
  const and: Prisma.PaymentWhereInput[] = [];
  const desks = uniquePositiveIds(actor.cash_desk_ids ?? []);
  if (desks.length > 0) and.push({ cash_desk_id: { in: desks } });
  const methods = uniqueNonEmptyStrings(actor.payment_methods ?? []);
  if (methods.length > 0) and.push({ payment_type: { in: methods } });
  const warehouses = uniquePositiveIds(actor.warehouse_ids ?? []);
  if (warehouses.length > 0) and.push({ order: { warehouse_id: { in: warehouses } } });
  if (and.length === 0) return null;
  if (and.length === 1) return and[0]!;
  return { AND: and };
}

/** Faqat admin — Dostup scope cheklovisiz. */
export function actorHasUnrestrictedDataScope(role: string): boolean {
  return role === "admin";
}

/**
 * Dostup: hodimlar ∩ hudud.
 * — hech narsa belgilanmagan → []
 * — faqat hodimlar → shu hodimlar
 * — faqat hudud → shu hududdagi hodimlar
 * — ikkalasi → kesishma (begona hudud hodimlari ko‘rinmasin)
 */
export function resolveVisibleStaffIds(
  superviseeIds: number[],
  territoryIds: number[],
  territoryStaffIds: number[]
): number[] {
  return resolveStaffVisibilityByExplicitAndGeo({
    explicitStaffIds: superviseeIds,
    geoStaffIds: territoryStaffIds,
    hasGeoBinding: uniquePositiveIds(territoryIds).length > 0
  });
}

/**
 * Umumiy qoida (Dostup + ish o‘rni filial/hudud):
 * — faqat geo → geo dagi barcha hodimlar (va ularning savdolari)
 * — faqat belgilangan hodimlar → shu hodimlar
 * — geo + hodim → faqat geo ichidagi belgilangan hodimlar
 * — geo belgilangan lekin geo topilmasa → explicit saqlanadi (jamoa nollanmasin)
 */
export function resolveStaffVisibilityByExplicitAndGeo(input: {
  explicitStaffIds: number[];
  geoStaffIds: number[];
  hasGeoBinding: boolean;
}): number[] {
  const explicit = uniquePositiveIds(input.explicitStaffIds);
  const geo = uniquePositiveIds(input.geoStaffIds);
  const hasE = explicit.length > 0;
  const hasG = input.hasGeoBinding;
  if (!hasE && !hasG) return [];
  if (hasE && !hasG) return explicit;
  if (!hasE && hasG) return geo;
  // Geo resolve bo‘sh — kesishma o‘rniga jamoani saqlaymiz (string mismatch / sync kechikishi)
  if (geo.length === 0) return explicit;
  const allowed = new Set(geo);
  return explicit.filter((id) => allowed.has(id));
}

export type StaffVisibilityDimension = {
  /** Foydalanuvchiga shu o‘lcham bo‘yicha biror narsa biriktirilganmi (hudud / filial / hodimlar). */
  bound: boolean;
  staffIds: number[];
};

/**
 * Dostup: har bir biriktirilgan o‘lcham — filtr, hammasi kesishadi.
 * — hech narsa biriktirilmagan → []
 * — faqat hudud (yoki faqat filial) → shu joydagi barcha hodimlar
 * — filial + 1 hodim → faqat shu hodim (agar u filialda bo‘lsa)
 * Biriktirilgan, lekin birorta hodim topilmagan geo o‘lcham (nom mos kelmasligi) natijani nollamaydi.
 */
export function resolveStaffVisibilityByDimensions(dims: StaffVisibilityDimension[]): number[] {
  const effective = dims.filter((d) => d.bound && uniquePositiveIds(d.staffIds).length > 0);
  if (effective.length === 0) return [];
  let result = uniquePositiveIds(effective[0]!.staffIds);
  for (const d of effective.slice(1)) {
    const allowed = new Set(d.staffIds);
    result = result.filter((id) => allowed.has(id));
  }
  return result;
}

/**
 * Hudud filtri «shaxsiy» emas — katalogning deyarli hammasi biriktirilgan
 * yoki geo orqali deyarli barcha faol hodimlar chiqadi.
 * (Masalan: 221/221 hudud + profil «ANDIJON…» — filial/hodim kesishmasini Andijonga siqmasin.)
 */
export function shouldRelaxTerritoryStaffFilter(input: {
  linkedTerritoryCount: number;
  totalTerritoryCount: number;
  territoryStaffCount: number;
  activeStaffCount: number;
  hasBranchBinding: boolean;
}): boolean {
  const linked = Math.max(0, input.linkedTerritoryCount);
  const totalTerr = Math.max(0, input.totalTerritoryCount);
  if (totalTerr > 0 && linked >= Math.ceil(totalTerr * 0.85)) {
    return true;
  }
  const terrStaff = Math.max(0, input.territoryStaffCount);
  const active = Math.max(0, input.activeStaffCount);
  if (
    input.hasBranchBinding &&
    terrStaff > 0 &&
    active > 0 &&
    terrStaff >= Math.ceil(active * 0.85)
  ) {
    return true;
  }
  return false;
}

/**
 * `null` — cheklov yo‘q (admin).
 * `[]` — hech narsa ko‘rinmasin.
 */
export function resolveAllowedAgentIdsForActor(actor: ScopedReportActor): number[] | null {
  if (!actor.userId || actorHasUnrestrictedDataScope(actor.role)) return null;
  if (actor.role === "agent") return [actor.userId];
  return uniquePositiveIds(actor.bound_agent_ids ?? []);
}

export function intersectRequestedAgentIds(
  requested: number[] | undefined,
  actor: ScopedReportActor
): { agentIds: number[]; restricted: boolean } {
  const allowed = resolveAllowedAgentIdsForActor(actor);
  const req = uniquePositiveIds(requested ?? []);
  if (allowed === null) {
    return { agentIds: req, restricted: false };
  }
  if (req.length > 0) {
    return { agentIds: req.filter((id) => allowed.includes(id)), restricted: true };
  }
  return { agentIds: allowed, restricted: true };
}

export function scopedReportActorToClientAccessScope(actor: ScopedReportActor): ClientAccessScopeInput {
  return {
    userId: actor.userId,
    role: actor.role,
    staff_dimension_bound: actor.staff_dimension_bound,
    bound_agent_ids: actor.bound_agent_ids,
    warehouse_ids: actor.warehouse_ids,
    branch_warehouse_ids: [],
    territory_region_keys: actor.territory_terms ?? [],
    trade_direction_ids: actor.trade_direction_ids,
    cash_desk_ids: actor.cash_desk_ids
  };
}

/** Mijoz ko‘rinishi — Dostup o‘lchamlari AND (pure `buildClientAccessScopeWhere`). */
export function buildClientAgentScopeWhere(actor: ScopedReportActor): Prisma.ClientWhereInput | null {
  return buildClientAccessScopeWhere(scopedReportActorToClientAccessScope(actor));
}

/**
 * Buyurtmalar.
 * Hodim biriktirilgan bo‘lsa — faqat shu agentlar (ombor OR kengaytirmasin).
 * Faqat ombor — ombor filtri (skladchik / warehouse_manager).
 */
export function buildOrderAgentScopeWhere(actor: ScopedReportActor): Prisma.OrderWhereInput | null {
  if (!actor.userId || actorHasUnrestrictedDataScope(actor.role)) return null;
  if (actor.role === "agent") {
    return { agent_id: actor.userId };
  }
  const agents = uniquePositiveIds(actor.bound_agent_ids ?? []);
  if (agents.length > 0) return { agent_id: { in: agents } };
  const warehouses = uniquePositiveIds(actor.warehouse_ids ?? []);
  if (warehouses.length > 0) return { warehouse_id: { in: warehouses } };
  return { agent_id: { in: [] } };
}

export function isOrderAgentAllowedForActor(
  agentId: number | null | undefined,
  actor: ScopedReportActor,
  warehouseId?: number | null
): boolean {
  if (!actor.userId || actorHasUnrestrictedDataScope(actor.role)) return true;
  // Agent va ekspeditor o‘z maydon yozuvlari (vizit/GPS) uchun o‘zini ruxsat etadi.
  if (actor.role === "agent" || actor.role === "expeditor") {
    return agentId != null && agentId === actor.userId;
  }
  const bound = uniquePositiveIds(actor.bound_agent_ids ?? []);
  if (bound.length > 0) {
    return agentId != null && agentId >= 1 && bound.includes(agentId);
  }
  const warehouses = uniquePositiveIds(actor.warehouse_ids ?? []);
  if (warehouses.length > 0) {
    return warehouseId != null && warehouses.includes(warehouseId);
  }
  return false;
}

export function buildScopedAgentWhere(
  tenantId: number,
  actor?: ScopedReportActor
): Prisma.UserWhereInput {
  if (actor?.role === "agent" && actor.userId) {
    return { tenant_id: tenantId, id: actor.userId, is_active: true };
  }
  if (actor?.userId && !actorHasUnrestrictedDataScope(actor.role)) {
    const bound = uniquePositiveIds(actor.bound_agent_ids ?? []);
    return { tenant_id: tenantId, role: "agent", id: { in: bound }, is_active: true };
  }
  return { tenant_id: tenantId, role: "agent", is_active: true };
}

/**
 * Staff katalogi: belgilangan hodimlar (har qanday rol).
 * `null` — to‘liq katalog (admin).
 */
export function buildScopedStaffDirectoryWhere(
  actor?: ScopedReportActor
): Prisma.UserWhereInput | null {
  if (!actor?.userId) return null;
  if (actorHasUnrestrictedDataScope(actor.role)) return null;
  if (actor.role === "agent") {
    return { id: actor.userId };
  }
  const bound = uniquePositiveIds(actor.bound_staff_ids ?? actor.bound_agent_ids ?? []);
  return { id: { in: bound } };
}

/** Agent katalogi — staff directory bilan bir xil (listStaff role filtri qo‘shadi). */
export function buildScopedAgentDirectoryWhere(
  _tenantId: number,
  actor?: ScopedReportActor
): Prisma.UserWhereInput | null {
  return buildScopedStaffDirectoryWhere(actor);
}

export function buildScopedAgentExistsSql(
  tenantId: number,
  agentIdExpr: Prisma.Sql,
  actor?: ScopedReportActor
): Prisma.Sql {
  if (actor?.role === "agent" && actor.userId) {
    return Prisma.sql`${agentIdExpr} = ${actor.userId}`;
  }
  if (!actor?.userId || actorHasUnrestrictedDataScope(actor.role)) {
    return Prisma.sql`TRUE`;
  }
  const bound = uniquePositiveIds(actor.bound_agent_ids ?? []);
  if (bound.length > 0) {
    return Prisma.sql`${agentIdExpr} IN (${Prisma.join(bound)})`;
  }
  return Prisma.sql`FALSE`;
}

/**
 * To‘lovlar.
 * Hodim biriktirilgan → faqat shu agentlar mijozlari (kassa/ombor OR begonalarni ochmasin).
 * Faqat kassa/ombor/usul → har biri uchun AND (bog‘lanmagan o‘lcham qatnashmaydi).
 * Hech narsa → bo‘sh. `null` — cheklov yo‘q.
 */
export function buildActorPaymentGrantOr(actor: ScopedReportActor): Prisma.PaymentWhereInput | null {
  if (!actor.userId || actorHasUnrestrictedDataScope(actor.role)) return null;
  if (actor.role === "agent") {
    return {
      OR: [
        { client: { agent_id: actor.userId } },
        { client: { agent_assignments: { some: { agent_id: actor.userId } } } }
      ]
    };
  }
  const agents = uniquePositiveIds(actor.bound_agent_ids ?? []);
  if (agents.length > 0) {
    return {
      client: {
        OR: [
          { agent_id: { in: agents } },
          { agent_assignments: { some: { agent_id: { in: agents } } } }
        ]
      }
    };
  }
  const dim = buildActorPaymentDimensionGrant(actor);
  return dim ?? { id: { in: [] } };
}

/** Dashboard raw SQL: bo‘sh IN () o‘rniga hech narsa mos kelmasin. */
export function agentIdsForRestrictedSql(agentIds: number[]): number[] {
  const ids = uniquePositiveIds(agentIds);
  return ids.length > 0 ? ids : [0];
}
