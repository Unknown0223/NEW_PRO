"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LoadingState } from "@/components/design-system/loading-state";
import { EmptyState } from "@/components/ui/empty-state";

type ShellProps = {
  children: ReactNode;
  className?: string;
};

/** Shared strip classes for virtual-pivot report toolbars. */
export const PIVOT_TOOLBAR_STRIP_CLASS =
  "min-h-14 w-full items-stretch justify-between gap-2 border-b border-border bg-background px-1 pb-1";

/** Layout strip for pivot/report toolbar actions (presentation only). */
export function PivotToolbar({ children, className }: ShellProps) {
  return (
    <div
      data-slot="pivot-toolbar"
      className={cn("flex flex-wrap items-center gap-1.5", className)}
    >
      {children}
    </div>
  );
}

type FeedbackProps = {
  notice?: string | null;
  error?: string | null;
  loading?: boolean;
  empty?: boolean;
  emptyTitle?: string;
  list?: ReactNode;
  className?: string;
};

/**
 * Shared saved-reports dialog body chrome.
 * Replaces ad-hoc emerald notice / muted empty copy in pivot *-saved-chrome files.
 */
export function PivotSavedChromeFeedback({
  notice,
  error,
  loading,
  empty,
  emptyTitle = "Сохранённых отчётов пока нет.",
  list,
  className
}: FeedbackProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)} data-slot="pivot-saved-feedback">
      {notice ? (
        <p className="text-xs text-[var(--salec-color-status-success)]" role="status">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex max-h-72 flex-col gap-1.5 overflow-auto overscroll-contain">
        {loading ? (
          <LoadingState label="Загрузка…" className="py-6" />
        ) : empty ? (
          <EmptyState title={emptyTitle} className="border-0 bg-transparent py-6" />
        ) : (
          list
        )}
      </div>
    </div>
  );
}
