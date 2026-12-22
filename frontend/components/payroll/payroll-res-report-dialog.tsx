"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileSpreadsheet, Loader2, Send, Wifi } from "lucide-react";
import { apiBaseURL } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { useTenant } from "@/lib/api-client";
import { readPersistedAuth } from "@/lib/persisted-auth";
import { fmtDateTime, payrollApi, payrollErrorText, type Ym } from "@/lib/payroll/payroll-api";
import { usePermissions } from "@/lib/use-permissions";
import {
  PAYROLL_BTN,
  PAYROLL_MODAL_INPUT,
  PAYROLL_MODAL_SELECT,
  PayrollModal,
  PayrollModalActions,
  PayrollModalField,
  PayrollModalSection,
  PayrollModalSwitch
} from "@/components/payroll/kit/payroll-kit-modal";
import { cn } from "@/lib/utils";
import { PayrollResReportShareSection } from "./payroll-res-report-share-section";
import {
  buildResReportSettingsPatch,
  defaultYesterdayYmd,
  emptyResReportForm,
  formFromResSettings,
  pad2,
  type FormState,
  type ResSettings
} from "./payroll-res-report-dialog-form";

export function PayrollResReportDialog({
  open,
  onClose,
  ym,
  onNotice,
  onError
}: {
  open: boolean;
  onClose: () => void;
  ym: Ym;
  onNotice: (msg: string) => void;
  onError: (err: unknown) => void;
}) {
  const tenant = useTenant();
  const api = payrollApi(tenant);
  const qc = useQueryClient();
  const perms = usePermissions();
  const canEdit = perms.isAdmin || perms.has("staff.zarplaty.update");

  const [reportDate, setReportDate] = useState(defaultYesterdayYmd);
  const [downloading, setDownloading] = useState(false);
  const [form, setForm] = useState<FormState>(emptyResReportForm);

  const q = useQuery({
    queryKey: ["payroll-res-settings", tenant],
    enabled: open && Boolean(tenant),
    queryFn: () => api.get<ResSettings>("/res-report/settings")
  });

  useEffect(() => {
    if (!q.data) return;
    setForm(formFromResSettings(q.data));
  }, [q.data]);

  const saveMut = useMutation({
    mutationFn: () => api.send<ResSettings>("PATCH", "/res-report/settings", buildResReportSettingsPatch(form)),
    onSuccess: (data) => {
      qc.setQueryData(["payroll-res-settings", tenant], data);
      setForm((f) => ({ ...f, botToken: "", clearBotToken: false }));
      onNotice("Настройки отчёта РЕС сохранены");
    },
    onError
  });

  const revokeMut = useMutation({
    mutationFn: () => api.send<ResSettings>("POST", "/res-report/revoke-links", {}),
    onSuccess: (data) => {
      qc.setQueryData(["payroll-res-settings", tenant], data);
      onNotice("Старые ссылки на веб-отчёт отозваны");
    },
    onError
  });

  const testMut = useMutation({
    mutationFn: () => api.send<{ chatId: string }>("POST", "/res-report/test", { chat_id: form.chatId.trim() || undefined }),
    onSuccess: (r) => onNotice(`Тестовое сообщение отправлено в ${r.chatId}`),
    onError
  });

  const sendMut = useMutation({
    mutationFn: () =>
      api.send<{ filename: string; chatId: string }>("POST", "/res-report/send", {
        year: ym.year,
        month: ym.month,
        date: reportDate || undefined,
        chat_id: form.chatId.trim() || undefined
      }),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: ["payroll-res-settings", tenant] });
      onNotice(`Файл ${r.filename} отправлен в Telegram (${r.chatId})`);
    },
    onError
  });

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const qs = new URLSearchParams({
        year: String(ym.year),
        month: String(ym.month),
        include_helpers: String(form.includeHelperSheets)
      });
      if (reportDate) qs.set("date", reportDate);
      const url = `${apiBaseURL || ""}/api/${tenant}/payroll/res-report/download?${qs}`;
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
      a.download = `РЕС_${ym.year}_${pad2(ym.month)}_ЗП_${reportDate || "report"}.xlsx`;
      a.click();
      URL.revokeObjectURL(objUrl);
      onNotice("Файл РЕС Excel сформирован и скачан");
    } catch (e) {
      onError(new Error(payrollErrorText(e)));
    } finally {
      setDownloading(false);
    }
  };

  const busy = saveMut.isPending || testMut.isPending || sendMut.isPending || downloading || revokeMut.isPending;

  return (
    <PayrollModal
      open={open}
      onClose={onClose}
      width="sm:max-w-[540px]"
      title={
        <span className="inline-flex items-center gap-2">
          <FileSpreadsheet className="size-4 text-primary" />
          Отчёт РЕС (Excel) и Telegram-группа
        </span>
      }
    >
      <div className="space-y-3.5">
        <PayrollModalSection title={`Сформировать за ${pad2(ym.month)}.${ym.year} (${form.includeHelperSheets ? "6 листов" : "1 лист"})`}>
          <div className="flex flex-wrap items-end gap-2">
            <PayrollModalField label="Дата для SAVDO / KASSA" className="min-w-[180px] flex-1">
              <input
                type="date"
                className={PAYROLL_MODAL_INPUT}
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
              />
            </PayrollModalField>
            <button type="button" className={PAYROLL_BTN.primary} disabled={busy} onClick={handleDownload}>
              {downloading ? <Loader2 className="animate-spin" /> : <Download />}
              Скачать .xlsx
            </button>
          </div>
        </PayrollModalSection>

        <PayrollModalSection title={`Ежедневная отправка в Telegram (${q.data?.timezone ?? "Asia/Tashkent"})`}>
          <div className="space-y-2.5">
            <PayrollModalSwitch
              label="Отправлять автоматически каждый день"
              checked={form.enabled}
              disabled={!canEdit}
              onChange={(v) => setForm((f) => ({ ...f, enabled: v }))}
            />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <PayrollModalField label="Chat ID группы (-100...)">
                <input
                  className={PAYROLL_MODAL_INPUT}
                  placeholder={q.data?.hasFallbackChatId ? "Используется из .env" : "-1001234567890"}
                  value={form.chatId}
                  disabled={!canEdit}
                  onChange={(e) => setForm((f) => ({ ...f, chatId: e.target.value }))}
                />
              </PayrollModalField>
              <PayrollModalField label="Topic / Thread ID (опц.)">
                <input
                  className={PAYROLL_MODAL_INPUT}
                  placeholder="Необязательно"
                  value={form.messageThreadId}
                  disabled={!canEdit}
                  onChange={(e) => setForm((f) => ({ ...f, messageThreadId: e.target.value }))}
                />
              </PayrollModalField>
              <PayrollModalField label="Время отправки">
                <input
                  type="time"
                  className={PAYROLL_MODAL_INPUT}
                  value={form.time}
                  disabled={!canEdit}
                  onChange={(e) => setForm((f) => ({ ...f, time: e.target.value }))}
                />
              </PayrollModalField>
              <PayrollModalField label="Имя главного листа" select>
                <select
                  className={PAYROLL_MODAL_SELECT}
                  value={form.sheetNameMode}
                  disabled={!canEdit}
                  onChange={(e) => setForm((f) => ({ ...f, sheetNameMode: e.target.value as FormState["sheetNameMode"] }))}
                >
                  <option value="month">По месяцу (DEKABR_2026)</option>
                  <option value="fixed_noyabr">Фиксированно (NOYABR_2026)</option>
                </select>
              </PayrollModalField>
              <PayrollModalField label="День отчёта SAVDO/KASSA" select>
                <select
                  className={PAYROLL_MODAL_SELECT}
                  value={form.dateMode}
                  disabled={!canEdit}
                  onChange={(e) => setForm((f) => ({ ...f, dateMode: e.target.value as FormState["dateMode"] }))}
                >
                  <option value="prev_workday">Предыдущий рабочий день</option>
                  <option value="today">Текущий день</option>
                </select>
              </PayrollModalField>
              <PayrollModalField
                label="Bot Token (опционально)"
                hint={q.data?.hasBotToken ? "Токен сохранён (оставьте пустым)" : q.data?.hasFallbackBotToken ? "Fallback: TG_APP_BOT_TOKEN" : "Укажите токен бота"}
              >
                <input
                  type="password"
                  autoComplete="new-password"
                  className={PAYROLL_MODAL_INPUT}
                  placeholder={q.data?.hasBotToken ? "••••••••" : "123456:ABC..."}
                  value={form.botToken}
                  disabled={!canEdit}
                  onChange={(e) => setForm((f) => ({ ...f, botToken: e.target.value, clearBotToken: false }))}
                />
              </PayrollModalField>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <PayrollModalSwitch
                label="Пропускать воскресенье"
                checked={form.skipSunday}
                disabled={!canEdit}
                onChange={(v) => setForm((f) => ({ ...f, skipSunday: v }))}
              />
              <PayrollModalSwitch
                label="Показывать вакантные места"
                checked={form.includeVacantSlots}
                disabled={!canEdit}
                onChange={(v) => setForm((f) => ({ ...f, includeVacantSlots: v }))}
              />
            </div>
            <PayrollModalSwitch
              label="Включить вспомогательные листы (SAVDO, KASSA, SAVDO_PLAN, KIRIM, PLAN — 6 листов)"
              checked={form.includeHelperSheets}
              disabled={!canEdit}
              onChange={(v) => setForm((f) => ({ ...f, includeHelperSheets: v }))}
            />
            <PayrollResReportShareSection
              includeWebLink={form.includeWebLink}
              shareTtlHours={form.shareTtlHours}
              publicWebUrl={form.publicWebUrl}
              hasFallbackPublicUrl={Boolean(q.data?.hasFallbackPublicUrl)}
              shareTokenVersion={q.data?.shareTokenVersion ?? 1}
              canEdit={canEdit}
              busy={busy}
              revoking={revokeMut.isPending}
              onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
              onRevoke={() => revokeMut.mutate()}
            />
            {q.data?.lastSentAt || q.data?.lastError ? (
              <div className={cn("rounded-lg px-3 py-2 text-[12px]", q.data.lastError ? "bg-rose-50 text-rose-700" : "bg-[var(--pr-head)] text-muted-foreground")}>
                {q.data.lastSentAt ? <div>Последняя отправка: {fmtDateTime(q.data.lastSentAt)} ({q.data.lastSentDate})</div> : null}
                {q.data.lastError ? <div className="mt-0.5 font-medium">Ошибка: {q.data.lastError}</div> : null}
              </div>
            ) : null}
          </div>
        </PayrollModalSection>

        <PayrollModalActions
          onCancel={onClose}
          cancelLabel="Закрыть"
          onSubmit={canEdit ? () => saveMut.mutate() : undefined}
          submitLabel="Сохранить"
          busy={saveMut.isPending}
          disabled={busy || q.isLoading}
          left={
            canEdit ? (
              <div className="flex gap-1.5">
                <button type="button" className={PAYROLL_BTN.secondary} disabled={busy} onClick={() => testMut.mutate()} title="Проверить связь с группой">
                  {testMut.isPending ? <Loader2 className="animate-spin" /> : <Wifi />}
                  Тест
                </button>
                <button type="button" className={PAYROLL_BTN.secondary} disabled={busy} onClick={() => sendMut.mutate()} title="Отправить файл прямо сейчас">
                  {sendMut.isPending ? <Loader2 className="animate-spin" /> : <Send />}
                  Отправить
                </button>
              </div>
            ) : null
          }
        />
      </div>
    </PayrollModal>
  );
}
