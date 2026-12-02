"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Props = {
  title?: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

/**
 * Permission / visibility empty — copy only; does not change ACL.
 * Distinct from EmptyState (no data / empty filter).
 */
export function ForbiddenState({
  title = "Нет доступа",
  description = "У вас нет прав для просмотра этого раздела. Обратитесь к администратору, если доступ нужен.",
  action,
  className
}: Props) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-muted/20 px-6 py-12 text-center",
        className
      )}
      role="status"
      aria-live="polite"
      data-state="forbidden"
    >
      <div className="space-y-1">
        <p className="text-sm font-medium text-foreground">{title}</p>
        {description ? (
          <p className="max-w-md text-sm text-[var(--salec-color-text-secondary)]">{description}</p>
        ) : null}
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}
