"use client";

import {
  ArrowUpRight,
  CheckCircle2,
  FileSpreadsheet,
  RefreshCw,
  ShieldCheck,
  Sparkles
} from "lucide-react";
import type { QuickPrompt } from "@/components/assistant/types";
import { AiSpark } from "@/components/assistant/brand";

export { ActionCard, DeniedBanner } from "@/components/assistant/action-card";
export { ExportButton } from "@/components/assistant/export-button";
export { TableView } from "@/components/assistant/table-view";

export const PROMPT_ICONS: Record<string, typeof Sparkles> = {
  layout: Sparkles,
  trend: ArrowUpRight,
  users: CheckCircle2,
  file: FileSpreadsheet,
  wallet: RefreshCw,
  pie: RefreshCw,
  box: FileSpreadsheet,
  shield: ShieldCheck
};

export function PromptCard({
  prompt,
  onClick
}: {
  prompt: QuickPrompt;
  onClick: (text: string) => void;
}) {
  const Icon = PROMPT_ICONS[prompt.icon] ?? Sparkles;
  return (
    <button
      type="button"
      onClick={() => onClick(prompt.text)}
      className="group flex items-center gap-2.5 rounded-2xl border border-[var(--ai-line)] bg-[var(--ai-surface)] p-3 text-left transition-colors hover:-translate-y-0.5 hover:border-[#8fd6c9] hover:shadow-[var(--ai-shadow-sm)]"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[var(--ai-teal-soft)] text-[var(--ai-teal)] transition group-hover:bg-[#0f9d89] group-hover:text-white">
        <Icon size={15} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[11.5px] font-semibold text-[var(--ai-text)]">
          {prompt.short}
        </span>
        <span className="mt-0.5 block text-[9.5px] text-[var(--ai-faint)]">{prompt.group} bo‘limi</span>
      </span>
      <ArrowUpRight
        size={13}
        className="shrink-0 text-[var(--ai-faint)] transition group-hover:text-[var(--ai-teal)]"
      />
    </button>
  );
}

export function TypingIndicator() {
  return (
    <div className="ai-fade-in flex gap-3">
      <div className="relative mt-0.5">
        <div className="ai-pulse-ring absolute inset-0 rounded-xl bg-[#35c8ae]/30" />
        <div className="relative flex size-8 items-center justify-center rounded-xl bg-[#16233f] text-white">
          <AiSpark size={16} />
        </div>
      </div>
      <div className="ai-panel flex items-center gap-3 px-4 py-3">
        <div className="flex items-center gap-1">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="ai-typing-dot size-1.5 rounded-full bg-[var(--ai-teal)]"
              style={{ animationDelay: `${i * 150}ms` }}
            />
          ))}
        </div>
        <span className="text-[11px] text-[var(--ai-muted)]">
          So‘rov tushunilmoqda · ruxsat tekshirilmoqda · ma&apos;lumot yig‘ilmoqda…
        </span>
      </div>
    </div>
  );
}
