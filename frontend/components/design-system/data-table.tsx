"use client";

import * as React from "react";
import type { ReactNode } from "react";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { ForbiddenState } from "@/components/design-system/forbidden-state";
import { LoadingState } from "@/components/design-system/loading-state";
import { ErrorState } from "@/components/design-system/error-state";
import { cn } from "@/lib/utils";

/** Plain table — scroll/sticky live on DataTableFrame (avoid nested overflow). */
const DataTable = React.forwardRef<
  HTMLTableElement,
  React.HTMLAttributes<HTMLTableElement>
>(({ className, ...props }, ref) => (
  <table
    ref={ref}
    data-slot="data-table"
    className={cn("w-full caption-bottom text-sm", className)}
    {...props}
  />
));
DataTable.displayName = "DataTable";

export type DataTableDensity = "compact" | "comfortable";

type FrameProps = {
  children: ReactNode;
  className?: string;
  density?: DataTableDensity;
  /** Sticky first column helper class on descendants via data attr */
  stickyHeader?: boolean;
};

/**
 * Scroll/density frame around a semantic <table>.
 * Prefer composing with ui/Table primitives inside.
 */
export function DataTableFrame({
  children,
  className,
  density = "comfortable",
  stickyHeader = true
}: FrameProps) {
  return (
    <div
      data-slot="data-table-frame"
      data-density={density}
      data-sticky-header={stickyHeader ? "true" : "false"}
      className={cn(
        "relative w-full overflow-auto rounded-lg border border-border bg-card",
        density === "compact" && "text-[13px] [&_th]:h-8 [&_td]:py-1.5",
        density === "comfortable" && "text-sm [&_th]:h-10 [&_td]:py-2",
        stickyHeader && "[&_thead]:sticky [&_thead]:top-0 [&_thead]:z-10 [&_thead]:bg-card",
        className
      )}
    >
      {children}
    </div>
  );
}

type SurfaceProps = {
  className?: string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  forbidden?: boolean;
  empty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  forbiddenTitle?: string;
  forbiddenDescription?: string;
  /** Desktop / wide table */
  table: ReactNode;
  /** Optional &lt;md card/list alternative */
  mobileCards?: ReactNode;
};

/**
 * Responsive data surface: table on md+, optional cards on small screens.
 * Empty vs Forbidden are explicit and must not be mixed by callers.
 */
export function DataTableSurface({
  className,
  loading,
  error,
  onRetry,
  forbidden,
  empty,
  emptyTitle = "Нет данных",
  emptyDescription,
  forbiddenTitle,
  forbiddenDescription,
  table,
  mobileCards
}: SurfaceProps) {
  if (loading) {
    return <LoadingState className={className} />;
  }
  if (error) {
    return <ErrorState className={className} message={error} onRetry={onRetry} />;
  }
  if (forbidden) {
    return (
      <ForbiddenState
        className={className}
        title={forbiddenTitle}
        description={forbiddenDescription}
      />
    );
  }
  if (empty) {
    return (
      <EmptyState className={className} title={emptyTitle} description={emptyDescription} />
    );
  }

  return (
    <div className={cn("w-full", className)} data-slot="data-table-surface">
      {mobileCards ? (
        <div className="md:hidden" data-slot="data-table-mobile">
          {mobileCards}
        </div>
      ) : null}
      <div className={cn(mobileCards && "hidden md:block")} data-slot="data-table-desktop">
        {table}
      </div>
    </div>
  );
}

export {
  DataTable,
  TableHeader as DataTableHeader,
  TableBody as DataTableBody,
  TableRow as DataTableRow,
  TableHead as DataTableHead,
  TableCell as DataTableCell
};
