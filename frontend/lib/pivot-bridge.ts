/**
 * SALEC frontend ↔ @salec/pivot-engine yupqa bridge.
 * API chaqiruvlari va Phase A yadro re-eksportlari.
 */

import {
  Aggregator,
  FilterEngine,
  groupBy,
  normalizeSalecDatasetRows,
  salecFieldsToPivotFields,
  wdrReportToPivotConfig,
  wdrSliceToPivotConfig,
  isWdrSavedReportConfig,
  detectSavedReportFormat,
  PivotEngine,
  DEFAULT_PIVOT_CONFIG,
  type PivotField,
  type PivotFilter,
  type PivotConfig,
  type PivotData,
  type SalecReportBuilderField,
  type SalecReportBuilderMetric,
  type WdrSliceJson,
  type WdrSavedReport
} from "@salec/pivot-engine";
import { api } from "@/lib/api";
import { isPivotEngineEnabled } from "@/lib/feature-flags";
import type { DatasetFiltersPayload } from "@/lib/report-builder-wdr-migrate";
import { extractSavedDatasetFilters } from "@/lib/report-builder-wdr-migrate";

export {
  Aggregator,
  FilterEngine,
  groupBy,
  salecFieldsToPivotFields,
  normalizeSalecDatasetRows,
  wdrSliceToPivotConfig,
  wdrReportToPivotConfig,
  isWdrSavedReportConfig,
  detectSavedReportFormat,
  PivotEngine,
  DEFAULT_PIVOT_CONFIG,
  type PivotField,
  type PivotFilter,
  type PivotConfig,
  type PivotData,
  type WdrSliceJson,
  type WdrSavedReport
};

export type ReportBuilderMetadata = {
  datasets: Array<{ id: string; label: string }>;
  dateModes: Array<{ id: string; label: string }>;
  fields: SalecReportBuilderField[];
  metrics: SalecReportBuilderMetric[];
};

export type ReportBuilderDatasetRequest = DatasetFiltersPayload & {
  rowFieldIds?: string[];
  colFieldIds?: string[];
  /** Sahifa: boshlang‘ich 1000, scroll bilan keyingisi 500. */
  pageLimit?: number;
  pageOffset?: number;
};

export function isVirtualPivotActive(): boolean {
  return isPivotEngineEnabled();
}

export async function fetchReportBuilderMetadata(
  tenantSlug: string
): Promise<ReportBuilderMetadata> {
  const { data } = await api.get<{ data: ReportBuilderMetadata }>(
    `/api/${tenantSlug}/reports/report-builder/metadata`
  );
  return data.data;
}

/** Ekran: birinchi sahifa 1000, scroll bilan keyingisi 500. */
export const DATASET_DISPLAY_PAGE_SIZE = 1000;
export const DATASET_SCROLL_PAGE_SIZE = 500;

export type ReportBuilderDatasetResult = {
  rows: Record<string, unknown>[];
  truncated: boolean;
  totalRowCount: number;
  cap: number;
  hasMore: boolean;
  pageOffset: number;
  pageLimit: number;
};

export async function fetchReportBuilderDataset(
  tenantSlug: string,
  payload: ReportBuilderDatasetRequest
): Promise<ReportBuilderDatasetResult> {
  const { data } = await api.post<{
    data: {
      rows: Record<string, unknown>[];
      truncated?: boolean;
      totalRowCount?: number;
      cap?: number;
      hasMore?: boolean;
      pageOffset?: number;
      pageLimit?: number;
    };
  }>(`/api/${tenantSlug}/reports/report-builder/dataset`, payload);
  const body = data.data;
  const rows = normalizeSalecDatasetRows(body.rows ?? []);
  const pageLimit = body.pageLimit ?? payload.pageLimit ?? rows.length;
  const pageOffset = body.pageOffset ?? payload.pageOffset ?? 0;
  return {
    rows,
    truncated: Boolean(body.truncated),
    totalRowCount: body.totalRowCount ?? rows.length,
    cap: body.cap ?? rows.length,
    hasMore: Boolean(body.hasMore),
    pageOffset,
    pageLimit
  };
}

/**
 * Excel/to‘liq hisob uchun barcha sahifalarni 0-dan yuklaydi (cap ichida).
 * Sliding window ekranida `existing` ishonchsiz — shuning uchun doim boshidan.
 */
