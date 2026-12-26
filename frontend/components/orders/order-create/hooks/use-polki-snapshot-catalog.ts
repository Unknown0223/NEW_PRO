"use client";

import { api } from "@/lib/api";
import { STALE } from "@/lib/query-stale";
import { useQuery } from "@tanstack/react-query";

type ProductOpt = { id: number; name: string };

/** Shartsiz bonus: agent/ombor kesimidan tashqari butun katalog. */
export function usePolkiSnapshotCatalog(tenantSlug: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ["polki-snapshot-catalog", tenantSlug],
    enabled: Boolean(tenantSlug) && enabled,
    staleTime: STALE.list,
    queryFn: async () => {
      const out: ProductOpt[] = [];
      let page = 1;
      const limit = 200;
      for (;;) {
        const { data } = await api.get<{ data: ProductOpt[]; total: number }>(
          `/api/${tenantSlug}/products?page=${page}&limit=${limit}&is_active=true`
        );
        const rows = data.data ?? [];
        for (const p of rows) {
          if (p.id > 0) out.push({ id: p.id, name: p.name });
        }
        if (out.length >= (data.total ?? out.length) || rows.length < limit) break;
        page += 1;
      }
      return out;
    }
  });
}
