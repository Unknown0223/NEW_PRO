"use client";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { formatNumberGrouped } from "@/lib/format-numbers";
import type { PolkiPairRowModel } from "./types";
import { snapshotBonusProductOptions } from "./polki-snapshot-bonus.pure";
import { snapshotRowSplit } from "./hooks/use-polki-snapshot-bonus";

export function PolkiSnapshotQtyCells({
  row,
  paidRaw,
  bonusRaw,
  peresortId,
  catalog,
  disabled,
  onPaid,
  onBonus,
  onPeresort
}: {
  row: PolkiPairRowModel;
  paidRaw: string;
  bonusRaw: string;
  peresortId: number | undefined;
  catalog: Array<{ id: number; name: string }>;
  disabled: boolean;
  onPaid: (v: string) => void;
  onBonus: (v: string) => void;
  onPeresort: (productId: number) => void;
}) {
  const split = snapshotRowSplit(row, paidRaw, bonusRaw);
  const over =
    split.paid + split.bonus > row.max_paid + row.max_bonus + 1e-9 ||
    split.paid > row.max_paid + 1e-9 ||
    split.bonus > row.max_bonus + 1e-9;
  const bonusOpts = snapshotBonusProductOptions(row.product_id, row.name, catalog);

  return (
    <>
      <td className="px-2 py-1.5 align-top">
        <div className="text-[10px] text-muted-foreground">
          Савдо макс {formatNumberGrouped(row.max_paid, { maxFractionDigits: 0 })} · жами{" "}
          {formatNumberGrouped(row.max_paid + row.max_bonus, { maxFractionDigits: 0 })}
        </div>
        <Input
          type="number"
          min={0}
          step={1}
          inputMode="numeric"
          placeholder="0"
          data-testid="oc-polki-paid-qty"
          className={cn("mt-1 h-8 w-full max-w-[7rem] tabular-nums text-sm", over && "border-destructive")}
          value={paidRaw}
          disabled={disabled || row.max_paid <= 0}
          onChange={(e) => onPaid(e.target.value.replace(/[^\d]/g, ""))}
        />
      </td>
      <td className="px-2 py-1.5 align-top">
        <div className="text-[10px] text-muted-foreground">
          Бонус макс {formatNumberGrouped(row.max_bonus, { maxFractionDigits: 0 })} — қўлда
        </div>
        <Input
          type="number"
          min={0}
          step={1}
          inputMode="numeric"
          placeholder="0"
          data-testid="oc-polki-bonus-qty"
          className={cn("mt-1 h-8 w-full max-w-[7rem] tabular-nums text-sm", over && "border-destructive")}
          value={bonusRaw}
          disabled={disabled}
          onChange={(e) => onBonus(e.target.value.replace(/[^\d]/g, ""))}
        />
        {split.bonus > 0 ? (
          <select
            className="mt-1.5 h-7 w-full max-w-[11rem] truncate rounded-md border border-input bg-background px-1.5 text-[11px]"
            value={String(peresortId ?? row.product_id)}
            disabled={disabled}
            onChange={(e) => {
              const pid = Number.parseInt(e.target.value, 10);
              if (Number.isFinite(pid)) onPeresort(pid);
            }}
          >
            {bonusOpts.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        ) : null}
      </td>
    </>
  );
}
