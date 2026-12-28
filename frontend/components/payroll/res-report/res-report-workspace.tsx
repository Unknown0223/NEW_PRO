"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Check, Download, FileSpreadsheet, Link2, Loader2, RefreshCw, Send, X } from "lucide-react";
import { PageShell } from "@/components/dashboard/page-shell";
import { Button } from "@/components/ui/button";
import { SearchableMultiSelectPanel } from "@/components/ui/searchable-multi-select-panel";
import {
  PAYROLL_FILTER_TRIGGER,
  PayrollFilterCard,
  PayrollFloatInput,
  PayrollFloatSelect
} from "@/components/payroll/kit/payroll-kit-layout";
import { PayrollResReportDialog } from "@/components/payroll/payroll-res-report-dialog";
import { useNotice } from "@/components/payroll/payroll-ui";
import { apiBaseURL } from "@/lib/api";
import { useTenant } from "@/lib/api-client";
import { useAuthStore } from "@/lib/auth-store";
import { currentYm, fmtDateTime, payrollApi, payrollErrorText, type Ym } from "@/lib/payroll/payroll-api";
import {
  EMPTY_EXPAND,
  filterAndAggregateResView,
  type ResExpandState,
  type ResReportView
} from "@/lib/payroll/res-report-types";
import { readPersistedAuth } from "@/lib/persisted-auth";
import { cn } from "@/lib/utils";
import { ResReportSummaryStrip } from "./res-report-summary-strip";
import { ResReportTable } from "./res-report-table";

const pad2 = (n: number) => String(n).padStart(2, "0");

