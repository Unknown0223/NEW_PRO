import { salesChannelDisplayName } from "../clients/clients.helpers";
import { tradeDirectionDisplayFromRef } from "../sales-directions/trade-direction-display.pure";

export type ReportCatalogNameRow = { name: string; code: string | null };

/** Hisobot/dashboard: nom bor bo‘lsa faqat nom; kod faqat nom yo‘qida. */
export function reportStaffDisplayName(name: string | null | undefined, code: string | null | undefined): string {
  const n = (name ?? "").trim();
  if (n) return n;
  return (code ?? "").trim();
}

export function tradeDirectionLabelFromStored(
  raw: string | null | undefined,
  catalog: ReportCatalogNameRow[]
): string {
  const t = (raw ?? "").trim();
  if (!t || t === "—") return t;
  const hit = catalog.find((r) => r.code?.trim() === t || r.name.trim() === t) ?? null;
  return tradeDirectionDisplayFromRef(hit, t) ?? t;
}

export function salesChannelLabelFromStored(
  raw: string | null | undefined,
  catalog: ReportCatalogNameRow[]
): string {
  const t = (raw ?? "").trim();
  if (!t || t === "—") return t;
  return salesChannelDisplayName(t, catalog) ?? t;
}

export function gpsEmployeeSegment(
  tradeDirection: string | null | undefined,
  catalog: ReportCatalogNameRow[],
  branch: string | null | undefined,
  fallback: string
): string {
  const mapped = tradeDirectionLabelFromStored(tradeDirection, catalog);
  if (mapped) return mapped;
  const b = (branch ?? "").trim();
  return b || fallback;
}

export function mergeLabeledAmountRows(
  rows: Array<{ key: string; amount: number }>,
  labelOf: (raw: string) => string
): Array<{ key: string; amount: number }> {
  const byLabel = new Map<string, number>();
  for (const row of rows) {
    const key = labelOf(row.key) || row.key;
    byLabel.set(key, (byLabel.get(key) ?? 0) + row.amount);
  }
  return [...byLabel.entries()]
    .map(([key, amount]) => ({ key, amount }))
    .sort((a, b) => b.amount - a.amount);
}
