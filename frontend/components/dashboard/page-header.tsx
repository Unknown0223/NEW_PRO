import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

type Props = {
  title: ReactNode;
  description?: ReactNode;
  /** O‘ng tomonda tugmalar / havolalar */
  actions?: ReactNode;
  /** Optional status / chip row under title */
  meta?: ReactNode;
  className?: string;
  /** Heading id for skip / in-page anchors */
  headingId?: string;
};

/**
 * Standard dashboard page header (Stage 3).
 * Prefer this over ad-hoc h1 blocks on priority modules.
 */
export function PageHeader({
  title,
  description,
  actions,
  meta,
  className,
  headingId
}: Props) {
  return (
    <div
      data-slot="page-header"
      className={cn(
        "flex flex-col gap-3 border-b border-border/70 pb-4 sm:flex-row sm:items-start sm:justify-between",
        className
      )}
    >
      <div className="min-w-0 space-y-1">
        <h1
          id={headingId}
          className="scroll-mt-20 text-pretty text-xl font-semibold tracking-tight text-foreground sm:text-2xl"
        >
          {title}
        </h1>
        {description ? (
          <p className="max-w-2xl text-sm text-[var(--salec-color-text-secondary)]">{description}</p>
        ) : null}
        {meta ? <div className="flex flex-wrap items-center gap-2 pt-0.5">{meta}</div> : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}
