"use client";

import { useEffect, useState } from "react";
import {
  formatLockRemainingShortRu,
  remainingLockMs
} from "@/lib/login-lockout-message";

/** Qulf muddati — har soniyada yangilanadigan qisqa yorliq. */
export function useLoginLockRemainingLabel(
  lockedUntilIso: string | null | undefined,
  loginLocked: boolean | undefined
): string | null {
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
