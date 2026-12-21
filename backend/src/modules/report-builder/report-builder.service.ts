/**
 * Domain: Report builder (dinamik dataset, preview, export, saved configs).
 * Boundary: route → Zod; servis → `report-builder.dataset` / `query` / `saved`.
 * Bog‘liq: `reports.route.ts`, `contracts/report-builder.schemas.ts`, `docs/domain-boundary.md`.
 */
import * as XLSX from "xlsx";
import { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import type { ReportActor } from "../reports/client-sales-4-report.service";
import { ORDER_STATUSES, ORDER_TYPE_LABELS, ORDER_TYPES } from "../orders/order-status";
import { listDistinctPriceTypesForTenant } from "../reference/reference.service";
import { referencesWithResolvedTerritoryNodes } from "../tenant-settings/tenant-settings.service";
import { activeBranchNamesFromReferences } from "../tenant-settings/tenant-settings.refs";
import {
  priceTypeEntriesFromUnknown,
  resolveCurrencyEntries,
  resolvePaymentMethodEntries,
  resolvePriceTypeKeyToLabel,
  type PaymentMethodEntryDto,
  type PriceTypeEntryDto
} from "../tenant-settings/finance-refs";
import { clientRefEntriesFromUnknown } from "../tenant-settings/tenant-settings.refs";
import {
  resolvePivotPaymentMethodLabel,
  type PivotClientRefEntry
} from "../reports/pivot-display-labels.pure";
import { asRecord } from "../tenant-settings/tenant-settings.shared";
import { enrichScopedReportActor, buildClientAgentScopeWhere } from "../access/access-agent-scope";
import {
  filterTerritoryRowsByTerms,
  pruneTerritoryNodesByTerms,
  resolveFilterOptionsScope,
  staffWhereForFilterOptions,
  warehouseWhereForFilterOptions
} from "../access/access-filter-options-scope";
import { getReportBuilderMetadata } from "./report-builder.metadata";
import { runReportBuilderDataset } from "./report-builder.dataset";
import { buildMatrixView, runReportBuilderPreview } from "./report-builder.query";
import {
  mergeTerritoryFilterOptions,
  parseTerritoryNodes,
  type TerritoryRow
} from "../reports/territory-nodes";
import { parseUserTerritoryPartsFromHelpers } from "../work-slots/work-slots.config-territory";
import * as saved from "./report-builder.saved";
import type {
  ReportBuilderConfigPayload,
  ReportBuilderDatasetResponse,
  ReportBuilderFilterOptionsResponse,
  ReportBuilderMatrixView,
  ReportBuilderPreviewResult
} from "./report-builder.types";
import { ReportBuilderHttpError } from "./report-builder.validate";
import type { ReportBuilderDatasetRequest } from "./report-builder.types";
import { applyReportBuilderRowDisplayLabels } from "./report-builder.display-labels.pure";
import { listSalesChannelRefs } from "../sales-directions/sales-directions.channels";
import { listTradeDirections } from "../sales-directions/sales-directions.trade";

export type ReportBuilderPreviewResponse = ReportBuilderPreviewResult & {
  matrix?: ReportBuilderMatrixView;
};

function jsonSafe(v: unknown): unknown {
  if (typeof v === "bigint") return v.toString();
  if (v instanceof Prisma.Decimal) return v.toString();
  if (v instanceof Date) return v.toISOString();
  return v;
}

function serializeRows(rows: Record<string, unknown>[]): Record<string, unknown>[] {
  return rows.map((row) => {
    const o: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(row)) {
      o[k] = jsonSafe(val);
    }
    return o;
  });
}

async function loadTenantFinanceLabelEntries(tenantId: number): Promise<{
  pmEntries: PaymentMethodEntryDto[];
  ptEntries: PriceTypeEntryDto[];
  requestTypes: PivotClientRefEntry[];
  refusalReasons: PivotClientRefEntry[];
  salesChannels: Array<{ name: string; code: string | null }>;
  tradeDirections: Array<{ name: string; code: string | null }>;
}> {
  const tenantRow = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { settings: true }
  });
  const refs = asRecord(asRecord(tenantRow?.settings).references);
  const pmEntries = resolvePaymentMethodEntries(refs, resolveCurrencyEntries(refs));
  const ptEntries = priceTypeEntriesFromUnknown(refs.price_type_entries);
  const requestTypes = clientRefEntriesFromUnknown(refs.request_type_entries);
  const refusalReasons = clientRefEntriesFromUnknown(refs.refusal_reason_entries);
  const [channelRows, directionRows] = await Promise.all([
    listSalesChannelRefs(tenantId, { is_active: true }),
    listTradeDirections(tenantId, { is_active: true })
  ]);
  return {
    pmEntries,
    ptEntries,
    requestTypes,
    refusalReasons,
    salesChannels: channelRows.map((r) => ({ name: r.name, code: r.code })),
    tradeDirections: directionRows.map((r) => ({ name: r.name, code: r.code }))
  };
}

