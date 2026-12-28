/** Payroll record dialog: formula lock, yellow manual cells, KPI/agent focus. */

export type LineLike = {
  item_id: number;
  source: string;
  formula_snapshot: string | null;
  is_manual_override: boolean;
  note?: string | null;
  amount?: number;
};

export type ItemLike = {
  id: number;
  calc_type: "formula" | "manual" | "system";
  system_key: string | null;
  is_active?: boolean;
};

export type KpiBucket = {
  cost?: number;
  count?: number;
  volume?: number;
  acb?: number;
  order_count?: number;
};

export type BonusLink = { target_item_id: number; kpi_group_id: number };

/** Sheet/dialog focus: item id, full agent, KPI board, yoki barcha надбавки. */
export type PayrollRecordFocus = number | null | "kpi" | "allowances";

export function isKpiBoardFocus(focus: PayrollRecordFocus): boolean {
  return focus === "kpi";
}

/** KPI 1–4 yoki source=kpi — KPI kartochka; Дорожные va boshqalar — maqola detali. */
export function isKpiFocusLine(line: { source: string; item_name?: string | null } | null | undefined): boolean {
  if (!line) return false;
  if (line.source === "kpi") return true;
  return isGroupedKpiColumnName(String(line.item_name ?? ""));
}

/** Qachon KPI kartochkalar paneli ko‘rsatiladi (Дорожные / Итого надбавки — yo‘q). */
export function shouldShowKpiCardsPanel(args: {
  focus: PayrollRecordFocus;
  focusLine: { source: string; item_name?: string | null } | null;
}): boolean {
  if (args.focus === "allowances") return false;
  if (args.focus === "kpi") return true;
  if (args.focus == null) return true;
  return isKpiFocusLine(args.focusLine);
}

/** Line is calculated by formula/KPI/scheme (not a free-hand amount). */
export function isFormulaDrivenLine(line: LineLike | undefined): boolean {
  if (!line) return false;
  if (line.is_manual_override) return false;
  if (line.formula_snapshot) return true;
  return line.source === "formula" || line.source === "kpi" || line.source === "scheme";
}

/** Manual entry only when the item is manual and the line is not formula-driven. */
export function canEditManualAmount(args: {
  editable: boolean;
  item: ItemLike;
  line: LineLike | undefined;
}): boolean {
  if (!args.editable) return false;
  if (args.item.system_key) return false;
  if (args.item.calc_type !== "manual") return false;
  if (isFormulaDrivenLine(args.line)) return false;
  return true;
}

/** Yellow cell: formulasiz (editable manual) amount field. */
export function isManualYellowCell(args: { item: ItemLike; line: LineLike | undefined }): boolean {
  return canEditManualAmount({ editable: true, item: args.item, line: args.line });
}

/** Sheet cell yellow: override or formulasiz manual column. */
export function isSheetManualYellow(args: {
  columnCalcType: "formula" | "manual" | "system" | null | undefined;
  isOverride: boolean;
}): boolean {
  if (args.isOverride) return true;
  return args.columnCalcType === "manual";
}

export function filterLinesForFocus<T extends { item_id: number }>(
  lines: T[],
  focusItemId: number | null
): T[] {
  if (focusItemId == null) return lines;
  return lines.filter((l) => l.item_id === focusItemId);
}

/** Sheetda KPI 1–4 bitta «KPI» ustuniga yig‘iladi; «Общий KPI» alohida qoladi. */
export function isGroupedKpiColumnName(name: string): boolean {
  return /^KPI\s*\d+/i.test(name.trim());
}

export function partitionAllowanceColumns<T extends { name: string }>(cols: T[]): {
  kpiCols: T[];
  otherCols: T[];
} {
  const kpiCols: T[] = [];
  const otherCols: T[] = [];
  for (const c of cols) {
    if (isGroupedKpiColumnName(c.name)) kpiCols.push(c);
    else otherCols.push(c);
  }
  return { kpiCols, otherCols };
}

export type AllowanceSheetSlot<T extends { name: string }> =
  | { type: "item"; col: T }
  | { type: "kpi"; cols: T[] };

/** Ustun tartibini saqlab, ketma-ket KPI 1–n ni bitta slotga yig‘adi. */
export function sheetAllowanceSlots<T extends { name: string }>(cols: T[]): AllowanceSheetSlot<T>[] {
  const slots: Array<{ type: "item"; col: T } | { type: "kpi"; cols: T[] }> = [];
  let kpiBuf: T[] = [];
  const flush = () => {
    if (!kpiBuf.length) return;
    slots.push({ type: "kpi", cols: kpiBuf });
    kpiBuf = [];
  };
  for (const c of cols) {
    if (isGroupedKpiColumnName(c.name)) kpiBuf.push(c);
    else {
      flush();
      slots.push({ type: "item", col: c });
    }
  }
  flush();
  return slots;
}

export function sumLineAmounts(lines: Record<string, number>, ids: number[]): number {
  return ids.reduce((s, id) => s + (lines[String(id)] ?? 0), 0);
}

