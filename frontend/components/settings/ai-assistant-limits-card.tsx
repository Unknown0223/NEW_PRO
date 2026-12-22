"use client";

import { Clock3, ShieldCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  LIMIT_ROWS,
  limitError,
  type AiLimitKind,
  type AiLimitsBlock
} from "@/components/settings/ai-limits-form.pure";
import { cn } from "@/lib/utils";

const ROLE_LABELS: ReadonlyArray<{ key: string; label: string }> = [
  { key: "agent", label: "Agent / omborchi" },
  { key: "operator", label: "Operator" },
  { key: "manager", label: "Menejer" },
  { key: "admin", label: "Admin" }
];

/**
 * «Kunlik chegaralar» kartasi (Sozlamalar → AI yordamchi).
 *
 * Admin bazaviy qiymatni o‘zgartiradi; rol koeffitsiyenti serverda
 * qo‘llanadi va pastda «kim nechta oladi» ko‘rsatiladi.
 */
export function AiAssistantLimitsCard({
  block,
  draft,
  disabled,
  onDraftChange
}: {
  block: AiLimitsBlock | null | undefined;
  draft: Record<AiLimitKind, string>;
  disabled?: boolean;
  onDraftChange: (next: Record<AiLimitKind, string>) => void;
}) {
  const defaults = block?.defaults;
  const effective = block?.effective ?? {};

  function setValue(kind: AiLimitKind, value: string) {
    onDraftChange({ ...draft, [kind]: value });
  }

  return (
    <div className="rounded-2xl border border-border bg-card shadow-sm p-4">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck size={15} className="text-primary" />
          <h3 className="text-[13px] font-bold">Kunlik chegaralar</h3>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-black/5 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground dark:bg-white/10">
          <Clock3 size={10} /> {block?.resetAt ?? "har kuni 00:00 (Toshkent)"}
        </span>
      </div>
      <p className="mb-3 text-[11px] leading-relaxed text-muted-foreground">
        Har bir xodim o‘z akkaunti bilan ishlaydi va kuniga shu miqdorda foydalanadi. Bo‘sh maydon —
        standart qiymat. Rol koeffitsiyenti avtomatik qo‘llanadi (agent ×0.5, menejer ×2, admin
        ×30).
      </p>

      <div className="grid gap-2 sm:grid-cols-2">
        {LIMIT_ROWS.map(({ kind, label, hint }) => {
          const error = limitError(draft[kind] ?? "", block);
          const value = draft[kind] ?? "";
          return (
            <label key={kind} className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold">{label}</span>
              <Input
                inputMode="numeric"
                value={value}
                disabled={disabled}
                placeholder={defaults ? String(defaults[kind]) : "—"}
                onChange={(event) => setValue(kind, event.target.value.replace(/[^\d]/g, ""))}
                className={cn(error && "border-red-400 focus-visible:ring-red-300")}
              />
              <span className={cn("text-[10px]", error ? "text-red-600" : "text-muted-foreground")}>
                {error ?? hint}
              </span>
            </label>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-start gap-1.5 text-[10px] leading-relaxed text-muted-foreground">
          <Users size={11} className="mt-0.5 shrink-0" />
          <span>
            {ROLE_LABELS.map((role) => {
              const policy = effective[role.key];
              if (!policy) return null;
              return `${role.label}: ${policy.ask} savol / ${policy.write} amal`;
            })
              .filter(Boolean)
              .join(" · ")}
          </span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          onClick={() => onDraftChange({ ask: "", write: "", voice: "", export: "" })}
        >
          Standartga qaytarish
        </Button>
      </div>
    </div>
  );
}
