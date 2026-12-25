"use client";

import { FormField } from "@/components/design-system";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FilterSearchableSelect } from "@/components/ui/filter-searchable-select";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { accessRoleLabel } from "@/lib/access-role-label";
import { staffPickerDisplayName } from "@/lib/person-display";
import { isAxiosError } from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { StaffTransferDateField, staffTransferToday } from "./staff-transfer-date-field";
import { ERROR_RU, WARNING_RU, type TransferPreview, type TransferSettings } from "./staff-transfer-types";
import { STAFF_TRANSFER_TEXTAREA_CLASS, staffTransferRoleOptions } from "./staff-transfer-ui";

type Options = {
  users: { id: number; name: string; role: string; manager_user_id: number | null; supervisor_user_id: number | null }[];
  managers?: { id: number; name: string; role: string; manager_user_id: number | null; supervisor_user_id: number | null }[];
  slots: { id: number; slot_type: string; name: string; occupied: boolean; occupant_user_id: number | null }[];
  cash_desks: { id: number; name: string }[];
};

export function transferErrorText(e: unknown): string {
  if (isAxiosError(e)) {
    const code = (e.response?.data as { error?: string } | undefined)?.error;
    if (code && ERROR_RU[code]) return ERROR_RU[code];
  }
  return "Не удалось выполнить действие";
}

const SLOT_ROLES = new Set(["agent", "collector", "expeditor", "skladchik", "supervisor", "auditor", "operator", "director", "sales_director", "manager", "regional_manager", "accountant", "warehouse_manager", "hr"]);

