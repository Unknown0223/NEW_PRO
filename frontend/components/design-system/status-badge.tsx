"use client";

import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export type StatusBadgeTone = "neutral" | "success" | "warning" | "danger" | "info" | "bonus";

const toneClass: Record<StatusBadgeTone, string> = {
  neutral: "bg-muted text-foreground",
  success:
    "bg-[color-mix(in_srgb,var(--salec-color-status-success)_14%,white)] text-[var(--salec-color-status-success)]",
  warning:
    "bg-[color-mix(in_srgb,var(--salec-color-status-warning)_14%,white)] text-[var(--salec-color-status-warning)]",
  danger:
    "bg-[color-mix(in_srgb,var(--salec-color-status-danger)_12%,white)] text-[var(--salec-color-status-danger)]",
  info: "bg-[color-mix(in_srgb,var(--salec-color-status-info)_12%,white)] text-[var(--salec-color-status-info)]",
  bonus: "salec-action-soft"
};

type Props = ComponentProps<"span"> & {
  tone?: StatusBadgeTone;
};

/** Semantic status chip — prefer over ad-hoc teal/emerald badges on new surfaces. */
export function StatusBadge({ tone = "neutral", className, ...props }: Props) {
  return (
    <span
      data-slot="status-badge"
      data-tone={tone}
      className={cn(
        "inline-flex max-w-full items-center truncate rounded-md px-1.5 py-0.5 text-[10px] font-medium",
        toneClass[tone],
        className
      )}
      {...props}
    />
  );
}
