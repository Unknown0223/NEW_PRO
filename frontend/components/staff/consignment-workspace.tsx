"use client";

import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { matchesSearchTokens } from "@/lib/search-text";
import { usePermissions } from "@/lib/use-permissions";
import { STALE } from "@/lib/query-stale";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { GroupedNumberInput } from "@/components/ui/grouped-number-input";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { buttonVariants } from "@/components/ui/button-variants";
import { FilterSelect } from "@/components/ui/filter-select";
import { MonthYearPickerPopover } from "@/components/ui/month-year-picker-popover";
import { SearchableMultiSelectPanel } from "@/components/ui/searchable-multi-select-panel";
import { downloadXlsxSheet } from "@/lib/download-xlsx";
import { cn } from "@/lib/utils";
import {
  ArrowLeftRight,
  CalendarDays,
  Clock,
  Download,
  FileSpreadsheet,
  Pencil,
  Percent,
  Search,
  Upload
} from "lucide-react";
import { ConsignmentLimitTransferDialog } from "@/components/staff/consignment-limits/consignment-limit-transfer-dialog";
import { ConsignmentLimitBulkDialog } from "@/components/staff/consignment-limits/consignment-limit-bulk-dialog";
import { consignmentRowKey } from "@/components/staff/consignment-limits/consignment-limit-shared";
import { formatConsignmentCloseSchedule } from "@/lib/consignment-close-schedule";
import { ConsignmentCloseScheduleFields } from "@/components/staff/consignment-close-schedule-fields";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { formatNumberGrouped, normalizeNumericInput } from "@/lib/format-numbers";
import { useActiveTradeDirectionsCatalog } from "@/hooks/use-active-trade-directions-catalog";
import { ExcelDropTarget } from "@/components/ui/excel-file-drop-zone";
import { pickFirstExcelFile } from "@/lib/excel-file-pick";

/** Лимиты и включение консигнации редактируются на этой странице (пишутся в рабочее место + агент). */
const CONSIGNMENT_CONFIG_READONLY = false;

type ConsignmentAgentApi = {
  id: number;
  slot_id: number;
  user_id: number | null;
  code: string | null;
  work_slot_code: string | null;
  name: string;
  is_active: boolean;
  consignment: boolean;
  consignment_limit_amount: string | null;
  consignment_ignore_previous_months_debt: boolean;
  consignment_updated_at: string | null;
  consignment_period_closed_at: string | null;
  consignment_debt_cleared_at: string | null;
  consignment_close_day?: number;
  consignment_close_hour?: number;
  consignment_close_minute?: number;
  supervisor_user_id: number | null;
  supervisor_name: string | null;
  outstanding_debt: string;
  remaining_limit: string | null;
};

type ConsignmentSettingsApi = {
  month_close_day: number;
  month_close_hour: number;
  month_close_minute: number;
};

type SupervisorRow = { id: number; fio: string };

type RowDraft = {
  consignment: boolean;
  ignoreDebt: boolean;
  limitStr: string;
};

const RU_MONTHS_SHORT = [
  "янв.",
  "февр.",
  "мар.",
  "апр.",
  "мая",
  "июня",
  "июля",
  "авг.",
  "сент.",
  "окт.",
  "нояб.",
  "дек."
];

function ymNow(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function formatYearMonthRu(ym: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!m) return ym;
  const mo = Number(m[2]);
  const y = m[1];
  if (mo < 1 || mo > 12) return ym;
  return `${RU_MONTHS_SHORT[mo - 1]} ${y}`;
}

const CURRENCY_LABEL = "сум";

/** Лимит задан и > 0 — тогда доступна опция «без долгов прошлых месяцев» */
function hasPositiveLimit(s: string | null | undefined): boolean {
  const n = normalizeNumericInput(s);
  if (n === "") return false;
  const v = Number.parseFloat(n);
  return Number.isFinite(v) && v > 0;
}

function formatDateRu(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("ru-RU", { timeZone: "Asia/Tashkent" });
}

function formatDateTimeRu(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("ru-RU", {
    timeZone: "Asia/Tashkent",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  });
}

/** Guruh: barcha agentlar qarzini yopganda — oxirgi sana. */
function groupDebtClearedAt(rows: ConsignmentAgentApi[]): string | null {
  const withCons = rows.filter((r) => r.consignment);
  if (withCons.length === 0) return null;
  let max: Date | null = null;
  for (const r of withCons) {
    if (!r.consignment_debt_cleared_at) return null;
    const d = new Date(r.consignment_debt_cleared_at);
    if (Number.isNaN(d.getTime())) return null;
    if (max == null || d > max) max = d;
  }
  return max?.toISOString() ?? null;
}

function formatRemainingCell(raw: string | null | undefined): string {
  if (raw == null || raw === "" || raw === "—") return "—";
  return formatNumberGrouped(raw, { maxFractionDigits: 2 });
}

function baseDraft(r: ConsignmentAgentApi): RowDraft {
  return {
    consignment: r.consignment,
    ignoreDebt: r.consignment_ignore_previous_months_debt,
    limitStr: r.consignment_limit_amount ?? ""
  };
}

function isRowDirty(r: ConsignmentAgentApi, d: RowDraft | undefined): boolean {
  if (!d) return false;
  const b = baseDraft(r);
  return (
    d.consignment !== b.consignment ||
    d.ignoreDebt !== b.ignoreDebt ||
    normalizeNumericInput(d.limitStr) !== normalizeNumericInput(b.limitStr)
  );
}

function buildConsignmentBulkRow(
  r: ConsignmentAgentApi,
  d: RowDraft
): {
  slot_id: number;
  user_id?: number;
  consignment: boolean;
  consignment_limit_amount: string | null;
  consignment_ignore_previous_months_debt: boolean;
} {
  const lim = normalizeNumericInput(d.limitStr);
  const limitPayload = lim === "" ? null : lim;
  const ignorePayload = limitPayload == null || !d.consignment ? false : d.ignoreDebt;
  return {
    slot_id: r.slot_id,
    user_id: r.user_id ?? undefined,
    consignment: d.consignment,
    consignment_limit_amount: limitPayload,
    consignment_ignore_previous_months_debt: ignorePayload
  };
}

