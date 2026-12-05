"use client";

import { useEffect, useState } from "react";
import { Lock, Unlock } from "lucide-react";
import { isAxiosError } from "axios";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/lib/use-permissions";
import { ACCESS_MODULE_VIEW_KEY } from "@/components/access/access-workspace.shared";
import {
  formatLockRemainingShortRu,
  remainingLockMs
} from "@/lib/login-lockout-message";

type Props = {
  tenantSlug: string;
  userId: number;
  loginLocked: boolean;
  lockedUntil: string | null | undefined;
  onUnlocked?: () => void;
};

/** Sariq qulf → bosilsa ochiladi (yashil); timer faqat qulflanganda. */
export function WorkSlotLoginLockControl({
  tenantSlug,
  userId,
  loginLocked,
  lockedUntil,
  onUnlocked
}: Props) {
  const perms = usePermissions();
  const canUnlock = perms.has(ACCESS_MODULE_VIEW_KEY);
  const [locked, setLocked] = useState(loginLocked);
  const [until, setUntil] = useState(lockedUntil ?? null);
  const [pending, setPending] = useState(false);
  const [tick, setTick] = useState(0);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setLocked(loginLocked);
    setUntil(lockedUntil ?? null);
  }, [loginLocked, lockedUntil, userId]);

  const untilMs = until ? Date.parse(until) : NaN;
  useEffect(() => {
    if (!locked || !Number.isFinite(untilMs)) return;
    const timer = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [locked, untilMs]);

  void tick;
  const leftMs = locked && Number.isFinite(untilMs) ? remainingLockMs(untilMs) : 0;
  const timerLabel = locked && leftMs > 0 ? formatLockRemainingShortRu(leftMs) : null;

  const unlock = async () => {
    if (!locked || !canUnlock || pending) return;
    setPending(true);
    setErr(null);
    try {
      await api.post(`/api/${tenantSlug}/access/users/${userId}/unlock-login`);
      setLocked(false);
      setUntil(null);
      onUnlocked?.();
    } catch (e: unknown) {
      if (isAxiosError(e) && e.response?.status === 403) setErr("Нет права");
      else setErr("Ошибка");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
      <button
        type="button"
        className={cn(
          "inline-flex h-6 w-6 items-center justify-center rounded-md border transition-colors",
          locked
            ? "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100"
            : "border-[color-mix(in_srgb,var(--salec-color-status-success)_35%,transparent)] bg-[var(--salec-color-soft-success)] text-[var(--salec-color-status-success)]"
        )}
        title={
          locked
            ? canUnlock
              ? "Снять блокировку входа"
              : "Вход заблокирован"
            : "Вход открыт"
        }
        aria-label={locked ? "Снять блокировку входа" : "Вход открыт"}
        disabled={!locked || !canUnlock || pending}
        onClick={(e) => {
          e.stopPropagation();
          void unlock();
        }}
      >
        {locked ? <Lock className="h-3.5 w-3.5" aria-hidden /> : <Unlock className="h-3.5 w-3.5" aria-hidden />}
      </button>
      {timerLabel ? (
        <span className="tabular-nums text-[10px] font-medium text-amber-800 dark:text-amber-200">
          {timerLabel}
        </span>
      ) : null}
      {err ? <span className="text-[10px] text-rose-700">{err}</span> : null}
    </div>
  );
}
