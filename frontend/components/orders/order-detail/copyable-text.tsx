"use client";

import { cn } from "@/lib/utils";
import { Check, Copy } from "lucide-react";
import { useState, type ReactNode } from "react";

export async function copyTextToClipboard(text: string): Promise<boolean> {
  const value = text.trim();
  if (!value) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    /* fall through */
  }
  return false;
}

/** Qiymat ustiga bosilsa buferga nusxa; qisqa «Скопировано» holati. */
export function CopyableText({
  text,
  children,
  className,
  mono,
  accent
}: {
  text: string | null | undefined;
  children?: ReactNode;
  className?: string;
  mono?: boolean;
  accent?: "teal" | "default";
}) {
  const [copied, setCopied] = useState(false);
  const value = (text ?? "").trim();
  if (!value || value === "—") {
    return <span className={cn("text-sm text-muted-foreground", className)}>{children ?? "—"}</span>;
  }

  return (
    <button
      type="button"
      title={`${value} — нажмите, чтобы скопировать`}
      onClick={() => {
        void copyTextToClipboard(value).then((ok) => {
          if (!ok) return;
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1600);
        });
      }}
      className={cn(
        "group inline-flex max-w-full items-center gap-1 rounded-md px-1 py-0.5 text-left text-sm font-medium transition-colors",
        "hover:bg-[var(--salec-color-soft-success)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color-mix(in_srgb,var(--salec-color-soft-success)_40%,transparent)] dark:hover:bg-[var(--salec-color-soft-success)]/40",
        mono && "font-mono",
        accent === "teal" && "text-[var(--salec-color-status-success)] dark:text-[var(--salec-color-action-primary)]",
        copied && "bg-[var(--salec-color-soft-success)] text-[var(--salec-color-status-success)] dark:bg-[var(--salec-color-soft-success)]/40 dark:text-[var(--salec-color-action-primary)]",
        className
      )}
    >
      <span className="min-w-0 break-words text-right [overflow-wrap:anywhere]">{children ?? value}</span>
      {copied ? (
        <Check className="size-3.5 shrink-0 text-[var(--salec-color-action-primary)]" aria-hidden />
      ) : (
        <Copy className="size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-70" aria-hidden />
      )}
      <span className="sr-only">{copied ? "Скопировано" : "Копировать"}</span>
    </button>
  );
}
