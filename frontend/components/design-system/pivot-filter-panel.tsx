"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type ShellProps = {
  children: ReactNode;
  className?: string;
};

/** Shared chrome for virtual-pivot / report-builder dataset filter panels. */
export const PIVOT_FILTER_PANEL_CLASS =
  "space-y-2 rounded border border-[var(--salec-color-border-default)] bg-[var(--salec-color-surface-card)] p-3 text-[var(--salec-color-text-primary)]";

/** Layout shell for pivot/report dataset filters (presentation only). */
export function PivotFilterPanel({ children, className }: ShellProps) {
  return (
    <div data-slot="pivot-filter-panel" className={cn(className)}>
      {children}
    </div>
  );
}