export async function fetchAllReportBuilderDatasetPages(
  tenantSlug: string,
  base: ReportBuilderDatasetRequest,
  _existing: Record<string, unknown>[] = [],
  meta?: { totalRowCount: number; cap: number; hasMore: boolean }
): Promise<ReportBuilderDatasetResult> {
  let rows: Record<string, unknown>[] = [];
  let offset = 0;
  let hasMore = true;
  let totalRowCount = meta?.totalRowCount ?? 0;
  let cap = meta?.cap ?? 50_000;
  let truncated = false;

  const first = await fetchReportBuilderDataset(tenantSlug, {
    ...base,
    pageLimit: DATASET_DISPLAY_PAGE_SIZE,
    pageOffset: 0
  });
  rows = first.rows;
  offset = rows.length;
  hasMore = first.hasMore;
  totalRowCount = first.totalRowCount;
  cap = first.cap;
  truncated = first.truncated;

  while (hasMore && rows.length < cap) {
    const page = await fetchReportBuilderDataset(tenantSlug, {
      ...base,
      pageLimit: DATASET_SCROLL_PAGE_SIZE,
      pageOffset: offset
    });
    if (!page.rows.length) {
      hasMore = false;
      break;
    }
    rows = rows.concat(page.rows);
    offset = rows.length;
    hasMore = page.hasMore;
    totalRowCount = page.totalRowCount;
    cap = page.cap;
    truncated = page.truncated;
  }

  return {
    rows,
    truncated,
    totalRowCount,
    cap,
    hasMore: false,
    pageOffset: 0,
    pageLimit: rows.length
  };
}

export function metadataToPivotFields(metadata: ReportBuilderMetadata): PivotField[] {
  /** Legacy id → bonus miqdori (Σ / Значения). */
  const fields = metadata.fields.map((f) =>
    f.id === "order_bonuses_display" ? { ...f, id: "bonus_qty", label: f.label || "Бонусы" } : f
  );
  const seen = new Set<string>();
  const deduped = fields.filter((f) => {
    if (seen.has(f.id)) return false;
    seen.add(f.id);
    return true;
  });
  return salecFieldsToPivotFields(deduped, metadata.metrics);
}

/** Saqlangan hisobot konfigini Virtual Pivot `PivotConfig` ga aylantiradi. */
export function savedReportConfigToPivotConfig(config: unknown): PivotConfig | null {
  if (config && typeof config === "object") {
    const c = config as Record<string, unknown>;
    // SALEC virtual pivot: to‘liq PivotConfig (format/layoutForm/fieldFormats).
    // Muhim: save wrapper da `slice: {}` bor — WDR adapterdan OLDIN tekshirish kerak,
    // aks holda bo‘sh slice formatlarni «yutib» yuboradi.
    if (c.salecPivotConfig && typeof c.salecPivotConfig === "object" && "values" in c.salecPivotConfig) {
      return c.salecPivotConfig as PivotConfig;
    }
    if ("values" in c && Array.isArray(c.values) && ("rows" in c || "columns" in c)) {
      return config as PivotConfig;
    }
  }
  if (isWdrSavedReportConfig(config)) {
    return wdrReportToPivotConfig(config);
  }
  return null;
}

/** Konstruktor default dataset. */
export const REPORT_BUILDER_DATASET_ID = "orders_sales_lines";
/** Отчёт по задачам Virtual Pivot saqlanganlari. */
export const TASKS_PIVOT_DATASET_ID = "tasks_report";
/** Универсальный бонус Virtual Pivot saqlanganlari. */
export const UNIVERSAL_BONUSES_PIVOT_DATASET_ID = "universal_bonuses";
/** Универсальный отчет по скидкам Virtual Pivot saqlanganlari. */
export const UNIVERSAL_DISCOUNTS_PIVOT_DATASET_ID = "universal_discounts";
/** Универсальный отчёт по продажам Virtual Pivot saqlanganlari. */
export const UNIVERSAL_SALES_PIVOT_DATASET_ID = "universal_sales";
/** Детальный отчёт по продажам (Pivot) — alohida saqlanganlar. */
export const SALES_DETAIL_PIVOT_DATASET_ID = "sales_detail";
/** Возврат с полки Virtual Pivot saqlanganlari. */
export const SHELF_RETURNS_PIVOT_DATASET_ID = "shelf_returns";
/** RFM Virtual Pivot saqlanganlari. */
export const RFM_PIVOT_DATASET_ID = "rfm";
/** Посещения по агентам Virtual Pivot saqlanganlari. */
export const VISITS_PIVOT_DATASET_ID = "universal_visits";
/** Визиты экспедиторов Virtual Pivot saqlanganlari. */
export const EXPEDITOR_VISITS_PIVOT_DATASET_ID = "expeditor_visits";
/** По инвентарю Virtual Pivot saqlanganlari. */
export const INVENTORY_PIVOT_DATASET_ID = "inventory";
export const STOCK_BALANCES_PIVOT_DATASET_ID = "stock_balances";
export const STOCK_RECEIPTS_PIVOT_DATASET_ID = "stock_receipts";
export const CASH_TRANSACTIONS_PIVOT_DATASET_ID = "cash_transactions";
export const EXPENSES_PIVOT_DATASET_ID = "expenses";
export const PLAN_AGENTS_PIVOT_DATASET_ID = "plan_agents";
export const EQUIPMENT_PIVOT_DATASET_ID = "equipment";
export const USER_ACCESS_PIVOT_DATASET_ID = "user_access";
export const INVENTORY_DASHBOARD_PIVOT_DATASET_ID = "inventory_dashboard";
export const LOT_BALANCES_PIVOT_DATASET_ID = "lot_balances";