export function resolveKpiGroupIdForItem(links: BonusLink[], itemId: number): number | null {
  const hit = links.find((l) => l.target_item_id === itemId && l.kpi_group_id > 0);
  return hit?.kpi_group_id ?? null;
}

export function kpiGroupMetrics(
  kpi: {
    fact_by_group?: Record<string, KpiBucket> | null;
    plan_by_group?: Record<string, KpiBucket> | null;
  } | null | undefined,
  groupId: number | null
): { fact: KpiBucket | null; plan: KpiBucket | null; pct: number | null } {
  if (groupId == null || !kpi) return { fact: null, plan: null, pct: null };
  const key = String(groupId);
  const fact = kpi.fact_by_group?.[key] ?? null;
  const plan = kpi.plan_by_group?.[key] ?? null;
  const planCost = plan?.cost ?? 0;
  const factCost = fact?.cost ?? 0;
  const pct = planCost > 0 ? (factCost / planCost) * 100 : null;
  return { fact, plan, pct };
}

export type KpiDetailCard = {
  groupId: number;
  groupName: string;
  itemId: number;
  itemName: string | null;
  /** Hisoblangan oylik (ustama) shu KPI bo‘yicha */
  salary: number;
  pct: number | null;
  plan: KpiBucket;
  fact: KpiBucket;
};

const emptyBucket = (): KpiBucket => ({});

type CardLine = {
  item_id: number;
  item_name?: string;
  amount: number;
  corr_key?: string | null;
  source?: string;
};

function isKpiLine(l: CardLine): boolean {
  if (l.corr_key) return false;
  if (l.source === "kpi") return true;
  return isGroupedKpiColumnName(String(l.item_name ?? ""));
}

function snapshotGroupIds(kpi: {
  fact_by_group?: Record<string, KpiBucket> | null;
  plan_by_group?: Record<string, KpiBucket> | null;
} | null | undefined): number[] {
  if (!kpi) return [];
  const ids = new Set<number>();
  for (const key of Object.keys(kpi.plan_by_group ?? {})) {
    const id = Number(key);
    if (id > 0 && (kpi.plan_by_group?.[key]?.cost ?? 0) > 0) ids.add(id);
  }
  for (const key of Object.keys(kpi.fact_by_group ?? {})) {
    const id = Number(key);
    if (id > 0 && (kpi.fact_by_group?.[key]?.cost ?? 0) > 0) ids.add(id);
  }
  return [...ids].sort((a, b) => a - b);
}

/**
 * Bonus link + snapshot dan KPI kartochkalar.
 * `onlyItemId`: null = hammasi; son = faqat shu maqola; -1 = bo‘sh.
 * Link bo‘lmasa — KPI qatorlari + fact/plan_by_group bilan fallback.
 */
export function buildKpiDetailCards(input: {
  links: BonusLink[];
  groups: Array<{ id: number; name: string }>;
  lines: CardLine[];
  kpi:
    | {
        fact_total?: KpiBucket;
        plan_total?: KpiBucket;
        fact_by_group?: Record<string, KpiBucket> | null;
        plan_by_group?: Record<string, KpiBucket> | null;
      }
    | null
    | undefined;
  onlyItemId?: number | null;
}): KpiDetailCard[] {
  if (input.onlyItemId === -1) return [];
  const nameById = new Map(input.groups.map((g) => [g.id, g.name]));
  const lineByItem = new Map(input.lines.filter((l) => !l.corr_key).map((l) => [l.item_id, l] as const));
  const seen = new Set<number>();
  const out: KpiDetailCard[] = [];
  for (const link of input.links) {
    if (link.kpi_group_id <= 0) continue;
    if (input.onlyItemId != null && link.target_item_id !== input.onlyItemId) continue;
    if (seen.has(link.kpi_group_id)) continue;
    seen.add(link.kpi_group_id);
    const m = kpiGroupMetrics(input.kpi, link.kpi_group_id);
    const line = lineByItem.get(link.target_item_id);
    out.push({
      groupId: link.kpi_group_id,
      groupName: nameById.get(link.kpi_group_id) ?? `Группа ${link.kpi_group_id}`,
      itemId: link.target_item_id,
      itemName: line?.item_name ?? null,
      salary: line?.amount ?? 0,
      pct: m.pct,
      plan: m.plan ?? emptyBucket(),
      fact: m.fact ?? emptyBucket()
    });
  }
  if (out.length) return out;

  const kpiLines = input.lines
    .filter(isKpiLine)
    .filter((l) => (input.onlyItemId != null ? l.item_id === input.onlyItemId : true))
    .sort((a, b) => a.item_id - b.item_id);
  const groupIds = snapshotGroupIds(input.kpi);
  if (!kpiLines.length && !groupIds.length) return out;
  const n = kpiLines.length || groupIds.length;
  for (let i = 0; i < n; i++) {
    const line = kpiLines[i];
    const groupId = groupIds[i] ?? (line ? -line.item_id : -(i + 1));
    if (seen.has(groupId)) continue;
    seen.add(groupId);
    const m = groupId > 0 ? kpiGroupMetrics(input.kpi, groupId) : { fact: null, plan: null, pct: null };
    out.push({
      groupId,
      groupName: (groupId > 0 ? nameById.get(groupId) : null) ?? line?.item_name ?? `KPI ${i + 1}`,
      itemId: line?.item_id ?? groupId,
      itemName: line?.item_name ?? null,
      salary: line?.amount ?? 0,
      pct: m.pct,
      plan: m.plan ?? emptyBucket(),
      fact: m.fact ?? emptyBucket()
    });
  }
  return out;
}

