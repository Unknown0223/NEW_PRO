"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";

export type QuotaKind = "ask" | "write" | "voice" | "export";

export type QuotaUsage = {
  kind: QuotaKind;
  used: number;
  limit: number;
  remaining: number;
  percent: number;
  nearLimit: boolean;
};

export type QuotaLimits = Record<QuotaKind, number>;

export type AssistantQuota = {
  limits: QuotaLimits | null;
  /** Oylik chegaralar (Faza 2.1). */
  monthly: QuotaLimits | null;
  usage: Record<QuotaKind, QuotaUsage> | null;
  monthUsage: Record<QuotaKind, QuotaUsage> | null;
  warnings: Array<{ kind: QuotaKind; text: string }>;
  /** `assistant.history.view` — jamoaning butun tarixini ko‘rish. */
  historyAll: boolean;
};

type CapabilitiesResponse = {
  limits?: QuotaLimits | null;
  monthly?: QuotaLimits | null;
  usage?: Record<QuotaKind, QuotaUsage> | null;
  monthUsage?: Record<QuotaKind, QuotaUsage> | null;
  warnings?: Array<{ kind: QuotaKind; text: string }>;
  features?: { historyAll?: boolean };
};

const EMPTY: AssistantQuota = {
  limits: null,
  monthly: null,
  usage: null,
  monthUsage: null,
  warnings: [],
  historyAll: false
};

/** Har safar sarf o‘zgarganda rail’ni yangilash uchun event nomi. */
export const AI_QUOTA_EVENT = "ai:quota-changed";

export function notifyQuotaChanged(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(AI_QUOTA_EVENT));
}

/**
 * Kunlik chegara va sarf holati (`GET /ai/capabilities` dan).
 *
 * Savol yoki tasdiqlashdan keyin `notifyQuotaChanged()` chaqiriladi —
 * panel yangilanadi.
 */
export function useAssistantQuota(slug: string | null): AssistantQuota {
  const [state, setState] = useState<AssistantQuota>(EMPTY);

  const load = useCallback(() => {
    if (!slug) {
      setState(EMPTY);
      return;
    }
    let cancelled = false;
    void api
      .get<CapabilitiesResponse>(`/api/${slug}/ai/capabilities`)
      .then((res) => {
        if (cancelled) return;
        setState({
          limits: res.data.limits ?? null,
          monthly: res.data.monthly ?? null,
          usage: res.data.usage ?? null,
          monthUsage: res.data.monthUsage ?? null,
          warnings: res.data.warnings ?? [],
          historyAll: Boolean(res.data.features?.historyAll)
        });
      })
      .catch(() => {
        if (!cancelled) setState(EMPTY);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  useEffect(() => load(), [load]);

  useEffect(() => {
    const onChange = () => load();
    window.addEventListener(AI_QUOTA_EVENT, onChange);
    return () => window.removeEventListener(AI_QUOTA_EVENT, onChange);
  }, [load]);

  return state;
}
