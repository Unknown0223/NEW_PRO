"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import {
  AI_USAGE_EVENT,
  type AiHistoryItem,
  type AiLimits,
  type AiQuotaState,
  type AiUsageKind
} from "@/components/assistant/types";

type UsageState = Record<AiUsageKind, AiQuotaState> | null;

type CapabilitiesResponse = {
  limits?: AiLimits;
  usage?: UsageState;
};

type HistoryResponse = {
  items?: AiHistoryItem[];
  total?: number;
  scope?: "mine" | "all";
  canSeeAll?: boolean;
};

export type AssistantGovernance = {
  limits: AiLimits | null;
  usage: UsageState;
  history: AiHistoryItem[];
  historyTotal: number;
  scope: "mine" | "all";
  canSeeAll: boolean;
  loading: boolean;
  refresh: () => void;
  setScope: (scope: "mine" | "all") => void;
};

const EMPTY: AiLimits = { ask: 0, write: 0, voice: 0, export: 0 };

/**
 * Kunlik chegaralar, joriy sarf va foydalanish tarixi.
 *
 * Sarf `capabilities` javobidan olinadi (bitta so‘rov), tarix esa alohida
 * `GET /ai/history` dan — oddiy foydalanuvchi faqat o‘z akkaunti yozuvlarini
 * ko‘radi, admin `scope = all` bilan butun jamoani ko‘radi.
 */
export function useAssistantGovernance(slug: string | null): AssistantGovernance {
  const [limits, setLimits] = useState<AiLimits | null>(null);
  const [usage, setUsage] = useState<UsageState>(null);
  const [history, setHistory] = useState<AiHistoryItem[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [scope, setScope] = useState<"mine" | "all">("mine");
  const [canSeeAll, setCanSeeAll] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tick, setTick] = useState(0);

  const refresh = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    if (!slug) return;
    let alive = true;
    setLoading(true);
    void (async () => {
      try {
        const [caps, hist] = await Promise.all([
          api.get<CapabilitiesResponse>(`/api/${slug}/ai/capabilities`),
          api.get<HistoryResponse>(`/api/${slug}/ai/history`, {
            params: { limit: 12, mine: scope === "mine" ? 1 : 0 }
          })
        ]);
        if (!alive) return;
        setLimits(caps.data.limits ?? EMPTY);
        setUsage(caps.data.usage ?? null);
        setHistory(hist.data.items ?? []);
        setHistoryTotal(hist.data.total ?? 0);
        setCanSeeAll(hist.data.canSeeAll === true);
        if (hist.data.scope && hist.data.scope !== scope) setScope(hist.data.scope);
      } catch {
        /* cheklovlar ko‘rinmasa ham yordamchi ishlashda davom etadi */
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [slug, scope, tick]);

  useEffect(() => {
    const onUsage = () => refresh();
    window.addEventListener(AI_USAGE_EVENT, onUsage);
    return () => window.removeEventListener(AI_USAGE_EVENT, onUsage);
  }, [refresh]);

  return {
    limits,
    usage,
    history,
    historyTotal,
    scope,
    canSeeAll,
    loading,
    refresh,
    setScope
  };
}
