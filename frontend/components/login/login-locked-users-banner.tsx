"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Unlock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useLoginLockRemainingLabel } from "@/components/login/login-lock-remaining-label";

export type LoginLockedUserRow = {
  id: number;
  label: string;
  locked_until?: string | null;
};

function LockedUserChip({
  row,
  tenantSlug,
  onUnlocked
}: {
  row: LoginLockedUserRow;
  tenantSlug: string;
  onUnlocked: () => void;
}) {
  const label = useLoginLockRemainingLabel(row.locked_until, true);
  const unlockMut = useMutation({
    mutationFn: async () => {
      await api.post(`/api/${tenantSlug}/access/users/${row.id}/unlock-login`);
    },
    onSuccess: () => onUnlocked()
  });

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-300/70 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
      <span className="font-medium">{row.label}</span>
      <span className="tabular-nums text-amber-800/90 dark:text-amber-200/90">{label}</span>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="h-7 gap-1 border-amber-400 text-[11px] text-amber-950 hover:bg-amber-100 dark:border-amber-700 dark:text-amber-100 dark:hover:bg-amber-900"
        disabled={unlockMut.isPending}
        onClick={() => void unlockMut.mutateAsync()}
      >
        <Unlock className="h-3.5 w-3.5" aria-hidden />
        Разблокировать
      </Button>
    </div>
  );
}

/** Admin ish joyi: login qulfidagi foydalanuvchilar + ochish. */
export function LoginLockedUsersBanner({
  tenantSlug,
  rows,
  invalidateKeys,
  onRefresh
}: {
  tenantSlug: string;
  rows: LoginLockedUserRow[];
  invalidateKeys?: readonly (readonly unknown[])[];
  onRefresh?: () => void;
}) {
  const qc = useQueryClient();
  if (rows.length === 0) return null;

  const refresh = () => {
    for (const key of invalidateKeys ?? []) {
      void qc.invalidateQueries({ queryKey: [...key] });
    }
    onRefresh?.();
  };

  return (
    <div
      className="shrink-0 space-y-2 rounded-xl border border-amber-300/80 bg-amber-50/90 px-3 py-2.5 dark:border-amber-800 dark:bg-amber-950/30"
      role="status"
    >
      <p className="text-xs font-semibold text-amber-950 dark:text-amber-100">
        Вход заблокирован ({rows.length}): слишком много неудачных попыток. Можно снять блокировку здесь.
      </p>
      <div className="flex flex-wrap gap-2">
        {rows.map((r) => (
          <LockedUserChip key={r.id} row={r} tenantSlug={tenantSlug} onUnlocked={refresh} />
        ))}
      </div>
    </div>
  );
}
