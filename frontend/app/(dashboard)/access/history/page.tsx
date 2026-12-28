"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";
import { useAuthStore, useAuthStoreHydrated, useEffectiveRole } from "@/lib/auth-store";
import { AccessHistoryWorkspace } from "@/components/access/access-history-workspace";
import { AccessDeniedBanner } from "@/components/access/access-denied-banner";
import { PageHeader } from "@/components/dashboard/page-header";
import { useAccessModuleGate } from "@/lib/use-access-module-gate";

export default function AccessHistoryPage() {
  const tenantSlug = useAuthStore((s) => s.tenantSlug);
  const hydrated = useAuthStoreHydrated();
  const role = useEffectiveRole();
  const gate = useAccessModuleGate(tenantSlug, role);
  if (!hydrated || !tenantSlug) return <p className="text-sm text-muted-foreground">Загрузка...</p>;
  if (gate.isLoading) return <p className="text-sm text-muted-foreground">Загрузка...</p>;
  if (!gate.allowed) {
    return (
      <AccessDeniedBanner
        resource="Доступ · История"
        message="Недостаточно прав для раздела «Доступ» (нужны admin или access.upravlenie.view)."
        secondaryHref="/access"
        secondaryLabel="Доступ"
      />
    );
  }

  return (
    <div className="flex min-h-0 w-full flex-col gap-4 px-3 pb-4 pt-4 sm:px-4 lg:px-6">
      <PageHeader
        headingId="access-history-title"
        title={
          <span className="inline-flex min-w-0 items-start gap-2">
            <Link
              href="/access"
              className={cn(
                buttonVariants({ variant: "outline", size: "icon" }),
                "mt-0.5 h-8 w-8 shrink-0 no-underline"
              )}
              aria-label="Назад к разделу «Доступ»"
              title="Доступ"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <span className="min-w-0">История изменения доступов</span>
          </span>
        }
        description="Журнал действий с правами и областями доступа — фильтр, поиск и выгрузка в Excel."
      />
      <AccessHistoryWorkspace tenantSlug={tenantSlug} />
    </div>
  );
}
