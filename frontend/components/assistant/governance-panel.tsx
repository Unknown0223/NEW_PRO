"use client";

import { CheckCircle2, Clock3, History, ShieldCheck, Sparkles, Users } from "lucide-react";
import { USAGE_LABELS, type AiHistoryItem, type AiUsageKind } from "@/components/assistant/types";
import { useAssistantGovernance } from "@/components/assistant/use-assistant-governance";
import { cn } from "@/lib/utils";

const KINDS: AiUsageKind[] = ["ask", "write", "voice", "export"];

function timeOf(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("uz-UZ", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function toneOf(item: AiHistoryItem) {
  if (item.action === "denied") return "text-red-600 dark:text-red-300";
  if (item.action === "confirm") return "text-[var(--ai-teal)]";
  return "text-[var(--ai-muted)]";
}

/**
 * «Qoidalar» paneli: kunlik chegaralar, sarf va foydalanish tarixi.
 *
 * Har bir yozuv akkauntga bog‘langan (`kim`), tasdiqlangan amallar esa
 * to‘liq ro‘yxatda ko‘rinadi — yordamchi kim ishlatgani doim ma’lum.
 */
export function AssistantGovernancePanel({ slug }: { slug: string | null }) {
  const gov = useAssistantGovernance(slug);
  const usage = gov.usage;

  return (
    <div className="ai-panel p-4">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShieldCheck size={14} className="text-[var(--ai-teal)]" />
          <h3 className="text-[12px] font-bold text-[var(--ai-text)]">Kunlik chegaralar</h3>
        </div>
        <span className="rounded-full bg-[var(--ai-teal-soft)] px-2 py-0.5 text-[9px] font-bold text-[var(--ai-teal)]">
          har bir akkaunt uchun
        </span>
      </div>

      <div className="flex flex-col gap-1.5">
        {KINDS.map((kind) => {
          const state = usage?.[kind];
          const limit = state?.limit ?? gov.limits?.[kind] ?? 0;
          const used = state?.used ?? 0;
          const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
          const full = limit > 0 && used >= limit;
          return (
            <div key={kind}>
              <div className="flex items-center justify-between text-[10px] font-semibold">
                <span className="text-[var(--ai-muted)]">{USAGE_LABELS[kind]}</span>
                <span
                  className={cn(full ? "text-red-600 dark:text-red-300" : "text-[var(--ai-faint)]")}
                >
                  {used}/{limit}
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[var(--ai-surface-2)]">
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    full ? "bg-red-500" : pct > 75 ? "bg-amber-500" : "bg-[var(--ai-teal)]"
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-2 flex items-start gap-1.5 text-[9.5px] leading-relaxed text-[var(--ai-faint)]">
        <Clock3 size={11} className="mt-0.5 shrink-0" />
        Chegara har kuni 00:00 (Toshkent) da yangilanadi. Rolga qarab farq qiladi — oshirish uchun
        administratorga murojaat qiling.
      </p>

      <div className="mt-3 border-t border-[var(--ai-line)] pt-3">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History size={14} className="text-[var(--ai-teal)]" />
            <h3 className="text-[12px] font-bold text-[var(--ai-text)]">Foydalanish tarixi</h3>
          </div>
          {gov.canSeeAll ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => gov.setScope("mine")}
                className={cn(
                  "rounded-full px-2 py-0.5 text-[9px] font-bold transition",
                  gov.scope === "mine"
                    ? "bg-[var(--ai-teal-soft)] text-[var(--ai-teal)]"
                    : "text-[var(--ai-faint)] hover:text-[var(--ai-teal)]"
                )}
              >
                Mening
              </button>
              <button
                type="button"
                onClick={() => gov.setScope("all")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold transition",
                  gov.scope === "all"
                    ? "bg-[var(--ai-teal-soft)] text-[var(--ai-teal)]"
                    : "text-[var(--ai-faint)] hover:text-[var(--ai-teal)]"
                )}
              >
                <Users size={9} /> Jamoa
              </button>
            </div>
          ) : (
            <span className="text-[9px] font-semibold text-[var(--ai-faint)]">faqat o‘zim</span>
          )}
        </div>

        {gov.history.length === 0 ? (
          <p className="flex items-center gap-1.5 text-[10px] text-[var(--ai-faint)]">
            <Sparkles size={11} />
            {gov.loading ? "Yuklanmoqda…" : "Hozircha yozuv yo‘q — birinchi savolingizni bering."}
          </p>
        ) : (
          <ul className="flex max-h-[220px] flex-col gap-1.5 overflow-auto pr-1">
            {gov.history.map((item) => (
              <li key={item.id} className="rounded-xl bg-[var(--ai-surface-2)] px-2.5 py-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 text-[10px] font-bold",
                      toneOf(item)
                    )}
                  >
                    {item.action === "confirm" ? <CheckCircle2 size={10} /> : null}
                    {item.label}
                    {item.voice ? <span className="text-[9px]">🎙</span> : null}
                  </span>
                  <span className="shrink-0 text-[9px] text-[var(--ai-faint)]">
                    {timeOf(item.createdAt)}
                  </span>
                </div>
                {item.question ? (
                  <p className="mt-0.5 line-clamp-2 text-[9.5px] leading-snug text-[var(--ai-muted)]">
                    «{item.question}»
                  </p>
                ) : item.tools.length > 0 ? (
                  <p className="mt-0.5 truncate text-[9.5px] font-mono text-[var(--ai-faint)]">
                    {item.tools.join(", ")}
                  </p>
                ) : null}
                <p className="mt-0.5 text-[9px] text-[var(--ai-faint)]">
                  {item.actor.login ?? (item.actor.id ? `#${item.actor.id}` : "tizim")}
                  {item.rows ? ` · ${item.rows} qator` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
        {gov.historyTotal > gov.history.length ? (
          <p className="mt-1.5 text-[9px] text-[var(--ai-faint)]">
            Yana {gov.historyTotal - gov.history.length} yozuv — to‘liq jurnal «Sozlamalar → Audit»
            bo‘limida.
          </p>
        ) : null}
      </div>
    </div>
  );
}
