"use client";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { formatNumberGrouped } from "@/lib/format-numbers";
import type { PolkiLinesTableProps, PolkiPairRowModel } from "./types";
import { formatPolkiPieceQty, polkiRowMaxReturnQty, polkiSplitTotal } from "./utils";
import { parsePolkiQty } from "./polki-bonus-balance.logic";
import { PolkiReturnBonusSummary } from "./polki-return-bonus-summary";
import { PolkiManualPeresortSelect } from "./view/polki-shelf-return/polki-manual-peresort-select";
import { PolkiSnapshotQtyCells } from "./polki-snapshot-qty-cells";
import { snapshotRowSplit } from "./hooks/use-polki-snapshot-bonus";

export function PolkiReturnLineRow({
  r,
  orderDate,
  groupLinesByOrder,
  isPolkiByOrder,
  polkiUsesAutoBonus,
  polkiSnapshotBonus,
  polkiTotalQty,
  setPolkiTotalQty,
  polkiPaidQty,
  setPolkiPaidQty,
  polkiBonusQty,
  setPolkiBonusQty,
  polkiCatalogProducts,
  polkiPeresortByPairKey,
  setPolkiPeresortByPairKey,
  polkiPeresortOptionsByProductId,
  polkiAutoBonusExplicitByPairKey,
  polkiAutoBonusDebtByPairKey,
  polkiAutoBonusPreviewLinesByProductId,
  polkiAutoBonusPreviewPending,
  polkiAutoBonusPreviewError,
  polkiBonusGoodsQty,
  polkiBonusCashQty,
  setPolkiBonusSplit,
  polkiBonusCalcMode,
  mutationPending
}: {
  r: PolkiPairRowModel;
  orderDate: string;
  groupLinesByOrder: boolean;
  isPolkiByOrder: boolean;
  polkiUsesAutoBonus: boolean;
  polkiSnapshotBonus: boolean;
  polkiTotalQty: PolkiLinesTableProps["polkiTotalQty"];
  setPolkiTotalQty: PolkiLinesTableProps["setPolkiTotalQty"];
  polkiPaidQty: Record<string, string>;
  setPolkiPaidQty?: PolkiLinesTableProps["setPolkiPaidQty"];
  polkiBonusQty: Record<string, string>;
  setPolkiBonusQty?: PolkiLinesTableProps["setPolkiBonusQty"];
  polkiCatalogProducts: Array<{ id: number; name: string }>;
  polkiPeresortByPairKey: Record<string, number>;
  setPolkiPeresortByPairKey?: PolkiLinesTableProps["setPolkiPeresortByPairKey"];
  polkiPeresortOptionsByProductId?: PolkiLinesTableProps["polkiPeresortOptionsByProductId"];
  polkiAutoBonusExplicitByPairKey: NonNullable<PolkiLinesTableProps["polkiAutoBonusExplicitByPairKey"]>;
  polkiAutoBonusDebtByPairKey: NonNullable<PolkiLinesTableProps["polkiAutoBonusDebtByPairKey"]>;
  polkiAutoBonusPreviewLinesByProductId?: PolkiLinesTableProps["polkiAutoBonusPreviewLinesByProductId"];
  polkiAutoBonusPreviewPending: boolean;
  polkiAutoBonusPreviewError: boolean;
  polkiBonusGoodsQty: Record<string, number>;
  polkiBonusCashQty: Record<string, number>;
  setPolkiBonusSplit?: PolkiLinesTableProps["setPolkiBonusSplit"];
  polkiBonusCalcMode: "manual" | "auto";
  mutationPending: boolean;
}) {
  const pk = r.pair_key;
  const totalRaw = polkiTotalQty[pk] ?? "";
  const totalQ = parsePolkiQty(totalRaw);
  const maxTot = polkiRowMaxReturnQty(r);
  const totalOver = Boolean(totalRaw.trim()) && totalQ > maxTot;
  const explicit = polkiUsesAutoBonus ? polkiAutoBonusExplicitByPairKey[pk] : undefined;
  const previewLine = polkiUsesAutoBonus
    ? polkiAutoBonusPreviewLinesByProductId?.get(r.product_id)
    : undefined;
  const snap = polkiSnapshotBonus
    ? snapshotRowSplit(r, polkiPaidQty[pk] ?? "", polkiBonusQty[pk] ?? "")
    : null;
  const { effPaid, effBonus } = snap
    ? { effPaid: snap.paid, effBonus: snap.bonus }
    : explicit
      ? { effPaid: explicit.paid, effBonus: explicit.bonus }
      : polkiSplitTotal(r, totalQ);
  const volU = r.volume_m3 != null ? Number.parseFloat(String(r.volume_m3)) : NaN;
  const lineVol =
    Number.isFinite(volU) && effPaid + effBonus > 0 ? (effPaid + effBonus) * volU : 0;

  return (
    <tr className="border-b border-border/80 last:border-0 hover:bg-muted/25">
      {groupLinesByOrder ? (
        <td className="px-2 py-1.5 align-top font-mono text-[11px] text-muted-foreground">
          #{r.order_id}
        </td>
      ) : null}
      <td className="px-2 py-1.5 align-top">
        <div className="font-medium leading-snug text-foreground text-[13px]">{r.name}</div>
        <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
          {[r.sku, r.unit].filter(Boolean).join(" · ")}
        </div>
      </td>
      {polkiSnapshotBonus && setPolkiPaidQty && setPolkiBonusQty ? (
        <PolkiSnapshotQtyCells
          row={r}
          paidRaw={polkiPaidQty[pk] ?? ""}
          bonusRaw={polkiBonusQty[pk] ?? ""}
          peresortId={polkiPeresortByPairKey[pk]}
          catalog={polkiCatalogProducts}
          disabled={mutationPending}
          onPaid={(v) => setPolkiPaidQty((prev) => ({ ...prev, [pk]: v }))}
          onBonus={(v) => setPolkiBonusQty((prev) => ({ ...prev, [pk]: v }))}
          onPeresort={(pid) => setPolkiPeresortByPairKey?.((prev) => ({ ...prev, [pk]: pid }))}
        />
      ) : (
        <>
          <td className="px-2 py-1.5 align-top">
            <div className="mb-1 text-[11px] text-muted-foreground">
              {groupLinesByOrder ? (
                <>
                  Продажа: <span className="font-medium text-foreground">{orderDate}</span>
                </>
              ) : null}
              {r.unit_price_paid > 0 ? (
                <span className="ml-1 tabular-nums">
                  · {formatNumberGrouped(r.unit_price_paid, { maxFractionDigits: 2 })}
                </span>
              ) : null}
            </div>
            <div className="text-[10px] text-muted-foreground">
              макс всего {formatNumberGrouped(maxTot, { maxFractionDigits: 0 })} шт (опл.{" "}
              {formatNumberGrouped(r.max_paid, { maxFractionDigits: 0 })} + бон.{" "}
              {formatNumberGrouped(r.max_bonus, { maxFractionDigits: 0 })})
            </div>
            <Input
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              placeholder="0"
              data-testid="oc-polki-total-qty"
              data-oc-product-id={r.product_id}
              className={cn(
                "mt-1 h-8 w-full max-w-[7rem] tabular-nums text-sm",
                totalOver && "border-destructive"
              )}
              value={totalRaw}
              onChange={(e) => {
                const raw = e.target.value.trim();
                if (!raw) {
                  setPolkiTotalQty((prev) => ({ ...prev, [pk]: "" }));
                  return;
                }
                const digitsOnly = raw.replace(/[^\d]/g, "");
                if (!digitsOnly) {
                  setPolkiTotalQty((prev) => ({ ...prev, [pk]: "" }));
                  return;
                }
                const n = parsePolkiQty(digitsOnly);
                if (n > maxTot) {
                  setPolkiTotalQty((prev) => ({ ...prev, [pk]: formatPolkiPieceQty(maxTot) }));
                  return;
                }
                setPolkiTotalQty((prev) => ({ ...prev, [pk]: digitsOnly }));
              }}
              onBlur={() => {
                if (!totalRaw.trim()) return;
                const n = parsePolkiQty(totalRaw);
                if (n <= 0) {
                  setPolkiTotalQty((prev) => ({ ...prev, [pk]: "" }));
                  return;
                }
                const capped = n > maxTot ? maxTot : n;
                setPolkiTotalQty((prev) => ({ ...prev, [pk]: formatPolkiPieceQty(capped) }));
              }}
              disabled={mutationPending || maxTot <= 0}
            />
          </td>
          <td className="px-2 py-1.5 align-top">
            {polkiUsesAutoBonus ? (
              <>
                <PolkiReturnBonusSummary
                  row={r}
                  pairKey={pk}
                  polkiTotalQty={polkiTotalQty}
                  explicit={explicit}
                  previewLine={previewLine}
                  previewDebtAmount={polkiAutoBonusDebtByPairKey[pk]}
                  previewPending={polkiAutoBonusPreviewPending}
                  previewError={polkiAutoBonusPreviewError}
                  bonusGoodsQty={polkiBonusGoodsQty[pk]}
                  bonusCashQty={polkiBonusCashQty[pk]}
                  onBonusSplitChange={setPolkiBonusSplit}
                  disabled={mutationPending}
                />
                {isPolkiByOrder && polkiBonusCalcMode === "manual" && setPolkiPeresortByPairKey ? (
                  <PolkiManualPeresortSelect
                    row={r}
                    pairKey={pk}
                    effBonus={effBonus}
                    value={polkiPeresortByPairKey[pk]}
                    disabled={mutationPending}
                    optionsByProductId={polkiPeresortOptionsByProductId}
                    onChange={(pkey, pid) =>
                      setPolkiPeresortByPairKey((prev) => ({ ...prev, [pkey]: pid }))
                    }
                  />
                ) : null}
              </>
            ) : null}
          </td>
        </>
      )}
      <td className="px-2 py-1.5 text-right tabular-nums text-muted-foreground align-middle text-[13px]">
        {lineVol > 0 ? formatNumberGrouped(lineVol, { maxFractionDigits: 4 }) : "0"}
      </td>
    </tr>
  );
}
