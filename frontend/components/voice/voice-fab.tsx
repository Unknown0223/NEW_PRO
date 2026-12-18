"use client";

/**
 * Global ovozli boshqaruv FAB'i — butun ilovada ko'rinadi.
 *
 * - Bosish / `Ctrl+Shift+Space` → tinglash;
 * - Overlay: interim matn (real vaqtda), model progress, til, holat;
 * - `Esc` → bekor qilish.
 */
import { useState } from "react";
import { Globe, Mic, MicOff, Square } from "lucide-react";
import { useVoiceCommand } from "@/hooks/use-voice-command";
import { useAsrSession } from "@/hooks/use-asr-session";
import { ASR_MODELS } from "@/lib/asr/asr-config";
import { cn } from "@/lib/utils";

/** Til tanlash mini-kontrol (overlay ichida). */
function LangSwitch({ langGroup, onChange }: { langGroup: string; onChange: (g: string) => void }) {
  return (
    <div className="flex shrink-0 items-center gap-1 rounded-lg border border-[var(--ai-line)] p-0.5">
      <Globe size={11} className="mx-1 text-[var(--ai-faint)]" />
      {[
        { id: "uz", label: "UZ" },
        { id: "en", label: "EN" }
      ].map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => onChange(t.id)}
          className={cn(
            "rounded px-1.5 py-0.5 text-[9px] font-bold transition",
            langGroup === t.id
              ? "bg-[var(--ai-teal)] text-white"
              : "text-[var(--ai-faint)] hover:text-[var(--ai-text)]"
          )}
          title={t.id === "uz" ? "O‘zbekcha (uz modeli)" : "English / Русский (en-ru-uk modeli)"}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function VoiceFab() {
  const v = useVoiceCommand();
  const active = v.listening;
  const [demo] = useState(false);

  return (
    <>
      {/* Overlay: tinglash paytida pastki qismda interim matn */}
      <div
        className={cn(
          "pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 pb-24 transition-all duration-200",
          active ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
        )}
        aria-live="polite"
      >
        <div className="pointer-events-auto w-full max-w-[560px] rounded-2xl border border-[var(--ai-line)] bg-[var(--ai-surface)] px-4 py-3 shadow-2xl">
          <div className="flex items-center gap-2.5">
            <span
              className={cn(
                "relative flex size-8 shrink-0 items-center justify-center rounded-full",
                active ? "bg-[#cf4343] text-white" : "bg-[var(--ai-teal-soft)] text-[var(--ai-teal)]"
              )}
            >
              {active ? <Square size={13} fill="currentColor" /> : <MicOff size={14} />}
              {active && <span className="absolute inset-0 animate-ping rounded-full bg-[#cf4343]/40" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12.5px] leading-snug text-[var(--ai-text)]">
                {v.hint || (active ? "Eshitmoqda…" : "")}
              </p>
              <p className="mt-0.5 text-[9.5px] text-[var(--ai-faint)]">
                {v.busy
                  ? v.progress > 0 && v.progress < 1
                    ? `Model yuklanmoqda… ${Math.round(v.progress * 100)}% (${ASR_MODELS[0]!.mb} MB)`
                    : "Model yuklanmoqda (birinchi safar ~34 MB)…"
                  : active
                    ? "«Salec, buyurtmalar» · gap tugaganda avtomatik · Esc — bekor"
                    : "Ctrl+Shift+Space — ovozli boshqaruv"}
              </p>
              {/* Model progress */}
              {v.busy && v.progress > 0 && v.progress < 1 ? (
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[var(--ai-surface-2)]">
                  <div
                    className="h-full rounded-full bg-[var(--ai-teal)] transition-all duration-200"
                    style={{ width: `${Math.round(v.progress * 100)}%` }}
                  />
                </div>
              ) : null}
            </div>
            {active && (
              <>
                <LangSwitch langGroup={v.langGroup} onChange={v.changeLangGroup} />
                <button
                  type="button"
                  onClick={v.stop}
                  className="shrink-0 rounded-lg border border-[var(--ai-line)] px-2 py-1 text-[10px] text-[var(--ai-muted)] transition hover:text-[var(--ai-text)]"
                >
                  To‘xtatish
                </button>
              </>
            )}
          </div>
          {/* Fallback: Web Speech (wasm yuklanmasa) */}
          {v.fallback && active ? (
            <p className="mt-2 rounded-lg bg-[#e8a13c]/10 px-2 py-1.5 text-[10px] text-[#b07b1f]">
              Web Speech rejimi (brauzer STT) — asosiy on-device model ishlamayapti
            </p>
          ) : null}
          {v.error ? (
            <p className="mt-2 rounded-lg bg-[#cf4343]/10 px-2 py-1.5 text-[10.5px] text-[#cf6242]">{v.error}</p>
          ) : null}
        </div>
      </div>

      {/* FAB */}
      <button
        type="button"
        onClick={v.toggle}
        aria-label={active ? "Ovozli boshqaruvni to‘xtatish" : "Ovozli boshqaruv (Ctrl+Shift+Space)"}
        title="Ovozli boshqaruv · Ctrl+Shift+Space"
        className={cn(
          "fixed bottom-5 right-5 z-50 flex size-12 items-center justify-center rounded-full shadow-xl transition-all duration-200",
          "border border-white/20",
          active
            ? "bg-[#cf4343] text-white ring-4 ring-[#cf4343]/25 hover:bg-[#b93838]"
            : "bg-gradient-to-br from-[#4d8ff0] to-[#1e63c9] text-white hover:scale-105"
        )}
      >
        <Mic size={19} />
        {active && <span className="absolute inset-0 animate-ping rounded-full bg-white/25" />}
      </button>
      {demo ? null : null}
    </>
  );
}
