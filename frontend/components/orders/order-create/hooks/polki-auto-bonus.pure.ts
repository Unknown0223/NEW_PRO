import { parsePolkiQty } from "../polki-bonus-balance.logic";
import { polkiProductMaxReturnPool } from "../utils";
import type { PolkiPairRowModel } from "../types";

/** Preview body: barcha miqdorli qatorlar (tab/qidiruv filtri emas). */
export function buildPolkiAutoBonusPreviewLines(
  rows: ReadonlyArray<PolkiPairRowModel>,
  totalQty: Record<string, string>
): Array<{ product_id: number; return_qty: number }> {
  const byProduct = new Map<number, number>();
  for (const r of rows) {
    const q = parsePolkiQty(totalQty[r.pair_key] ?? "");
    if (q <= 0) continue;
    byProduct.set(r.product_id, (byProduct.get(r.product_id) ?? 0) + q);
  }
  return Array.from(byProduct.entries())
    .map(([product_id, rawQty]) => {
      const poolMax = polkiProductMaxReturnPool(rows, product_id);
      return {
        product_id,
        return_qty: poolMax > 0 ? Math.min(rawQty, poolMax) : 0
      };
    })
    .filter((l) => l.return_qty > 0);
}

/** Preview tugagan: javob kelgan (bo‘sh lines ham OK). */
export function isPolkiAutoBonusPreviewReady(input: {
  canPreview: boolean;
  isFetching: boolean;
  isLoading?: boolean;
  isError: boolean;
  hasResponse: boolean;
}): boolean {
  return (
    input.canPreview &&
    !input.isFetching &&
    !input.isLoading &&
    !input.isError &&
    input.hasResponse
  );
}

export type PolkiBonusCellPhase = "idle" | "pending" | "error" | "empty" | "ready";

/** Katak holati: settled + chiziq yo‘q → empty (abadiy «Расчёт…» emas). */
export function polkiBonusCellPhase(input: {
  totalQty: number;
  previewPending: boolean;
  previewError: boolean;
  hasExplicitOrLine: boolean;
}): PolkiBonusCellPhase {
  if (input.totalQty <= 0) return "idle";
  if (input.previewPending) return "pending";
  if (input.previewError) return "error";
  if (!input.hasExplicitOrLine) return "empty";
  return "ready";
}
