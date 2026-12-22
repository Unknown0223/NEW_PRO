"use client";

import { cn } from "@/lib/utils";

export type StaffBulkFloatingBarProps = {
  count: number;
  allAccessOn?: boolean;
  isActiveTab: boolean;
  busy: boolean;
  /** App access toggle — omit to hide (moved to Рабочее место). */
  onToggleAccess?: () => void;
  onToggleActive?: () => void;
  /** Clear sessions — omit to hide (moved to Рабочее место / sessions UI). */
  onClearSessions?: () => void;
  onClearSelection: () => void;
  /** Неактивные: показать в фильтрах и доступе */
  filterVisibleOn?: boolean;
  onToggleFilterVisible?: () => void;
  /** Agent bo‘limi: ommaviy cheklovlar */
  onRestrictions?: () => void;
  /** Agent bo‘limi: umumiy maydonlarni tahrirlash */
  onBulkEdit?: () => void;
  clearSessionsLabel?: string;
};

/** Agent shablonidagi pastki suzuvchi guruhli amallar paneli — barcha KOMANDA rollari uchun. */
export function StaffBulkFloatingBar({
  count,
  allAccessOn = false,
  isActiveTab,
  busy,
  onToggleAccess,
  onToggleActive,
  onClearSessions,
  onClearSelection,
  filterVisibleOn = false,
  onToggleFilterVisible,
  onRestrictions,
  onBulkEdit,
  clearSessionsLabel = "Очистить сессии"
}: StaffBulkFloatingBarProps) {
  if (count <= 0) return null;

  return (
    <div className="fixed bottom-5 left-1/2 z-40 -translate-x-1/2">
      <div className="flex items-center gap-2 rounded-full border border-[color-mix(in_srgb,var(--salec-color-action-primary)_70%,transparent)] bg-white/95 py-2 pl-5 pr-3 shadow-[0_8px_30px_rgba(13,148,136,0.25)] backdrop-blur">
        <span className="mr-1 flex items-center gap-2 whitespace-nowrap text-sm font-semibold text-slate-700">
          Выбрано
          <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-[var(--salec-color-action-primary)] px-1.5 text-xs font-bold text-white">
            {count}
          </span>
        </span>

        {onToggleAccess ? (
          <>
            <span className="mx-1 h-6 w-px bg-slate-200" />
            <button
              type="button"
              onClick={onToggleAccess}
              disabled={busy}
              title={
                allAccessOn
                  ? "Выключить доступ к приложению у всех выбранных"
                  : "Включить доступ к приложению у всех выбранных"
              }
              className="flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50"
            >
              Доступ
              <span
                className={cn(
                  "relative inline-block h-5 w-9 rounded-full transition-colors",
                  allAccessOn ? "bg-[var(--salec-color-action-primary)]" : "bg-slate-300"
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-colors",
                    allAccessOn ? "left-[18px]" : "left-0.5"
                  )}
                />
              </span>
            </button>
          </>
        ) : null}

        {onRestrictions || onBulkEdit ? (
          <>
            <span className="mx-1 h-6 w-px bg-slate-200" />

            {onRestrictions ? (
              <button
                type="button"
                onClick={onRestrictions}
                disabled={busy}
                title="Ограничения для всех выбранных"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                ⚙
              </button>
            ) : null}

            {onBulkEdit ? (
              <button
                type="button"
                onClick={onBulkEdit}
                disabled={busy}
                title="Редактировать общие поля всех выбранных"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-amber-500 hover:bg-amber-50 disabled:opacity-50"
              >
                ✏
              </button>
            ) : null}
          </>
        ) : null}

        {onToggleFilterVisible ? (
          <button
            type="button"
            onClick={onToggleFilterVisible}
            disabled={busy}
            title={
              filterVisibleOn
                ? "Скрыть выбранных из фильтров и доступа"
                : "Показать выбранных в фильтрах и доступе (красным)"
            }
            className="flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            Фильтр
            <span
              className={cn(
                "relative inline-block h-5 w-9 rounded-full transition-colors",
                filterVisibleOn ? "bg-red-500" : "bg-slate-300"
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-colors",
                  filterVisibleOn ? "left-[18px]" : "left-0.5"
                )}
              />
            </span>
          </button>
        ) : null}

        {onToggleActive ? (
        <button
          type="button"
          onClick={onToggleActive}
          disabled={busy}
          title={isActiveTab ? "Деактивировать всех выбранных" : "Активировать всех выбранных"}
          className={cn(
            "flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 disabled:opacity-50",
            isActiveTab ? "text-red-500 hover:bg-red-50" : "text-[var(--salec-color-action-primary)] hover:bg-[var(--salec-color-soft-success)]"
          )}
        >
          {isActiveTab ? "🚫" : "✔"}
        </button>
        ) : null}

        {onClearSessions ? (
          <>
            <span className="mx-1 h-6 w-px bg-slate-200" />
            <button
              type="button"
              onClick={onClearSessions}
              disabled={busy}
              title="Завершить все активные сессии у выбранных"
              className="flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-amber-700 hover:bg-amber-50 disabled:opacity-50"
            >
              🧹 {clearSessionsLabel}
            </button>
          </>
        ) : null}

        <span className="mx-1 h-6 w-px bg-slate-200" />

        <button
          type="button"
          onClick={onClearSelection}
          title="Снять выделение"
          className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-600"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