export async function getReportBuilderFilterOptions(
  tenantId: number,
  actor?: ReportActor
): Promise<ReportBuilderFilterOptionsResponse> {
  const scope = await resolveFilterOptionsScope(tenantId, actor);

  const statuses = ORDER_STATUSES.map((id) => ({
    id,
    label:
      ({
        new: "Новый",
        confirmed: "Подтверждён",
        picking: "Комплектация",
        delivering: "Отгружен",
        delivered: "Доставлен",
        returned: "Возврат",
        cancelled: "Отменён"
      }[id] ?? id)
  }));

  const order_types = ORDER_TYPES.map((id) => ({
    id,
    label: ORDER_TYPE_LABELS[id as keyof typeof ORDER_TYPE_LABELS] ?? id
  }));

  const [
    agents,
    warehouses,
    products,
    product_categories,
    product_groups,
    brands,
    expeditors,
    supervisors,
    trade_directions,
    kpi_groups,
    clients,
    catalogPriceTypes,
    paymentRows,
    clientCategoryRows,
    tenantRow,
    territoryRows,
    workSlotTerritoryRows,
    agentTerritoryRows
  ] = await Promise.all([
    prisma.user.findMany({
      where: staffWhereForFilterOptions(tenantId, scope, "agent"),
      select: { id: true, name: true, code: true, supervisor_user_id: true, trade_direction_id: true, branch: true },
      orderBy: { name: "asc" }
    }),
    prisma.warehouse.findMany({
      where: warehouseWhereForFilterOptions(tenantId, scope),
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" }
    }),
    prisma.product.findMany({
      where: { tenant_id: tenantId, is_active: true },
      select: { id: true, name: true, sku: true, category_id: true, product_group_id: true, brand_id: true },
      orderBy: { name: "asc" },
      take: 1500
    }),
    prisma.productCategory.findMany({
      where: { tenant_id: tenantId, is_active: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
      take: 500
    }),
    prisma.productCatalogGroup.findMany({
      where: { tenant_id: tenantId, is_active: true },
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" },
      take: 300
    }),
    prisma.productBrand.findMany({
      where: { tenant_id: tenantId, is_active: true },
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" },
      take: 300
    }),
    prisma.user.findMany({
      where: staffWhereForFilterOptions(tenantId, scope, "expeditor"),
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" }
    }),
    prisma.user.findMany({
      where: staffWhereForFilterOptions(tenantId, scope, "supervisor"),
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" }
    }),
    prisma.tradeDirection.findMany({
      where: { tenant_id: tenantId, is_active: true },
      select: { id: true, name: true, code: true },
      orderBy: [{ sort_order: "asc" }, { name: "asc" }]
    }),
    prisma.kpiGroup.findMany({
      where: { tenant_id: tenantId, is_active: true },
      select: { id: true, name: true, code: true },
      orderBy: [{ sort_order: "asc" }, { name: "asc" }]
    }),
    prisma.client.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
        merged_into_client_id: null,
        ...((): Prisma.ClientWhereInput => {
          const clientScope = buildClientAgentScopeWhere(scope.actor);
          return clientScope ? { AND: [clientScope] } : {};
        })()
      },
      select: { id: true, name: true, client_code: true },
      orderBy: { name: "asc" },
      take: 2500
    }),
    listDistinctPriceTypesForTenant(tenantId, "sale"),
    prisma.$queryRaw<Array<{ ref: string }>>`
      SELECT DISTINCT btrim(o.payment_method_ref) AS ref
      FROM orders o
      WHERE o.tenant_id = ${tenantId}
        AND o.payment_method_ref IS NOT NULL
        AND btrim(o.payment_method_ref) <> ''
      ORDER BY 1
      LIMIT 200
    `,
    prisma.client.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
        merged_into_client_id: null,
        category: { not: null }
      },
      select: { category: true },
      distinct: ["category"],
      orderBy: { category: "asc" },
      take: 400
    }),
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { settings: true }
    }),
    prisma.client.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
        merged_into_client_id: null
      },
      select: { zone: true, region: true, city: true, district: true },
      take: 5000
    }),
    prisma.workSlot.findMany({
      where: { tenant_id: tenantId, is_active: true },
      select: { territory: true, territories: true },
      take: 3000
    }),
    prisma.user.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
        OR: [{ role: "agent" }, { role: "supervisor" }, { role: "expeditor" }],
        NOT: { territory: null }
      },
      select: { territory: true },
      take: 3000
    })
  ]);

  // Filtr yozuvi: id — DB dagi xom qiymat, label — spravochnikdagi nom (kod ko‘rsatilmasin)
  const settingsRefsForLabels = asRecord(asRecord(tenantRow?.settings).references);
  const pmEntriesForLabels = resolvePaymentMethodEntries(
    settingsRefsForLabels,
    resolveCurrencyEntries(settingsRefsForLabels)
  );
  const ptEntriesForLabels = priceTypeEntriesFromUnknown(settingsRefsForLabels.price_type_entries);
  const payment_methods = paymentRows.map((r) => {
    const label = resolvePivotPaymentMethodLabel(r.ref, pmEntriesForLabels);
    return {
      id: r.ref,
      label: label || (/^\d+$/.test(r.ref) ? "—" : r.ref)
    };
  });
  const price_types = catalogPriceTypes.map((id) => ({
    id,
    label: resolvePriceTypeKeyToLabel(id, ptEntriesForLabels) ?? id
  }));
  const branchNames = activeBranchNamesFromReferences(asRecord(asRecord(tenantRow?.settings).references));
  const branches = branchNames.map((id) => ({ id, label: id }));

  const client_categories = clientCategoryRows
    .map((r) => r.category?.trim())
    .filter((x): x is string => Boolean(x))
    .map((id) => ({ id, label: id }));
  const refsRaw = ((tenantRow?.settings as { references?: Record<string, unknown> } | null)?.references ?? {}) as Record<
    string,
    unknown
  >;
  const refsResolved = referencesWithResolvedTerritoryNodes(refsRaw);
  const refs =
    scope.territoryTerms === null
      ? refsResolved
      : {
          ...refsResolved,
          territory_nodes: pruneTerritoryNodesByTerms(
            parseTerritoryNodes(refsResolved.territory_nodes),
            scope.territoryTerms
          )
        };
  const clientTerritoryRows: TerritoryRow[] = filterTerritoryRowsByTerms(
    territoryRows.map((r) => ({
      // Robust fallback for tenants where one of zone/region/city isn't populated.
      t1: (r.zone ?? "").trim() || (r.region ?? "").trim() || null,
      t2: (r.region ?? "").trim() || (r.city ?? "").trim() || null,
      t3: (r.city ?? "").trim() || (r.district ?? "").trim() || null
    })),
    scope.territoryTerms
  );
  const workplaceTerritoryRows: TerritoryRow[] = [];
  for (const slot of workSlotTerritoryRows) {
    const rawList = [
      ...(slot.territories?.length ? slot.territories : []),
      ...(slot.territory ? [slot.territory] : [])
    ];
    for (const raw of rawList) {
      const parts = parseUserTerritoryPartsFromHelpers(raw);
      if (!parts.zone && !parts.oblast && !parts.city) continue;
      workplaceTerritoryRows.push({
        t1: parts.zone,
        t2: parts.oblast,
        t3: parts.city
      });
    }
  }
  for (const u of agentTerritoryRows) {
    const parts = parseUserTerritoryPartsFromHelpers(u.territory);
    if (!parts.zone && !parts.oblast && !parts.city) continue;
    workplaceTerritoryRows.push({
      t1: parts.zone,
      t2: parts.oblast,
      t3: parts.city
    });
  }
  const territoryMerged = mergeTerritoryFilterOptions(refs, [
    ...clientTerritoryRows,
    ...filterTerritoryRowsByTerms(workplaceTerritoryRows, scope.territoryTerms)
  ]);
  const territory_level_1 = territoryMerged.territory_1.map((id) => ({ id, label: id }));
  const territory_level_2 = territoryMerged.territory_2.map((id) => ({ id, label: id }));
  const territory_level_3 = territoryMerged.territory_3.map((id) => ({ id, label: id }));

  return {
    agents,
    statuses,
    order_types,
    warehouses,
    products,
    product_categories,
    product_groups,
    brands,
    expeditors,
    supervisors,
    trade_directions,
    kpi_groups,
    clients: clients.map((c) => ({ id: c.id, name: c.name, code: c.client_code })),
    payment_methods,
    price_types,
    branches,
    client_categories,
    territory_level_1,
    territory_level_2,
    territory_level_3,
    territory_2_by_1: territoryMerged.territory_2_by_1,
    territory_3_by_2: territoryMerged.territory_3_by_2
  };
}

