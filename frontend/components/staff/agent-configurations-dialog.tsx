"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { SearchableMultiSelectPanel, type SearchableMultiSelectItem } from "@/components/ui/searchable-multi-select-panel";
import { cn } from "@/lib/utils";
import {
  BONUS_FILL_MODE_OPTIONS,
  CONSIGNMENT_PAYMENT_DUE_OPTIONS
} from "@/components/staff/agent-mobile-config-order-options";
import {
  CLIENT_FIELD_META,
  cloneMobileFromRow,
  emptyMobileDraft,
  type AgentMobileConfigDraft
} from "@/components/staff/agent-mobile-config-types";
import { defaultAgentMobileDraft, defaultSupervisorMobileDraft } from "@/components/staff/agent-mobile-config-defaults-draft";
import {
  countMobileConfigPatchSections,
  diffMobileConfigDraft,
  mergeMobileConfigDraft
} from "@/components/staff/agent-mobile-config-diff";
import { messageFromAgentsBulkError } from "@/lib/agents-bulk-errors";
import {
  AGENT_ROUTE_DEFAULTS,
  ROUTE_COOLDOWN_OPTIONS,
  effectiveDailyVisitLimit,
  effectiveRouteCooldownDays
} from "@/components/staff/agent-mobile-config-route-defaults";
import {
  AGENT_SYNC_WINDOW_DEFAULTS,
  effectiveSyncWindowFrom,
  effectiveSyncWindowTo,
  formatSyncWindowSummary
} from "@/components/staff/agent-mobile-config-sync-defaults";
import { TimePickerField, normalizeHmInput } from "@/components/ui/time-picker-field";

export type AgentConfigDialogRow = {
  id: number;
  fio: string;
  code: string | null;
  login: string;
  agent_entitlements: Record<string, unknown> & {
    price_types?: string[];
    product_rules?: unknown;
    mobile_config?: unknown;
  };
};

/** `GET .../settings/profile` → `references.payment_method_entries` */
export type AgentConfigPaymentMethodEntry = {
  id: string;
  name: string;
  code?: string | null;
  active?: boolean;
};

function buildPaymentPickerItems(
  entries: AgentConfigPaymentMethodEntry[] | undefined,
  relevantSelectedIds: readonly string[]
): SearchableMultiSelectItem<string>[] {
  const sel = new Set(relevantSelectedIds.map((x) => String(x)));
  return (entries ?? [])
    .filter((e) => e.active !== false || sel.has(String(e.id)))
    .map((e) => ({
      id: String(e.id),
      title: e.name,
      subtitle: e.active === false ? "Неактивен" : null,
      searchText: e.code?.trim() || null
    }))
    .sort((a, b) => a.title.localeCompare(b.title, "ru"));
}

function filterPaymentItemsBySearch(
  items: SearchableMultiSelectItem<string>[],
  q: string
): SearchableMultiSelectItem<string>[] {
  const t = q.trim().toLowerCase();
  if (!t) return items;
  return items.filter(
    (i) =>
      i.title.toLowerCase().includes(t) ||
      (i.subtitle != null && String(i.subtitle).toLowerCase().includes(t)) ||
      (i.searchText != null && String(i.searchText).toLowerCase().includes(t))
  );
}

/** Chap panel — tartib «Конфигурации» */
const CONFIG_TABS = [
  { id: "client", label: "Клиент" },
  { id: "gps", label: "GPS" },
  { id: "outlet", label: "План торговых точек" },
  { id: "route", label: "Маршрут" },
  { id: "product_list", label: "Список товаров" },
  { id: "photo", label: "Фото" },
  { id: "misc", label: "Прочие настройки" },
  { id: "sync", label: "Синхронизация" },
  { id: "orders", label: "Создание заказа" },
  { id: "supervision", label: "Аудит" },
  { id: "van_selling", label: "Ван-селлинг" }
] as const;

type TabId = (typeof CONFIG_TABS)[number]["id"];

/** Супервайзер: agent bilan bir xil mobil siyosat (van-selling / заказы emas). */
const SUPERVISOR_TAB_IDS = new Set<TabId>([
  "client",
  "gps",
  "outlet",
  "route",
  "product_list",
  "photo",
  "misc",
  "sync",
  "supervision"
]);

export type AgentConfigurationsVariant = "agent" | "supervisor";

function ConfigSectionTitle({ children }: { children: ReactNode }) {
  return (
    <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{children}</p>
  );
}

function ConfigCheckRow({
  checked,
  onChange,
  label,
  hint
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-lg border border-transparent px-1 py-2.5 transition-colors",
        "hover:bg-muted/50 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring/60"
      )}
    >
      <input
        type="checkbox"
        className="mt-0.5 size-[17px] shrink-0 rounded border-2 border-muted-foreground/35 bg-background accent-[var(--salec-color-action-primary)]"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="select-none text-[13px] leading-snug text-foreground/95">
        {label}
        {hint ? <span className="mt-0.5 block text-xs text-muted-foreground">{hint}</span> : null}
      </span>
    </label>
  );
}

function ConfigTextField({
  label,
  hint,
  className,
  ...inputProps
}: React.ComponentProps<typeof Input> & { label: string; hint?: string }) {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-col gap-0.5">
        <span className="text-[13px] font-medium text-foreground">{label}</span>
        {hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
      </div>
      <Input
        className={cn(
          "h-9 max-w-md border-border/80 bg-background text-[13px] shadow-sm",
          className
        )}
        {...inputProps}
      />
    </div>
  );
}

function ConfigFieldGroupBox({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border/70 bg-muted/15 shadow-inner">
      <div className="border-b border-border/60 bg-muted/25 px-3 py-2">
        <span className="text-xs font-medium text-foreground/90">{title}</span>
      </div>
      <div className="space-y-0.5 p-2">{children}</div>
    </div>
  );
}

function setDraftPath<K extends keyof AgentMobileConfigDraft>(
  draft: AgentMobileConfigDraft,
  key: K,
  fn: (cur: NonNullable<AgentMobileConfigDraft[K]>) => NonNullable<AgentMobileConfigDraft[K]>
): AgentMobileConfigDraft {
  const cur = (draft[key] as object | undefined) ?? {};
  return { ...draft, [key]: fn(cur as NonNullable<AgentMobileConfigDraft[K]>) };
}

