"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthStore, useAuthStoreHydrated } from "@/lib/auth-store";
import { usePermissions } from "@/lib/use-permissions";
import { api } from "@/lib/api";
import { getUserFacingError } from "@/lib/error-utils";
import {
  detectReturnFilterMode,
  invalidateReturnFilterCaches,
  previewForSettings,
  RETURN_FILTER_MODE_PRESETS,
  returnFilterProfileQueryKey,
  type ReturnFilterModeId,
  type ReturnFilterSettings
} from "@/lib/return-filter-settings";
import { STALE } from "@/lib/query-stale";
import { cn } from "@/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Info } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type TenantProfile = {
  return_filter: ReturnFilterSettings;
};

function draftFromForm(
  periodEnabled: boolean,
  periodUnit: "day" | "month",
  periodValue: string,
  balanceZeroEnabled: boolean
): ReturnFilterSettings {
  const pv = Number.parseInt(periodValue, 10);
  return {
    period_enabled: periodEnabled,
    period_unit: periodUnit,
    period_value: Number.isFinite(pv) && pv >= 1 ? pv : 7,
    balance_zero_enabled: balanceZeroEnabled
  };
}

export function ReturnFilterSettingsWorkspace() {
  const tenantSlug = useAuthStore((s) => s.tenantSlug);
  const canEdit = usePermissions().has("settings.returns_filter.update");
  const hydrated = useAuthStoreHydrated();
  const qc = useQueryClient();

  const [periodEnabled, setPeriodEnabled] = useState(true);
  const [periodUnit, setPeriodUnit] = useState<"day" | "month">("day");
  const [periodValue, setPeriodValue] = useState("7");
  const [balanceZeroEnabled, setBalanceZeroEnabled] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: returnFilterProfileQueryKey(tenantSlug),
    enabled: Boolean(tenantSlug),
    staleTime: STALE.profile,
    queryFn: async () => {
      const { data: body } = await api.get<TenantProfile>(`/api/${tenantSlug}/settings/profile`);
      return body.return_filter;
    }
  });

  useEffect(() => {
    if (!data) return;
    setPeriodEnabled(data.period_enabled);
    setPeriodUnit(data.period_unit);
    setPeriodValue(String(data.period_value));
    setBalanceZeroEnabled(data.balance_zero_enabled);
  }, [data]);

  const draft = useMemo(
    () => draftFromForm(periodEnabled, periodUnit, periodValue, balanceZeroEnabled),
    [periodEnabled, periodUnit, periodValue, balanceZeroEnabled]
  );

  const activeMode = useMemo(() => detectReturnFilterMode(draft), [draft]);
  const preview = useMemo(() => previewForSettings(draft), [draft]);

  const applyPreset = (modeId: ReturnFilterModeId) => {
    const preset = RETURN_FILTER_MODE_PRESETS.find((p) => p.id === modeId);
    if (!preset) return;
    const s = preset.settings;
    setPeriodEnabled(s.period_enabled);
    setPeriodUnit(s.period_unit);
    setPeriodValue(String(s.period_value));
    setBalanceZeroEnabled(s.balance_zero_enabled);
    setMsg(null);
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      const pv = Number.parseInt(periodValue, 10);
      if (!Number.isFinite(pv) || pv < 1) throw new Error("Некорректное значение периода");
      await api.patch(`/api/${tenantSlug}/settings/profile`, {
        return_filter: {
          period_enabled: periodEnabled,
          period_unit: periodUnit,
          period_value: pv,
          balance_zero_enabled: balanceZeroEnabled
        }
      });
    },
    onSuccess: async () => {
      setMsg("Сохранено — на странице возвратов будет применён новый фильтр.");
      await invalidateReturnFilterCaches(qc, tenantSlug);
    },
    onError: (e) => setMsg(getUserFacingError(e))
  });

  if (!hydrated) return null;

  return (
    <div className="w-full space-y-8 pb-8">
      <header>
        <h1 className="text-lg font-semibold tracking-tight text-slate-900">Фильтр возвратов</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Какие доставленные заказы отображаются в списке выбора для возврата с полки (по заказу и свободного).
        </p>
      </header>

      {isError ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {getUserFacingError(error)}
        </p>
      ) : null}

      <section className="space-y-3" aria-labelledby="filter-mode-heading">
        <h2 id="filter-mode-heading" className="text-sm font-medium text-foreground">
          Выбор режима
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {RETURN_FILTER_MODE_PRESETS.map((preset) => {
            const p = previewForSettings(preset.settings);
            const active = activeMode === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                disabled={!canEdit || isLoading}
                onClick={() => applyPreset(preset.id)}
                className={cn(
                  "rounded-xl border p-4 text-left transition-colors",
                  active
                    ? "border-[var(--salec-color-action-primary)] bg-[var(--salec-color-soft-success)]/90 ring-1 ring-[color-mix(in_srgb,var(--salec-color-action-primary)_30%,transparent)]"
                    : "border-border bg-card hover:border-border hover:bg-muted/80"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">{preset.label}</span>
                  {active ? <Check className="h-4 w-4 shrink-0 text-[var(--salec-color-status-success)]" aria-hidden /> : null}
                </div>
                <span className="mt-1 block text-[11px] font-medium text-[var(--salec-color-soft-on-success)]">{preset.short}</span>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">{p.body}</p>
              </button>
            );
          })}
        </div>
      </section>

      <section
        className={cn(
          "rounded-xl border px-4 py-3 text-sm",
          preview.warning
            ? "border-amber-300 bg-amber-50 text-amber-950"
            : "border-[color-mix(in_srgb,var(--salec-color-status-success)_35%,white)] bg-[var(--salec-color-soft-success)]/80 text-[var(--salec-color-soft-on-success)]"
        )}
        aria-live="polite"
      >
        <div className="flex gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0 opacity-70" aria-hidden />
          <div>
            <p className="font-semibold">{preview.title}</p>
            <p className="mt-1 leading-relaxed">{preview.body}</p>
            {preview.warning ? <p className="mt-2 text-xs font-medium">{preview.warning}</p> : null}
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-xl border border-border bg-card p-5 shadow-sm">
        <h2 className="text-sm font-medium text-foreground">Подробные настройки</h2>

        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input
            type="checkbox"
            className="mt-1"
            checked={periodEnabled}
            disabled={!canEdit || isLoading}
            onChange={(e) => setPeriodEnabled(e.target.checked)}
          />
          <span>
            <span className="font-medium">Фильтр по периоду</span>
            <span className="mt-0.5 block text-muted-foreground">
              Ограничивается дата доставленных заказов.
            </span>
          </span>
        </label>

        {periodEnabled ? (
          <div className="flex flex-wrap items-end gap-4 border-l-2 border-[color-mix(in_srgb,var(--salec-color-action-primary)_80%,transparent)] pl-4">
            <div className="space-y-1.5">
              <Label htmlFor="period-value">Количество</Label>
              <Input
                id="period-value"
                type="number"
                min={1}
                max={365}
                value={periodValue}
                disabled={!canEdit}
                onChange={(e) => setPeriodValue(e.target.value)}
                className="w-28"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="period-unit">Единица</Label>
              <select
                id="period-unit"
                value={periodUnit}
                disabled={!canEdit}
                onChange={(e) => setPeriodUnit(e.target.value === "month" ? "month" : "day")}
                className="h-10 min-w-[100px] rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="day">дней</option>
                <option value="month">месяцев</option>
              </select>
            </div>
          </div>
        ) : null}

        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input
            type="checkbox"
            className="mt-1"
            checked={balanceZeroEnabled}
            disabled={!canEdit || isLoading}
            onChange={(e) => setBalanceZeroEnabled(e.target.checked)}
          />
          <span>
            <span className="font-medium">Фильтр «баланс 0»</span>
            <span className="mt-0.5 block text-muted-foreground">
              Заказы после последней точки «баланс 0» по журналу заказов и оплат.
            </span>
          </span>
        </label>
      </section>

      <section className="rounded-xl border border-dashed border-border bg-muted/60 p-4 text-xs text-slate-600">
        <p className="font-medium text-slate-800">Тестовый клиент</p>
        <p className="mt-1">
          <code className="rounded bg-card px-1 py-0.5">FILTR-TEST mijoz (polki)</code> — бэкенд:{" "}
          <code className="rounded bg-card px-1 py-0.5">npm run seed:return-filter-test</code>
        </p>
      </section>

      <footer className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
        {canEdit ? (
          <Button type="button" disabled={saveMut.isPending || isLoading} onClick={() => saveMut.mutate()}>
            {saveMut.isPending ? "Сохранение…" : "Сохранить"}
          </Button>
        ) : (
          <p className="text-sm text-muted-foreground">Нет права на изменение фильтра возврата (Доступ).</p>
        )}
        {msg ? (
          <p
            className={cn(
              "text-sm",
              msg.startsWith("Сохранено") ? "text-[var(--salec-color-soft-on-success)]" : "text-red-700"
            )}
          >
            {msg}
          </p>
        ) : null}
      </footer>
    </div>
  );
}
