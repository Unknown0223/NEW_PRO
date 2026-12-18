"use client";

/**
 * Ovozli kiritish (chat) va ovozli buyruq (global) uchun ASR session hook'i.
 *
 * Birinchi ishlatishda model (~34 MB) bir marta yuklanadi va IndexedDB'da
 * qoladi; keyingi safar ochiq ishlaydi. Audio qurilmadan chiqmaydi.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { asrEngine, wordsToText, type AsrWord } from "@/lib/asr/asr-engine";
import { openMic, type MicHandle } from "@/lib/asr/asr-mic";

export type AsrStatus = "idle" | "booting" | "loading-model" | "listening" | "error";

export type UseAsrSessionResult = {
  status: AsrStatus;
  /** Ochiq (interim) matn — real vaqtda. */
  interim: string;
  /** Oxirgi yakuniy matn. */
  finalText: string;
  error: string | null;
  start: (opts?: { langs?: string }) => Promise<void>;
  stop: () => void;
  /** Qo'lda to'xtatish va yakuniy matnni olish. */
  finish: () => string;
};

const DEFAULT_LANGS = "uz-Latn,uz-Cyrl,ru,en";

/**
 * Bitta ASR sessioni.
 * @param onFinal yakuniy matn tayyor bo'lganda (gap tugaganda chaqiriladi)
 */
export function useAsrSession(onFinal?: (text: string) => void): UseAsrSessionResult {
  const [status, setStatus] = useState<AsrStatus>("idle");
  const [interim, setInterim] = useState("");
  const [finalText, setFinalText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const micRef = useRef<MicHandle | null>(null);
  const committedRef = useRef<AsrWord[]>([]);
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;
  const statusRef = useRef<AsrStatus>("idle");
  statusRef.current = status;

  const stopMic = useCallback(() => {
    micRef.current?.close();
    micRef.current = null;
  }, []);

  const stop = useCallback(() => {
    if (statusRef.current !== "listening") return;
    asrEngine.stop();
    stopMic();
    setInterim("");
    setStatus("idle");
    const text = wordsToText(committedRef.current);
    if (text) setFinalText(text);
  }, [stopMic]);

  const start = useCallback(
    async (opts?: { langs?: string }) => {
      if (statusRef.current === "listening") return;
      setError(null);
      setInterim("");
      setFinalText("");
      committedRef.current = [];
      try {
        setStatus("booting");
        await asrEngine.boot();
        setStatus("loading-model");
        await asrEngine.ensureModel();
        setStatus("listening");
        await asrEngine.start(opts?.langs ?? DEFAULT_LANGS, {
          partial: (words) => setInterim(wordsToText(words)),
          commit: (words) => {
            committedRef.current.push(...words);
            setInterim("");
          },
          language: () => undefined,
          error: (m) => {
            setError(m);
            setStatus("error");
          }
        });
        const handle = await openMic(true, (chunk) => asrEngine.pushAudio(chunk));
        micRef.current = handle;
      } catch (err) {
        stopMic();
        const msg = err instanceof Error ? err.message : "Mikrofon yoki model ishlamadi";
        setError(msg);
        setStatus("error");
      }
    },
    [stopMic]
  );

  /** To'xtatish va yakuniy matnni callback'ga berish. */
  const finish = useCallback(() => {
    const text = wordsToText(committedRef.current);
    if (statusRef.current === "listening") {
      asrEngine.stop();
      stopMic();
      setStatus("idle");
      setInterim("");
    }
    if (text) onFinalRef.current?.(text);
    return text;
  }, [stopMic]);

  // Komponent o'chsa — mikrofonni yopish (xavfsizlik).
  useEffect(() => stopMic, [stopMic]);

  return { status, interim, finalText, error, start, stop, finish };
}
