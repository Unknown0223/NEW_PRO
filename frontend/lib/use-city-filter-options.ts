"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuthStore, useAuthStoreHydrated } from "@/lib/auth-store";
import { STALE } from "@/lib/query-stale";
import type { CityFilterOption } from "@/lib/city-filter-picker";

/** Shahar kodi → nom. Hisobot filtrlari `city_options`siz kelganda ishlatiladi. */
export function useCityFilterOptions(): CityFilterOption[] {
  const tenantSlug = useAuthStore((s) => s.tenantSlug);
  const hydrated = useAuthStoreHydrated();
  const q = useQuery({
    queryKey: ["city-filter-options", tenantSlug],
    enabled: Boolean(tenantSlug) && hydrated,
    staleTime: STALE.reference,
    queryFn: async () => {
      const { data } = await api.get<{ city_options?: CityFilterOption[] }>(
        `/api/${tenantSlug}/clients/references`
      );
      return data.city_options ?? [];
    }
  });
  return q.data ?? [];
}
