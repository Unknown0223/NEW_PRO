"use client";

/**
 * AI Assistant — ovozli boshqaruv paneli.
 *
 * Mikrofon, uyg‘otish so‘zi («Salec»), til, javobni ovoz bilan o‘qish va
 * joriy holat (tinglayapman / buyruq kutilmoqda / gapiryapman).
 */
import { AudioLines, Mic, MicOff, Square, Volume2, VolumeX, Waves } from "lucide-react";
import { VOICE_LANGS, type VoiceLang } from "@/components/assistant/voice/voice-utils";
import type { VoiceAssistantApi } from "@/components/assistant/voice/use-voice-assistant";
import { cn } from "@/lib/utils";

function Toggle({
  checked,
  onChange,
  label
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition",
        checked
          ? "border-[#0f9d89] bg-[#0f9d89]"
          : "border-[var(--ai-line-strong)] bg-[var(--ai-surface-2)]"
      )}
    >
      <span
        className={cn(
          "size-3.5 rounded-full bg-white shadow transition",
          checked ? "translate-x-[18px]" : "translate-x-[3px]"
        )}
      />
    </button>
  );
}

export function VoiceBar({
  voice,
  disabled,
  confirmPending
}: {
  voice: VoiceAssistantApi;
  disabled?: boolean;
  /** Ochiq tasdiqlash kartasi — «tasdiqlayman» ishlaydi. */
  confirmPending?: boolean;
}) {
  const statusText = voice.listening
    ? voice.mode === "command"
      ? confirmPending
        ? "Tasdiqlash kutilmoqda — «tasdiqlayman» yoki «bekor qil» deng"
        : "Buyruq kutilmoqda…"
      : `Tinglayapman — «${voice.wakeWord}» deb chaqiring`
    : voice.speaking
      ? "Javob o‘qilmoqda…"
      : confirmPending
        ? "Amal tasdiqlanmagan — mikrofonni yoqing va «tasdiqlayman» deng"
        : "Ovozli rejim o‘chirilgan";

  const canListen = voice.supported && !disabled;

  return (
    <div className="border-t border-[var(--ai-line)] bg-[var(--ai-surface-2)]/40 px-4 pb-1 pt-2.5 sm:px-5">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={voice.toggleListening}
          disabled={!canListen}
          aria-pressed={voice.listening}
          className={cn(
            "relative flex size-10 shrink-0 items-center justify-center rounded-full border transition disabled:opacity-50",
            voice.listening
              ? "border-transparent bg-[#0f9d89] text-white shadow-[0_8px_20px_-10px_rgba(15,157,137,0.9)]"
              : "border-[var(--ai-line-strong)] bg-[var(--ai-surface)] text-[var(--ai-muted)] hover:border-[#8fd6c9] hover:text-[var(--ai-teal)]"
          )}
          title={voice.listening ? "Mikrofonni o‘chirish" : "Mikrofonni yoqish"}
        >
          {voice.listening ? (
            <>
              <span className="ai-pulse-ring absolute inset-0 rounded-full bg-[#35c8ae]/40" />
              <Mic size={17} className="relative" />
            </>
          ) : (
            <MicOff size={17} />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate text-[10.5px] font-semibold text-[var(--ai-text)]">
            {voice.listening ? (
              <AudioLines size={12} className="text-[var(--ai-teal)]" />
            ) : (
              <Waves size={12} className="text-[var(--ai-faint)]" />
            )}
            {statusText}
          </p>
          <p className="truncate text-[9.5px] text-[var(--ai-faint)]">
            {voice.interim
              ? `«${voice.interim}»`
              : voice.heard
                ? `Eshitildi: «${voice.heard}»`
                : "Misol: «Salec, bugun savdo qancha?» yoki «Salec, qarzdorlar Excelda»"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {voice.speaking ? (
            <button
              type="button"
              onClick={voice.stopSpeaking}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--ai-line-strong)] bg-[var(--ai-surface)] px-2.5 py-1.5 text-[10px] font-semibold text-[var(--ai-muted)] transition hover:text-[#cf6242]"
            >
              <Square size={10} /> To‘xtatish
            </button>
          ) : null}

          <label className="inline-flex items-center gap-1.5 text-[10px] font-medium text-[var(--ai-muted)]">
            <Toggle
              checked={voice.wakeEnabled}
              onChange={voice.setWakeEnabled}
              label="Uyg‘otish so‘zi bilan ishlash"
            />
            <span className="hidden sm:inline">Nom bilan</span>
          </label>

          <label className="inline-flex items-center gap-1.5 text-[10px] font-medium text-[var(--ai-muted)]">
            <Toggle
              checked={voice.autoSpeak}
              onChange={voice.setAutoSpeak}
              label="Javobni ovoz bilan o‘qish"
            />
            {voice.autoSpeak ? (
              <Volume2 size={12} className="text-[var(--ai-teal)]" />
            ) : (
              <VolumeX size={12} className="text-[var(--ai-faint)]" />
            )}
            <span className="hidden sm:inline">O‘qish</span>
          </label>

          <select
            value={voice.lang}
            onChange={(event) => voice.setLang(event.target.value as VoiceLang)}
            aria-label="Ovoz tili"
            className="rounded-lg border border-[var(--ai-line-strong)] bg-[var(--ai-surface)] px-1.5 py-1 text-[10px] font-medium text-[var(--ai-muted)] outline-none focus:border-[#8fd6c9]"
          >
            {VOICE_LANGS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>

          {voice.wakeEnabled ? (
            <label className="inline-flex items-center gap-1 rounded-lg border border-[var(--ai-line)] bg-[var(--ai-surface)] px-1.5 py-1 text-[10px] text-[var(--ai-faint)]">
              <span className="hidden md:inline">Nom:</span>
              <input
                value={voice.wakeWord}
                onChange={(event) => voice.setWakeWord(event.target.value)}
                maxLength={24}
                aria-label="Uyg‘otish so‘zi"
                className="w-[70px] bg-transparent text-[10px] font-semibold text-[var(--ai-text)] outline-none"
              />
            </label>
          ) : null}
        </div>
      </div>

      {voice.error ? (
        <p className="mt-1.5 rounded-lg bg-amber-50 px-2 py-1 text-[9.5px] text-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
          {voice.error}
        </p>
      ) : null}
      {!voice.supported ? (
        <p className="mt-1.5 text-[9.5px] text-[var(--ai-faint)]">
          Ovozni aniqlash brauzerda mavjud emas — Chrome yoki Edge tavsiya etiladi. Yozma rejim
          to‘liq ishlaydi.
        </p>
      ) : null}
      {voice.supported && !voice.ttsSupported ? (
        <p className="mt-1.5 text-[9.5px] text-[var(--ai-faint)]">
          Bu brauzerda ovozli o‘qish (TTS) mavjud emas.
        </p>
      ) : null}
    </div>
  );
}
