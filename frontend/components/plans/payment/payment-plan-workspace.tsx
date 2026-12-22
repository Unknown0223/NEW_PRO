"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, FileSpreadsheet, Loader2, Search, Upload } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { branchLabelLookup, branchVisibleName } from "@/lib/branch-options";
import { downloadXlsxAoa } from "@/lib/download-xlsx";
import { getUserFacingError } from "@/lib/error-utils";
import {
  buildPaymentPlanTemplateAoa,
  parsePaymentPlanMatrix,
  parsePlanAmount
} from "@/lib/payment-plan-excel";
import { money } from "@/lib/payroll/payroll-api";
import { STALE } from "@/lib/query-stale";
import { usePermissions } from "@/lib/use-permissions";
import { PLANNING_MONTHS } from "../setup/planning-utils";
import { fetchPaymentPlans, paymentPlanKeys, savePaymentPlans } from "./payment-plan-api";
import { PaymentPlanTable } from "./payment-plan-table";

type Branch = { name: string; code?: string | null; id?: string };

export function PaymentPlanWorkspace({ tenantSlug }: { tenantSlug: string }) {
  const perms = usePermissions();
  const qc = useQueryClient();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [search, setSearch] = useState("");
  const [branch, setBranch] = useState("");
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const role = useAuthStore((s) => s.role);
  const canWrite = perms.has("plans.ustanovka_planov.update") && role !== "agent";

  const q = useQuery({
    queryKey: paymentPlanKeys.month(tenantSlug, year, month),
    queryFn: () => fetchPaymentPlans(tenantSlug, year, month),
    staleTime: 30_000
  });
  const profileQ = useQuery({
    queryKey: ["settings", "profile", tenantSlug, "payment-plan"],
    staleTime: STALE.profile,
    queryFn: async () => {
      const { data } = await api.get<{ references?: { branches?: Branch[] } }>(
        `/api/${tenantSlug}/settings/profile`
      );
      return data;
    }
  });
  const lookup = useMemo(
    () => branchLabelLookup(profileQ.data?.references?.branches),
    [profileQ.data]
  );
  const branchName = (raw: string | null) => branchVisibleName(raw, lookup) ?? "—";

  const allRows = useMemo(() => q.data?.rows ?? [], [q.data]);
  const branchOptions = useMemo(
    () =>
      [
        ...new Set(
          allRows
            .map((r) => branchVisibleName(r.branch, lookup))
            .filter((x): x is string => Boolean(x))
        )
      ].sort((a, b) => a.localeCompare(b, "ru")),
    [allRows, lookup]
  );
  const rows = useMemo(() => {
    const s = search.trim().toLowerCase();
    return allRows.filter((r) => {
      if (branch && branchVisibleName(r.branch, lookup) !== branch) return false;
      if (s && !r.name.toLowerCase().includes(s) && !(r.code ?? "").toLowerCase().includes(s))
        return false;
      return true;
    });
  }, [allRows, search, branch, lookup]);

  const changed = Object.keys(drafts).length;
  const saveMut = useMutation({
    mutationFn: (list: Array<{ user_id: number; amount: number }>) =>
      savePaymentPlans(tenantSlug, { year, month, rows: list }),
    onSuccess: (res) => {
      setDrafts({});
      setBanner(
        `Сохранено: ${res.saved}, удалено: ${res.removed}. Зарплата пересчитается автоматически.`
      );
      void qc.invalidateQueries({ queryKey: paymentPlanKeys.month(tenantSlug, year, month) });
    },
    onError: (e) => setBanner(getUserFacingError(e))
  });

  const save = () => {
    const list: Array<{ user_id: number; amount: number }> = [];
    for (const [id, raw] of Object.entries(drafts)) {
      const amount = raw.trim() === "" ? 0 : parsePlanAmount(raw);
      if (amount == null) {
        setBanner(`Неверная сумма: «${raw}»`);
        return;
      }
      list.push({ user_id: Number(id), amount });
    }
    if (list.length) saveMut.mutate(list);
  };

  const changeMonth = (delta: number) => {
    if (changed && !window.confirm("Есть несохранённые изменения. Перейти без сохранения?")) return;
    const d = new Date(year, month - 1 + delta, 1);
    setDrafts({});
    setMonth(d.getMonth() + 1);
    setYear(d.getFullYear());
  };

  const excelAgents = () =>
    allRows.map((r) => ({
      user_id: r.user_id,
      name: r.name,
      code: r.code,
      branch: branchVisibleName(r.branch, lookup),
      plan: r.plan
    }));

  const downloadTemplate = async () => {
    try {
      await downloadXlsxAoa(
        `plan-oplaty-${year}-${String(month).padStart(2, "0")}.xlsx`,
        "План оплаты",
        buildPaymentPlanTemplateAoa(excelAgents()),
        {
          colWidths: [14, 32, 18, 18]
        }
      );
    } catch (e) {
      setBanner(getUserFacingError(e, "Не удалось скачать шаблон."));
    }
  };

  const importFile = async (file: File) => {
    setImportBusy(true);
    setBanner(null);
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const sheet = wb.SheetNames[0];
      if (!sheet) throw new Error("EMPTY_SHEET");
      const matrix = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[sheet]!, {
        header: 1,
        defval: ""
      }) as unknown[][];
      const res = parsePaymentPlanMatrix(matrix, excelAgents());
      setDrafts((prev) => ({
        ...prev,
        ...Object.fromEntries(res.rows.map((r) => [r.user_id, String(r.amount)]))
      }));
      setBanner(
        `Из Excel загружено ${res.rows.length} строк — проверьте и нажмите «Сохранить».` +
          (res.errors.length
            ? ` Ошибки (${res.errors.length}): ${res.errors.slice(0, 5).join("; ")}`
            : "")
      );
    } catch (e) {
      setBanner(getUserFacingError(e, "Не удалось прочитать Excel."));
    } finally {
      setImportBusy(false);
    }
  };

  const t = q.data?.totals;
  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-lg border border-slate-200 bg-white px-5 py-3 shadow-sm">
        <PageHeader headingId="plans-payment-title" className="border-0 pb-0" title="План оплаты" />
        <p className="text-xs text-slate-500">
          Сколько денег агент должен собрать с клиентов за месяц. Факт — подтверждённые оплаты по
          дате оплаты. В схеме зарплаты используйте KPI-фонд с показателем «Оплата» (шкала, например
          60% → 60%, 150% → 150%) или переменные «Оплата (План)», «Оплата (Факт)», «Оплата -
          Выполнение (%)».
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Поиск агента"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-9 w-52 rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-sm outline-none focus:border-[var(--salec-color-action-primary)]"
              />
            </div>
            <select
              aria-label="Филиал"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-sm"
            >
              <option value="">Все филиалы</option>
              {branchOptions.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
            {canWrite ? (
              <>
                <button
                  type="button"
                  onClick={() => void downloadTemplate()}
                  disabled={!allRows.length}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[var(--salec-color-action-primary)]" />
                  Шаблон
                </button>
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-[var(--salec-color-soft-success)] px-2.5 text-xs font-medium text-[var(--salec-color-soft-on-success)]">
                  <Upload className="h-3.5 w-3.5" />
                  {importBusy ? "Чтение…" : "Импорт Excel"}
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    className="hidden"
                    disabled={importBusy}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = "";
                      if (f) void importFile(f);
                    }}
                  />
                </label>
              </>
            ) : null}
          </div>
          <div className="flex items-center rounded-lg border border-slate-200">
            <button
              type="button"
              aria-label="Предыдущий месяц"
              onClick={() => changeMonth(-1)}
              className="flex h-9 w-8 items-center justify-center text-slate-400 hover:bg-slate-50"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="border-x border-slate-200 px-3 text-sm font-medium text-slate-700">
              {PLANNING_MONTHS[month - 1]} {year}
            </span>
            <button
              type="button"
              aria-label="Следующий месяц"
              onClick={() => changeMonth(1)}
              className="flex h-9 w-8 items-center justify-center text-slate-400 hover:bg-slate-50"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {t ? (
        <div className="grid gap-3 sm:grid-cols-4">
          {[
            ["План оплаты", money(t.plan)],
            ["Факт оплаты", money(t.fact)],
            ["Выполнение", t.plan > 0 ? `${money(t.pct, 1)}%` : "—"],
            ["Агентов без плана", String(t.without_plan)]
          ].map(([label, value]) => (
            <div
              key={label}
              className="rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm"
            >
              <div className="text-[11px] uppercase tracking-wide text-slate-400">{label}</div>
              <div className="text-lg font-semibold tabular-nums text-slate-800">{value}</div>
            </div>
          ))}
        </div>
      ) : null}

      {banner ? (
        <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
          {banner}
        </p>
      ) : null}

      {q.isLoading ? (
        <div className="flex items-center justify-center gap-3 py-16 text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin" />
          <span className="text-sm">Загрузка…</span>
        </div>
      ) : q.isError ? (
        <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {getUserFacingError(q.error)}
        </p>
      ) : (
        <PaymentPlanTable
          rows={rows}
          drafts={drafts}
          branchName={branchName}
          canWrite={canWrite}
          onDraft={(id, v) => setDrafts((d) => ({ ...d, [id]: v }))}
        />
      )}

      {canWrite ? (
        <div className="flex items-center justify-end gap-3">
          {changed ? <span className="text-sm text-amber-700">Изменено: {changed}</span> : null}
          <Button
            type="button"
            variant="outline"
            disabled={!changed || saveMut.isPending}
            onClick={() => setDrafts({})}
          >
            Отменить
          </Button>
          <Button
            type="button"
            className="bg-[var(--salec-color-action-primary)] hover:bg-[var(--salec-color-action-primary-hover)]"
            disabled={!changed || saveMut.isPending}
            onClick={save}
          >
            {saveMut.isPending ? "Сохранение…" : "Сохранить"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
