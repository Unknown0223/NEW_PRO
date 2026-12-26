"use client";

import { PageHeader } from "@/components/dashboard/page-header";
import { PageShell } from "@/components/dashboard/page-shell";
import { FormField, LoadingState } from "@/components/design-system";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FilterSearchableSelect } from "@/components/ui/filter-searchable-select";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { getUserFacingError } from "@/lib/error-utils";
import { accessRoleLabel } from "@/lib/access-role-label";
import { staffPickerDisplayName } from "@/lib/person-display";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { TransferSettings } from "./staff-transfer-types";
import { staffTransferApproverRoles, staffTransferApproversForRole, staffTransferRoleOptions } from "./staff-transfer-ui";

const ROLE_OPTIONS = staffTransferRoleOptions();

const roleLabel = (v: string) => ROLE_OPTIONS.find((o) => o.value === v)?.label ?? accessRoleLabel(v);

/** Настройки перевода: разрешённые переходы, роли утверждающих, испытательный срок по ролям. */
export function StaffTransferSettings() {
  const tenantSlug = useAuthStore((s) => s.tenantSlug);
  const qc = useQueryClient();
  const [draft, setDraft] = useState<TransferSettings | null>(null);
  const [from, setFrom] = useState("agent");
  const [to, setTo] = useState("supervisor");
  const [approverRole, setApproverRole] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["staff-transfer-settings", tenantSlug],
    enabled: Boolean(tenantSlug),
    queryFn: async () => (await api.get<{ data: TransferSettings }>(`/api/${tenantSlug}/settings/staff-transfers`)).data.data
  });
  const view = draft ?? query.data ?? null;
  const people = useQuery({
    queryKey: ["staff-transfer-options", tenantSlug],
    enabled: Boolean(tenantSlug),
    queryFn: async () =>
      (await api.get<{ data: { users: { id: number; name: string; role: string }[]; managers?: { id: number; name: string; role: string }[] } }>(`/api/${tenantSlug}/staff-transfers/options`)).data.data
  });

  const save = useMutation({
    mutationFn: async (body: TransferSettings) =>
      (await api.put<{ data: TransferSettings }>(`/api/${tenantSlug}/settings/staff-transfers`, body)).data.data,
    onSuccess: async (data) => {
      setDraft(data);
      setMsg("Сохранено");
      await qc.invalidateQueries({ queryKey: ["staff-transfer-settings", tenantSlug] });
    },
    onError: (e) => setMsg(getUserFacingError(e))
  });

  if (!view) {
    return (
      <PageShell>
        <LoadingState />
      </PageShell>
    );
  }
  const set = (patch: Partial<TransferSettings>) => setDraft({ ...view, ...patch });

  return (
    <PageShell>
      <PageHeader
        headingId="staff-transfer-settings-title"
        title="Настройки перевода сотрудника"
        description="Разрешённые переходы ролей, кто утверждает заявки и испытательный срок."
      />

      <Card className="hover:shadow-sm">
        <CardHeader>
          <CardTitle>Разрешённые переходы</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <FormField id="st-from" label="С роли" className="min-w-[12rem]">
              <FilterSearchableSelect
                emptyLabel="С роли"
                includeEmptyOption={false}
                value={from}
                onValueChange={setFrom}
                options={ROLE_OPTIONS}
              />
            </FormField>
            <span className="pb-2 text-muted-foreground">→</span>
            <FormField id="st-to" label="На роль" className="min-w-[12rem]">
              <FilterSearchableSelect
                emptyLabel="На роль"
                includeEmptyOption={false}
                value={to}
                onValueChange={setTo}
                options={ROLE_OPTIONS}
              />
            </FormField>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (from === to || view.allowed_transitions.some((t) => t.from === from && t.to === to)) return;
                set({ allowed_transitions: [...view.allowed_transitions, { from, to }] });
              }}
            >
              Добавить
            </Button>
          </div>
          {view.allowed_transitions.length === 0 ? (
            <EmptyState title="Переходы не настроены" description="Добавьте хотя бы один разрешённый переход." />
          ) : (
            <ul className="divide-y divide-border/70 rounded-lg border border-border/70">
              {view.allowed_transitions.map((t) => (
                <li key={`${t.from}-${t.to}`} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                  <span>
                    {roleLabel(t.from)} → {roleLabel(t.to)}
                  </span>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() =>
                      set({ allowed_transitions: view.allowed_transitions.filter((x) => x.from !== t.from || x.to !== t.to) })
                    }
                  >
                    Удалить
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card className="hover:shadow-sm">
        <CardHeader>
          <CardTitle>Роли утверждающих</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {ROLE_OPTIONS.filter((o) => o.value !== "hr").map((o) => (
              <label key={o.value} className="flex items-center gap-2 rounded-lg border border-border/70 px-3 py-2 text-sm">
                <input
                  type="checkbox"
                  checked={view.approver_roles.includes(o.value)}
                  onChange={(e) =>
                    set({
                      approver_roles: e.target.checked
                        ? [...view.approver_roles, o.value]
                        : view.approver_roles.filter((r) => r !== o.value)
                    })
                  }
                />
                {o.label}
              </label>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="hover:shadow-sm">
        <CardHeader>
          <CardTitle>Отдельные утверждающие</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <FormField id="st-approver-role" label="Роль" className="max-w-sm">
            <FilterSearchableSelect
              emptyLabel="Роль"
              value={approverRole}
              onValueChange={setApproverRole}
              options={staffTransferApproverRoles(
                people.data?.managers ?? people.data?.users ?? [],
                ROLE_OPTIONS.map((o) => o.value)
              ).map((role) => ({ value: role, label: roleLabel(role) }))}
            />
          </FormField>
          {approverRole ? (
            <div className="grid max-h-56 gap-2 overflow-auto sm:grid-cols-2 lg:grid-cols-3">
              {staffTransferApproversForRole(people.data?.managers ?? people.data?.users ?? [], approverRole).map((u) => (
                <label key={u.id} className="flex items-center gap-2 rounded-lg border border-border/70 px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={view.approver_user_ids.includes(u.id)}
                    onChange={(e) =>
                      set({
                        approver_user_ids: e.target.checked
                          ? [...view.approver_user_ids, u.id]
                          : view.approver_user_ids.filter((id) => id !== u.id)
                      })
                    }
                  />
                  {staffPickerDisplayName(u)}
                </label>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Сначала выберите роль — появятся только связанные сотрудники.</p>
          )}
        </CardContent>
      </Card>

      <Card className="hover:shadow-sm">
        <CardHeader>
          <CardTitle>Испытательный срок (дней) по новой роли</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {ROLE_OPTIONS.map((o) => (
              <FormField key={o.value} id={`st-prob-${o.value}`} label={o.label}>
                <Input
                  type="number"
                  min={0}
                  max={365}
                  value={view.probation_days_by_role[o.value] ?? 0}
                  onChange={(e) =>
                    set({
                      probation_days_by_role: {
                        ...view.probation_days_by_role,
                        [o.value]: Math.max(0, Math.min(365, Number(e.target.value) || 0))
                      }
                    })
                  }
                />
              </FormField>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center gap-3">
        <Button type="button" disabled={save.isPending} onClick={() => save.mutate(view)}>
          Сохранить
        </Button>
        {msg && <span className="text-sm text-muted-foreground">{msg}</span>}
      </div>
    </PageShell>
  );
}
