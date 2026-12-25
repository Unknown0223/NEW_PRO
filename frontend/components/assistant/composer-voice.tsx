"use client";

import { Mic, Square } from "lucide-react";
import { LISTENING_LABEL } from "@/lib/asr";
import { cn } from "@/lib/utils";

export function ComposerVoiceControls({
  supported,
  listening,
  disabled,
  onStart,
  onStop
}: {
  supported: boolean;
  listening: boolean;
  disabled: boolean;
  onStart: () => void;
  onStop: () => void;
}) {
  if (!supported) return null;

  return (
    <>
      {listening ? (
        <button
          type="button"
          onClick={onStop}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#cf6242]/40 bg-[#fff4f0] px-2.5 py-2 text-[11px] font-semibold text-[#cf6242] dark:bg-[#3a221c]"
          aria-label="Остановить прослушивание"
        >
          <Square size={12} /> Остановить
        </button>
      ) : (
        <button
          type="button"
          onClick={onStart}
          disabled={disabled}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-xl border border-[var(--ai-line)] px-2.5 py-2 text-[11px] font-semibold text-[var(--ai-muted)] transition hover:text-[var(--ai-teal)] disabled:opacity-50"
          )}
          aria-label="Голосовой вопрос"
        >
          <Mic size={13} /> Говорить
        </button>
      )}
      {listening ? (
        <span className="text-[10px] font-semibold text-[var(--ai-teal)]">{LISTENING_LABEL}</span>
      ) : null}
    </>
  );
}

export function ComposerVoiceError({ error }: { error: string }) {
  if (!error) return null;
  return <p className="mt-1.5 text-[10px] text-[#cf6242]">{error}</p>;
}
