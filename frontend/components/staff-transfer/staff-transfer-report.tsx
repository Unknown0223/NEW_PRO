"use client";

import { FormField, LoadingState } from "@/components/design-system";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { api } from "@/lib/api";
import { accessRoleLabel } from "@/lib/access-role-label";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { StaffTransferDateField, staffTransferToday } from "./staff-transfer-date-field";
import { formatStaffTransferDate } from "./staff-transfer-ui";

type Row = { id: number; user_name: string; from_role: string; to_role: string; effective_date: string };

/** Kadrlar harakati: davr ichida kuchga kirgan o'tkazishlar. */
export function StaffTransferReport({ tenantSlug }: { tenantSlug: string }) {
  const today = staffTransferToday();
  const [from, setFrom] = useState(`${today.slice(0, 8)}01`);
  const [to, setTo] = useState(today);
  const q = useQuery({
    queryKey: ["staff-transfer-report", tenantSlug, from, to],
    enabled: Boolean(tenantSlug && from && to),
    queryFn: async () =>
      (await api.get<{ data: Row[] }>(`/api/${tenantSlug}/staff-transfers/report`, { params: { from, to } })).data.data
  });

  return (
    <Card className="hover:shadow-sm">
      <CardHeader>
        <CardTitle>Движение кадров</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-3 sm:grid-cols-2 lg:max-w-xl">
          <FormField id="st-report-from" label="С даты">
            <StaffTransferDateField value={from} onChange={setFrom} />
          </FormField>
          <FormField id="st-report-to" label="По дату">
            <StaffTransferDateField value={to} onChange={setTo} />
          </FormField>
        </div>
        {q.isLoading && <LoadingState />}
        {(q.data ?? []).length > 0 && (
          <ul className="divide-y divide-border/70 rounded-lg border border-border/70">
            {(q.data ?? []).map((r) => (
              <li key={r.id} className="px-3 py-2 text-sm">
                <span className="text-muted-foreground">{formatStaffTransferDate(r.effective_date)}</span>
                {" · "}
                {r.user_name} — {accessRoleLabel(r.from_role)} → {accessRoleLabel(r.to_role)}
              </li>
            ))}
          </ul>
        )}
        {q.data?.length === 0 && <EmptyState title="За период переводов нет" />}
      </CardContent>
    </Card>
  );
}
