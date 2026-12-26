import {
  buildKpiDetailCards,
  isGroupedKpiColumnName,
  type BonusLink,
  type KpiBucket,
  type KpiDetailCard,
  type PayrollRecordFocus
} from "@/lib/payroll/payroll-record-dialog.logic";

export function isAllowancesBoardFocus(focus: PayrollRecordFocus): boolean {
  return focus === "allowances";
}

export type AllowanceArticleCard = {
  kind: "article";
  itemId: number;
  name: string;
  amount: number;
  source: string;
  formula_snapshot: string | null;
  is_manual_override: boolean;
  note: string | null;
};

export type AllowanceKpiCard = {
  kind: "kpi";
  card: KpiDetailCard;
};

export type AllowanceBoardCard = AllowanceArticleCard | AllowanceKpiCard;

type BoardLine = {
  item_id: number;
  item_name: string;
  item_type?: string | null;
  amount: number;
  source: string;
  corr_key?: string | null;
  formula_snapshot?: string | null;
  is_manual_override?: boolean;
  note?: string | null;
};

function isKpiNamedOrSourced(l: BoardLine): boolean {
  if (l.corr_key) return false;
  if (l.source === "kpi") return true;
  return isGroupedKpiColumnName(String(l.item_name ?? ""));
}

function isAllowanceLine(l: BoardLine): boolean {
  if (l.corr_key) return false;
  const t = String(l.item_type ?? "allowance").toLowerCase();
  return t === "allowance" || t === "";
}

/** Надбавки: oddiy maqolalar + KPI guruh kartochkalari (KPI 1–n yig‘iladi). */
export function buildAllowanceBoardCards(input: {
  lines: BoardLine[];
  links: BonusLink[];
  groups: Array<{ id: number; name: string }>;
  kpi:
    | {
        fact_total?: KpiBucket;
        plan_total?: KpiBucket;
        fact_by_group?: Record<string, KpiBucket> | null;
        plan_by_group?: Record<string, KpiBucket> | null;
      }
    | null
    | undefined;
}): AllowanceBoardCard[] {
  const allow = input.lines.filter(isAllowanceLine);
  const articles = allow.filter((l) => !isKpiNamedOrSourced(l));
  const out: AllowanceBoardCard[] = [];

  for (const l of articles) {
    out.push({
      kind: "article",
      itemId: l.item_id,
      name: l.item_name,
      amount: l.amount,
      source: l.source,
      formula_snapshot: l.formula_snapshot ?? null,
      is_manual_override: Boolean(l.is_manual_override),
      note: l.note ?? null
    });
  }

  const kpiCards = buildKpiDetailCards({
    links: input.links,
    groups: input.groups,
    lines: allow,
    kpi: input.kpi,
    onlyItemId: null
  });
  for (const card of kpiCards) {
    out.push({ kind: "kpi", card });
  }
  return out;
}
