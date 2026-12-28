"use client";

import { ClientVisitPlannerWorkspace } from "@/components/clients/visit-planner/client-visit-planner-workspace";
import { PageHeader } from "@/components/dashboard/page-header";
import { PageShell } from "@/components/dashboard/page-shell";

export default function ClientsVisitPlannerPage() {
  return (
    <PageShell className="flex min-h-0 flex-1 flex-col space-y-0 bg-transparent p-0 pb-0">
      <div className="shrink-0 px-4 pb-3 pt-5 sm:px-6">
        <PageHeader
          headingId="clients-visit-planner-title"
          className="border-0 pb-0"
          title="Планировщик визитов"
          description="Назначение агентов, дней визита и территорий на карте"
        />
      </div>
      <div className="relative min-h-0 w-full flex-1">
        <ClientVisitPlannerWorkspace />
      </div>
    </PageShell>
  );
}