export function reportBuilderMetadata() {
  return getReportBuilderMetadata();
}

export async function reportBuilderDataset(
  tenantId: number,
  filters: ReportBuilderDatasetRequest,
  actor?: ReportActor
): Promise<ReportBuilderDatasetResponse> {
  const scopedActor = actor ? await enrichScopedReportActor(tenantId, actor) : undefined;
  const [raw, finance] = await Promise.all([
    runReportBuilderDataset(tenantId, filters, scopedActor),
    loadTenantFinanceLabelEntries(tenantId)
  ]);
  const labeled = applyReportBuilderRowDisplayLabels(
    raw.rows,
    finance.pmEntries,
    finance.ptEntries,
    {
      requestTypes: finance.requestTypes,
      refusalReasons: finance.refusalReasons,
      salesChannels: finance.salesChannels,
      tradeDirections: finance.tradeDirections
    }
  );
  return {
    ...raw,
    rows: serializeRows(labeled)
  };
}

export async function reportBuilderPreview(
  tenantId: number,
  config: ReportBuilderConfigPayload,
  actor?: ReportActor
): Promise<ReportBuilderPreviewResponse> {
  const scopedActor = actor ? await enrichScopedReportActor(tenantId, actor) : undefined;
  const [raw, finance] = await Promise.all([
    runReportBuilderPreview(tenantId, config, scopedActor, {}),
    loadTenantFinanceLabelEntries(tenantId)
  ]);
  const labeledRows = applyReportBuilderRowDisplayLabels(
    raw.rows,
    finance.pmEntries,
    finance.ptEntries,
    {
      requestTypes: finance.requestTypes,
      refusalReasons: finance.refusalReasons,
      salesChannels: finance.salesChannels,
      tradeDirections: finance.tradeDirections
    }
  );
  const labeled = { ...raw, rows: labeledRows };
  const matrix = buildMatrixView(config, labeled);
  const rows = serializeRows(labeledRows);
  return {
    columns: raw.columns,
    rows,
    truncated: raw.truncated,
    totalRowCount: raw.totalRowCount,
    matrix: matrix.enabled ? matrix : undefined
  };
}

