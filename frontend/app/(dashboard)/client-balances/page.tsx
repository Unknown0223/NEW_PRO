"use client";

import { ClientBalancesWorkspace } from "@/components/client-balances/client-balances-workspace";
import { LoadingState } from "@/components/design-system/loading-state";
import { Suspense } from "react";

export default function ClientBalancesPage() {
  return (
    <Suspense fallback={<LoadingState className="p-4" label="Загрузка…" />}>
      <ClientBalancesWorkspace />
    </Suspense>
  );
}
