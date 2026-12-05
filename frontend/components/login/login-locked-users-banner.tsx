"use client";

import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Unlock } from "lucide-react";
import { isAxiosError } from "axios";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { usePermissions } from "@/lib/use-permissions";
import { ACCESS_MODULE_VIEW_KEY } from "@/components/access/access-workspace.shared";
import { useLoginLockRemainingLabel } from "@/components/login/login-lock-remaining-label";

export type LoginLockedUserRow = {
  id: number;
  label: string;
  locked_until?: string | null;
};

function LockedUserChip({
  row,
  tenantSlug,
  canUnlock,
  onUnlocked
}: {
  row: LoginLockedUserRow;
  tenantSlug: string;
  canUnlock: boolean;
  onUnlocked: () => void;
}) {
  const label = useLoginLockRemainingLabel(row.locked_until, true);
  const [err, setErr] = useState<string | null>(null);
  const unlockMut = useMutation({
    mutationFn: async () => {
      await api.post(`/api/${tenantSlug}/access/users/${row.id}/unlock-login`);
    },
    onSuccess: () => {
      setErr(null);
      onUnlocked();
    },
    onError: (e: unknown) => {
      if (isAxiosError(e) && e.response?.status === 403) {
        setErr("Нет права снимать блокировку");
        return;
      }
      setErr("Не удалось разблокировать");
    }
  });

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-300/70 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
      <span className="font-medium">{row.label}</span>
      <span className="tabular-nums text-amber-800/90 dark:text-amber-200/90">{label}</span>
      {canUnlock ? (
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
      ) : null}
      {err ? <span className="text-[11px] text-rose-700 dark:text-rose-300">{err}</span> : null}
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
  const perms = usePermissions();
  const canUnlock = perms.has(ACCESS_MODULE_VIEW_KEY) || perms.isAdmin === true;
  const uniqueRows = useMemo(() => {
    const byId = new Map<number, LoginLockedUserRow>();
    for (const r of rows) {
      if (!byId.has(r.id)) byId.set(r.id, r);
    }
    return [...byId.values()];
  }, [rows]);

  if (uniqueRows.length === 0) return null;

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
        Вход заблокирован ({uniqueRows.length}): слишком много неудачных попыток
        {canUnlock ? ". Можно снять блокировку здесь." : "."}
      </p>
      <div className="flex flex-wrap gap-2">
        {uniqueRows.map((r) => (
          <LockedUserChip
            key={r.id}
            row={r}
            tenantSlug={tenantSlug}
            canUnlock={canUnlock}
            onUnlocked={refresh}
          />
        ))}
      </div>
    </div>
  );
}