/** HR форма: сотрудник, новая роль, место/касса, дата, причина, тип согласования + «Что изменится». */
export function StaffTransferCreate({ tenantSlug, onDone }: { tenantSlug: string; onDone: () => void }) {
  const qc = useQueryClient();
  const [userId, setUserId] = useState<number | "">("");
  const [toRole, setToRole] = useState("");
  const [slotId, setSlotId] = useState<number | "">("");
  const [deskId, setDeskId] = useState<number | "">("");
  const [date, setDate] = useState(() => staffTransferToday());
  const [mode, setMode] = useState<"all" | "any">("all");
  const [reason, setReason] = useState("");
  const [probation, setProbation] = useState<number | "">("");
  const [managerId, setManagerId] = useState<number | "">("");
  const [preview, setPreview] = useState<TransferPreview | null>(null);
  const [webLogin, setWebLogin] = useState("");
  const [webPassword, setWebPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [kind, setKind] = useState<"transfer" | "hire" | "fire">("transfer");
  const [hireName, setHireName] = useState("");
  const [hireLogin, setHireLogin] = useState("");
  const [hirePassword, setHirePassword] = useState("");

  const options = useQuery({
    queryKey: ["staff-transfer-options", tenantSlug],
    queryFn: async () => (await api.get<{ data: Options }>(`/api/${tenantSlug}/staff-transfers/options`)).data.data
  });
  const settings = useQuery({
    queryKey: ["staff-transfer-settings", tenantSlug],
    queryFn: async () => (await api.get<{ data: TransferSettings }>(`/api/${tenantSlug}/settings/staff-transfers`)).data.data
  });

  const user = options.data?.users.find((u) => u.id === userId);
  const targets = (settings.data?.allowed_transitions ?? []).filter((t) => t.from === user?.role).map((t) => t.to);
  const slots = (options.data?.slots ?? []).filter((s) => s.slot_type === toRole && (!s.occupied || s.occupant_user_id === userId));

  const body = () => ({
    kind,
    ...(kind !== "hire" ? { user_id: userId } : {}),
    ...(kind !== "fire" ? { to_role: toRole } : {}),
    to_slot_id: SLOT_ROLES.has(toRole) && slotId !== "" ? slotId : null,
    to_cash_desk_id: toRole === "cashier" && deskId !== "" ? deskId : null,
    to_manager_user_id: managerId === "" ? null : managerId,
    effective_date: date,
    approval_mode: mode,
    reason: reason.trim() || "—",
    ...(probation === "" ? {} : { probation_days: probation }),
    ...(webLogin.trim() ? { web_login: webLogin.trim() } : {}),
    ...(webPassword ? { web_password: webPassword } : {}),
    ...(kind === "hire" ? { hire_name: hireName.trim(), hire_login: hireLogin.trim(), hire_password: hirePassword } : {})
  });

  const doPreview = useMutation({
    mutationFn: async () => (await api.post<{ data: TransferPreview }>(`/api/${tenantSlug}/staff-transfers/preview`, body())).data.data,
    onSuccess: (d) => {
      setPreview(d);
      setErr(null);
    },
    onError: (e) => setErr(transferErrorText(e))
  });
  const submit = useMutation({
    mutationFn: async () => api.post(`/api/${tenantSlug}/staff-transfers`, body()),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["staff-transfers", tenantSlug] });
      onDone();
    },
    onError: (e) => setErr(transferErrorText(e))
  });

  const needsSlot = SLOT_ROLES.has(toRole);
  const needsDesk = toRole === "cashier";
  const ready =
    reason.trim().length >= 3 &&
    (kind === "hire"
      ? hireName.trim().length >= 2 &&
        hireLogin.trim().length > 0 &&
        hirePassword.length >= 8 &&
        toRole !== "" &&
        managerId !== "" &&
        (!needsSlot || slotId !== "") &&
        (!needsDesk || deskId !== "")
      : kind === "fire"
        ? userId !== ""
        : userId !== "" &&
          toRole !== "" &&
          (!needsSlot || slotId !== "") &&
          (!needsDesk || deskId !== "") &&
          (!preview?.web_login_required || webLogin.trim().length > 0) &&
          (!preview?.web_password_required || webPassword.length >= 8));
  const blocking = (preview?.warnings ?? []).filter((w) => w !== "OPEN_ORDERS" && w !== "CLIENT_DEBT" && w !== "HAS_TEAM");
  const people = (options.data?.users ?? []).map((u) => ({
    value: String(u.id),
    label: staffPickerDisplayName(u),
    searchText: `${u.name} ${accessRoleLabel(u.role)}`
  }));
  const managers = (options.data?.managers ?? options.data?.users ?? []).map((u) => ({
    value: String(u.id),
    label: staffPickerDisplayName(u),
    searchText: `${u.name} ${accessRoleLabel(u.role)}`
  }));

  return (
    <Card className="hover:shadow-sm">
      <CardHeader>
        <CardTitle>Новая заявка на перевод</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <FormField id="st-kind" label="Тип заявки" required>
            <FilterSearchableSelect
              emptyLabel="Тип заявки"
              includeEmptyOption={false}
              searchable={false}
              value={kind}
              onValueChange={(v) => {
                setKind(v as "transfer" | "hire" | "fire");
                setPreview(null);
              }}
              options={[
                { value: "transfer", label: "Перевод" },
                { value: "hire", label: "Приём" },
                { value: "fire", label: "Увольнение" }
              ]}
            />
          </FormField>
          {kind === "hire" && (
            <>
              <FormField id="st-hire-name" label="ФИО" required>
                <Input value={hireName} onChange={(e) => setHireName(e.target.value)} />
              </FormField>
              <FormField id="st-hire-login" label="Логин" required>
                <Input value={hireLogin} onChange={(e) => setHireLogin(e.target.value)} autoComplete="off" />
              </FormField>
              <FormField id="st-hire-password" label="Пароль" required>
                <Input type="password" value={hirePassword} onChange={(e) => setHirePassword(e.target.value)} autoComplete="new-password" />
              </FormField>
            </>
          )}
          {kind !== "hire" && (
            <FormField id="st-user" label="Сотрудник" required>
              <FilterSearchableSelect
                emptyLabel="Сотрудник"
                value={userId === "" ? "" : String(userId)}
                onValueChange={(v) => {
                  setUserId(v ? Number(v) : "");
                  setToRole("");
                  setPreview(null);
                }}
                options={people}
              />
            </FormField>
          )}
          {kind !== "fire" && (
            <FormField id="st-role" label={kind === "hire" ? "Роль" : "Новая роль"} required>
              <FilterSearchableSelect
                emptyLabel="Роль"
                searchable={false}
                value={toRole}
                onValueChange={(v) => {
                  setToRole(v);
                  setSlotId("");
                  setPreview(null);
                }}
                options={(kind === "hire" ? staffTransferRoleOptions().map((o) => o.value) : targets).map((r) => ({
                  value: r,
                  label: accessRoleLabel(r)
                }))}
              />
            </FormField>
          )}
          {kind !== "fire" && needsSlot && (
            <FormField id="st-slot" label="Рабочее место" required>
              <FilterSearchableSelect
                emptyLabel="Рабочее место"
                value={slotId === "" ? "" : String(slotId)}
                onValueChange={(v) => setSlotId(v ? Number(v) : "")}
                options={slots.map((s) => ({ value: String(s.id), label: s.name }))}
              />
            </FormField>
          )}
          {kind !== "fire" && needsDesk && (
            <FormField id="st-desk" label="Касса" required>
              <FilterSearchableSelect
                emptyLabel="Касса"
                value={deskId === "" ? "" : String(deskId)}
                onValueChange={(v) => setDeskId(v ? Number(v) : "")}
                options={(options.data?.cash_desks ?? []).map((d) => ({ value: String(d.id), label: d.name }))}
              />
            </FormField>
          )}
          <FormField id="st-date" label="Дата вступления" required>
            <StaffTransferDateField value={date} onChange={setDate} />
          </FormField>
          {kind !== "fire" && (
          <FormField id="st-probation" label="Испытательный срок, дней">
            <Input
              type="number"
              min={0}
              max={365}
              value={probation}
              onChange={(e) => setProbation(e.target.value === "" ? "" : Math.max(0, Math.min(365, Number(e.target.value) || 0)))}
            />
          </FormField>
          )}
          {kind !== "fire" && (
          <FormField id="st-manager" label={kind === "hire" ? "Руководитель" : "Новый руководитель"} required={kind === "hire"}>
            <FilterSearchableSelect
              emptyLabel={kind === "hire" ? "Руководитель" : "Руководитель не меняется"}
              value={managerId === "" ? "" : String(managerId)}
              onValueChange={(v) => setManagerId(v ? Number(v) : "")}
              options={managers.filter((p) => p.value !== String(userId))}
            />
          </FormField>
          )}
          <FormField id="st-mode" label="Согласование">
            <FilterSearchableSelect
              emptyLabel="Согласование"
              includeEmptyOption={false}
              searchable={false}
              value={mode}
              onValueChange={(v) => setMode(v as "all" | "any")}
              options={[
                { value: "all", label: "Должны утвердить все (по очереди)" },
                { value: "any", label: "Достаточно одного" }
              ]}
            />
          </FormField>
        </div>
        {needsSlot && slots.length === 0 && (
          <p className="text-sm text-[var(--salec-color-status-warning)]">Свободных рабочих мест для этой роли нет</p>
        )}
        {preview?.web_login_required && (
          <FormField id="st-web-login" label="Логин для панели" required>
            <Input value={webLogin} onChange={(e) => setWebLogin(e.target.value)} autoComplete="off" />
          </FormField>
        )}
        {preview?.web_password_required && (
          <FormField id="st-web-password" label="Новый пароль для панели" required>
            <Input type="password" value={webPassword} onChange={(e) => setWebPassword(e.target.value)} autoComplete="new-password" />
          </FormField>
        )}
        <FormField id="st-reason" label="Причина перевода" required>
          <textarea
            className={STAFF_TRANSFER_TEXTAREA_CLASS}
            rows={2}
            placeholder="Причина перевода"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </FormField>
        <div className="flex flex-wrap gap-2">
          {kind === "transfer" && (
            <Button type="button" variant="outline" disabled={!ready || doPreview.isPending} onClick={() => doPreview.mutate()}>
              Что изменится
            </Button>
          )}
          <Button
            type="button"
            disabled={!ready || (kind === "transfer" && (!preview || blocking.length > 0)) || submit.isPending}
            onClick={() => submit.mutate()}
          >
            Отправить
          </Button>
        </div>
        {err && <p className="text-sm text-destructive">{err}</p>}
        {preview && (
          <div className="space-y-1 rounded-lg border border-border/70 bg-muted/30 p-3 text-sm">
            <p>Цепочка: {preview.chain.map((c) => c.name).join(" → ") || "—"}</p>
            <p>
              Рабочее место: {preview.current_slot?.label?.trim() || "—"} → {preview.target_slot?.label?.trim() || "—"}
            </p>
            {preview.cash_desk && <p>Касса: {preview.cash_desk.name}</p>}
            <p>
              Доступ: +{preview.access.added.length} / −{preview.access.removed.length}; открытых заказов: {preview.open_orders};
              команда: {preview.team_count ?? 0}; долг клиентов: {preview.debt_clients ?? 0}
              {preview.debt_amount ? ` (${preview.debt_amount})` : ""}; испытательный срок: {preview.probation_days} дн.
            </p>
            {preview.access.added.length > 0 && <p>Добавится: {preview.access.added.join(", ")}</p>}
            {preview.access.removed.length > 0 && <p>Снимется: {preview.access.removed.join(", ")}</p>}
            {preview.warnings.map((w) => (
              <p key={w} className="text-[var(--salec-color-status-warning)]">
                {WARNING_RU[w] ?? w}
              </p>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
