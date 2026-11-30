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
