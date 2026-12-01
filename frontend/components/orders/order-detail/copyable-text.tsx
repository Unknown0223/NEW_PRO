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
        "hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/40 dark:hover:bg-teal-950/40",
        mono && "font-mono",
        accent === "teal" && "text-teal-700 dark:text-teal-300",
        copied && "bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300",
        className
      )}
    >
      <span className="min-w-0 break-words text-right [overflow-wrap:anywhere]">{children ?? value}</span>
      {copied ? (
        <Check className="size-3.5 shrink-0 text-teal-600" aria-hidden />
      ) : (
        <Copy className="size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-70" aria-hidden />
      )}
      <span className="sr-only">{copied ? "Скопировано" : "Копировать"}</span>
    </button>
  );
}