/** Kartochkada 0/bo‘sh metrika yashiriladi. */
export function hasKpiMetricValue(n: number | null | undefined): boolean {
  return n != null && Number.isFinite(n) && n !== 0;
}

export const KPI_BUCKET_KEYS: Array<keyof KpiBucket> = [
  "cost",
  "count",
  "volume",
  "acb",
  "order_count"
];

export const KPI_CARD_METRIC_DEFS: Array<{ key: Exclude<keyof KpiBucket, "cost">; label: string }> = [
  { key: "count", label: "Количество" },
  { key: "volume", label: "Объем" },
  { key: "acb", label: "АКБ" },
  { key: "order_count", label: "Кол-во заказов" }
];

export type VisibleKpiCardMetric = {
  key: keyof KpiBucket;
  label: string;
  plan: number | null;
  fact: number | null;
};

/** Rejada belgilangan metrika turlari (summa/akb/…) — fakt shovqini e’tiborsiz. */
export function planKpiMetricKeys(plan: KpiBucket): Array<keyof KpiBucket> {
  return KPI_BUCKET_KEYS.filter((key) => hasKpiMetricValue(plan[key]));
}

/** Faqat rejadagi tip: summa → cost; akb → acb; boshqalar ko‘rinmaydi. */
export function visibleKpiCardMetrics(card: {
  plan: KpiBucket;
  fact: KpiBucket;
}): VisibleKpiCardMetric[] {
  const out: VisibleKpiCardMetric[] = [];
  for (const def of KPI_CARD_METRIC_DEFS) {
    if (!hasKpiMetricValue(card.plan[def.key])) continue;
    const plan = Number(card.plan[def.key]);
    const fact = hasKpiMetricValue(card.fact[def.key]) ? Number(card.fact[def.key]) : null;
    out.push({ key: def.key, label: def.label, plan, fact });
  }
  return out;
}

export type KpiCardVisibility = {
  showGroup: boolean;
  /** Maqola nomi — guruh bilan bir xil bo‘lsa yashirinadi. */
  showItem: boolean;
  /** Savdo summasi (fact.cost), hisoblangan KPI emas. */
  showSalesSum: boolean;
  salesSum: number | null;
  showPlanCost: boolean;
  /** 0 ham ko‘rsatiladi (tasdiqlanmagan reja). */
  planCost: number | null;
  showPct: boolean;
  /** Pastki yashil «Расчётные KPI» (0 bo‘lsa ham kengaytirilganda). */
  showCalculated: boolean;
  metrics: VisibleKpiCardMetric[];
};

function namesRoughlyEqual(a: string | null | undefined, b: string | null | undefined): boolean {
  const na = (a ?? "").trim().toLowerCase().replace(/[()]/g, "");
  const nb = (b ?? "").trim().toLowerCase().replace(/[()]/g, "");
  if (!na || !nb) return false;
  return na === nb;
}

export function kpiCardVisibility(card: KpiDetailCard): KpiCardVisibility {
  const planKeys = planKpiMetricKeys(card.plan);
  const factCost = hasKpiMetricValue(card.fact.cost) ? Number(card.fact.cost) : null;
  const planHasCost = hasKpiMetricValue(card.plan.cost);
  /** Reja tipi cost, yoki reja bo‘sh lekin savdo bor (tasdiqlanmagan plan). */
  const costMode = planKeys.includes("cost") || (planKeys.length === 0 && factCost != null);
  const showGroup = Boolean(card.groupName?.trim());
  return {
    showGroup,
    showItem: Boolean(card.itemName?.trim()) && !namesRoughlyEqual(card.itemName, card.groupName),
    showSalesSum: costMode && factCost != null,
    salesSum: costMode ? factCost : null,
    showPlanCost: costMode,
    planCost: costMode ? Number(card.plan.cost ?? 0) : null,
    showPct: costMode && planHasCost && card.pct != null,
    showCalculated: true,
    metrics: visibleKpiCardMetrics(card)
  };
}

export function lineReasonText(line: LineLike | undefined): string | null {
  if (!line) return null;
  const note = line.note?.trim();
  if (note) return note;
  if (line.is_manual_override) return "Изменено вручную (вместо формулы)";
  if (line.source === "manual" || line.source === "config") return "Без формулы — сумма задана вручную";
  if (line.source === "kpi") return "Начислено по KPI-формуле";
  if (line.source === "formula" || line.source === "scheme") return "Начислено по формуле";
  return null;
}
