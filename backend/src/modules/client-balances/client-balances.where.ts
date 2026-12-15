import { Prisma } from "@prisma/client";
import {
  paymentTypesFromMethodEntries,
  resolveCurrencyEntries,
  resolvePaymentMethodEntries,
  resolvePaymentMethodRefToLabel,
  type PaymentMethodEntryDto
} from "../tenant-settings/finance-refs";

import type { ClientBalanceListQuery } from "./client-balances.types";
import { clientIdsWithConsignmentDue } from "./client-balances.consignment-due";
import { isExternalClientCode } from "../../../shared/client-display-id";
import {
  clientWhereForRegionFilter,
  clientWhereForZoneFilter,
  loadClientTerritoryFilterBundle
} from "../clients/clients.territory-filter";
import { prisma } from "../../config/database";
import { loadBranchLabelSources } from "../tenant-settings/tenant-settings.refs";
import { expandBranchFilterKeys } from "../tenant-settings/branch-display.pure";
import {
  clientBalancesBranchScope,
  warehouseIdsForBranchFilterKeys
} from "../tenant-settings/branch-warehouse-filter.pure";
import { listClientIdsByWorkplaceAgents } from "./client-balances.workplace-agent";

/** Balanslar ro‘yxati: `search` — tashqi kod, aniq id yoki matn. */
export function buildClientBalanceSearchOrClause(searchRaw: string): Prisma.ClientWhereInput[] {
  const search = searchRaw.trim();
  if (!search) return [];

  const ins = "insensitive" as const;

  if (isExternalClientCode(search)) {
    return [{ client_code: { equals: search, mode: ins } }];
  }

  const idDigits = search.replace(/\s+/g, "");
  if (/^\d+$/.test(idDigits)) {
    const idNum = Number.parseInt(idDigits, 10);
    if (Number.isFinite(idNum) && idNum > 0) {
      const parts: Prisma.ClientWhereInput[] = [{ client_code: { equals: search, mode: ins } }];
      if (idDigits === String(idNum)) {
        parts.unshift({ id: idNum });
      }
      return parts;
    }
  }

  return [
    { name: { contains: search, mode: ins } },
    { legal_name: { contains: search, mode: ins } },
    { phone: { contains: search, mode: ins } },
    { client_code: { contains: search, mode: ins } },
    { inn: { contains: search, mode: ins } },
    { agent: { is: { name: { contains: search, mode: ins } } } },
    { agent: { is: { code: { contains: search, mode: ins } } } },
    { agent: { is: { supervisor: { is: { name: { contains: search, mode: ins } } } } } }
  ];
}

