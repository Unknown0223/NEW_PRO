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
        "min-w-0 flex-1 truncate rounded-md bg-muted/40 px-2 py-1 text-sm",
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
        "flex min-h-8 items-center gap-2",
        span2 && "md:col-span-2",
        className
      )}
    >
      <Icon className="size-4 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden />
      <span className="w-[7.25rem] shrink-0 text-xs text-muted-foreground sm:w-32">{label}</span>
      <div className="flex min-w-0 flex-1 items-center justify-end gap-1.5">{children}</div>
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
