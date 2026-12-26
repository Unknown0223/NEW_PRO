"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  Clock,
  Download,
  Loader2,
  Lock,
  RefreshCw,
  X
} from "lucide-react";
import { SalesArenaLogo } from "@/components/brand/sales-arena-logo";
import { apiBaseURL } from "@/lib/api";
import { fmtDateTime } from "@/lib/payroll/payroll-api";
import {
  EMPTY_EXPAND,
  filterAndAggregateResView,
  type ResExpandState,
  type ResReportView
} from "@/lib/payroll/res-report-types";
import { cn } from "@/lib/utils";
import { ResReportSummaryStrip } from "./res-report-summary-strip";
import { ResReportTable } from "./res-report-table";

const pad2 = (n: number) => String(n).padStart(2, "0");

type FetchErr = {
  code: string;
  message: string;
  status: number;
};

function fmtYmdRu(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return y && m && d ? `${d}.${m}.${y}` : ymd;
}

function friendlyErrorMessage(status: number, code: string, fallback: string): string {
  if (code === "ShareTokenExpired") return "Срок действия ссылки истёк. Откройте свежий отчёт в Telegram-группе или войдите в панель.";
  if (code === "ShareTokenRevoked") return "Ссылка была отозвана администратором. Откройте новое сообщение в Telegram-группе.";
  if (code === "ShareDisabled") return "Просмотр отчёта по ссылкам из Telegram временно отключён администратором.";
  if (code === "InvalidShareToken" || status === 401) return "Ссылка на отчёт недействительна или повреждена.";
  if (status === 429) return "Слишком много запросов. Подождите немного и попробуйте снова.";
  return fallback || `Не удалось загрузить отчёт (HTTP ${status}).`;
}

/**
 * Telegramdan 1-bosishda ochiladigan (login talab qilmaydigan) to'liq РЕС hisobot sahifasi.
 * Ataylab oddiy `fetch` (`credentials: "omit"`) ishlatadi — 401/410 da `/login` ga haydamaydi
 * va oylik ma'lumotlari `localStorage` ga saqlanmaydi.
 */
