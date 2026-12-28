"use client";

/** Keyboard-first skip link — visible on focus only. */
export function SkipToMain({
  targetId = "salec-main",
  label = "Перейти к основному содержимому"
}: {
  targetId?: string;
  label?: string;
}) {
  return (
    <a
      href={`#${targetId}`}
      className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[100] focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-[var(--salec-color-action-primary)]"
      data-slot="skip-to-main"
    >
      {label}
    </a>
  );
}

export const SALEC_MAIN_ID = "salec-main";
