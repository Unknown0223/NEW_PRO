"use client";

import { ArrowLeft, RotateCcw, Unlock } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { treeKeys } from "@/lib/access-operations-tree";
import { accessRoleLabel } from "@/lib/access-role-label";
import {
  formatLockRemainingShortRu,
  remainingLockMs
} from "@/lib/login-lockout-message";
import { useAccessOperationsTree } from "@/components/access/permission-tree/use-access-operations-tree";
import type { AccessUserDetailVm } from "./hooks/use-access-user-detail-panel";

export type AccessUserDetailTab =
  | "operations"
  | "roles"
  | "territories"
  | "branches"
  | "cash_desks"
  | "payment_methods"
  | "warehouses"
  | "trade_directions"
  | "staff"
  | "history";

export const ACCESS_USER_DETAIL_TABS: { id: AccessUserDetailTab; label: string }[] = [
  { id: "territories", label: "Территории" },
  { id: "staff", label: "Сотрудники" },
  { id: "roles", label: "Роли" },
  { id: "operations", label: "Операции" },
  { id: "cash_desks", label: "Кассы" },
  { id: "warehouses", label: "Склады" },
  { id: "branches", label: "Филиал" },
  { id: "payment_methods", label: "Способ оплаты" },
  { id: "trade_directions", label: "Направления" },
  { id: "history", label: "История" }
];

export function AccessUserDetailTabs({ tab, onTab }: { tab: AccessUserDetailTab; onTab: (t: AccessUserDetailTab) => void }) {
  return (
    <nav className="flex flex-wrap gap-0.5 rounded-lg border border-border/70 bg-muted/40 p-0.5" role="tablist" aria-label="Разделы доступа пользователя">
      {ACCESS_USER_DETAIL_TABS.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          aria-selected={tab === t.id}
          className={cn(
            "rounded-md px-2.5 py-1 text-xs transition-colors",
            tab === t.id ? "bg-background font-semibold text-foreground shadow-sm ring-1 ring-border" : "text-muted-foreground hover:text-foreground"
          )}
          onClick={() => onTab(t.id)}
        >
          {t.label}
        </button>
      ))}
    </nav>
  );
}

function useLoginLockRemainingLabel(lockedUntilIso: string | null | undefined, loginLocked: boolean | undefined) {
  const untilMs = lockedUntilIso ? Date.parse(lockedUntilIso) : NaN;
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!loginLocked || !Number.isFinite(untilMs)) return;
    const timer = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [loginLocked, untilMs]);

  if (!loginLocked) return null;
  void tick;
  const leftMs = Number.isFinite(untilMs) ? remainingLockMs(untilMs) : 0;
  if (leftMs <= 0) return "блокировка входа";
  return `блокировка · осталось ${formatLockRemainingShortRu(leftMs)}`;
}

export function AccessUserDetailHeader({ vm, onBack }: { vm: AccessUserDetailVm; onBack?: () => void }) {
  const user = vm.user!;
  const controls = vm.userAccountControls;
  const treeQ = useAccessOperationsTree(vm.tenantSlug);
  const matrix = vm.detailQ.data?.matrix;
  const opsCount = useMemo(() => {
    if (!treeQ.data || !matrix) return null;
    const eff = new Set(matrix.filter((r) => r.effective).map((r) => r.key));
    return treeKeys(treeQ.data).filter((k) => eff.has(k)).length;
  }, [treeQ.data, matrix]);
  const active = user.status === "active";
  const detailUser = vm.detailQ.data?.user;
  const loginLocked = detailUser?.login_locked === true;
  const lockLabel = useLoginLockRemainingLabel(detailUser?.locked_until, loginLocked);
  const canUnlock =
    loginLocked && (vm.detailQ.data?.actor?.can_edit_user !== false) && Boolean(controls || vm.detailQ.data?.actor?.is_admin);

  return (
    <div className="shrink-0 rounded-xl border border-border/70 bg-card">
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-start gap-2">
          {onBack ? (
            <Button type="button" size="sm" variant="ghost" className="h-8 w-8 shrink-0 p-0" onClick={onBack} aria-label="Назад к списку пользователей">
              <ArrowLeft className="h-4 w-4" aria-hidden />
            </Button>
          ) : null}
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold leading-tight">
              {user.full_name || user.login}
            </h2>
            <dl className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <div className="flex gap-1">
                <dt>Логин:</dt>
                <dd className="font-medium text-foreground">{user.login}</dd>
              </div>
              <div className="flex gap-1">
                <dt>Роль:</dt>
                <dd className="font-medium text-foreground">{accessRoleLabel(user.role)}</dd>
              </div>
              <div className="flex gap-1">
                <dt>Операций:</dt>
                <dd className="font-medium tabular-nums text-foreground">{opsCount ?? "…"}</dd>
              </div>
              <div className="flex items-center gap-1">
                <dt className="sr-only">Статус</dt>
                <dd>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-medium",
                      active
                        ? "bg-[var(--salec-color-soft-success)] text-[var(--salec-color-status-success)]"
                        : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200"
                    )}
                  >
                    {active ? "Активный" : "Неактивный"}
                  </span>
                </dd>
              </div>
              {lockLabel ? (
                <div className="flex items-center gap-1">
                  <dt className="sr-only">Блокировка входа</dt>
                  <dd>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-100">
                      {lockLabel}
                    </span>
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>
        </div>
        {controls || canUnlock ? (
          <div className="flex shrink-0 flex-wrap gap-2">
            {canUnlock ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 gap-1 border-amber-300 text-xs text-amber-900 hover:bg-amber-50 dark:border-amber-700 dark:text-amber-100 dark:hover:bg-amber-950"
                disabled={vm.unlockLoginMut.isPending}
                onClick={() => void vm.unlockLoginMut.mutateAsync()}
                title="Снять блокировку входа после неудачных попыток"
              >
                <Unlock className="h-3.5 w-3.5" aria-hidden />
                Разблокировать вход
              </Button>
            ) : null}
            {controls ? (
              <>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 gap-1 text-xs"
                  disabled={controls.resetPending}
                  onClick={() => void controls.onReset(user.id)}
                  title="Сбросить персональные права к роли по умолчанию"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                  Сбросить к роли
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className={cn("h-8 text-xs text-white", active ? "bg-rose-600 hover:bg-rose-700" : "bg-[var(--salec-color-status-success)] hover:bg-[color-mix(in_srgb,var(--salec-color-status-success)_85%,black)]")}
                  disabled={controls.togglePending}
                  onClick={controls.onToggle}
                >
                  {active ? "Деактивировать" : "Активировать"}
                </Button>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
