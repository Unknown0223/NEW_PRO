"use client";

/**
 * AI Assistant — javob kartochkalari:
 *  - KPI / faktlar (`InsightGrid`),
 *  - aniqlashtiruvchi savollar (`ClarifyCard`),
 *  - keyingi tayyor savollar (`FollowUpList`).
 */
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CircleHelp,
  FileSpreadsheet,
  Minus,
  ShieldCheck,
  Sparkles
} from "lucide-react";
import type {
  AiAnswerLink,
  AiClarify,
  AiFollowUp,
  AiInsight,
  AiInsightTone
} from "@/components/assistant/types";
import { cn } from "@/lib/utils";

const TONE_STYLE: Record<AiInsightTone, string> = {
  good: "border-[#bfe4dc] bg-[var(--ai-teal-soft)] text-[var(--ai-teal)]",
  bad: "border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-200",
  warn: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200",
  neutral: "border-[var(--ai-line)] bg-[var(--ai-surface-2)] text-[var(--ai-text)]"
};

const TONE_ICON: Record<AiInsightTone, typeof ArrowUpRight> = {
  good: ArrowUpRight,
  bad: ArrowDownRight,
  warn: CircleHelp,
  neutral: Minus
};

export function InsightGrid({ insights }: { insights?: AiInsight[] }) {
  if (!insights?.length) return null;
  return (
    <div className="mt-4">
      <p className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--ai-faint)]">
        <Sparkles size={11} className="text-[var(--ai-teal)]" /> Asosiy ko‘rsatkichlar
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {insights.map((insight, index) => {
          const Icon = TONE_ICON[insight.tone];
          return (
            <div
              key={`${insight.label}-${index}`}
              className={cn("rounded-2xl border p-3", TONE_STYLE[insight.tone])}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-[9.5px] font-semibold uppercase tracking-wide opacity-75">
                  {insight.label}
                </p>
                <Icon size={12} className="mt-0.5 shrink-0 opacity-70" />
              </div>
              <p className="mt-1 text-[13.5px] font-bold leading-snug">{insight.value}</p>
              {insight.hint ? (
                <p className="mt-0.5 text-[10px] opacity-75">{insight.hint}</p>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function followUpIcon(kind: AiFollowUp["kind"]) {
  if (kind === "export") return FileSpreadsheet;
  if (kind === "action") return ShieldCheck;
  if (kind === "clarify") return CircleHelp;
  return ArrowUpRight;
}

/** Javobdan sahifaga o‘tish havolalari (masalan «Vazifalar», «Dostup»). */
export function AnswerLinks({ links }: { links?: AiAnswerLink[] }) {
  if (!links?.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {links.map((link) => (
        <a
          key={link.href}
          href={link.href}
          title={link.hint}
          className="inline-flex items-center gap-1 rounded-full border border-[var(--ai-line)] bg-[var(--ai-surface)] px-2.5 py-1 text-[10px] font-semibold text-[var(--ai-muted)] transition hover:border-[#35c8ae] hover:text-[var(--ai-teal)]"
        >
          <ArrowUpRight size={11} />
          {link.label}
        </a>
      ))}
    </div>
  );
}

export function FollowUpList({
  items,
  onAsk,
  disabled,
  title = "Keyingi qadam"
}: {
  items?: AiFollowUp[];
  onAsk?: (question: string) => void;
  disabled?: boolean;
  title?: string;
}) {
  if (!items?.length || !onAsk) return null;
  return (
    <div className="mt-4 rounded-2xl border border-[var(--ai-line)] bg-[var(--ai-surface-2)]/60 p-3">
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--ai-faint)]">
        {title}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => {
          const Icon = followUpIcon(item.kind);
          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => onAsk(item.question)}
              className={cn(
                "group inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[10.5px] font-medium transition disabled:opacity-50",
                item.kind === "export"
                  ? "border-[#bfe4dc] bg-[var(--ai-teal-soft)] text-[var(--ai-teal)] hover:border-[var(--ai-teal)]"
                  : "border-[var(--ai-line)] bg-[var(--ai-surface)] text-[var(--ai-muted)] hover:border-[#8fd6c9] hover:text-[var(--ai-teal)]"
              )}
            >
              <Icon size={11} /> {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ClarifyCard({
  clarify,
  onAsk,
  disabled
}: {
  clarify?: AiClarify;
  onAsk?: (question: string) => void;
  disabled?: boolean;
}) {
  if (!clarify?.options?.length) return null;
  return (
    <div className="mt-4 rounded-2xl border border-[#dbe6f5] bg-[#f3f7ff] p-4 dark:border-[#274468] dark:bg-[#16263c]">
      <div className="flex items-start gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#1e63c9]/10 text-[#1e63c9] dark:bg-[#1e63c9]/20 dark:text-[#8ab6f5]">
          <CircleHelp size={16} />
        </span>
        <div className="min-w-0">
          <p className="text-[12px] font-bold text-[var(--ai-text)]">Aniqlashtirish</p>
          <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--ai-muted)]">
            {clarify.question}
          </p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {clarify.options.map((option) => (
          <button
            key={option.id}
            type="button"
            disabled={disabled}
            onClick={() => onAsk?.(option.question)}
            className="group flex items-center justify-between gap-2 rounded-xl border border-[#dbe6f5] bg-white/70 px-3 py-2 text-left text-[11px] font-semibold text-[#1e63c9] transition hover:border-[#1e63c9] hover:bg-white disabled:opacity-50 dark:border-[#274468] dark:bg-transparent dark:text-[#8ab6f5]"
          >
            <span className="min-w-0 truncate">{option.label}</span>
            <ArrowRight size={12} className="shrink-0 transition group-hover:translate-x-0.5" />
          </button>
        ))}
      </div>
    </div>
  );
}
