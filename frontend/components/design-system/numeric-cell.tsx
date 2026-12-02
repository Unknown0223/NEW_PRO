"use client";

import type { TdHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type NumericTone = "default" | "positive" | "negative" | "muted";

const toneClass: Record<NumericTone, string> = {
  default: "text-foreground",
  positive: "text-[var(--salec-color-status-success)]",
  negative: "text-[var(--salec-color-status-danger)]",
  muted: "text-muted-foreground"
};

type Props = TdHTMLAttributes<HTMLTableCellElement> & {
  tone?: NumericTone;
  /** Prefer for money/qty columns */
  align?: "left" | "right" | "center";
};

/** Tabular numeric cell — presentation only. */
export function NumericCell({
  tone = "default",
  align = "right",
  className,
  ...props
}: Props) {
  return (
    <td
      data-slot="numeric-cell"
      className={cn(
        "p-2 align-middle tabular-nums",
        align === "right" && "text-right",
        align === "center" && "text-center",
        align === "left" && "text-left",
        toneClass[tone],
        className
      )}
      {...props}
    />
  );
}