export function ResReportPublicView({
  token,
  autoDownload = false
}: {
  token: string;
  autoDownload?: boolean;
}) {
  const [view, setView] = useState<ResReportView | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<FetchErr | null>(null);
  const [includeVacant, setIncludeVacant] = useState<boolean | null>(null);
  const [branch, setBranch] = useState("");
  const [region, setRegion] = useState("");
  const [query, setQuery] = useState("");
  const [onlyVacant, setOnlyVacant] = useState(false);
  const [expanded, setExpanded] = useState<ResExpandState>(EMPTY_EXPAND);
  const [downloading, setDownloading] = useState(false);
  const [downloadNote, setDownloadNote] = useState<string | null>(null);
  const autoDlFired = useRef(false);

  const encToken = encodeURIComponent(token);
  const apiPrefix = `${apiBaseURL || ""}/api/public/res-report/${encToken}`;
  const downloadHref = `${apiPrefix}/download`;

  const loadView = useCallback(
    async (vacant: boolean | null, isRefresh: boolean) => {
      if (!token) {
        setError({ status: 400, code: "InvalidShareToken", message: "Токен ссылки отсутствует." });
        setLoading(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const qs = vacant === null ? "" : `?include_vacant=${vacant}`;
        const res = await fetch(`${apiPrefix}/view${qs}`, {
          method: "GET",
          credentials: "omit",
          cache: "no-store"
        });
        const body = (await res.json().catch(() => null)) as {
          data?: ResReportView;
          error?: string;
          message?: string;
        } | null;
        if (!res.ok || !body?.data) {
          const code = body?.error ?? "";
          setError({
            status: res.status,
            code,
            message: friendlyErrorMessage(res.status, code, body?.message ?? "")
          });
          setView(null);
          return;
        }
        setView(body.data);
      } catch {
        setError({ status: 0, code: "NetworkError", message: "Ошибка сети. Проверьте интернет и попробуйте снова." });
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [apiPrefix, token]
  );

  useEffect(() => {
    void loadView(includeVacant, Boolean(view));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, includeVacant]);

  const handleDownload = useCallback(async () => {
    if (!token) return;
    setDownloading(true);
    setDownloadNote(null);
    try {
      const res = await fetch(downloadHref, {
        method: "GET",
        credentials: "omit",
        cache: "no-store"
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string; message?: string } | null;
        throw new Error(friendlyErrorMessage(res.status, body?.error ?? "", body?.message ?? ""));
      }
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      const fname = view
        ? `РЕС_${view.year}_${pad2(view.month)}_ЗП_${view.reportDateYmd}.xlsx`
        : "РЕС_отчёт.xlsx";
      a.download = fname;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 4000);
      setDownloadNote(`Файл ${fname} скачан.`);
    } catch (e) {
      setDownloadNote(e instanceof Error ? e.message : "Не удалось скачать Excel.");
    } finally {
      setDownloading(false);
    }
  }, [downloadHref, token, view]);

  useEffect(() => {
    if (!autoDownload || autoDlFired.current || !view) return;
    autoDlFired.current = true;
    void handleDownload();
  }, [autoDownload, handleDownload, view]);

  const effectiveVacant = includeVacant ?? view?.includeVacantSlots ?? true;
  const filtered = useMemo(() => {
    if (!view) return null;
    return filterAndAggregateResView(view, {
      branches: branch ? [branch] : [],
      region,
      query,
      onlyVacant
    });
  }, [view, branch, region, query, onlyVacant]);

  const hasFilters = Boolean(branch || region || query.trim() || onlyVacant);

  return (
    <div className="payroll-template min-h-dvh bg-[#f4f6f8] px-2.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] text-foreground sm:px-5">
      <div className="mx-auto max-w-none space-y-3">
        <header className="rounded-xl border border-[var(--pr-border)] bg-card p-3.5 shadow-[var(--pr-shadow)] sm:p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <SalesArenaLogo height={24} />
                <span className="text-muted-foreground/40">/</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--pr-brand-50)] px-2 py-0.5 text-[11px] font-semibold text-[var(--pr-brand-700)]">
                  <Lock className="size-3" />
                  Только из Telegram · просмотр
                </span>
                {view?.shareExpiresAt ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                    <Clock className="size-3" />
                    До {fmtDateTime(view.shareExpiresAt)}
                  </span>
                ) : null}
              </div>
              <h1 className="mt-1.5 text-[18px] font-bold tracking-[-0.01em] text-foreground sm:text-[20px]">
                Отчёт РЕС{view ? ` · ${view.tenantName}` : ""}
              </h1>
              {view ? (
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-muted-foreground">
                  <span className="font-semibold text-foreground">{view.mainSheetName}</span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="size-3" />
                    Срез: {fmtYmdRu(view.reportDateYmd)}
                  </span>
                  <span>
                    Раб. дней: <b>{view.elapsedWorkDays} / {view.planWorkDays}</b>
                  </span>
                  <span>
                    Активно: {view.summary.teamCount} ком. · {view.summary.agentCount} ТП
                  </span>
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {view ? (
                <>
                  <button
                    type="button"
                    disabled={refreshing}
                    onClick={() => void loadView(includeVacant, true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--pr-input)] bg-card px-3 text-[13px] font-medium shadow-xs hover:bg-muted disabled:opacity-60"
                  >
                    <RefreshCw className={cn("size-3.5", refreshing && "animate-spin")} />
                    Обновить
                  </button>
                  <button
                    type="button"
                    disabled={downloading}
                    onClick={() => void handleDownload()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-[13px] font-semibold text-primary-foreground shadow-xs hover:opacity-95 disabled:opacity-60"
                  >
                    {downloading ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
                    Скачать .xlsx
                  </button>
                </>
              ) : null}
            </div>
          </div>

          {downloadNote ? (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--pr-border)] bg-[var(--pr-head)] px-3 py-1.5 text-[12px] text-foreground/85">
              <span>{downloadNote}</span>
              <a href={downloadHref} className="font-semibold text-[var(--pr-brand-600)] underline underline-offset-2">
                Прямая ссылка .xlsx
              </a>
            </div>
          ) : null}

          {view ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <select
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                aria-label="Филиал"
                className="h-9 min-w-[150px] rounded-lg border border-[var(--pr-field)] bg-card px-2.5 text-[13px] shadow-xs"
              >
                <option value="">Все филиалы</option>
                {view.branches.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                aria-label="Регион"
                className="h-9 min-w-[130px] rounded-lg border border-[var(--pr-field)] bg-card px-2.5 text-[13px] shadow-xs"
              >
                <option value="">Все регионы</option>
                {view.regions.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Поиск (код / ФИО / ДС)…"
                className="h-9 min-w-[190px] flex-1 rounded-lg border border-[var(--pr-field)] bg-card px-3 text-[13px] shadow-xs outline-none focus:border-primary sm:max-w-[260px]"
              />
              <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--pr-field)] bg-card px-2.5 text-[12.5px] font-medium shadow-xs">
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
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--pr-field)] bg-card px-2.5 text-[12.5px] font-medium shadow-xs">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-rose-600"
                    checked={onlyVacant}
                    onChange={(e) => setOnlyVacant(e.target.checked)}
                  />
                  Только вакансии
                </label>
              ) : null}
              {hasFilters ? (
                <button
                  type="button"
                  onClick={() => { setBranch(""); setRegion(""); setQuery(""); setOnlyVacant(false); }}
                  className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-[12.5px] text-muted-foreground hover:bg-muted"
                >
                  <X className="size-3.5" />
                  Сбросить
                </button>
              ) : null}
            </div>
          ) : null}
        </header>

        {error ? (
          <div className="mx-auto flex max-w-xl flex-col items-center gap-3 rounded-xl border border-rose-200 bg-card p-6 text-center shadow-xs">
            <div className="flex size-11 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <AlertTriangle className="size-5" />
            </div>
            <div>
              <h2 className="text-[16px] font-bold text-foreground">Доступ к отчёту недоступен</h2>
              <p className="mt-1 text-[13.5px] text-muted-foreground">{error.message}</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {error.status === 0 || error.status >= 500 || error.status === 429 ? (
                <button
                  type="button"
                  onClick={() => void loadView(includeVacant, false)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--pr-input)] bg-card px-3.5 text-[13px] font-medium hover:bg-muted"
                >
                  <RefreshCw className="size-3.5" />
                  Повторить
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {loading && !view && !error ? (
          <div className="flex min-h-[340px] flex-col items-center justify-center gap-2.5 rounded-xl border border-[var(--pr-border)] bg-card text-sm text-muted-foreground">
            <Loader2 className="size-6 animate-spin text-primary" />
            <span>Загрузка актуального отчёта РЕС…</span>
          </div>
        ) : null}

        {view && filtered ? (
          <>
            <ResReportSummaryStrip view={view} filtered={filtered} />
            <ResReportTable view={view} filtered={filtered} expanded={expanded} onExpandedChange={setExpanded} />
          </>
        ) : null}
      </div>
    </div>
  );
}
