"use client";

/**
 * Global ovozli boshqaruv: butun ilovada (sahifalar ustida) ovozli buyruq.
 *
 * - `Ctrl+Shift+Space` yoki FAB tugmasi → tinglash boshlanadi;
 * - Gap tugaganda (2.5 s jimlik) avtomatik yakuniy matn olinsin;
 * - `parseVoiceCommand` → navigatsiya / amal / AI savoli.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { parseVoiceCommand, commandHint, stripWakeWord, type VoiceCommand } from "@/lib/asr/voice-commands";
import { getWakeWordEnabled } from "@/lib/asr/asr-config";
import { useAsrSession } from "@/hooks/use-asr-session";

/** FAB bosilganda / hotkey'da AI chatga yuborish uchun global event. */
export const VOICE_AI_EVENT = "salec:voice-ai";

export type UseVoiceCommandResult = {
  listening: boolean;
  interim: string;
  hint: string;
  error: string | null;
  busy: boolean;
  /** Model yuklanish foizi 0..1. */
  progress: number;
  /** Web Speech fallback rejimi. */
  fallback: boolean;
  /** Til guruhi (uz | en). */
  langGroup: string;
  changeLangGroup: (group: string) => void;
  toggle: () => void;
  start: () => void;
  stop: () => void;
};

const SILENCE_MS = 2500; // jimlik → gap tugadi deb hisoblash

export function useVoiceCommand(): UseVoiceCommandResult {
  const router = useRouter();
  const [hint, setHint] = useState("");
  const silenceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishedRef = useRef(false);

  const runCommand = useCallback(
    (raw: string) => {
      // Uy so'zi («Salec»): «Salec, buyurtmalar» → «buyurtmalar». So'zsiz ham ishlaydi.
      const wake = getWakeWordEnabled();
      const stripped = wake ? stripWakeWord(raw) : { command: raw, woke: false };
      const effective = stripped.command.trim() || raw;
      const cmd: VoiceCommand = parseVoiceCommand(effective);
      setHint(commandHint(cmd));
      if (!cmd) return;
      if (cmd.kind === "navigate") {
        router.push(cmd.path);
        setHint(`✓ ${cmd.label}`);
      } else if (cmd.kind === "action") {
        if (cmd.action === "back") router.back();
        else if (cmd.action === "help") router.push("/assistant?voice=help");
        else if (cmd.action === "new-chat") router.push("/assistant?voice=new");
        else if (cmd.action === "export") window.dispatchEvent(new CustomEvent("salec:voice-export"));
        // stop — session o'zi tugadi
        setHint(`✓ ${cmd.label}`);
      } else {
        // AI savoli → assistant sahifasiga uzatish (u ochiq bo'lsa inputga tushadi)
        router.push(`/assistant?voice=${encodeURIComponent(cmd.text)}`);
        setHint(`✓ AI yordamchiga yuborildi`);
      }
    },
    [router]
  );

  const onFinal = useCallback(
    (text: string) => {
      finishedRef.current = true;
      runCommand(text);
      setTimeout(() => setHint(""), 3500);
    },
    [runCommand]
  );

  const asr = useAsrSession(onFinal);
  const listening = asr.status === "listening" || asr.status === "booting" || asr.status === "loading-model";

  const resetSilence = useCallback(() => {
    if (silenceTimer.current) clearTimeout(silenceTimer.current);
    silenceTimer.current = setTimeout(() => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      const text = asr.finish();
      if (!text) setHint("");
    }, SILENCE_MS);
  }, [asr]);

  const start = useCallback(() => {
    if (listening) return;
    finishedRef.current = false;
    setHint("Eshitmoqda…");
    void asr.start().then(() => resetSilence());
  }, [listening, asr, resetSilence]);

  const stop = useCallback(() => {
    if (silenceTimer.current) clearTimeout(silenceTimer.current);
    finishedRef.current = true;
    asr.finish();
    setHint("");
  }, [asr]);

  const toggle = useCallback(() => {
    if (listening) stop();
    else start();
  }, [listening, start, stop]);

  // Jimlik taymeri: interim yangilanganda qayta boshlanadi (callback tashqarida).
  useEffect(() => {
    if (listening) resetSilence();
  }, [asr.interim, listening, resetSilence]);

  // Global hotkey: Ctrl+Shift+Space (yoki Alt+V).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inField = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((e.ctrlKey && e.shiftKey && e.code === "Space") || (e.altKey && e.key.toLowerCase() === "v")) {
        e.preventDefault();
        toggle();
      } else if (e.key === "Escape" && listening) {
        stop();
      } else if (inField && listening && e.key === "Enter" && !e.shiftKey) {
        // Matn maydonida Enter → hozirgi interimni yakunlash
        e.preventDefault();
        finishedRef.current = true;
        const t = asr.finish();
        if (t) onFinal(t);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggle, stop, listening, asr, onFinal]);

  // Interim matn real vaqtda ko'rsatiladi (hint'dan ustun).
  const shown = listening && asr.interim ? asr.interim : hint;

  return {
    listening,
    interim: asr.interim,
    hint: shown,
    error: asr.error,
    busy: asr.status === "booting" || asr.status === "loading-model",
    progress: asr.progress,
    fallback: asr.fallback,
    langGroup: asr.langGroup,
    changeLangGroup: asr.changeLangGroup,
    toggle,
    start,
    stop
  };
}
