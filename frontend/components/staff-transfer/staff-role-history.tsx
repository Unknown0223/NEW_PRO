"use client";

import { StatusBadge } from "@/components/design-system";
import { api } from "@/lib/api";
import { accessRoleLabel } from "@/lib/access-role-label";
import { useQuery } from "@tanstack/react-query";
import { formatStaffTransferDate } from "./staff-transfer-ui";

type Row = { id: number; from_role: string; to_role: string; effective_date: string };

/** Xodim kartasi: rol tarixi lentasi. */
export function StaffRoleHistoryRibbon({ tenantSlug, userId }: { tenantSlug: string; userId: number }) {
  const q = useQuery({
    queryKey: ["staff-role-history", tenantSlug, userId],
    enabled: Boolean(tenantSlug && userId),
    queryFn: async () =>
      (await api.get<{ data: Row[] }>(`/api/${tenantSlug}/staff-transfers/history/${userId}`)).data.data
  });
  if (q.isError || !q.data?.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border/60 px-4 py-2 text-xs text-muted-foreground">
      <span className="font-medium text-foreground">История ролей</span>
      {q.data.map((r) => (
        <StatusBadge key={r.id} tone="neutral">
          {formatStaffTransferDate(r.effective_date)}: {accessRoleLabel(r.from_role)} → {accessRoleLabel(r.to_role)}
        </StatusBadge>
      ))}
    </div>
  );
}
