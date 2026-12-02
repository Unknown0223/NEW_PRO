"use client";

import { cn } from "@/lib/utils";

type Props = {
  label?: string;
  className?: string;
};

/** Section loading — ends with ellipsis per guidelines. */
export function LoadingState({ label = "Загрузка…", className }: Props) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-lg px-6 py-12 text-center",
        className
      )}
      role="status"
      aria-live="polite"
      aria-busy="true"
      data-state="loading"
    >
      <div
        className="size-6 animate-spin rounded-full border-2 border-[var(--salec-color-action-primary)] border-t-transparent motion-reduce:animate-none"
        aria-hidden
      />
      <p className="text-sm text-[var(--salec-color-text-secondary)]">{label}</p>
    </div>
  );
}
