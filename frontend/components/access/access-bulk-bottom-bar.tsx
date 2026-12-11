"use client";

import { Link2, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type AccessBulkBottomBarVariant = "operations" | "scope";

type AccessBulkBottomBarProps = {
  variant: AccessBulkBottomBarVariant;
  selectedCount: number;
  totalVisibleCount: number;
  onClear: () => void;
  onDetach: () => void;
  busy?: boolean;
  /** «Запретить»: для операций — снять эффект; для складов — только «для себя» (см. title). */
  onDeny?: () => void;
  /** Подсказка для кнопки «Запретить» */
  denyTitle?: string;
  /** Подсказка для кнопки «Открепить» */
  detachTitle?: string;
  /** «Открепить» недоступна — нет строк с личной настройкой */
  detachDisabled?: boolean;
  /** Иконка у кнопки «Открепить» (матрица операций пользователя) */
  detachWithLinkIcon?: boolean;
  className?: string;
};

/**
 * Компактная нижняя панель: подряд [×][N выбрано из M] … [Запретить][Открепить]
 * (без растягивания блоков — пустое место по центру не тянется).
 */
export function AccessBulkBottomBar({
  variant,
  selectedCount,
  totalVisibleCount,
  onClear,
  onDetach,
  busy,
  onDeny,
  denyTitle,
  detachTitle,
  detachDisabled,
  detachWithLinkIcon,
  className
}: AccessBulkBottomBarProps) {
  const showDeny = typeof onDeny === "function";
  return (
    <div
      className={cn("pointer-events-none shrink-0 px-2 pb-1 pt-0 sm:px-2", className)}
      role="presentation"
    >
      <div
        role="toolbar"
        aria-label="Массовые действия"
        data-bulk-variant={variant}
        aria-busy={busy || undefined}
        className={cn(
          "pointer-events-auto flex h-9 w-full min-w-0 max-w-full flex-nowrap items-center gap-1.5 rounded-md border border-border/80 bg-gradient-to-r from-[color-mix(in_srgb,var(--salec-color-soft-success)_70%,transparent)] via-background to-background py-0 pl-1.5 pr-1.5 shadow-sm ring-1 ring-[color-mix(in_srgb,var(--salec-color-action-primary)_10%,transparent)] dark:via-card dark:to-card dark:border-border sm:gap-2 sm:pl-2 sm:pr-2",
          "border-l-[3px] border-l-[var(--salec-color-action-primary)]",
          busy && "opacity-[0.88]"
        )}
      >
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 w-7 shrink-0 rounded border-border bg-background p-0 text-muted-foreground shadow-none hover:bg-muted/70 hover:text-foreground dark:border-border"
          onClick={onClear}
          disabled={busy}
          aria-label="Снять выделение"
          title="Снять выделение"
        >
          <X className="mx-auto h-3.5 w-3.5" aria-hidden />
        </Button>
        <p className="min-w-0 shrink truncate text-[11px] leading-tight text-muted-foreground sm:text-xs">
          <span className="tabular-nums font-semibold text-foreground">{selectedCount}</span>
          <span className="font-normal"> выбрано из </span>
          <span className="tabular-nums font-semibold text-foreground">{totalVisibleCount}</span>
        </p>

        <div className="ml-auto flex shrink-0 flex-nowrap items-center gap-1">
          {busy ? (
            <span
              className="flex shrink-0 items-center gap-1 text-[10px] text-[var(--salec-color-action-primary)]"
              aria-live="polite"
              title="Сохранение"
            >
              <Loader2 className="h-3 w-3 shrink-0 animate-spin" aria-hidden />
            </span>
          ) : null}
          {showDeny ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 shrink-0 whitespace-nowrap border-[color-mix(in_srgb,var(--salec-color-action-primary)_25%,transparent)] bg-background/90 px-2 text-[11px] font-medium leading-none shadow-none hover:bg-[var(--salec-color-soft-success)]/80 hover:border-[color-mix(in_srgb,var(--salec-color-action-primary)_35%,transparent)] sm:px-2.5"
              disabled={busy}
              title={denyTitle ?? "Запретить для выбранных строк"}
              onClick={onDeny}
            >
              Запретить
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            className="h-7 shrink-0 gap-1 whitespace-nowrap rounded-md border-0 bg-orange-600 px-2 text-[11px] font-semibold leading-none text-white shadow-none hover:bg-orange-700 disabled:opacity-50 dark:bg-orange-600 dark:hover:bg-orange-500 sm:px-2.5"
            disabled={busy || detachDisabled}
            title={detachTitle ?? "Снять личные настройки у выбранных строк"}
            onClick={onDetach}
          >
            {detachWithLinkIcon ? <Link2 className="h-3 w-3 shrink-0" aria-hidden /> : null}
            Открепить
          </Button>
        </div>
      </div>
    </div>
  );
}