async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText && document.hasFocus()) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    /* fallback below */
  }
  try {
    const area = document.createElement("textarea");
    area.value = value;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

function initialYmFromUrl(): Ym {
  if (typeof window === "undefined") return currentYm();
  const sp = new URLSearchParams(window.location.search);
  const y = Number(sp.get("year"));
  const m = Number(sp.get("month"));
  if (Number.isInteger(y) && y >= 2020 && y <= 2100 && Number.isInteger(m) && m >= 1 && m <= 12) {
    return { year: y, month: m };
  }
  return currentYm();
}

function initialDateFromUrl(): string {
  if (typeof window === "undefined") return "";
  const d = (new URLSearchParams(window.location.search).get("date") ?? "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : "";
}

export function ResReportWorkspace() {
  const tenant = useTenant();
  const api = payrollApi(tenant);
  const notice = useNotice();

  const [ym, setYm] = useState<Ym>(initialYmFromUrl);
  const [reportDate, setReportDate] = useState(initialDateFromUrl);
  const [includeVacant, setIncludeVacant] = useState<boolean | null>(null);
  const [branches, setBranches] = useState<Set<string>>(() => new Set());
  const [region, setRegion] = useState("");
  const [query, setQuery] = useState("");
  const [onlyVacant, setOnlyVacant] = useState(false);
  const [expanded, setExpanded] = useState<ResExpandState>(EMPTY_EXPAND);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [copyingLink, setCopyingLink] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const qs = useMemo(() => {
    const p = new URLSearchParams({ year: String(ym.year), month: String(ym.month) });
    if (reportDate) p.set("date", reportDate);
    if (includeVacant !== null) p.set("include_vacant", String(includeVacant));
    return p.toString();
  }, [ym, reportDate, includeVacant]);

  const viewQ = useQuery({
    queryKey: ["payroll-res-report-view", tenant, qs],
    enabled: Boolean(tenant),
    queryFn: () => api.get<ResReportView>(`/res-report/view?${qs}`),
    staleTime: 30_000
  });

  const view: ResReportView | undefined = viewQ.data;
  const effectiveVacant = includeVacant ?? view?.includeVacantSlots ?? true;

  const filtered = useMemo(() => {
    if (!view) return null;
    return filterAndAggregateResView(view, { branches: [...branches], region, query, onlyVacant });
  }, [view, branches, region, query, onlyVacant]);

  const hasClientFilters = branches.size > 0 || Boolean(region) || Boolean(query.trim()) || onlyVacant;

  const handleDownloadXlsx = async () => {
    setDownloading(true);
    try {
      const p = new URLSearchParams({ year: String(ym.year), month: String(ym.month), include_helpers: "false" });
      if (reportDate) p.set("date", reportDate);
      const url = `${apiBaseURL || ""}/api/${tenant}/payroll/res-report/download?${p}`;
      const token = useAuthStore.getState().accessToken ?? readPersistedAuth().accessToken;
      const res = await fetch(url, {
        credentials: "include",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      const dt = reportDate || view?.reportDateYmd || "report";
      a.download = `РЕС_${ym.year}_${pad2(ym.month)}_ЗП_${dt}.xlsx`;
      a.click();
      URL.revokeObjectURL(objUrl);
      notice.ok("Файл РЕС Excel (1 лист) сформирован и скачан");
    } catch (e) {
      notice.fail(e);
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyShareLink = async () => {
    setCopyingLink(true);
    try {
      const r = await api.send<{ url: string; expiresAt: string }>("POST", "/res-report/share-link", {
        year: ym.year,
        month: ym.month,
        date: reportDate || view?.reportDateYmd || undefined,
        include_vacant: effectiveVacant
      });
      const copied = await copyText(r.url);
      setCopiedLink(copied);
      if (copied) setTimeout(() => setCopiedLink(false), 2500);
      notice.ok(
        copied
          ? `Ссылка для Telegram скопирована (действует до ${fmtDateTime(r.expiresAt)})`
          : `Ссылка создана до ${fmtDateTime(r.expiresAt)}: ${r.url}`
      );
    } catch (e) {
      notice.fail(e);
    } finally {
      setCopyingLink(false);
    }
  };

  const resetClientFilters = () => {
    setBranches(new Set());
    setRegion("");
    setQuery("");
    setOnlyVacant(false);
  };

  return (
    <PageShell className="payroll-template space-y-3.5">
      <PayrollFilterCard
        title="Отчёт РЕС"
        description="Полная веб-версия листа РЕС напрямую из базы данных: только активные записи, динамические KPI и формулы как в Excel."
        month={{ value: ym, onChange: (v) => { setYm(v); setReportDate(""); } }}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 gap-1.5"
              disabled={viewQ.isFetching}
              onClick={() => void viewQ.refetch()}
              title="Перезагрузить актуальные данные из БД"
            >
              <RefreshCw className={cn("size-3.5", viewQ.isFetching && "animate-spin")} />
              Обновить
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 gap-1.5"
              disabled={copyingLink}
              onClick={handleCopyShareLink}
              title="Скопировать временную ссылку (только просмотр + .xlsx, без входа)"
            >
              {copyingLink ? <Loader2 className="size-3.5 animate-spin" /> : copiedLink ? <Check className="size-3.5 text-emerald-600" /> : <Link2 className="size-3.5" />}
              {copiedLink ? "Скопировано" : "Ссылка"}
            </Button>
            <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5" disabled={downloading} onClick={handleDownloadXlsx}>
              {downloading ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
              Скачать .xlsx
            </Button>
            <Button type="button" size="sm" className="h-9 gap-1.5" onClick={() => setDialogOpen(true)}>
              <Send className="size-3.5" />
              Telegram / Excel
            </Button>
          </div>
        }
      >
        <PayrollFloatInput
          label="Дата среза (B1)"
          type="date"
          value={reportDate || view?.reportDateYmd || ""}
          onChange={setReportDate}
          title="Дата для подсчёта прошедших рабочих дней и дневных итогов"
        />
        <SearchableMultiSelectPanel<string>
          label="Филиалы"
          hideOuterLabel
          floatLabelWhenSelected={false}
          triggerPlaceholder="Все филиалы"
          triggerClassName={PAYROLL_FILTER_TRIGGER}
          items={(view?.branches ?? []).map((b) => ({ id: b, title: b }))}
          selected={branches}
          onSelectedChange={setBranches}
          className="w-[210px]"
        />
        <PayrollFloatSelect
          label="Регион"
          value={region}
          onChange={setRegion}
          options={(view?.regions ?? []).map((r) => ({ value: r, label: r }))}
          className="max-w-[170px]"
        />
        <PayrollFloatInput
          label="Поиск (код / ФИО / ДС)"
          type="search"
          value={query}
          onChange={setQuery}
          className="min-w-[200px] max-w-[260px]"
        />
        <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[var(--pr-field)] bg-card px-3 text-[13px] font-medium text-foreground/85 shadow-sm hover:bg-muted/50">
          <input
            type="checkbox"
            className="h-4 w-4 accent-primary"
            checked={effectiveVacant}
            onChange={(e) => {
              setIncludeVacant(e.target.checked);
              if (!e.target.checked) setOnlyVacant(false);
            }}
          />
          Вакантные
        </label>
        {effectiveVacant ? (
          <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[var(--pr-field)] bg-card px-3 text-[13px] font-medium text-foreground/85 shadow-sm hover:bg-muted/50">
            <input
              type="checkbox"
              className="h-4 w-4 accent-rose-600"
              checked={onlyVacant}
              onChange={(e) => setOnlyVacant(e.target.checked)}
            />
            Только вакансии
          </label>
        ) : null}
        {hasClientFilters ? (
          <Button type="button" variant="ghost" size="sm" className="h-10 gap-1 text-muted-foreground" onClick={resetClientFilters}>
            <X className="size-4" />
            Сбросить
          </Button>
        ) : null}
      </PayrollFilterCard>

      {notice.element}

      {viewQ.isError ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <div className="flex-1">
            <div className="font-semibold">Не удалось загрузить отчёт РЕС из базы данных</div>
            <div className="mt-0.5 opacity-90">{payrollErrorText(viewQ.error)}</div>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => void viewQ.refetch()}>
            Повторить
          </Button>
        </div>
      ) : null}

      {viewQ.isLoading && !view ? (
        <div className="flex min-h-[360px] flex-col items-center justify-center gap-2.5 rounded-xl border border-[var(--pr-border)] bg-card text-sm text-muted-foreground">
          <Loader2 className="size-6 animate-spin text-primary" />
          <span>Загрузка отчёта РЕС из базы данных…</span>
        </div>
      ) : null}

      {view && filtered ? (
        <>
          <ResReportSummaryStrip view={view} filtered={filtered} />
          <ResReportTable view={view} filtered={filtered} expanded={expanded} onExpandedChange={setExpanded} />
        </>
      ) : null}

      {!viewQ.isLoading && !view && !viewQ.isError ? (
        <div className="flex min-h-[260px] flex-col items-center justify-center gap-2 rounded-xl border border-[var(--pr-border)] bg-card text-sm text-muted-foreground">
          <FileSpreadsheet className="size-7 opacity-40" />
          <span>Выберите месяц для отображения отчёта РЕС</span>
        </div>
      ) : null}

      <PayrollResReportDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        ym={ym}
        onNotice={(msg) => notice.ok(msg)}
        onError={(err) => notice.fail(err)}
      />
    </PageShell>
  );
}
