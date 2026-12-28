"use client";

import { PageHeader } from "@/components/dashboard/page-header";
import { PageShell } from "@/components/dashboard/page-shell";
import { ErrorState, LoadingState, StatusBadge } from "@/components/design-system";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { accessRoleLabel } from "@/lib/access-role-label";
import { useAuthStore } from "@/lib/auth-store";
import { decodeAccessTokenUserId } from "@/lib/me-permissions";
import { usePermissions } from "@/lib/use-permissions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { StaffTransferCreate, transferErrorText } from "./staff-transfer-create";
import { StaffTransferReport } from "./staff-transfer-report";
import { STATUS_RU, type TransferRequest } from "./staff-transfer-types";
import { formatStaffTransferDate, transferStatusTone } from "./staff-transfer-ui";

/** «Перевод сотрудника»: список заявок, создание (HR), решение утверждающего. */
export function StaffTransfersWorkspace() {
  const tenantSlug = useAuthStore((s) => s.tenantSlug) ?? "";
  const userId = decodeAccessTokenUserId(useAuthStore((s) => s.accessToken));
  const perms = usePermissions();
  const qc = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [comment, setComment] = useState<Record<number, string>>({});
  const [err, setErr] = useState<string | null>(null);

  const can = (k: string) => perms.has(k);
  const list = useQuery({
    queryKey: ["staff-transfers", tenantSlug],
    enabled: Boolean(tenantSlug),
    queryFn: async () => (await api.get<{ data: TransferRequest[] }>(`/api/${tenantSlug}/staff-transfers`)).data.data
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["staff-transfers", tenantSlug] });
  const decide = useMutation({
    mutationFn: async (v: { id: number; decision: "approve" | "return" }) =>
      api.post(`/api/${tenantSlug}/staff-transfers/${v.id}/${v.decision}`, { comment: comment[v.id] ?? "" }),
    onSuccess: async () => {
      setErr(null);
      await refresh();
    },
    onError: (e) => setErr(transferErrorText(e))
  });
  const cancel = useMutation({
    mutationFn: async (id: number) => api.post(`/api/${tenantSlug}/staff-transfers/${id}/cancel`),
    onSuccess: refresh,
    onError: (e) => setErr(transferErrorText(e))
  });
  const resubmit = useMutation({
    mutationFn: async (id: number) => api.post(`/api/${tenantSlug}/staff-transfers/${id}/resubmit`),
    onSuccess: refresh,
    onError: (e) => setErr(transferErrorText(e))
  });

  return (
    <PageShell>
      <PageHeader
        headingId="staff-transfers-title"
        title="Перевод сотрудника"
        description="Заявки на смену роли, согласование по цепочке руководителей и движение кадров."
        actions={
          can("staff.perevody.create") ? (
            <Button type="button" onClick={() => setCreating((v) => !v)}>
              {creating ? "Закрыть" : "Новая заявка"}
            </Button>
          ) : null
        }
      />
      {creating && <StaffTransferCreate tenantSlug={tenantSlug} onDone={() => setCreating(false)} />}
      {err && <ErrorState message={err} />}
      {list.isLoading && <LoadingState />}
      {list.isError && (
        <ErrorState message="Не удалось загрузить заявки" onRetry={() => void list.refetch()} />
      )}
      <div className="space-y-3">
        {(list.data ?? []).map((r) => {
          const approvedSteps = new Set(r.approvals.filter((a) => !a.voided_at && a.decision === "approve").map((a) => a.step));
          const nextStep = r.approval_mode === "all" ? r.chain.find((c) => !approvedSteps.has(c.step)) : null;
          const myTurn =
            r.status === "pending" &&
            can("staff.perevody.approve") &&
            r.chain.some((c) => c.user_id === userId) &&
            (r.approval_mode === "any" || nextStep?.user_id === userId);
          return (
            <Card key={r.id} className="hover:shadow-sm">
              <CardContent className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{r.user_name}</span>
                  <span className="text-sm text-muted-foreground">
                    {accessRoleLabel(r.from_role)} → {accessRoleLabel(r.to_role)}
                  </span>
                  <StatusBadge tone={transferStatusTone(r.status)}>{STATUS_RU[r.status]}</StatusBadge>
                  <span className="text-sm text-muted-foreground">с {formatStaffTransferDate(r.effective_date)}</span>
                </div>
                <p className="text-sm">Причина: {r.reason}</p>
                <p className="text-sm text-muted-foreground">
                  Цепочка: {r.chain.map((c) => `${c.name}${approvedSteps.has(c.step) ? " ✓" : ""}`).join(" → ")}
                  {r.approval_mode === "any" ? " (достаточно одного)" : ""}
                </p>
                {r.approvals.map((a) => (
                  <p key={a.id} className={a.voided_at ? "text-sm text-muted-foreground line-through" : "text-sm"}>
                    {r.chain.find((c) => c.user_id === a.approver_user_id)?.name ?? ""}:{" "}
                    {a.decision === "approve" ? "утвердил" : "вернул"} — {a.comment}
                  </p>
                ))}
                {myTurn && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      className="min-w-64 flex-1"
                      placeholder="Комментарий (обязательно)"
                      value={comment[r.id] ?? ""}
                      onChange={(e) => setComment({ ...comment, [r.id]: e.target.value })}
                    />
                    <Button type="button" disabled={decide.isPending} onClick={() => decide.mutate({ id: r.id, decision: "approve" })}>
                      Утвердить
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={decide.isPending}
                      onClick={() => decide.mutate({ id: r.id, decision: "return" })}
                    >
                      Вернуть
                    </Button>
                  </div>
                )}
                {r.status === "pending" && can("staff.perevody.update") && (
                  <Button type="button" variant="destructive" size="sm" onClick={() => cancel.mutate(r.id)}>
                    Отменить заявку
                  </Button>
                )}
                {r.status === "returned" && can("staff.perevody.update") && (
                  <Button type="button" size="sm" disabled={resubmit.isPending} onClick={() => resubmit.mutate(r.id)}>
                    Отправить повторно
                  </Button>
                )}
              </CardContent>
            </Card>
          );
        })}
        {list.data?.length === 0 && !creating && (
          <EmptyState title="Заявок нет" description="Создайте заявку, чтобы начать перевод сотрудника." />
        )}
      </div>
      {can("staff.perevody.view") && <StaffTransferReport tenantSlug={tenantSlug} />}
    </PageShell>
  );
}
