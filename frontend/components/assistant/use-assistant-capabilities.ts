"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { CapabilityFlag } from "@/components/assistant/prompt-access";

type CapabilitiesResponse = {
  capabilities?: Array<{ id: string; allowed: boolean }>;
};

export function useAssistantCapabilities(slug: string | null): CapabilityFlag[] | null {
  const [caps, setCaps] = useState<CapabilityFlag[] | null>(null);

  useEffect(() => {
    if (!slug) {
      setCaps(null);
      return;
    }
    let cancelled = false;
    void api
      .get<CapabilitiesResponse>(`/api/${slug}/ai/capabilities`)
      .then((res) => {
        if (cancelled) return;
        const rows = res.data.capabilities ?? [];
        setCaps(rows.map((row) => ({ id: row.id, allowed: Boolean(row.allowed) })));
      })
      .catch(() => {
        if (!cancelled) setCaps([]);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  return caps;
}
