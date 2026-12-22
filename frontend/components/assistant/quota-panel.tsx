"use client";

import Link from "next/link";
import { AlertTriangle, Clock3, History, ShieldCheck } from "lucide-react";
import {
  useAssistantQuota,
  type QuotaKind
} from "@/components/assistant/use-assistant-quota";
import {
  detectLang,
  quotaCounter,
  quotaHistoryLabel,
  quotaKindLabel,
  quotaResetNote,
  quotaTone
} from "@/components/assistant/quota-format.pure";
import { QuotaRequestButton } from "@/components/assistant/quota-request";
import { cn } from "@/lib/utils";

const KINDS: QuotaKind[] = ["ask", "write", "voice", "export"];

/**
 * «Kunlik chegaralar» paneli: 4 indikator, 80% ogohlantirish va
 * (ruxsat bo‘lsa) to‘liq audit jurnaliga havola.
 */
export function AssistantQuotaPanel({ slug }: { slug: string | null }) {
  const quota = useAssistantQuota(slug);
  const usage = quota.usage;
  const hasAny = Boolean(usage && quota.limits);
  const lang = detectLang(typeof navigator !== "undefined" ? navigator.language : "uz");

  return (
    <div className="ai-panel p-4">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck size={14} className="text-[var(--ai-teal)]" />
          <h3 className="text-[12px] font-bold text-[var(--ai-text)]">Kunlik chegaralar</h3>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--ai-teal-soft)] px-2 py-0.5 text-[9px] font-bold text-[var(--ai-teal)]">
          <Clock3 size={9} /> 00:00
        </span>
      </div>

      {hasAny ? (
        <div className="flex flex-col gap-1.5">
          {KINDS.map((kind) => {
            const row = usage?.[kind];
            const limit = row?.limit ?? quota.limits?.[kind] ?? 0;
            const used = row?.used ?? 0;
            const percent = row?.percent ?? (limit > 0 ? Math.round((used / limit) * 100) : 0);
            const tone = quotaTone(used, limit);
            const full = tone === "full";
            const near = tone === "near";
            return (
              <div key={kind}>
                <div className="flex items-center justify-between text-[10px] font-semibold">
                  <span className="text-[var(--ai-muted)]">{quotaKindLabel(kind, lang)}</span>
                  <span
                    className={cn(
                      full
                        ? "text-red-600 dark:text-red-300"
                        : near
                          ? "text-amber-600 dark:text-amber-300"
                          : "text-[var(--ai-faint)]"
                    )}
                  >
                    {quotaCounter(used, limit)}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--ai-surface-2)]">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      full ? "bg-red-500" : near ? "bg-amber-500" : "bg-[var(--ai-teal)]"
                    )}
                    style={{ width: `${Math.min(100, percent)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-[10px] text-[var(--ai-faint)]">Chegara ma’lumoti yuklanmoqda…</p>
      )}

      {quota.monthUsage ? (
        <div className="mt-2 rounded-lg border border-[var(--ai-line)] px-2 py-1.5">
          <p className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-[var(--ai-faint)]">
            {lang === "ru" ? "За месяц" : "Oy bo‘yicha"}
          </p>
          <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[9.5px] text-[var(--ai-muted)]">
            {KINDS.map((kind) => {
              const month = quota.monthUsage?.[kind];
              if (!month) return null;
              return (
                <span key={kind}>
                  {quotaKindLabel(kind, lang)}: {quotaCounter(month.used, month.limit)}
                </span>
              );
            })}
          </div>
        </div>
      ) : null}

      {quota.warnings.length > 0 ? (
        <div className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-amber-300/60 bg-amber-50 px-2 py-1.5 text-[9.5px] leading-relaxed text-amber-800 dark:border-amber-700/40 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle size={11} className="mt-0.5 shrink-0" />
          <span>{quota.warnings[0]?.text}</span>
        </div>
      ) : null}

      <p className="mt-2 text-[9px] leading-relaxed text-[var(--ai-faint)]">
        {quotaResetNote(lang)}
      </p>

      <QuotaRequestButton slug={slug} kind="ask" currentLimit={usage?.ask.limit ?? 0} lang={lang} />

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Link
          href="/settings/ai-history"
          className="inline-flex items-center gap-1 rounded-full border border-[var(--ai-line)] px-2 py-1 text-[9.5px] font-semibold text-[var(--ai-muted)] transition hover:border-[#8fd6c9] hover:text-[var(--ai-teal)]"
        >
          <History size={10} /> {quotaHistoryLabel(quota.historyAll, lang)}
        </Link>
        <Link
          href="/settings/ai-assistant"
          className="inline-flex items-center gap-1 rounded-full border border-[var(--ai-line)] px-2 py-1 text-[9.5px] font-semibold text-[var(--ai-muted)] transition hover:border-[#8fd6c9] hover:text-[var(--ai-teal)]"
        >
          Chegarani sozlash
        </Link>
      </div>
    </div>
  );
}