/** Saqlangan otchyot — faqat pivot forma shabloni (filtr/davr saqlanmaydi). */
function buildSavedPivotReportPayload(
  pivotConfig: PivotConfig,
  datasetId: string = REPORT_BUILDER_DATASET_ID
) {
  return {
    dataSource: { type: "salec-pivot-engine" },
    // Bo‘sh emas: WDR detector uchun zones yo‘q, lekin salecPivotConfig birinchi o‘qiladi.
    slice: {},
    salecPivotConfig: pivotConfig,
    datasetId
  };
}

/** Virtual Pivot konfiguratsiyasini saqlangan hisobot sifatida yozadi (WDR wrapper). */
export async function savePivotConfigReport(
  tenantSlug: string,
  name: string,
  pivotConfig: PivotConfig,
  opts?: { datasetId?: string }
) {
  const { data } = await api.post<{ data: { id: number; name: string } }>(
    `/api/${tenantSlug}/reports/report-builder/saved`,
    {
      name,
      config: buildSavedPivotReportPayload(pivotConfig, opts?.datasetId)
    }
  );
  return data.data;
}

/** Mavjud saqlangan hisobotni format/layout bilan yangilaydi. */
export async function updatePivotConfigReport(
  tenantSlug: string,
  id: number,
  name: string,
  pivotConfig: PivotConfig,
  opts?: { datasetId?: string }
) {
  const { data } = await api.put<{ data: { id: number; name: string } }>(
    `/api/${tenantSlug}/reports/report-builder/saved/${id}`,
    {
      name,
      config: buildSavedPivotReportPayload(pivotConfig, opts?.datasetId)
    }
  );
  return data.data;
}

/** Faqat nomini o‘zgartirish (config saqlanadi). */
export async function renamePivotConfigReport(
  tenantSlug: string,
  id: number,
  name: string
) {
  const { data } = await api.put<{ data: { id: number; name: string } }>(
    `/api/${tenantSlug}/reports/report-builder/saved/${id}`,
    { name }
  );
  return data.data;
}

/** Soft-delete (void) saqlangan hisobot. */
export async function deletePivotConfigReport(tenantSlug: string, id: number) {
  await api.delete(`/api/${tenantSlug}/reports/report-builder/saved/${id}`);
}

export type ReportBuilderShareCandidate = {
  id: number;
  name: string;
  login: string;
  role: string;
};

export async function fetchReportBuilderShareCandidates(tenantSlug: string) {
  const { data } = await api.get<{ data: ReportBuilderShareCandidate[] }>(
    `/api/${tenantSlug}/reports/report-builder/saved/share-candidates`
  );
  return data.data;
}

export async function sharePivotConfigReport(
  tenantSlug: string,
  savedId: number,
  userIds: number[]
) {
  const { data } = await api.post<{ data: { sharedCount: number; skipped: number } }>(
    `/api/${tenantSlug}/reports/report-builder/saved/${savedId}/share`,
    { userIds }
  );
  return data.data;
}

export { extractSavedDatasetFilters };

export async function fetchReportBuilderSavedReports(tenantSlug: string) {
  const { data } = await api.get<{
    data: Array<{ id: number; name: string; dataset_id: string; config: unknown }>;
  }>(`/api/${tenantSlug}/reports/report-builder/saved`);
  return data.data;
}

/** Phase A demo: filter + group + aggregate */
export function demoPivotPhaseA(
  rows: Record<string, unknown>[],
  fields: PivotField[],
  filters: PivotFilter[],
  groupFields: string[],
  valueFieldId: string
) {
  const filterEngine = new FilterEngine();
  const aggregator = new Aggregator();

  const filtered = filterEngine.apply(rows, filters, fields);
  const groups = groupBy(filtered, groupFields);

  const results: Array<{ key: string; sum: number | null; count: number }> = [];
  for (const [key, groupRows] of groups) {
    const values = groupRows
      .map((r) => r[valueFieldId])
      .filter((v): v is number => typeof v === "number");
    results.push({
      key,
      sum: aggregator.aggregate(values, "SUM"),
      count: groupRows.length
    });
  }

  return results;
}
