"use client";

import { cn } from "@/lib/utils";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function InfoValueBox({
  children,
  className,
  align = "end"
}: {
  children: ReactNode;
  className?: string;
  align?: "start" | "end";
}) {
  return (
    <div
      className={cn(
        "min-w-0 flex-1 rounded-md bg-muted/30 px-2 py-1 text-sm break-words",
        align === "end" && "text-right",
        className
      )}
    >
      {children}
    </div>
  );
}

export function InfoRow({
  icon: Icon,
  label,
  children,
  className,
  span2
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
  className?: string;
  span2?: boolean;
}) {
  return (
    <div
      className={cn(
        "grid min-h-8 grid-cols-[1rem_minmax(4.5rem,38%)_minmax(0,1fr)] items-center gap-x-2 gap-y-0.5",
        span2 && "md:col-span-2",
        className
      )}
    >
      <Icon className="size-4 shrink-0 text-[var(--salec-color-action-primary)] dark:text-[var(--salec-color-action-primary)]" aria-hidden />
      <span className="truncate text-xs text-muted-foreground" title={label}>
        {label}
      </span>
      <div className="flex min-w-0 items-center justify-end gap-1.5">{children}</div>
    </div>
  );
}

export function OrderDetailCard({
  title,
  children,
  action,
  className
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-border bg-card shadow-sm",
        className
      )}
    >
      <div className="flex items-center justify-between border-b border-border/60 px-4 py-2.5">
        <h2 className="text-base font-semibold tracking-tight text-foreground">{title}</h2>
        {action}
      </div>
      <div className="px-4 py-3">{children}</div>
    </div>
  );
}
