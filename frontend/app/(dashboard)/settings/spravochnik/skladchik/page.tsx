"use client";

import { useAuthStore, useAuthStoreHydrated } from "@/lib/auth-store";
import { SkladchikWorkspace } from "@/components/staff/skladchik-workspace";

export default function SkladchikSpravochnikPage() {
  const tenantSlug = useAuthStore((s) => s.tenantSlug);
  const hydrated = useAuthStoreHydrated();

  if (!hydrated || !tenantSlug) {
    return <p className="text-sm text-muted-foreground">Загрузка сессии…</p>;
  }

  return <SkladchikWorkspace tenantSlug={tenantSlug} />;
}