export async function buildClientWhere(
  tenantId: number,
  q: ClientBalanceListQuery,
  opts?: { skipBalanceFilter?: boolean; skipTerritoryFilters?: boolean }
): Promise<Prisma.ClientWhereInput> {
  const andParts: Prisma.ClientWhereInput[] = [
    { tenant_id: tenantId },
    { merged_into_client_id: null }
  ];

  const sts =
    q.statuses?.filter((x) => x === "active" || x === "inactive") ??
    (q.status?.trim() === "active" || q.status?.trim() === "inactive" ? [q.status.trim()] : []);
  if (sts.length === 1) {
    const st = sts[0]!;
    if (st === "active") andParts.push({ is_active: true });
    else if (st === "inactive") {
      andParts.push({ is_active: false });
      andParts.push({
        OR: [
          { client_balances: { some: { balance: { lt: 0 } } } },
          { client_balances: { some: { balance: { gt: 0 } } } }
        ]
      });
    }
  } else if (sts.length >= 2) {
    const hasActive = sts.includes("active");
    const hasInactive = sts.includes("inactive");
    if (hasActive && !hasInactive) andParts.push({ is_active: true });
    else if (hasInactive && !hasActive) {
      andParts.push({ is_active: false });
      andParts.push({
        OR: [
          { client_balances: { some: { balance: { lt: 0 } } } },
          { client_balances: { some: { balance: { gt: 0 } } } }
        ]
      });
    }
  }

  const selectedAgents = q.agent_ids?.length
    ? q.agent_ids
    : q.agent_id != null && q.agent_id > 0
      ? [q.agent_id]
      : [];
  if (selectedAgents.length > 0) {
    const workplaceClientIds = await listClientIdsByWorkplaceAgents(tenantId, selectedAgents);
    andParts.push({ id: { in: workplaceClientIds.length > 0 ? workplaceClientIds : [-1] } });
  }

  if (q.expeditor_user_ids?.length) {
    andParts.push({
      OR: q.expeditor_user_ids.flatMap((ex) => [
        { orders: { some: { expeditor_user_id: ex } } },
        { payments: { some: { expeditor_user_id: ex } } }
      ])
    });
  } else if (q.expeditor_user_id != null && q.expeditor_user_id > 0) {
    const ex = q.expeditor_user_id;
    andParts.push({
      OR: [
        { orders: { some: { expeditor_user_id: ex } } },
        { payments: { some: { expeditor_user_id: ex } } }
      ]
    });
  }

  if (q.supervisor_user_ids?.length) {
    andParts.push({ agent: { supervisor_user_id: { in: q.supervisor_user_ids } } });
  } else if (q.supervisor_user_id != null && q.supervisor_user_id > 0) {
    andParts.push({ agent: { supervisor_user_id: q.supervisor_user_id } });
  }

  const tds = q.trade_directions?.filter((x) => x.trim() !== "") ?? [];
  if (tds.length > 0) {
    andParts.push({
      OR: tds.map((td) => ({
        agent: {
          OR: [
            { trade_direction: { contains: td, mode: "insensitive" } },
            { trade_direction_row: { name: { contains: td, mode: "insensitive" } } }
          ]
        }
      }))
    });
  } else {
    const td = q.trade_direction?.trim();
    if (td) {
      andParts.push({
        agent: {
          OR: [
            { trade_direction: { contains: td, mode: "insensitive" } },
            { trade_direction_row: { name: { contains: td, mode: "insensitive" } } }
          ]
        }
      });
    }
  }

  const cats = q.categories?.filter((x) => x.trim() !== "") ?? [];
  if (cats.length > 0) {
    andParts.push({
      OR: cats.map((cat) => ({ category: { contains: cat, mode: "insensitive" } }))
    });
  } else {
    const cat = q.category?.trim();
    if (cat) {
      andParts.push({ category: { contains: cat, mode: "insensitive" } });
    }
  }

  const ac = q.agent_consignment?.trim();
  if (ac === "consignment") andParts.push({ agent: { consignment: true } });
  else if (ac === "regular") andParts.push({ agent: { consignment: false } });

  const brs = q.agent_branches?.filter((b) => b.trim() !== "") ?? [];
  const singleBranch = q.agent_branch?.trim();
  const selectedBranches = brs.length > 0 ? brs : singleBranch ? [singleBranch] : [];
  if (selectedBranches.length > 0) {
    const branchSources = await loadBranchLabelSources(tenantId);
    const keys = expandBranchFilterKeys(selectedBranches, branchSources);
    const warehouses = await prisma.warehouse.findMany({
      where: { tenant_id: tenantId },
      select: { id: true, name: true, code: true }
    });
    const warehouseIds = warehouseIdsForBranchFilterKeys(keys, warehouses, branchSources);
    const scope = clientBalancesBranchScope(warehouseIds, keys);
    if (scope.kind === "warehouse") {
      andParts.push({ warehouse_id: { in: scope.warehouseIds } });
    } else {
      andParts.push({ agent: { branch: { in: scope.branchKeys } } });
    }
  }

  if (q.consignment_due_from?.trim() || q.consignment_due_to?.trim()) {
    const ids = await clientIdsWithConsignmentDue(
      tenantId,
      q.consignment_due_from,
      q.consignment_due_to
    );
    andParts.push({ id: { in: ids.length > 0 ? ids : [-1] } });
  }

  if (!opts?.skipTerritoryFilters) {
    const regions = q.territory_regions?.filter((x) => x.trim() !== "") ?? [];
    if (q.territory_region?.trim()) regions.push(q.territory_region.trim());
    const zones = q.territory_zones?.filter((x) => x.trim() !== "") ?? [];
    if (q.territory_zone?.trim()) zones.push(q.territory_zone.trim());
    const needHints = regions.length > 0 || zones.length > 0;
    const bundle = needHints ? await loadClientTerritoryFilterBundle(tenantId) : null;

    if (regions.length > 0 && bundle) {
      const clause = clientWhereForRegionFilter(bundle, regions);
      if (clause) andParts.push(clause);
    }

    const cities = q.territory_cities?.filter((x) => x.trim() !== "") ?? [];
    if (cities.length > 0) {
      andParts.push({
        OR: cities.map((c) => ({ city: { contains: c, mode: "insensitive" } }))
      });
    } else if (q.territory_city?.trim()) {
      andParts.push({ city: { contains: q.territory_city.trim(), mode: "insensitive" } });
    }

    if (q.territory_district?.trim()) {
      andParts.push({ district: { contains: q.territory_district.trim(), mode: "insensitive" } });
    }

    if (zones.length > 0 && bundle) {
      const clause = clientWhereForZoneFilter(bundle, zones);
      if (clause) andParts.push(clause);
    }
  }

  const pts = q.agent_payment_types?.filter((x) => x.trim() !== "") ?? [];
  if (pts.length > 0) {
    andParts.push({
      OR: pts.map((pt) => ({
        payments: { some: { entry_kind: "payment", payment_type: pt } }
      }))
    });
  } else {
    const pt = q.agent_payment_type?.trim();
    if (pt) {
      andParts.push({
        payments: { some: { entry_kind: "payment", payment_type: pt } }
      });
    }
  }

  if (!opts?.skipBalanceFilter) {
    const bfs =
      q.balance_filters?.filter((x) => x === "debt" || x === "credit") ??
      (q.balance_filter?.trim() === "debt" || q.balance_filter?.trim() === "credit"
        ? [q.balance_filter.trim()]
        : []);
    if (bfs.length === 1) {
      const bf = bfs[0]!;
      if (bf === "debt") {
        andParts.push({ client_balances: { some: { balance: { lt: 0 } } } });
      } else if (bf === "credit") {
        andParts.push({ client_balances: { some: { balance: { gt: 0 } } } });
      }
    } else if (bfs.length >= 2) {
      const hasDebt = bfs.includes("debt");
      const hasCredit = bfs.includes("credit");
      if (hasDebt && !hasCredit) {
        andParts.push({ client_balances: { some: { balance: { lt: 0 } } } });
      } else if (hasCredit && !hasDebt) {
        andParts.push({ client_balances: { some: { balance: { gt: 0 } } } });
      }
    }
  }

  const s = q.search?.trim();
  if (s) {
    const orParts = buildClientBalanceSearchOrClause(s);
    if (orParts.length > 0) andParts.push({ OR: orParts });
  }

  return { AND: andParts };
}