type Props = {
  open: boolean;
  agent: AgentConfigDialogRow | null;
  onClose: () => void;
  onSave: (
    agentEntitlements: AgentConfigDialogRow["agent_entitlements"],
    opts?: { replaceMobileConfig?: boolean }
  ) => Promise<void>;
  saving?: boolean;
  /** Ro‘yxat bo‘lmasa, to‘lov tanlovlari bo‘sh + qisqa izoh */
  paymentMethodEntries?: AgentConfigPaymentMethodEntry[];
  /** Супервайзер: полный набор мобильных настроек (без ван-селлинга / заказов) */
  variant?: AgentConfigurationsVariant;
  /** Guruh: standart ko‘rinish, faqat o‘zgartirilgan maydonlar saqlanadi */
  bulkMode?: boolean;
  bulkSummary?: string;
};

export function AgentConfigurationsDialog({
  open,
  agent,
  onClose,
  onSave,
  saving = false,
  paymentMethodEntries,
  variant = "agent",
  bulkMode = false,
  bulkSummary
}: Props) {
  const isSupervisorUi = variant === "supervisor";
  const [tab, setTab] = useState<TabId>("client");
  const [draft, setDraft] = useState<AgentMobileConfigDraft>(() => emptyMobileDraft());
  const [baselineDraft, setBaselineDraft] = useState<AgentMobileConfigDraft>(() => emptyMobileDraft());
  const [localSaveError, setLocalSaveError] = useState<string | null>(null);
  const [miscPaySearch, setMiscPaySearch] = useState("");
  const [vanPaySearch, setVanPaySearch] = useState("");

  const visibleTabs = useMemo(
    () => (variant === "supervisor" ? CONFIG_TABS.filter((t) => SUPERVISOR_TAB_IDS.has(t.id)) : [...CONFIG_TABS]),
    [variant]
  );

  useEffect(() => {
    if (!open) return;
    if (bulkMode) {
      const baseline = isSupervisorUi ? defaultSupervisorMobileDraft() : defaultAgentMobileDraft();
      setBaselineDraft(baseline);
      setDraft(baseline);
    } else if (agent) {
      const fromRow = cloneMobileFromRow(agent.agent_entitlements);
      const hasStored =
        fromRow.client != null ||
        fromRow.gps != null ||
        fromRow.misc != null ||
        fromRow.supervision != null ||
        fromRow.sync != null ||
        fromRow.outlet != null ||
        fromRow.route != null ||
        fromRow.photo != null ||
        fromRow.product_list != null;
      const seeded =
        isSupervisorUi && !hasStored ? defaultSupervisorMobileDraft() : fromRow;
      setBaselineDraft(seeded);
      setDraft(seeded);
    }
    setTab("client");
    setMiscPaySearch("");
    setVanPaySearch("");
    setLocalSaveError(null);
  }, [open, agent, bulkMode, isSupervisorUi]);

  useEffect(() => {
    if (!open || variant !== "supervisor") return;
    if (!SUPERVISOR_TAB_IDS.has(tab)) setTab("client");
  }, [open, variant, tab]);

  const miscPaymentItemsAll = useMemo(
    () =>
      buildPaymentPickerItems(
        paymentMethodEntries,
        draft.misc?.disallowed_payment_method_codes ?? []
      ),
    [paymentMethodEntries, draft.misc?.disallowed_payment_method_codes]
  );
  const miscPaymentItems = useMemo(
    () => filterPaymentItemsBySearch(miscPaymentItemsAll, miscPaySearch),
    [miscPaymentItemsAll, miscPaySearch]
  );

  const vanPaymentItemsAll = useMemo(
    () =>
      buildPaymentPickerItems(
        paymentMethodEntries,
        draft.van_selling?.payment_acceptance_method_ids ?? []
      ),
    [paymentMethodEntries, draft.van_selling?.payment_acceptance_method_ids]
  );
  const vanPaymentItems = useMemo(
    () => filterPaymentItemsBySearch(vanPaymentItemsAll, vanPaySearch),
    [vanPaymentItemsAll, vanPaySearch]
  );

  const disallowedPaySet = useMemo(
    () => new Set((draft.misc?.disallowed_payment_method_codes ?? []).map(String)),
    [draft.misc?.disallowed_payment_method_codes]
  );
  const vanAcceptPaySet = useMemo(
    () => new Set((draft.van_selling?.payment_acceptance_method_ids ?? []).map(String)),
    [draft.van_selling?.payment_acceptance_method_ids]
  );

  const patchPreview = useMemo(
    () => diffMobileConfigDraft(baselineDraft, draft),
    [baselineDraft, draft]
  );
  const patchSectionCount = patchPreview ? countMobileConfigPatchSections(patchPreview) : 0;

  if (!open) return null;
  if (!bulkMode && !agent) return null;

  const agentDisplayName = bulkMode
    ? "Групповая конфигурация"
    : agent?.fio?.trim() || "Без имени";

  const handleReset = () => {
    setDraft(baselineDraft);
  };

  const handleSave = async (mode: "full" | "changed") => {
    setLocalSaveError(null);
    try {
      const withWindow: AgentMobileConfigDraft =
        mode === "full"
          ? {
              ...draft,
              sync: {
                ...draft.sync,
                allowed_window_from: effectiveSyncWindowFrom(draft.sync?.allowed_window_from),
                allowed_window_to: effectiveSyncWindowTo(draft.sync?.allowed_window_to)
              }
            }
          : draft;
      if (mode === "changed") {
        const patch = diffMobileConfigDraft(baselineDraft, withWindow);
        if (!patch) {
          setLocalSaveError("Нет изменений для сохранения. Отредактируйте хотя бы одно поле.");
          return;
        }
        const mobile_config = bulkMode ? patch : mergeMobileConfigDraft(baselineDraft, patch);
        await onSave({ mobile_config }, { replaceMobileConfig: false });
        onClose();
        return;
      }
      const prev = bulkMode ? {} : (agent!.agent_entitlements ?? {});
      await onSave({ ...prev, mobile_config: withWindow }, { replaceMobileConfig: true });
      onClose();
    } catch (err) {
      setLocalSaveError(
        bulkMode ? messageFromAgentsBulkError(err, "config") : messageFromAgentsBulkError(err)
      );
    }
  };

  const displaySaveError = localSaveError;

  const panel = (() => {
    const hideAgentOnlyMisc = isSupervisorUi;
    switch (tab) {
      case "client":
        return (
          <div className="space-y-6 text-[13px]">
            <div>
              <ConfigSectionTitle>Права и отображение</ConfigSectionTitle>
              <div className="divide-y divide-border/60 rounded-lg border border-border/70 bg-card/40">
                {(
                  [
                    ["can_edit", "Редактировать клиента"],
                    ["can_create", "Создать клиента"],
                    ["can_change_client_location", "Разрешить изменение координат клиента"],
                    ["require_new_client_approval", "Подтверждение нового клиента"],
                    ["show_balance", "Показать баланс клиента"],
                    ["show_photos", "Показать фото клиента (мобильное приложение)"]
                  ] as const
                ).map(([k, label]) => (
                  <ConfigCheckRow
                    key={k}
                    checked={Boolean(draft.client?.[k])}
                    onChange={(v) =>
                      setDraft((d) => setDraftPath(d, "client", (c) => ({ ...c, [k]: v })))
                    }
                    label={label}
                    hint={
                      k === "require_new_client_approval"
                        ? "Вкл — новый клиент сразу активен и привязан к агенту. Выкл — создаётся неактивным (ждёт подтверждения оператора); агент всё равно привязывается. При активации агент получает уведомление."
                        : undefined
                    }
                  />
                ))}
              </div>
            </div>
            <ConfigTextField
              label="Префикс номера телефона клиента"
              value={draft.client?.phone_prefix ?? ""}
              onChange={(e) =>
                setDraft((d) => setDraftPath(d, "client", (c) => ({ ...c, phone_prefix: e.target.value })))
              }
            />
            <div>
              <ConfigSectionTitle>Видимость полей</ConfigSectionTitle>
              <ConfigFieldGroupBox title="Показать в форме клиента">
                {CLIENT_FIELD_META.map(({ key, label }) => (
                  <ConfigCheckRow
                    key={`v-${key}`}
                    checked={Boolean(draft.client?.fields_visible?.[key])}
                    onChange={(v) =>
                      setDraft((d) =>
                        setDraftPath(d, "client", (c) => ({
                          ...c,
                          fields_visible: { ...c.fields_visible, [key]: v }
                        }))
                      )
                    }
                    label={label}
                  />
                ))}
              </ConfigFieldGroupBox>
            </div>
            <div>
              <ConfigSectionTitle>Обязательность</ConfigSectionTitle>
              <ConfigFieldGroupBox title="Обязательные поля при сохранении">
                {CLIENT_FIELD_META.map(({ key, label }) => (
                  <ConfigCheckRow
                    key={`r-${key}`}
                    checked={Boolean(draft.client?.fields_required?.[key])}
                    onChange={(v) =>
                      setDraft((d) =>
                        setDraftPath(d, "client", (c) => ({
                          ...c,
                          fields_required: { ...c.fields_required, [key]: v }
                        }))
                      )
                    }
                    label={`Обязательно: ${label}`}
                  />
                ))}
              </ConfigFieldGroupBox>
            </div>
          </div>
        );
      case "gps":
        return (
          <div className="space-y-6 text-[13px]">
            <ConfigTextField
              label="Минимальный уровень батареи"
              hint="Процент заряда (0–100)"
              type="number"
              value={draft.gps?.min_battery_pct ?? ""}
              onChange={(e) =>
                setDraft((d) =>
                  setDraftPath(d, "gps", (g) => ({
                    ...g,
                    min_battery_pct: e.target.value === "" ? null : Number(e.target.value)
                  }))
                )
              }
            />
            <div>
              <ConfigSectionTitle>Режим GPS и сеть</ConfigSectionTitle>
              <div className="divide-y divide-border/60 rounded-lg border border-border/70 bg-card/40">
                {(
                  [
                    ["always_on", "GPS Всегда включен"],
                    ["required_for_order", "Требуется при размещении заказа"],
                    ["internet_required_for_order", "Интернет требуется при размещении заказа"],
                    ["internet_always_on", "Интернет всегда включен"],
                    ["tracking_enabled", "Отслеживать"]
                  ] as const
                ).map(([k, label]) => (
                  <ConfigCheckRow
                    key={k}
                    checked={Boolean(draft.gps?.[k])}
                    onChange={(v) => setDraft((d) => setDraftPath(d, "gps", (g) => ({ ...g, [k]: v })))}
                    label={label}
                  />
                ))}
              </div>
            </div>
            <div className="space-y-4 max-w-md">
              <ConfigTextField
                label="Интервал отправки координат (сек)"
                hint="Как часто приложение отправляет GPS-точку"
                type="number"
                value={draft.gps?.tracking_interval_sec ?? ""}
                onChange={(e) =>
                  setDraft((d) =>
                    setDraftPath(d, "gps", (g) => ({
                      ...g,
                      tracking_interval_sec: e.target.value === "" ? null : Number(e.target.value)
                    }))
                  )
                }
              />
              <ConfigTextField
                label="Минимальное смещение (м)"
                hint="Не отправлять точку, если агент сдвинулся меньше этого расстояния"
                type="number"
                value={draft.gps?.min_distance_m ?? ""}
                onChange={(e) =>
                  setDraft((d) =>
                    setDraftPath(d, "gps", (g) => ({
                      ...g,
                      min_distance_m: e.target.value === "" ? null : Number(e.target.value)
                    }))
                  )
                }
              />
              <ConfigTextField
                label="Максимальная погрешность (м)"
                hint="Точки с большей погрешностью GPS отбрасываются"
                type="number"
                value={draft.gps?.max_accuracy_m ?? ""}
                onChange={(e) =>
                  setDraft((d) =>
                    setDraftPath(d, "gps", (g) => ({
                      ...g,
                      max_accuracy_m: e.target.value === "" ? null : Number(e.target.value)
                    }))
                  )
                }
              />
            </div>
          </div>
        );
      case "outlet":
        return (
          <div className="space-y-6 text-[13px]">
            <div className="divide-y divide-border/60 rounded-lg border border-border/70 bg-card/40">
              <ConfigCheckRow
                checked={Boolean(draft.outlet?.show_plan_in_reports)}
                onChange={(v) =>
                  setDraft((d) => setDraftPath(d, "outlet", (o) => ({ ...o, show_plan_in_reports: v })))
                }
                label="Показывать план агенту в отчётах"
              />
            </div>
            <ConfigTextField
              label="Версия плана торговых точек"
              hint="Идентификатор версии плана для мобильного приложения"
              value={draft.outlet?.plan_version ?? ""}
              onChange={(e) =>
                setDraft((d) => setDraftPath(d, "outlet", (o) => ({ ...o, plan_version: e.target.value })))
              }
            />
          </div>
        );
      case "route":
        {
          const appliedCooldown = effectiveRouteCooldownDays(draft.route?.readd_cooldown_days);
          const appliedLimit = effectiveDailyVisitLimit(draft.route?.daily_visit_limit);
          return (
          <div className="space-y-6 text-[13px]">
            <div className="rounded-lg border border-[color-mix(in_srgb,var(--salec-color-soft-success)_30%,transparent)] bg-[var(--salec-color-action-primary)]/5 px-4 py-3 text-[12px] leading-relaxed text-foreground/90">
              <p className="font-medium text-[var(--salec-color-soft-on-success)] dark:text-[var(--salec-color-action-primary)]">Как это работает</p>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-muted-foreground">
                <li>
                  <strong>0</strong> — клиент каждый день снова появляется на карте маршрута (без паузы).
                </li>
                <li>
                  <strong>7</strong> (или другое значение) — клиент скрывается только с карты; заказ
                  можно оформить из списка «Все».
                </li>
                <li>
                  После изменения выполните синхронизацию в мобильном приложении.
                </li>
              </ul>
              <p className="mt-2 text-[11px] text-muted-foreground">
                Сейчас на телефоне: пауза <strong>{appliedCooldown}</strong> дн., лимит{" "}
                <strong>{appliedLimit === 0 ? "без ограничений" : appliedLimit}</strong> точек/день.
              </p>
            </div>
            <div className="space-y-4 max-w-md">
              <ConfigTextField
                label="Максимум точек маршрута в день"
                hint={`По умолчанию: ${AGENT_ROUTE_DEFAULTS.daily_visit_limit}. Значение 0 — без лимита`}
                type="number"
                value={draft.route?.daily_visit_limit ?? ""}
                placeholder={String(AGENT_ROUTE_DEFAULTS.daily_visit_limit)}
                onChange={(e) =>
                  setDraft((d) =>
                    setDraftPath(d, "route", (r) => ({
                      ...r,
                      daily_visit_limit: e.target.value === "" ? null : Number(e.target.value)
                    }))
                  )
                }
              />
              <div className="space-y-1.5">
                <span className="text-[13px] font-medium text-foreground">
                  Пауза перед повторным добавлением в маршрут (дней)
                </span>
                <p className="text-xs text-muted-foreground">
                  Сколько дней клиент не возвращается на карту после визита
                </p>
                <Select
                  value={String(appliedCooldown)}
                  onValueChange={(v) =>
                    setDraft((d) =>
                      setDraftPath(d, "route", (r) => ({
                        ...r,
                        readd_cooldown_days: Number(v)
                      }))
                    )
                  }
                >
                  <SelectTrigger className="h-10 border-border/80 bg-background text-[13px]">
                    <SelectValue placeholder="Выберите" />
                  </SelectTrigger>
                  <SelectContent>
                    {ROUTE_COOLDOWN_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={String(opt.value)}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] leading-snug text-muted-foreground">
                  Выберите значение и нажмите «Применить». Пустое поле = по умолчанию{" "}
                  {AGENT_ROUTE_DEFAULTS.readd_cooldown_days} дн.
                </p>
              </div>
            </div>
          </div>
          );
        }
      case "product_list":
        return (
          <div className="divide-y divide-border/60 rounded-lg border border-border/70 bg-card/40 text-[13px]">
            <ConfigCheckRow
              checked={Boolean(draft.product_list?.show_out_of_stock)}
              onChange={(v) =>
                setDraft((d) => setDraftPath(d, "product_list", (p) => ({ ...p, show_out_of_stock: v })))
              }
              label="Показывать товары не в наличии"
            />
            <ConfigCheckRow
              checked={Boolean(draft.product_list?.allow_submit_for_new_client)}
              onChange={(v) =>
                setDraft((d) =>
                  setDraftPath(d, "product_list", (p) => ({ ...p, allow_submit_for_new_client: v }))
                )
              }
              label="Разрешить отправку заказа для нового клиента"
            />
          </div>
        );
      case "photo":
        return (
          <div className="space-y-5 text-[13px]">
            <div className="divide-y divide-border/60 rounded-lg border border-border/70 bg-card/40">
              <ConfigCheckRow
                checked={Boolean(draft.client?.show_photos)}
                onChange={(v) =>
                  setDraft((d) => setDraftPath(d, "client", (c) => ({ ...c, show_photos: v })))
                }
                label="Показывать фото клиента в мобильном приложении"
              />
              <ConfigCheckRow
                checked={Boolean(draft.photo?.required_for_order)}
                onChange={(v) =>
                  setDraft((d) => setDraftPath(d, "photo", (p) => ({ ...p, required_for_order: v })))
                }
                label="Обязательная фотофиксация при создании заказа"
              />
            </div>
            <div>
              <ConfigSectionTitle>Параметры сжатия фото</ConfigSectionTitle>
              <div className="space-y-4 max-w-md">
                <ConfigTextField
                  label="Максимальная ширина (px)"
                  hint="Рекомендуется 1600 — фотоотчёт читается, файл ~140 КБ"
                  type="number"
                  value={draft.photo?.max_width_px ?? ""}
                  onChange={(e) =>
                    setDraft((d) =>
                      setDraftPath(d, "photo", (p) => ({
                        ...p,
                        max_width_px: e.target.value === "" ? null : Number(e.target.value)
                      }))
                    )
                  }
                />
                <ConfigTextField
                  label="Максимальная высота (px)"
                  hint="Рекомендуется 1600 — обычно совпадает с шириной"
                  type="number"
                  value={draft.photo?.max_height_px ?? ""}
                  onChange={(e) =>
                    setDraft((d) =>
                      setDraftPath(d, "photo", (p) => ({
                        ...p,
                        max_height_px: e.target.value === "" ? null : Number(e.target.value)
                      }))
                    )
                  }
                />
                <ConfigTextField
                  label="Качество JPEG (1–100)"
                  hint="Рекомендуется 75. Выше — файл катта, пользы почти нет"
                  type="number"
                  value={draft.photo?.jpeg_quality ?? ""}
                  onChange={(e) =>
                    setDraft((d) =>
                      setDraftPath(d, "photo", (p) => ({
                        ...p,
                        jpeg_quality: e.target.value === "" ? null : Number(e.target.value)
                      }))
                    )
                  }
                />
              </div>
            </div>
          </div>
        );
      case "misc":
        return (
          <div className="space-y-6 text-[13px]">
            <div className="divide-y divide-border/60 rounded-lg border border-border/70 bg-card/40">
              <ConfigCheckRow
                checked={Boolean(draft.misc?.visit_start_end_enabled)}
                onChange={(v) =>
                  setDraft((d) => setDraftPath(d, "misc", (m) => ({ ...m, visit_start_end_enabled: v })))
                }
                label="Включить функцию «Начало/Завершение визита»"
              />
              <ConfigCheckRow
                  checked={
                  draft.misc?.require_within_outlet_radius_m != null &&
                  draft.misc.require_within_outlet_radius_m > 0 &&
                  draft.misc.require_within_outlet_radius_m < 10_000_000
                }
                onChange={(v) =>
                  setDraft((d) =>
                    setDraftPath(d, "misc", (m) => ({
                      ...m,
                      // Off → null (server ham cheklovni o‘chiradi). On → 250 m.
                      require_within_outlet_radius_m: v ? 250 : null
                    }))
                  )
                }
                label={
                  draft.misc?.require_within_outlet_radius_m != null &&
                  draft.misc.require_within_outlet_radius_m > 0 &&
                  draft.misc.require_within_outlet_radius_m < 10_000_000 &&
                  draft.misc.require_within_outlet_radius_m !== 250
                    ? `Обязательное нахождение на территории торговой точки в радиусе ${draft.misc.require_within_outlet_radius_m} метров`
                    : "Обязательное нахождение на территории торговой точки в радиусе 250 метров"
                }
              />
              {!hideAgentOnlyMisc ? (
                <>
                  <ConfigCheckRow
                    checked={Boolean(draft.misc?.require_stock_snapshot_for_order)}
                    onChange={(v) =>
                      setDraft((d) =>
                        setDraftPath(d, "misc", (m) => ({ ...m, require_stock_snapshot_for_order: v }))
                      )
                    }
                    label="Обязательное добавление остатка для добавления заказа"
                  />
                  <ConfigCheckRow
                    checked={Boolean(draft.misc?.require_shipment_date)}
                    onChange={(v) =>
                      setDraft((d) => setDraftPath(d, "misc", (m) => ({ ...m, require_shipment_date: v })))
                    }
                    label="Обязательное выставление даты отгрузки"
                  />
                  <ConfigCheckRow
                    checked={Boolean(draft.misc?.allow_exchange_request)}
                    onChange={(v) =>
                      setDraft((d) => setDraftPath(d, "misc", (m) => ({ ...m, allow_exchange_request: v })))
                    }
                    label="Разрешить создание заявки на обмен"
                  />
                  <ConfigCheckRow
                    checked={Boolean(draft.misc?.biometric_confirm_for_order_submit)}
                    onChange={(v) =>
                      setDraft((d) =>
                        setDraftPath(d, "misc", (m) => ({
                          ...m,
                          biometric_confirm_for_order_submit: v
                        }))
                      )
                    }
                    label="Face ID / отпечаток при отправке заказа"
                  />
                  <ConfigCheckRow
                    checked={Boolean(draft.misc?.biometric_confirm_for_payment_accept)}
                    onChange={(v) =>
                      setDraft((d) =>
                        setDraftPath(d, "misc", (m) => ({
                          ...m,
                          biometric_confirm_for_payment_accept: v
                        }))
                      )
                    }
                    label="Face ID / отпечаток при приёме оплаты"
                  />
                  <ConfigCheckRow
                    checked={Boolean(draft.misc?.face_verification_enabled)}
                    onChange={(v) =>
                      setDraft((d) =>
                        setDraftPath(d, "misc", (m) => ({ ...m, face_verification_enabled: v }))
                      )
                    }
                    label="Авторизация: проверка лица (селфи ≠ табель)"
                  />
                  {draft.misc?.face_verification_enabled ? (
                    <>
                      <ConfigCheckRow
                        checked={draft.misc?.face_verification_daily_login !== false}
                        onChange={(v) =>
                          setDraft((d) =>
                            setDraftPath(d, "misc", (m) => ({
                              ...m,
                              face_verification_daily_login: v
                            }))
                          )
                        }
                        label="Авторизация: ежедневно после PIN / Face ID телефона"
                      />
                      <ConfigCheckRow
                        checked={draft.misc?.face_verification_on_territory_check !== false}
                        onChange={(v) =>
                          setDraft((d) =>
                            setDraftPath(d, "misc", (m) => ({
                              ...m,
                              face_verification_on_territory_check: v
                            }))
                          )
                        }
                        label="Супервайзер: при проверке на территории"
                      />
                    </>
                  ) : null}
                </>
              ) : null}
            </div>
            {!hideAgentOnlyMisc ? (
              <div className="rounded-lg border border-border/70 bg-muted/15 shadow-inner">
                <div className="border-b border-border/60 bg-muted/25 px-3 py-2">
                  <span className="text-xs font-medium leading-snug text-foreground/90">
                    Не разрешённые способы оплаты заказа с консигнациями
                  </span>
                </div>
                <div className="p-3">
                  {miscPaymentItemsAll.length === 0 ? (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Способы оплаты не найдены. Добавьте их в разделе настроек финансов (справочник способов оплаты).
                    </p>
                  ) : (
                    <SearchableMultiSelectPanel<string>
                      label="Не разрешённые способы оплаты"
                      hideOuterLabel
                      selectAllLabel="Выбрать все"
                      clearVisibleLabel="Снять на экране"
                      triggerPlaceholder="Выберите способы оплаты"
                      searchPlaceholder="Поиск"
                      search={miscPaySearch}
                      onSearchChange={setMiscPaySearch}
                      items={miscPaymentItems}
                      selected={disallowedPaySet}
                      onSelectedChange={(updater) => {
                        setDraft((d) => {
                          const prev = new Set(
                            (d.misc?.disallowed_payment_method_codes ?? []).map(String)
                          );
                          const next =
                            typeof updater === "function" ? updater(prev) : updater;
                          return setDraftPath(d, "misc", (m) => ({
                            ...m,
                            disallowed_payment_method_codes: Array.from(next)
                          }));
                        });
                      }}
                      emptyMessage="Нет строк по фильтру"
                      triggerClassName="h-10 border-border/80 bg-background text-left text-[13px]"
                      formatTriggerSummary={(sel) => {
                        if (sel.size === 0) return "Выберите способы оплаты";
                        return Array.from(sel)
                          .map((id) => miscPaymentItemsAll.find((i) => i.id === id)?.title ?? id)
                          .join(", ");
                      }}
                      minPopoverWidth={360}
                    />
                  )}
                </div>
              </div>
            ) : null}
          </div>
        );
      case "sync": {
        const windowFrom = draft.sync?.allowed_window_from ?? "";
        const windowTo = draft.sync?.allowed_window_to ?? "";
        const summaryFrom = effectiveSyncWindowFrom(windowFrom);
        const summaryTo = effectiveSyncWindowTo(windowTo);
        const hasCustomWindow = Boolean(windowFrom.trim() || windowTo.trim());

        return (
          <div className="space-y-6 text-[13px]">
            <ConfigTextField
              label="Обязательная синхронизация"
              hint="Число (например, минимум синхронизаций за период)"
              type="number"
              value={draft.sync?.mandatory_sync_count ?? ""}
              onChange={(e) =>
                setDraft((d) =>
                  setDraftPath(d, "sync", (s) => ({
                    ...s,
                    mandatory_sync_count: e.target.value === "" ? null : Number(e.target.value)
                  }))
                )
              }
            />
            <div className="divide-y divide-border/60 rounded-lg border border-border/70 bg-card/40">
              <ConfigCheckRow
                checked={Boolean(draft.sync?.block_sync)}
                onChange={(v) => setDraft((d) => setDraftPath(d, "sync", (s) => ({ ...s, block_sync: v })))}
                label="Не допускайте синхронизацию"
              />
            </div>
            <div className="space-y-3">
              <ConfigSectionTitle>Окно синхронизации</ConfigSectionTitle>
              <div className="rounded-lg border border-[color-mix(in_srgb,var(--salec-color-soft-success)_30%,transparent)] bg-[var(--salec-color-action-primary)]/5 px-4 py-3">
                <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--salec-color-soft-on-success)]/80 dark:text-[var(--salec-color-action-primary)]/90">
                  Текущее окно
                </p>
                <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-foreground">
                  {formatSyncWindowSummary(windowFrom, windowTo)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {hasCustomWindow
                    ? "Сохранённые значения применяются в мобильном приложении."
                    : `По умолчанию ${AGENT_SYNC_WINDOW_DEFAULTS.allowed_window_from} — ${AGENT_SYNC_WINDOW_DEFAULTS.allowed_window_to} (пока не задано своё окно).`}
                </p>
              </div>
              <div className="flex flex-wrap items-end gap-4">
                <div className="space-y-1.5">
                  <span className="text-[13px] font-medium text-foreground">С</span>
                  <TimePickerField
                    aria-label="Время начала синхронизации"
                    value={windowFrom.trim() ? windowFrom : summaryFrom}
                    placeholder={summaryFrom}
                    onChange={(next) =>
                      setDraft((d) =>
                        setDraftPath(d, "sync", (s) => ({
                          ...s,
                          allowed_window_from: normalizeHmInput(next) ?? next
                        }))
                      )
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="text-[13px] font-medium text-foreground">По</span>
                  <TimePickerField
                    aria-label="Время окончания синхронизации"
                    value={windowTo.trim() ? windowTo : summaryTo}
                    placeholder={summaryTo}
                    onChange={(next) =>
                      setDraft((d) =>
                        setDraftPath(d, "sync", (s) => ({
                          ...s,
                          allowed_window_to: normalizeHmInput(next) ?? next
                        }))
                      )
                    }
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Выбранное время: <span className="font-mono font-semibold text-foreground">{summaryFrom}</span>
                {" — "}
                <span className="font-mono font-semibold text-foreground">{summaryTo}</span>
              </p>
            </div>
            <div className="space-y-3">
              <ConfigSectionTitle>Задержка отправки заказа</ConfigSectionTitle>
              <p className="text-xs text-muted-foreground">
                После завершения заказа в приложении — пауза перед отправкой на сервер. Агент может
                отредактировать или отменить заказ, пока идёт таймер. ID заказа создаётся после истечения
                времени.
              </p>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: "Сразу", value: 0 },
                  { label: "5 мин", value: 5 },
                  { label: "10 мин", value: 10 },
                  { label: "15 мин", value: 15 },
                  { label: "30 мин", value: 30 },
                  { label: "45 мин", value: 45 },
                  { label: "59 мин", value: 59 }
                ].map((opt) => {
                  const active = (draft.sync?.post_order_delay_minutes ?? 0) === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      className={cn(
                        "rounded-full border px-4 py-2 text-[12px] font-semibold transition-colors",
                        active
                          ? "border-[var(--salec-color-action-primary)] bg-[var(--salec-color-action-primary)] text-white"
                          : "border-border/80 bg-background text-foreground hover:bg-muted/60"
                      )}
                      onClick={() =>
                        setDraft((d) =>
                          setDraftPath(d, "sync", (s) => ({
                            ...s,
                            post_order_delay_minutes: opt.value
                          }))
                        )
                      }
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <ConfigTextField
                label="Свой интервал (минуты)"
                hint="0 — без задержки, максимум 59 (меньше часа)"
                type="number"
                min={0}
                max={59}
                value={draft.sync?.post_order_delay_minutes ?? ""}
                onChange={(e) =>
                  setDraft((d) =>
                    setDraftPath(d, "sync", (s) => {
                      if (e.target.value === "") {
                        return { ...s, post_order_delay_minutes: null };
                      }
                      const n = Number(e.target.value);
                      if (!Number.isFinite(n)) return s;
                      const clamped = Math.min(59, Math.max(0, Math.trunc(n)));
                      return { ...s, post_order_delay_minutes: clamped };
                    })
                  )
                }
              />
            </div>
          </div>
        );
      }
      case "orders": {
        const ruleRaw = (draft.orders?.consignment_payment_due_rule ?? "").trim();
        const bonusRaw = (draft.orders?.bonus_fill_mode ?? "").trim();
        const ruleKnown = CONSIGNMENT_PAYMENT_DUE_OPTIONS.some((o) => o.value === ruleRaw);
        const bonusKnown = BONUS_FILL_MODE_OPTIONS.some((o) => o.value === bonusRaw);
        const ruleSelectValue = !ruleRaw ? "__none__" : ruleKnown ? ruleRaw : "__legacy_rule__";
        const bonusSelectValue = !bonusRaw ? "__none__" : bonusKnown ? bonusRaw : "__legacy_bonus__";

        return (
          <div className="space-y-5 text-[13px]">
            <div className="space-y-1.5">
              <span className="text-[13px] font-medium text-foreground">
                Срок оплаты для заказа с консигнациями
              </span>
              <Select
                value={ruleSelectValue}
                onValueChange={(v) =>
                  setDraft((d) =>
                    setDraftPath(d, "orders", (o) => ({
                      ...o,
                      consignment_payment_due_rule:
                        v === "__none__" ? undefined : v === "__legacy_rule__" ? o.consignment_payment_due_rule : v
                    }))
                  )
                }
              >
                <SelectTrigger className="h-10 max-w-md border-border/80 bg-background text-[13px] shadow-sm">
                  <SelectValue placeholder="Выберите" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">— не задано —</SelectItem>
                  {CONSIGNMENT_PAYMENT_DUE_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                  {!ruleKnown && ruleRaw ? (
                    <SelectItem value="__legacy_rule__">
                      (текущее значение) {ruleRaw}
                    </SelectItem>
                  ) : null}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <span className="text-[13px] font-medium text-foreground">
                Тип заполнения бонусных товаров заказа
              </span>
              <Select
                value={bonusSelectValue}
                onValueChange={(v) =>
                  setDraft((d) =>
                    setDraftPath(d, "orders", (o) => ({
                      ...o,
                      bonus_fill_mode:
                        v === "__none__" ? undefined : v === "__legacy_bonus__" ? o.bonus_fill_mode : v
                    }))
                  )
                }
              >
                <SelectTrigger className="h-10 max-w-md border-border/80 bg-background text-[13px] shadow-sm">
                  <SelectValue placeholder="Выберите" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">— не задано —</SelectItem>
                  {BONUS_FILL_MODE_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                  {!bonusKnown && bonusRaw ? (
                    <SelectItem value="__legacy_bonus__">
                      (текущее значение) {bonusRaw}
                    </SelectItem>
                  ) : null}
                </SelectContent>
              </Select>
            </div>
            <div className="divide-y divide-border/60 rounded-lg border border-border/70 bg-card/40">
              <ConfigCheckRow
                checked={Boolean(draft.orders?.allow_return_from_shelf)}
                onChange={(v) =>
                  setDraft((d) => setDraftPath(d, "orders", (o) => ({ ...o, allow_return_from_shelf: v })))
                }
                label="Создать возврат с полки"
              />
            </div>
          </div>
        );
      }
      case "supervision":
        return (
          <div className="space-y-3 text-[13px]">
            <p className="text-xs leading-relaxed text-muted-foreground">
              Проверять при мобильном аудите (не путать с журналом изменений веб-панели).
            </p>
            <div className="divide-y divide-border/60 rounded-lg border border-border/70 bg-card/40">
              {(
                [
                  ["check_receipt_faces", "Лица чека"],
                  ["check_merchandising", "Мерчендайзинг"],
                  ["check_default_price", "Цена по умолчанию"],
                  ["check_motivation", "Мотивация"],
                  ["check_stock", "Запас"],
                  ["check_sales", "Продажи"]
                ] as const
              ).map(([k, label]) => (
                <ConfigCheckRow
                  key={k}
                  checked={Boolean(draft.supervision?.[k])}
                  onChange={(v) =>
                    setDraft((d) => setDraftPath(d, "supervision", (s) => ({ ...s, [k]: v })))
                  }
                  label={label}
                />
              ))}
            </div>
          </div>
        );
      case "van_selling":
        return (
          <div className="space-y-6 text-[13px]">
            <div>
              <span className="mb-2 block text-[13px] font-medium text-foreground">
                Методы принятия платежей
              </span>
              {vanPaymentItemsAll.length === 0 ? (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Способы оплаты не найдены. Добавьте их в настройках финансов.
                </p>
              ) : (
                <SearchableMultiSelectPanel<string>
                  label="Методы принятия платежей"
                  hideOuterLabel
                  selectAllLabel="Выбрать все"
                  clearVisibleLabel="Снять на экране"
                  triggerPlaceholder="Выберите способы оплаты"
                  searchPlaceholder="Поиск"
                  search={vanPaySearch}
                  onSearchChange={setVanPaySearch}
                  items={vanPaymentItems}
                  selected={vanAcceptPaySet}
                  onSelectedChange={(updater) => {
                    setDraft((d) => {
                      const prev = new Set(
                        (d.van_selling?.payment_acceptance_method_ids ?? []).map(String)
                      );
                      const next = typeof updater === "function" ? updater(prev) : updater;
                      return setDraftPath(d, "van_selling", (v) => ({
                        ...v,
                        payment_acceptance_method_ids: Array.from(next)
                      }));
                    });
                  }}
                  emptyMessage="Нет строк по фильтру"
                  triggerClassName="h-10 border-border/80 bg-background text-left text-[13px]"
                  formatTriggerSummary={(sel) => {
                    if (sel.size === 0) return "Выберите методы принятия платежей";
                    return Array.from(sel)
                      .map((id) => vanPaymentItemsAll.find((i) => i.id === id)?.title ?? id)
                      .join(", ");
                  }}
                  minPopoverWidth={360}
                />
              )}
            </div>
            <div className="divide-y divide-border/60 rounded-lg border border-border/70 bg-card/40">
              {(
                [
                  ["payment_required", "Оплата требуется"],
                  ["allow_order_while_moving", "Разрешить создавать заказы движущихся"],
                  ["allow_change_movement_status", "Разрешить изменять статус движения приложения"]
                ] as const
              ).map(([k, label]) => (
                <ConfigCheckRow
                  key={k}
                  checked={Boolean(draft.van_selling?.[k])}
                  onChange={(v) =>
                    setDraft((d) => setDraftPath(d, "van_selling", (x) => ({ ...x, [k]: v })))
                  }
                  label={label}
                />
              ))}
            </div>
          </div>
        );
      default:
        return null;
    }
  })();

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-4xl gap-0 overflow-hidden p-0 sm:max-w-4xl">
        <DialogHeader className="border-b border-border/70 bg-muted/10 px-6 py-3.5 pr-12 sm:px-8">
          <DialogTitle className="font-sans text-[15px] font-normal leading-snug tracking-tight text-foreground/85 sm:text-base">
            {bulkMode
              ? agentDisplayName
              : variant === "supervisor"
                ? `Конфигурации: ${agentDisplayName}`
                : agentDisplayName}
          </DialogTitle>
          {bulkMode && bulkSummary ? (
            <p className="mt-1 text-xs text-muted-foreground">{bulkSummary}</p>
          ) : null}
          {!bulkMode ? (
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {variant === "supervisor"
                ? "Эти настройки синхронизируются с мобильным приложением супервайзера (Настройки)."
                : (
                  <>
                    Склад, филиал и территория — в{" "}
                    <Link href="/work-slots" className="font-semibold text-[var(--salec-color-status-success)] underline">
                      Рабочее место
                    </Link>
                    . Здесь только настройки мобильного приложения.
                  </>
                )}
            </p>
          ) : null}
          {bulkMode ? (
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Показаны стандартные настройки. При сохранении изменятся только отредактированные поля у
              выбранных агентов.
              {patchSectionCount > 0 ? (
                <span className="mt-1 block font-medium text-[var(--salec-color-status-success)] dark:text-[var(--salec-color-action-primary)]">
                  Изменено разделов: {patchSectionCount}
                </span>
              ) : null}
            </p>
          ) : null}
          {displaySaveError ? (
            <div
              role="alert"
              className="mt-2 rounded-md border border-red-500/40 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-800 dark:bg-red-950/40 dark:text-red-200"
            >
              {displaySaveError}
            </div>
          ) : null}
          <DialogDescription className="sr-only">
            {variant === "supervisor"
              ? "Настройки конфигурации мобильного приложения для супервайзера"
              : "Настройки конфигурации мобильного приложения для агента"}
          </DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 max-h-[min(65vh,640px)] gap-0">
          <nav className="w-[13.5rem] shrink-0 overflow-y-auto border-r border-border/70 bg-muted/90 p-2 dark:bg-muted/40">
            {visibleTabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  "mb-0.5 w-full rounded-md px-2.5 py-2 text-left text-[12px] font-medium leading-snug transition-colors",
                  tab === t.id
                    ? "bg-[var(--salec-color-action-primary)] text-white shadow-sm dark:bg-[var(--salec-color-action-primary)]"
                    : "text-foreground/90 hover:bg-card/70 dark:hover:bg-muted/60"
                )}
              >
                {t.label}
              </button>
            ))}
          </nav>
          <div className="min-h-0 flex-1 overflow-y-auto bg-background px-6 py-4 sm:px-8">{panel}</div>
        </div>
        <DialogFooter className="mx-0 mb-0 flex flex-row flex-wrap items-center justify-between gap-3 border-t border-border/70 bg-muted/10 px-6 py-4 sm:px-8">
          <Button
            type="button"
            variant="outline"
            className="shrink-0 border-red-500/70 text-red-600 hover:bg-red-50 dark:border-red-400/60 dark:text-red-400 dark:hover:bg-red-950/40"
            onClick={handleReset}
            disabled={saving}
          >
            Сбросить настройки
          </Button>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="shrink-0"
              onClick={() => void handleSave("changed")}
              disabled={saving || patchSectionCount === 0}
              title="Записывает только поля, которые вы изменили в этом окне"
            >
              {saving ? "Сохранение…" : "Сохранить только изменённое"}
            </Button>
            <Button
              type="button"
              className="shrink-0 bg-[var(--salec-color-action-primary)] text-white hover:bg-[var(--salec-color-action-primary-hover)] dark:bg-[var(--salec-color-action-primary)] dark:hover:bg-[var(--salec-color-action-primary-hover)]"
              onClick={() => void handleSave("full")}
              disabled={saving}
              title="Записывает всю конфигурацию как на экране и заменяет остальные настройки"
            >
              {saving ? "Сохранение…" : bulkMode ? "Применить всё к выбранным" : "Сохранить всё"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
