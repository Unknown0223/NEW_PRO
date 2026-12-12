"use client";

import { useCallback, useState } from "react";
import { capSnapshotReturnSplit } from "../polki-snapshot-bonus.pure";
import { parsePolkiQty } from "../polki-bonus-balance.logic";
import type { PolkiPairRowModel } from "../types";

export function usePolkiSnapshotBonus() {
  const [polkiPaidQty, setPolkiPaidQty] = useState<Record<string, string>>({});
  const [polkiBonusQty, setPolkiBonusQty] = useState<Record<string, string>>({});

  const clearSnapshotMaps = useCallback(() => {
    setPolkiPaidQty({});
    setPolkiBonusQty({});
  }, []);

  return {
    polkiPaidQty,
    setPolkiPaidQty,
    polkiBonusQty,
    setPolkiBonusQty,
    clearSnapshotMaps
  };
}

export function snapshotRowSplit(
  row: PolkiPairRowModel,
  paidRaw: string,
  bonusRaw: string
): { paid: number; bonus: number } {
  return capSnapshotReturnSplit({
    paidQty: parsePolkiQty(paidRaw),
    bonusQty: parsePolkiQty(bonusRaw),
    remainingPaid: row.max_paid,
    remainingBonus: row.max_bonus,
    remainingTotal: row.max_paid + row.max_bonus
  });
}