function parseSum(nums: (string | null | undefined)[]): string {
  let t = 0;
  for (const x of nums) {
    if (x == null || x === "" || x === "—") continue;
    const n = Number.parseFloat(String(x).replace(/\s/g, "").replace(",", "."));
    if (Number.isFinite(n)) t += n;
  }
  return t.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
}

export function ConsignmentWorkspace({ tenantSlug }: { tenantSlug: string }) {
  const qc = useQueryClient();
  const perms = usePermissions();
  const canExport = perms.has("staff.konsignatsiya.export");
  const canToggle = perms.has("staff.konsignatsiya.status");
  const canLimit = perms.has("staff.konsignatsiya.update");
  const canImport = perms.has("staff.konsignatsiya.import");
  const canCloseSchedule = perms.has("staff.konsignatsiya_zakrytie.update");
  const canTransferLimit = perms.has("staff.konsignatsiya_perekid.update");
  const canBulkLimit = perms.has("staff.konsignatsiya_limity.update");
  const canEdit = !CONSIGNMENT_CONFIG_READONLY && (canToggle || canLimit);
  const importInputRef = useRef<HTMLInputElement>(null);
  const monthPickerAnchorRef = useRef<HTMLButtonElement>(null);
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [yearMonth, setYearMonth] = useState(ymNow);
  const [tradeDirectionId, setTradeDirectionId] = useState("");
  const [supervisorSelected, setSupervisorSelected] = useState<Set<string>>(() => new Set());
  const [consFilter, setConsFilter] = useState<"" | "yes" | "no">("");
  const [search, setSearch] = useState("");
  const [drafts, setDrafts] = useState<Record<number, RowDraft>>({});
  const [editingGroups, setEditingGroups] = useState<Set<string>>(() => new Set());
  const [toast, setToast] = useState<string | null>(null);
  const [groupSearch, setGroupSearch] = useState<Record<string, string>>({});
  const [savingGroupKey, setSavingGroupKey] = useState<string | null>(null);
  const [savingAll, setSavingAll] = useState(false);
  const [importing, setImporting] = useState(false);
  const [closeDay, setCloseDay] = useState("25");
  const [closeHour, setCloseHour] = useState("0");
  const [closeMinute, setCloseMinute] = useState("0");
  const [savingClose, setSavingClose] = useState(false);
  const [closeDialogOpen, setCloseDialogOpen] = useState(false);
  const [limitDialog, setLimitDialog] = useState<"transfer" | "bulk" | null>(null);
  const tradeDirectionsQ = useActiveTradeDirectionsCatalog(tenantSlug, "consignment");
  const directionSelected =
    tradeDirectionId.trim() !== "" && Number.parseInt(tradeDirectionId, 10) > 0;

  useEffect(() => {
    setSupervisorSelected(new Set());
    setDrafts({});
    setGroupSearch({});
    setEditingGroups(new Set());
  }, [tradeDirectionId]);

  const settingsQ = useQuery({
    queryKey: ["consignment", "settings", tenantSlug],
    enabled: Boolean(tenantSlug),
    staleTime: STALE.list,
    queryFn: async () => {
      const { data } = await api.get<{ data: ConsignmentSettingsApi }>(
        `/api/${tenantSlug}/consignment/settings`
      );
      return data.data;
    }
  });

  function syncCloseDraftFromSettings(s?: ConsignmentSettingsApi | null) {
    const src = s ?? settingsQ.data;
    if (!src) return;
    setCloseDay(String(src.month_close_day ?? 25));
    setCloseHour(String(src.month_close_hour ?? 0));
    setCloseMinute(String(src.month_close_minute ?? 0));
  }

  const savedCloseLabel = useMemo(() => {
    const s = settingsQ.data;
    if (!s) return null;
    return formatConsignmentCloseSchedule(
      s.month_close_day ?? 25,
      s.month_close_hour ?? 0,
      s.month_close_minute ?? 0
    );
  }, [settingsQ.data]);

  const closeScheduleDirty = useMemo(() => {
    const s = settingsQ.data;
    if (!s) return false;
    return (
      Number.parseInt(closeDay, 10) !== (s.month_close_day ?? 25) ||
      Number.parseInt(closeHour, 10) !== (s.month_close_hour ?? 0) ||
      Number.parseInt(closeMinute, 10) !== (s.month_close_minute ?? 0)
    );
  }, [settingsQ.data, closeDay, closeHour, closeMinute]);

  async function saveGlobalCloseSchedule() {
    const day = Number.parseInt(closeDay, 10);
    const hour = Number.parseInt(closeHour, 10);
    const minute = Number.parseInt(closeMinute, 10);
    if (!Number.isInteger(day) || day < 1 || day > 31) {
      setToast("Укажите день месяца (1–31)");
      return;
    }
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
      setToast("Укажите часы (0–23)");
      return;
    }
    if (!Number.isInteger(minute) || minute < 0 || minute > 59) {
      setToast("Укажите минуты (0–59)");
      return;
    }
    setSavingClose(true);
    try {
      await api.patch(`/api/${tenantSlug}/consignment/settings`, {
        month_close_day: day,
        month_close_hour: hour,
        month_close_minute: minute
      });
      syncClosuresOnNextFetchRef.current = true;
      await qc.invalidateQueries({ queryKey: ["consignment"] });
      setCloseDialogOpen(false);
      setToast(`Время закрытия для всех: ${formatConsignmentCloseSchedule(day, hour, minute)}`);
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Не удалось сохранить время закрытия");
    } finally {
      setSavingClose(false);
    }
  }

  const supervisorsQ = useQuery({
    queryKey: ["supervisors", tenantSlug, "consignment"],
    enabled: Boolean(tenantSlug),
    staleTime: STALE.list,
    queryFn: async () => {
      const { data } = await api.get<{ data: SupervisorRow[] }>(`/api/${tenantSlug}/supervisors`);
      return data.data;
    }
  });

  const onLimitsChanged = (message: string) => {
    setDrafts({});
    setEditingGroups(new Set());
    setToast(message);
    void qc.invalidateQueries({ queryKey: ["consignment"] });
    void qc.invalidateQueries({ queryKey: ["staff", tenantSlug, "agents"] });
  };

  const supervisorPanelItems = useMemo(
    () => [
      { id: "__no_sup__", title: "Агенты без супервайзера" },
      ...(supervisorsQ.data ?? []).map((s) => ({ id: String(s.id), title: s.fio }))
    ],
    [supervisorsQ.data]
  );

  const supKeyForQuery = Array.from(supervisorSelected).sort().join(",");

  const syncClosuresOnNextFetchRef = useRef(false);

  const listQ = useQuery({
    queryKey: [
      "consignment",
      "v5",
      tenantSlug,
      yearMonth,
      tradeDirectionId,
      supKeyForQuery,
      consFilter,
      search
    ],
    enabled: Boolean(tenantSlug) && directionSelected,
    staleTime: 30_000,
    queryFn: async () => {
      const p = new URLSearchParams();
      p.set("year_month", yearMonth);
      p.set("trade_direction_id", tradeDirectionId);
      p.set("sync_closures", "1");
      syncClosuresOnNextFetchRef.current = false;
      if (consFilter === "yes" || consFilter === "no") p.set("consignment", consFilter);
      if (search.trim()) p.set("search", search.trim());
      if (supervisorSelected.has("__no_sup__")) {
        p.set("agents_without_supervisor", "1");
      } else {
        const raw = Array.from(supervisorSelected).find((x) => x !== "__no_sup__");
        if (raw) {
          const n = Number.parseInt(raw, 10);
          if (Number.isFinite(n) && n > 0) p.set("supervisor_user_id", String(n));
        }
      }
      const { data } = await api.get<{ data: ConsignmentAgentApi[] }>(
        `/api/${tenantSlug}/consignment/agents?${p.toString()}`
      );
      return data.data;
    }
  });

  const rows = useMemo(() => listQ.data ?? [], [listQ.data]);

  /** После обновления списка с сервера — сбрасываем черновики, совпавшие с данными */
  useEffect(() => {
    setDrafts((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const r of rows) {
        const d = next[consignmentRowKey(r)];
        if (d && !isRowDirty(r, d)) {
          delete next[consignmentRowKey(r)];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [rows]);

  const grouped = useMemo(() => {
    const m = new Map<string, ConsignmentAgentApi[]>();
    for (const r of rows) {
      const key = r.supervisor_name?.trim() || "Без супервайзера";
      if (!m.has(key)) m.set(key, []);
      m.get(key)!.push(r);
    }
    return Array.from(m.entries()).sort((a, b) => a[0].localeCompare(b[0], "ru"));
  }, [rows]);

  const toggleSupervisorSingleSelect: Dispatch<SetStateAction<Set<string>>> = (action) => {
    setSupervisorSelected((prev) => {
      const next = typeof action === "function" ? action(prev) : action;
      if (next.size === 0) return next;
      const last = Array.from(next).at(-1)!;
      return new Set([last]);
    });
  };

  const updateDraft = (r: ConsignmentAgentApi, patch: Partial<RowDraft>) => {
    setDrafts((prev) => {
      const cur = prev[consignmentRowKey(r)] ?? baseDraft(r);
      let nextPatch = { ...patch };
      if (patch.consignment === false) {
        nextPatch = { ...nextPatch, ignoreDebt: false };
      }
      const merged = { ...cur, ...nextPatch };
      if (patch.limitStr !== undefined && !hasPositiveLimit(patch.limitStr)) {
        merged.ignoreDebt = false;
      }
      return { ...prev, [consignmentRowKey(r)]: merged };
    });
  };

  const patchAllDrafts = (list: ConsignmentAgentApi[], patch: Partial<RowDraft>) => {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const r of list) {
        const cur = { ...(next[consignmentRowKey(r)] ?? baseDraft(r)), ...patch };
        if (patch.consignment === false) cur.ignoreDebt = false;
        if (patch.limitStr !== undefined && !hasPositiveLimit(patch.limitStr))
          cur.ignoreDebt = false;
        next[consignmentRowKey(r)] = cur;
      }
      return next;
    });
  };

  /** Галочка «без долгов…» только при лимите & вкл. консигнации */
  const patchAllIgnoreDebtInGroup = (list: ConsignmentAgentApi[], value: boolean) => {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const r of list) {
        const cur = next[consignmentRowKey(r)] ?? baseDraft(r);
        const limStr = cur.limitStr ?? r.consignment_limit_amount ?? "";
        if (!cur.consignment || !hasPositiveLimit(limStr)) {
          next[consignmentRowKey(r)] = { ...cur, ignoreDebt: false };
        } else {
          next[consignmentRowKey(r)] = { ...cur, ignoreDebt: value };
        }
      }
      return next;
    });
  };

  const rowConsignment = (r: ConsignmentAgentApi) =>
    drafts[consignmentRowKey(r)]?.consignment ?? r.consignment;
  const rowIgnoreDebt = (r: ConsignmentAgentApi) =>
    drafts[consignmentRowKey(r)]?.ignoreDebt ?? r.consignment_ignore_previous_months_debt;

  const cancelDraftsInList = (list: ConsignmentAgentApi[]) => {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const r of list) delete next[consignmentRowKey(r)];
      return next;
    });
  };

  const exitGroupEdit = (groupTitle: string, list: ConsignmentAgentApi[]) => {
    cancelDraftsInList(list);
    setEditingGroups((prev) => {
      if (!prev.has(groupTitle)) return prev;
      const next = new Set(prev);
      next.delete(groupTitle);
      return next;
    });
  };

  const enterGroupEdit = (groupTitle: string) => {
    setEditingGroups((prev) => {
      if (prev.has(groupTitle)) return prev;
      const next = new Set(prev);
      next.add(groupTitle);
      return next;
    });
  };

  const saveGroupDrafts = async (groupTitle: string, visible: ConsignmentAgentApi[]) => {
    const dirty = visible.filter((r) => isRowDirty(r, drafts[consignmentRowKey(r)]));
    if (dirty.length === 0) {
      setEditingGroups((prev) => {
        if (!prev.has(groupTitle)) return prev;
        const next = new Set(prev);
        next.delete(groupTitle);
        return next;
      });
      return;
    }
    setSavingGroupKey(groupTitle);
    try {
      const body = {
        rows: dirty.map((r) => buildConsignmentBulkRow(r, drafts[consignmentRowKey(r)]!))
      };
      await api.patch(`/api/${tenantSlug}/consignment/agents/bulk-rows`, body);
      cancelDraftsInList(dirty);
      setEditingGroups((prev) => {
        if (!prev.has(groupTitle)) return prev;
        const next = new Set(prev);
        next.delete(groupTitle);
        return next;
      });
      setToast(`Сохранено строк: ${dirty.length}`);
      await qc.invalidateQueries({ queryKey: ["consignment"] });
      await qc.invalidateQueries({ queryKey: ["staff", tenantSlug, "agents"] });
      await listQ.refetch();
    } catch {
      setToast("Ошибка сохранения — проверьте данные и права");
    } finally {
      setSavingGroupKey(null);
    }
  };

  const anyDirtyGlobal = useMemo(
    () => rows.some((r) => isRowDirty(r, drafts[consignmentRowKey(r)])),
    [rows, drafts]
  );

  const saveAllDrafts = async () => {
    const dirty = rows.filter((r) => isRowDirty(r, drafts[consignmentRowKey(r)]));
    if (dirty.length === 0) return;
    setSavingAll(true);
    try {
      const body = {
        rows: dirty.map((r) => buildConsignmentBulkRow(r, drafts[consignmentRowKey(r)]!))
      };
      await api.patch(`/api/${tenantSlug}/consignment/agents/bulk-rows`, body);
      cancelDraftsInList(dirty);
      setEditingGroups(new Set());
      setToast(`Сохранено изменений: ${dirty.length}`);
      await qc.invalidateQueries({ queryKey: ["consignment"] });
      await qc.invalidateQueries({ queryKey: ["staff", tenantSlug, "agents"] });
      await listQ.refetch();
    } catch {
      setToast("Ошибка сохранения — проверьте данные и права");
    } finally {
      setSavingAll(false);
    }
  };

  const groupHasDirty = (visible: ConsignmentAgentApi[]) =>
    visible.some((r) => isRowDirty(r, drafts[consignmentRowKey(r)]));

  const exportExcel = async () => {
    if (!directionSelected || rows.length === 0) {
      setToast("Сначала выберите направление и дождитесь загрузки данных");
      return;
    }
    const headers = [
      "Код",
      "Название Т.П.",
      "Валюта",
      "Вкл/откл консигнация",
      "Дата последнего изменения",
      "Расписание закрытия",
      "Дата закрытия периода",
      "Дата погашения долга за месяц",
      "Лимит без учёта долгов за прошлые месяцы",
      "Установленный лимит",
      "Текущий лимит",
      "Супервайзер"
    ];
    const dataRows = rows.map((r) => [
      r.code ?? r.work_slot_code ?? "",
      r.name,
      CURRENCY_LABEL,
      r.consignment ? "Да" : "Нет",
      r.consignment_updated_at
        ? new Date(r.consignment_updated_at).toLocaleString("ru-RU", { timeZone: "Asia/Tashkent" })
        : "",
      r.consignment
        ? (savedCloseLabel ??
          formatConsignmentCloseSchedule(
            r.consignment_close_day ?? 25,
            r.consignment_close_hour ?? 0,
            r.consignment_close_minute ?? 0
          ))
        : "",
      formatDateRu(r.consignment_period_closed_at),
      formatDateRu(r.consignment_debt_cleared_at),
      r.consignment_ignore_previous_months_debt ? "Да" : "Нет",
      r.consignment_limit_amount ?? "",
      r.remaining_limit ?? "",
      r.supervisor_name ?? "—"
    ]);
    await downloadXlsxSheet(`konsignatsiya-${yearMonth}.xlsx`, "Консигнация", headers, dataRows, {
      colWidths: [14, 10, 28, 8, 12, 18, 18, 14, 14, 14, 14, 14, 22]
    });
  };

  const downloadImportTemplate = async () => {
    if (!directionSelected) {
      setToast("Сначала выберите направление торговли");
      return;
    }
    try {
      const res = await api.get(
        `/api/${tenantSlug}/consignment/import-template?trade_direction_id=${encodeURIComponent(tradeDirectionId)}`,
        { responseType: "blob" }
      );
      const url = URL.createObjectURL(res.data as Blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `konsignatsiya-shablon-${yearMonth}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      setToast("Шаблон загружен — заполните лимиты и импортируйте обратно");
    } catch {
      setToast("Не удалось скачать шаблон");
    }
  };

  const importFromExcel = async (file: File) => {
    if (!directionSelected) {
      setToast("Сначала выберите направление торговли");
      return;
    }
    setImporting(true);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const { data } = await api.post<{
        data: { updated: number; skipped: number; errors: string[] };
      }>(
        `/api/${tenantSlug}/consignment/import.xlsx?trade_direction_id=${encodeURIComponent(tradeDirectionId)}`,
        fd,
        { headers: { "Content-Type": "multipart/form-data" } }
      );
      const r = data.data;
      if (r.errors.length > 0) {
        setToast(
          `Импорт: обновлено ${r.updated}. Ошибки (${r.errors.length}): ${r.errors.slice(0, 3).join("; ")}${r.errors.length > 3 ? "…" : ""}`
        );
      } else {
        setToast(
          `Импорт завершён: обновлено ${r.updated}${r.skipped ? `, пропущено пустых строк ${r.skipped}` : ""}`
        );
      }
      void qc.invalidateQueries({ queryKey: ["consignment"] });
      void qc.invalidateQueries({ queryKey: ["staff", tenantSlug, "agents"] });
    } catch {
      setToast("Ошибка импорта — проверьте шаблон Excel");
    } finally {
      setImporting(false);
    }
  };

  const filterRowsInGroup = (groupKey: string, list: ConsignmentAgentApi[]) => {
    const q = (groupSearch[groupKey] ?? "").trim().toLowerCase();
    if (!q) return list;
    return list.filter((r) =>
      matchesSearchTokens(
        [r.work_slot_code ?? "", r.code ?? "", r.name].join(" "),
        groupSearch[groupKey] ?? ""
      )
    );
  };

  const limitStrForRow = (r: ConsignmentAgentApi) =>
    drafts[consignmentRowKey(r)]?.limitStr ?? r.consignment_limit_amount ?? "";

  const displayRow = (r: ConsignmentAgentApi) => {
    const d = drafts[consignmentRowKey(r)];
    const consignment = d?.consignment ?? r.consignment;
    const limitStr = d?.limitStr ?? r.consignment_limit_amount ?? "";
    const canIgnore = consignment && hasPositiveLimit(limitStr);
    const rawIgnore = d?.ignoreDebt ?? r.consignment_ignore_previous_months_debt;
    return {
      consignment,
      ignoreDebt: canIgnore && rawIgnore,
      limitStr,
      remaining: r.remaining_limit,
      ignoreStale:
        d != null && canIgnore && d.ignoreDebt !== r.consignment_ignore_previous_months_debt,
      canIgnoreDebt: canIgnore
    };
  };

  return (
    <div className="space-y-0">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Консигнация</h1>
          <p className="mt-1 max-w-2xl text-xs text-muted-foreground">
            Активные рабочие места: сотрудник назначен или место свободно. Здесь включается
            консигнация и задаётся лимит (сохраняется на рабочем месте и у агента). Долги и остаток
            лимита — за выбранный месяц.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5"
            disabled={settingsQ.isLoading}
            onClick={() => {
              syncCloseDraftFromSettings();
              setCloseDialogOpen(true);
            }}
            title="Время автозакрытия консигнации для всех агентов"
          >
            <Clock className="size-4" />
            {savedCloseLabel ? `Закрытие: ${savedCloseLabel}` : "Время закрытия"}
          </Button>
          {!CONSIGNMENT_CONFIG_READONLY ? (
            <>
              {canTransferLimit ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  disabled={!directionSelected}
                  title={
                    directionSelected
                      ? "Передать часть лимита между агентами одного супервайзера"
                      : "Сначала выберите направление"
                  }
                  onClick={() => setLimitDialog("transfer")}
                >
                  <ArrowLeftRight className="size-4" />
                  Перераспределить лимит
                </Button>
              ) : null}
              {canBulkLimit ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  disabled={!directionSelected}
                  title={
                    directionSelected
                      ? "Лимиты прошлого месяца или % от плана — сразу всем агентам"
                      : "Сначала выберите направление"
                  }
                  onClick={() => setLimitDialog("bulk")}
                >
                  <Percent className="size-4" />
                  Установить лимиты
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={cn("gap-1.5", !canImport && "hidden")}
                disabled={!directionSelected}
                onClick={() => void downloadImportTemplate()}
              >
                <Download className="size-4" />
                Шаблон
              </Button>
              <ExcelDropTarget
                disabled={!directionSelected || importing}
                onFile={(f) => void importFromExcel(f)}
              >
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={cn("gap-1.5", !canImport && "hidden")}
                  disabled={!directionSelected || importing || !canImport}
                  onClick={() => importInputRef.current?.click()}
                >
                  <Upload className="size-4" />
                  {importing ? "Импорт…" : "Импорт из Excel"}
                </Button>
              </ExcelDropTarget>
              <input
                ref={importInputRef}
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={(e) => {
                  const f = pickFirstExcelFile(e.target.files);
                  if (f) void importFromExcel(f);
                  if (importInputRef.current) importInputRef.current.value = "";
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={cn("gap-1.5", !canExport && "hidden")}
                onClick={() => void exportExcel()}
                disabled={!directionSelected || rows.length === 0}
              >
                <FileSpreadsheet className="size-4" />
                Excel
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className={cn("gap-1.5", !canExport && "hidden")}
              onClick={() => void exportExcel()}
              disabled={!directionSelected || rows.length === 0}
            >
              <FileSpreadsheet className="size-4" />
              Excel
            </Button>
          )}
        </div>
      </div>

      {toast ? (
        <p
          className="mb-3 rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-foreground"
          role="status"
        >
          {toast}{" "}
          <button
            type="button"
            className="ml-2 text-primary underline"
            onClick={() => setToast(null)}
          >
            закрыть
          </button>
        </p>
      ) : null}

      {directionSelected ? (
        <>
          <ConsignmentLimitTransferDialog
            open={canTransferLimit && limitDialog === "transfer"}
            onClose={() => setLimitDialog(null)}
            tenantSlug={tenantSlug}
            tradeDirectionId={tradeDirectionId}
            supervisors={supervisorsQ.data ?? []}
            initialSupervisor={
              supervisorSelected.size === 1 ? Array.from(supervisorSelected)[0]! : ""
            }
            onDone={onLimitsChanged}
          />
          <ConsignmentLimitBulkDialog
            open={canBulkLimit && limitDialog === "bulk"}
            onClose={() => setLimitDialog(null)}
            tenantSlug={tenantSlug}
            tradeDirectionId={tradeDirectionId}
            supervisors={supervisorsQ.data ?? []}
            initialSupervisor={
              supervisorSelected.size === 1 ? Array.from(supervisorSelected)[0]! : ""
            }
            pageMonth={yearMonth}
            onDone={onLimitsChanged}
          />
        </>
      ) : null}

      <Dialog
        open={closeDialogOpen}
        onOpenChange={(open) => {
          setCloseDialogOpen(open);
          if (open) syncCloseDraftFromSettings();
          else syncCloseDraftFromSettings();
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Закрытие консигнации</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">
            Одно время для всех агентов и рабочих мест. Индивидуальное изменение агента на
            автозакрытие не влияет — действует эта настройка.
          </p>
          <ConsignmentCloseScheduleFields
            closeDay={closeDay}
            closeHour={closeHour}
            closeMinute={closeMinute}
            onCloseDayChange={setCloseDay}
            onCloseHourChange={setCloseHour}
            onCloseMinuteChange={setCloseMinute}
            className="grid grid-cols-3 gap-2"
          />
          <DialogFooter className="flex-row justify-end gap-2 border-0 bg-transparent p-0">
            <Button
              type="button"
              variant="outline"
              disabled={savingClose}
              onClick={() => setCloseDialogOpen(false)}
            >
              Отмена
            </Button>
            <Button
              type="button"
              className="bg-[var(--salec-color-action-primary)] text-white hover:bg-[var(--salec-color-action-primary-hover)]"
              disabled={savingClose || !closeScheduleDirty || !canCloseSchedule}
              onClick={() => void saveGlobalCloseSchedule()}
            >
              {savingClose ? "Сохранение…" : "Сохранить"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="orders-hub-section orders-hub-section--filters mb-8 md:mb-10">
        <Card className="rounded-none border-0 bg-transparent shadow-none hover:shadow-none">
          <CardContent className="p-5 sm:p-6">
            <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-foreground/80">
              Фильтр
            </p>
            <div className="flex flex-wrap items-end gap-x-6 gap-y-4 md:gap-x-8">
              <div className="grid min-w-[10rem] max-w-[13.5rem] flex-[1_1_10rem] gap-2">
                <Label className="text-xs font-medium text-foreground/88">Месяц и год</Label>
                <button
                  ref={monthPickerAnchorRef}
                  type="button"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "h-9 w-full justify-start gap-2 font-normal",
                    monthPickerOpen && "border-primary/60 bg-primary/5"
                  )}
                  aria-expanded={monthPickerOpen}
                  aria-haspopup="dialog"
                  aria-label="Выбрать месяц отчёта"
                  onClick={() => setMonthPickerOpen((o) => !o)}
                >
                  <CalendarDays className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 truncate text-sm font-medium capitalize tabular-nums text-foreground">
                    {formatYearMonthRu(yearMonth)}
                  </span>
                </button>
                <MonthYearPickerPopover
                  open={monthPickerOpen}
                  onOpenChange={setMonthPickerOpen}
                  anchorRef={monthPickerAnchorRef}
                  value={yearMonth}
                  onChange={(ym) => setYearMonth(ym)}
                />
              </div>
              <label className="grid min-w-[12rem] max-w-[18rem] flex-[1_1_14rem] gap-2 text-xs font-medium text-foreground/88">
                <span>Направление торговли</span>
                <FilterSelect
                  className="h-9 w-full"
                  emptyLabel="Выберите направление"
                  value={tradeDirectionId}
                  onChange={(e) => setTradeDirectionId(e.target.value)}
                  disabled={tradeDirectionsQ.isLoading}
                >
                  {(
                    tradeDirectionsQ.rows as Array<{
                      id: number;
                      name: string;
                      code: string | null;
                    }>
                  ).map((td) => (
                    <option key={td.id} value={String(td.id)}>
                      {td.name}
                    </option>
                  ))}
                </FilterSelect>
              </label>
              <div className="grid min-w-[12rem] max-w-[20rem] flex-[1_1_14rem] gap-2">
                <SearchableMultiSelectPanel
                  label="Супервайзер"
                  items={supervisorPanelItems}
                  selected={supervisorSelected}
                  onSelectedChange={toggleSupervisorSingleSelect}
                  loading={supervisorsQ.isLoading}
                  searchPlaceholder="Поиск"
                  triggerPlaceholder={directionSelected ? "Все" : "Сначала направление"}
                  emptyMessage="Нет супервайзеров"
                  className="w-full"
                  minPopoverWidth={320}
                  disabled={!directionSelected}
                />
              </div>
              <label className="grid min-w-[9.5rem] max-w-[11rem] flex-[0_1_auto] gap-2 text-xs font-medium text-foreground/88">
                <span>Консигнация</span>
                <FilterSelect
                  className="h-9 w-full"
                  emptyLabel="Все"
                  value={consFilter}
                  disabled={!directionSelected}
                  onChange={(e) => setConsFilter(e.target.value as "" | "yes" | "no")}
                >
                  <option value="yes">Да</option>
                  <option value="no">Нет</option>
                </FilterSelect>
              </label>
              <div className="grid min-w-[12rem] flex-[1_1_16rem] gap-2">
                <Label className="text-xs font-medium text-foreground/88">Поиск</Label>
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    className="h-9 pl-9"
                    placeholder="Код, название Т.П.…"
                    value={search}
                    disabled={!directionSelected}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-end gap-3 border-border/50 pt-1 md:border-l md:pl-6 md:pt-0">
                {canEdit ? (
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    className="h-9 shrink-0 bg-[var(--salec-color-action-primary)] px-4 text-white hover:bg-[var(--salec-color-action-primary-hover)] disabled:opacity-50"
                    disabled={
                      !directionSelected || !anyDirtyGlobal || savingAll || savingGroupKey != null
                    }
                    onClick={() => void saveAllDrafts()}
                  >
                    Сохранить всё
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="h-9 shrink-0 px-4"
                  disabled={!directionSelected || savingAll || savingGroupKey != null}
                  onClick={() => {
                    if (!directionSelected) return;
                    syncClosuresOnNextFetchRef.current = true;
                    void listQ.refetch();
                  }}
                >
                  Обновить
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {!directionSelected ? (
        <div className="mt-6 rounded-lg border border-dashed bg-card py-16 text-center text-sm text-muted-foreground">
          Выберите направление торговли — данные загружаются только для одного направления
        </div>
      ) : null}

      {directionSelected && listQ.isLoading ? (
        <div className="mt-6 rounded-lg border bg-card py-12 text-center text-sm text-muted-foreground">
          Загрузка…
        </div>
      ) : null}
      {directionSelected && listQ.isError ? (
        <div className="mt-6 rounded-lg border border-destructive/40 bg-destructive/5 py-12 text-center text-sm text-destructive">
          Не удалось загрузить список
        </div>
      ) : null}

      {directionSelected && !listQ.isLoading && !listQ.isError && grouped.length === 0 ? (
        <div className="mt-6 rounded-lg border bg-card py-12 text-center text-sm text-muted-foreground">
          Нет данных
        </div>
      ) : null}

      {directionSelected ? (
        <div className="mt-6 space-y-3 md:mt-8 md:space-y-4">
          {grouped.map(([groupTitle, groupRows]) => {
            const visible = filterRowsInGroup(groupTitle, groupRows);
            const consAllOn = visible.length > 0 && visible.every((r) => rowConsignment(r));
            const consSome = visible.some((r) => rowConsignment(r));
            const consMixed = consSome && !consAllOn;
            const ignEligible = visible.filter(
              (r) => rowConsignment(r) && hasPositiveLimit(limitStrForRow(r))
            );
            const ignAllOn = ignEligible.length > 0 && ignEligible.every((r) => rowIgnoreDebt(r));
            const ignSome = ignEligible.some((r) => rowIgnoreDebt(r));
            const ignMixed = ignSome && !ignAllOn;
            const dirty = groupHasDirty(visible);
            const groupEditing = canEdit && editingGroups.has(groupTitle);
            const sumEstablished = parseSum(visible.map((r) => r.consignment_limit_amount));
            const sumCurrent = parseSum(visible.map((r) => r.remaining_limit));
            const groupClearedAt = groupDebtClearedAt(visible);
            return (
              <div
                key={groupTitle}
                className="orders-hub-section orders-hub-section--table !mb-3 overflow-hidden last:!mb-0"
              >
                <Card className="overflow-hidden rounded-none border-0 bg-transparent shadow-none hover:shadow-none">
                  <CardContent className="p-0">
                    <div className="flex flex-col gap-2 border-b border-border/50 bg-muted/15 px-3 py-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-3 sm:gap-y-2 sm:px-4">
                      <div className="min-w-0 sm:pr-2">
                        <h3 className="truncate text-sm font-semibold leading-tight text-foreground">
                          {groupTitle}
                        </h3>
                        {groupClearedAt ? (
                          <p className="mt-0.5 text-[11px] text-[var(--salec-color-status-success)] dark:text-[var(--salec-color-action-primary)]">
                            Все агенты закрыли долг: {formatDateRu(groupClearedAt)}
                          </p>
                        ) : visible.some((r) => r.consignment && r.consignment_period_closed_at) ? (
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            Ожидается погашение долга агентами
                          </p>
                        ) : null}
                      </div>
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                        <div className="relative w-full min-w-0 sm:w-[min(100%,240px)]">
                          <Search className="absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                          <Input
                            className="h-8 pl-8 text-xs"
                            placeholder="Поиск в группе…"
                            value={groupSearch[groupTitle] ?? ""}
                            onChange={(e) =>
                              setGroupSearch((g) => ({ ...g, [groupTitle]: e.target.value }))
                            }
                          />
                        </div>
                        <div className="flex shrink-0 flex-row flex-nowrap items-center gap-2">
                          {canEdit ? (
                            !groupEditing ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-8 gap-1.5"
                                disabled={
                                  visible.length === 0 || savingGroupKey != null || savingAll
                                }
                                onClick={() => enterGroupEdit(groupTitle)}
                              >
                                <Pencil className="size-3.5" />
                                Изменить
                              </Button>
                            ) : (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="default"
                                  className="h-8 bg-[var(--salec-color-action-primary)] text-white hover:bg-[var(--salec-color-action-primary-hover)]"
                                  disabled={!dirty || savingGroupKey === groupTitle || savingAll}
                                  onClick={() => void saveGroupDrafts(groupTitle, visible)}
                                >
                                  Сохранить
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-8"
                                  disabled={savingGroupKey === groupTitle || savingAll}
                                  onClick={() => exitGroupEdit(groupTitle, visible)}
                                >
                                  Отменить
                                </Button>
                              </>
                            )
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="overflow-x-auto bg-card">
                      <table className="w-full min-w-[1060px] border-collapse text-sm">
                        <thead>
                          <tr className="border-b border-border bg-muted/20 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                            <th className="px-2 py-1.5">Код</th>
                            <th className="min-w-[12rem] px-2 py-1.5">Название Т.П.</th>
                            <th className="w-[5.5rem] px-2 py-1.5">Валюта</th>
                            <th className="w-[7rem] px-2 py-1.5 text-center align-middle normal-case">
                              <div className="flex flex-col items-center gap-1">
                                <input
                                  type="checkbox"
                                  className="size-4 rounded border-input accent-primary disabled:opacity-40"
                                  ref={(el) => {
                                    if (el) el.indeterminate = consMixed;
                                  }}
                                  checked={consAllOn}
                                  onChange={() =>
                                    patchAllDrafts(visible, { consignment: !consAllOn })
                                  }
                                  disabled={!groupEditing || !canToggle || visible.length === 0}
                                  aria-label="Включить или выключить консигнацию для всех строк группы"
                                  title={
                                    groupEditing
                                      ? "Отметить все: консигнация вкл/откл"
                                      : "Сначала нажмите «Изменить»"
                                  }
                                />
                                <span className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
                                  вкл/откл
                                </span>
                              </div>
                            </th>
                            <th className="min-w-[9rem] px-2 py-1.5">Дата изм.</th>
                            <th
                              className="min-w-[8rem] px-2 py-1.5 leading-tight normal-case"
                              title="Расписание закрытия — общее для всех (блок сверху)"
                            >
                              Закрытие
                            </th>
                            <th
                              className="min-w-[8rem] px-2 py-1.5 leading-tight normal-case"
                              title="Фактическая дата закрытия периода"
                            >
                              Период
                              <br />
                              <span className="text-[9px] font-normal normal-case text-muted-foreground">
                                закрыт
                              </span>
                            </th>
                            <th
                              className="min-w-[8rem] px-2 py-1.5 leading-tight normal-case"
                              title="Когда долг за выбранный месяц полностью погашен (после закрытия)"
                            >
                              Долг
                              <br />
                              <span className="text-[9px] font-normal normal-case text-muted-foreground">
                                закрыт
                              </span>
                            </th>
                            <th
                              className="w-[6rem] px-2 py-1.5 text-center align-middle leading-tight normal-case"
                              title="Без учёта долгов за прошлые месяцы"
                            >
                              <div className="flex flex-col items-center gap-1">
                                <input
                                  type="checkbox"
                                  className="size-4 rounded border-input accent-primary disabled:opacity-40"
                                  ref={(el) => {
                                    if (el) el.indeterminate = ignMixed;
                                  }}
                                  checked={ignAllOn}
                                  onChange={() => patchAllIgnoreDebtInGroup(visible, !ignAllOn)}
                                  disabled={
                                    !groupEditing ||
                                    !canLimit ||
                                    visible.length === 0 ||
                                    ignEligible.length === 0
                                  }
                                  aria-label="Включить опцию «без долгов прошлых месяцев» для всех строк группы (где задан лимит)"
                                  title={
                                    groupEditing
                                      ? "Только для строк с лимитом и включённой консигнацией"
                                      : "Сначала нажмите «Изменить»"
                                  }
                                />
                                <span className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground leading-tight">
                                  без долг.
                                  <br />
                                  прошл. мес.
                                </span>
                              </div>
                            </th>
                            <th className="min-w-[8rem] px-2 py-1.5 text-right">Установл. лимит</th>
                            <th className="min-w-[7rem] px-2 py-1.5 text-right">Текущий лимит</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visible.length === 0 ? (
                            <tr>
                              <td
                                colSpan={10}
                                className="px-3 py-6 text-center text-muted-foreground"
                              >
                                Нет строк
                              </td>
                            </tr>
                          ) : null}
                          {visible.map((r) => {
                            const disp = displayRow(r);
                            const rowDirty = isRowDirty(r, drafts[consignmentRowKey(r)]);
                            return (
                              <tr
                                key={consignmentRowKey(r)}
                                className={cn(
                                  "border-b border-border/60 hover:bg-muted/15",
                                  rowDirty && "bg-amber-500/5"
                                )}
                              >
                                <td className="px-2 py-1.5 font-mono text-xs align-middle">
                                  {r.code ?? r.work_slot_code ?? "—"}
                                </td>
                                <td className="px-2 py-1.5 align-middle">{r.name}</td>
                                <td className="px-2 py-1.5 align-middle text-xs text-muted-foreground">
                                  {CURRENCY_LABEL}
                                </td>
                                <td className="px-2 py-1.5 text-center align-middle">
                                  <input
                                    type="checkbox"
                                    className="size-4 rounded border-input accent-primary disabled:opacity-40"
                                    checked={disp.consignment}
                                    disabled={!groupEditing || !canToggle}
                                    onChange={(e) =>
                                      updateDraft(r, { consignment: e.target.checked })
                                    }
                                    title={
                                      groupEditing
                                        ? "Консигнация для агента"
                                        : "Сначала нажмите «Изменить»"
                                    }
                                  />
                                </td>
                                <td className="px-2 py-1.5 align-middle text-xs text-muted-foreground tabular-nums">
                                  {formatDateTimeRu(r.consignment_updated_at)}
                                </td>
                                <td className="px-2 py-1.5 align-middle text-xs tabular-nums text-muted-foreground">
                                  {r.consignment
                                    ? (savedCloseLabel ??
                                      formatConsignmentCloseSchedule(
                                        r.consignment_close_day ?? 25,
                                        r.consignment_close_hour ?? 0,
                                        r.consignment_close_minute ?? 0
                                      ))
                                    : "—"}
                                </td>
                                <td className="px-2 py-1.5 align-middle text-xs tabular-nums text-muted-foreground">
                                  {r.consignment
                                    ? formatDateTimeRu(r.consignment_period_closed_at)
                                    : "—"}
                                </td>
                                <td
                                  className={cn(
                                    "px-2 py-1.5 align-middle text-xs tabular-nums",
                                    r.consignment_debt_cleared_at
                                      ? "font-medium text-[var(--salec-color-status-success)] dark:text-[var(--salec-color-action-primary)]"
                                      : "text-muted-foreground"
                                  )}
                                >
                                  {r.consignment
                                    ? formatDateRu(r.consignment_debt_cleared_at)
                                    : "—"}
                                </td>
                                <td className="px-2 py-1.5 text-center align-middle">
                                  <input
                                    type="checkbox"
                                    className="size-4 rounded border-input accent-primary disabled:opacity-40"
                                    checked={disp.ignoreDebt}
                                    disabled={!groupEditing || !canLimit || !disp.canIgnoreDebt}
                                    onChange={(e) =>
                                      updateDraft(r, { ignoreDebt: e.target.checked })
                                    }
                                    title={
                                      !groupEditing
                                        ? "Сначала нажмите «Изменить»"
                                        : disp.canIgnoreDebt
                                          ? "Лимит без учёта долгов за прошлые месяцы (только с лимитом и вкл. консигнацией)"
                                          : "Сначала включите консигнацию и укажите лимит > 0"
                                    }
                                  />
                                </td>
                                <td className="px-2 py-1.5 text-right align-middle">
                                  {groupEditing ? (
                                    <GroupedNumberInput
                                      className="h-7 w-full min-w-[7.5rem] text-right text-xs tabular-nums disabled:opacity-50"
                                      maxFractionDigits={2}
                                      value={disp.limitStr}
                                      disabled={!disp.consignment || !canLimit}
                                      onValueChange={(v) => updateDraft(r, { limitStr: v })}
                                      placeholder="—"
                                      title={
                                        disp.consignment
                                          ? "Установленный лимит"
                                          : "Включите консигнацию для строки"
                                      }
                                    />
                                  ) : (
                                    <span
                                      className={cn(
                                        "block min-w-[7.5rem] text-right text-xs tabular-nums",
                                        disp.consignment && disp.limitStr
                                          ? "text-foreground"
                                          : "text-muted-foreground"
                                      )}
                                      title="Сначала нажмите «Изменить»"
                                    >
                                      {disp.consignment && disp.limitStr
                                        ? formatNumberGrouped(disp.limitStr, {
                                            maxFractionDigits: 2
                                          })
                                        : "—"}
                                    </span>
                                  )}
                                </td>
                                <td
                                  className={cn(
                                    "px-2 py-1.5 text-right text-xs tabular-nums align-middle",
                                    disp.remaining != null &&
                                      disp.remaining !== "" &&
                                      disp.remaining !== "—" &&
                                      Number.parseFloat(
                                        String(disp.remaining).replace(/\s/g, "").replace(",", ".")
                                      ) < 0
                                      ? "font-semibold text-destructive"
                                      : "text-foreground"
                                  )}
                                  title={
                                    disp.ignoreStale
                                      ? "После сохранения «без долгов…» пересчитается на сервере"
                                      : undefined
                                  }
                                >
                                  {formatRemainingCell(disp.remaining)}
                                  {disp.ignoreStale ? (
                                    <span className="ml-0.5 text-[10px] text-amber-600">*</span>
                                  ) : null}
                                </td>
                              </tr>
                            );
                          })}
                          {visible.length > 0 ? (
                            <tr className="border-t border-border bg-muted/35 font-semibold">
                              <td
                                colSpan={8}
                                className="px-2 py-1.5 text-right text-sm text-foreground"
                              >
                                Итого по группе:
                              </td>
                              <td className="px-2 py-1.5 text-right font-mono text-sm text-sky-700 dark:text-sky-400 tabular-nums">
                                {sumEstablished}
                              </td>
                              <td className="px-2 py-1.5 text-right font-mono text-sm text-[var(--salec-color-status-success)] dark:text-[var(--salec-color-action-primary)] tabular-nums">
                                {sumCurrent}
                              </td>
                            </tr>
                          ) : null}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