export async function reportBuilderExportXlsx(
  tenantId: number,
  config: ReportBuilderConfigPayload,
  actor?: ReportActor
): Promise<{ buffer: Buffer; truncated: boolean; totalRowCount: number }> {
  const scopedActor = actor ? await enrichScopedReportActor(tenantId, actor) : undefined;
  const [raw, finance] = await Promise.all([
    runReportBuilderPreview(tenantId, config, scopedActor, { exportMode: true }),
    loadTenantFinanceLabelEntries(tenantId)
  ]);
  const labeledRows = applyReportBuilderRowDisplayLabels(
    raw.rows,
    finance.pmEntries,
    finance.ptEntries,
    {
      requestTypes: finance.requestTypes,
      refusalReasons: finance.refusalReasons,
      salesChannels: finance.salesChannels,
      tradeDirections: finance.tradeDirections
    }
  );
  const rows = serializeRows(labeledRows);
  const sheet = XLSX.utils.json_to_sheet(rows.length ? rows : [{}]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, sheet, "report");
  const buffer = Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
  return { buffer, truncated: raw.truncated, totalRowCount: raw.totalRowCount };
}

export const reportBuilderSaved = {
  list: saved.listReportBuilderSaved,
  get: saved.getReportBuilderSaved,
  create: saved.createReportBuilderSaved,
  update: saved.updateReportBuilderSaved,
  delete: saved.deleteReportBuilderSaved,
  restore: saved.restoreReportBuilderSaved,
  listShareCandidates: saved.listReportBuilderShareCandidates,
  share: saved.shareReportBuilderSaved
};

export type { ReportBuilderConfigPayload, ReportBuilderDatasetResponse };
