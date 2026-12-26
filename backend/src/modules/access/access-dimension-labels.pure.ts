import { branchMatchKey } from "../tenant-settings/branch-display.pure";

/** Access dimension picker: ekranda faqat nom. Kod/kalit saqlangan qiymatda qoladi. */

export function accessDimensionBranchSeenKey(raw: string | null | undefined): string {
  return branchMatchKey(raw ?? "");
}

export function accessDimensionBranchLabel(
  name: string | null | undefined,
  fallbackKey: string
): string {
  const n = (name ?? "").trim();
  return n || fallbackKey;
}

export function accessDimensionTradeDirectionLabel(
  name: string | null | undefined,
  code?: string | null
): string {
  const n = (name ?? "").trim();
  if (n) return n;
  return (code ?? "").trim();
}
