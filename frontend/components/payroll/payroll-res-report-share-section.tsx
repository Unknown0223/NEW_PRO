"use client";

import { useState } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import {
  PAYROLL_BTN,
  PAYROLL_MODAL_INPUT,
  PAYROLL_MODAL_SELECT,
  PayrollModalField,
  PayrollModalSection,
  PayrollModalSwitch
} from "@/components/payroll/kit/payroll-kit-modal";

const TTL_OPTIONS = [
  { value: 24, label: "24 часа (1 день)" },
  { value: 72, label: "72 часа (3 дня)" },
  { value: 168, label: "168 часов (7 дней)" },
  { value: 336, label: "336 часов (14 дней)" },
  { value: 720, label: "720 часов (30 дней)" }
];

export function PayrollResReportShareSection({
  includeWebLink,
  shareTtlHours,
  publicWebUrl,
  hasFallbackPublicUrl,
  shareTokenVersion,
  canEdit,
  busy,
  revoking,
  onChange,
  onRevoke
}: {
  includeWebLink: boolean;
  shareTtlHours: number;
  publicWebUrl: string;
  hasFallbackPublicUrl: boolean;
  shareTokenVersion: number;
  canEdit: boolean;
  busy: boolean;
  revoking: boolean;
  onChange: (patch: Partial<{ includeWebLink: boolean; shareTtlHours: number; publicWebUrl: string }>) => void;
  onRevoke: () => void;
}) {
  const [confirmRevoke, setConfirmRevoke] = useState(false);

  return (
    <PayrollModalSection title="Кнопка «Webda ochish» в Telegram (1 клик без входа)">
      <div className="space-y-2.5">
        <PayrollModalSwitch
          label="Добавлять кнопки «Webda ochish» и «Excel yuklab olish» под файлом"
          checked={includeWebLink}
          disabled={!canEdit}
          onChange={(v) => onChange({ includeWebLink: v })}
        />
        {includeWebLink ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <PayrollModalField label="Срок действия ссылки" select>
              <select
                className={PAYROLL_MODAL_SELECT}
                value={TTL_OPTIONS.some((o) => o.value === shareTtlHours) ? shareTtlHours : 168}
                disabled={!canEdit}
                onChange={(e) => onChange({ shareTtlHours: Number(e.target.value) })}
              >
                {TTL_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </PayrollModalField>
            <PayrollModalField
              label="Публичный URL панели (HTTPS)"
              hint={hasFallbackPublicUrl ? "По умолчанию: PUBLIC_APP_URL" : "Для Telegram нужен https:// домен"}
            >
              <input
                type="url"
                className={PAYROLL_MODAL_INPUT}
                placeholder="https://salesarena.sale"
                value={publicWebUrl}
                disabled={!canEdit}
                onChange={(e) => onChange({ publicWebUrl: e.target.value })}
              />
            </PayrollModalField>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-muted-foreground">
          <span>
            Ссылка привязана только к этому отчёту (только чтение, версия <b>v{shareTokenVersion}</b>).
          </span>
          {canEdit ? (
            confirmRevoke ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  className={PAYROLL_BTN.danger}
                  disabled={busy}
                  onClick={() => { setConfirmRevoke(false); onRevoke(); }}
                >
                  {revoking ? <Loader2 className="animate-spin" /> : <RotateCcw />}
                  Подтвердить сброс
                </button>
                <button
                  type="button"
                  className={PAYROLL_BTN.secondary}
                  disabled={busy}
                  onClick={() => setConfirmRevoke(false)}
                >
                  Отмена
                </button>
              </div>
            ) : (
              <button
                type="button"
                className={PAYROLL_BTN.secondary}
                disabled={busy}
                onClick={() => setConfirmRevoke(true)}
                title="Все ранее отправленные ссылки в Telegram перестанут открываться"
              >
                <RotateCcw />
                Отозвать старые ссылки
              </button>
            )
          ) : null}
        </div>
      </div>
    </PayrollModalSection>
  );
}
