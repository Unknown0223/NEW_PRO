"use client";

/**
 * Ovozli kiritish (chat) va ovozli buyruq (global) uchun ASR session hook'i.
 *
 * 1) Asosiy yo'l — on-device tinyasr (wasm): birinchi ishlatishda model
 *    (~34 MB) yuklanadi → IndexedDB kesh;
 * 2) Fallback — Web Speech API (wasm ishlamasa);
 * 3) Til/model tanlanishi (uz ↔ en/ru) localStorage'da saqlanadi.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { asrEngine, wordsToText, type AsrWord } from "@/lib/asr/asr-engine";
import { openMic, type MicHandle } from "@/lib/asr/asr-mic";
import { startWebSpeech, type WebSpeechHandle } from "@/lib/asr/web-speech";
import { getAsrLangGroup, getAsrModelFile, langsForGroup } from "@/lib/asr/asr-config";

export type AsrStatus = "idle" | "booting" | "loading-model" | "listening" | "error";

export type UseAsrSessionResult = {
  status: AsrStatus;
  /** Ochiq (interim) matn — real vaqtda. */
  interim: string;
  /** Oxirgi yakuniy matn. */
  finalText: string;
  error: string | null;
  /** Model yuklanish foizi 0..1 (faqat yuklanishda). */
  progress: number;
  /** Web Speech API fallback rejimi ishlatilayotgani. */
  fallback: boolean;
  /** Til guruhi (uz | en) — almashtirish uchun. */
  langGroup: string;
  /** Til guruhini o'zgartirish (keyingi session qo'llaydi). */
  changeLangGroup: (group: string) => void;
  start: (opts?: { langs?: string }) => Promise<void>;
  stop: () => void;
  /** Qo'lda to'xtatish va yakuniy matnni olish. */
  finish: () => string;
};

/**
 * Bitta ASR sessioni.
 * @param onFinal yakuniy matn tayyor bo'lganda (gap tugaganda chaqiriladi)
 */
export function useAsrSession(onFinal?: (text: string) => void): UseAsrSessionResult {
  const [status, setStatus] = useState<AsrStatus>("idle");
  const [interim, setInterim] = useState("");
  const [finalText, setFinalText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [fallback, setFallback] = useState(false);
  const [langGroup, setLangGroupState] = useState<string>("uz");

  const micRef = useRef<MicHandle | null>(null);
  const speechRef = useRef<WebSpeechHandle | null>(null);
  const committedRef = useRef<AsrWord[]>([]);
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;
  const statusRef = useRef<AsrStatus>("idle");
  statusRef.current = status;

  const stopMic = useCallback(() => {
    micRef.current?.close();
    micRef.current = null;
    speechRef.current?.stop();
    speechRef.current = null;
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

  /** Web Speech API bilan session (fallback). */
  const startFallback = useCallback(
    (langs: string) => {
      const lang = langs.split(",")[0] ?? "uz-UZ";
      const handle = startWebSpeech({
        lang: lang.replace("-Latn", "").replace("-Cyrl", "-UZ"),
        onPartial: (t) => setInterim(t),
        onCommit: (t) => {
          committedRef.current.push({ text: t, start: 0 });
          setInterim("");
        },
        onError: (m) => {
          setError(m);
          setStatus("error");
        }
      });
      if (!handle) {
        setError("Ovozli kiritish mavjud emas (tinyasr ham, Web Speech ham)");
        setStatus("error");
        return false;
      }
      speechRef.current = handle;
      setFallback(true);
      setStatus("listening");
      return true;
    },
    []
  );

  const start = useCallback(
    async (opts?: { langs?: string }) => {
      if (statusRef.current === "listening") return;
      setError(null);
      setInterim("");
      setFinalText("");
      setProgress(0);
      committedRef.current = [];
      const group = getAsrLangGroup();
      const modelFile = getAsrModelFile();
      const langs = opts?.langs ?? langsForGroup(group);
      try {
        setStatus("booting");
        await asrEngine.boot();
        setStatus("loading-model");
        await asrEngine.ensureModel(modelFile, setProgress);
        setStatus("listening");
        await asrEngine.start(langs, {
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
        }, modelFile);
        const handle = await openMic(true, (chunk) => asrEngine.pushAudio(chunk));
        micRef.current = handle;
        setFallback(false);
      } catch (err) {
        stopMic();
        // Fallback: Web Speech API (wasm yuklanmasa)
        const ok = startFallback(langs);
        if (!ok) {
          const msg = err instanceof Error ? err.message : "Mikrofon yoki model ishlamadi";
          setError(msg);
          setStatus("error");
        }
      }
    },
    [stopMic, startFallback]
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

  /** Til guruhini o'zgartirish (keyingi session qo'llaydi). */
  const changeLangGroup = useCallback((group: string) => {
    setLangGroupState(group);
    try {
      localStorage.setItem("salec-asr.lang", group);
      localStorage.setItem("salec-asr.model", group === "en" ? "en-ru-uk.tzf.gz" : "uz.tzf.gz");
    } catch {
      /* private mode */
    }
  }, []);

  // Komponent o'chsa — mikrofonni yopish (xavfsizlik).
  useEffect(() => stopMic, [stopMic]);

  // Boshlang'ich til guruhini o'qish.
  useEffect(() => {
    setLangGroupState(getAsrLangGroup());
  }, []);

  return {
    status,
    interim,
    finalText,
    error,
    progress,
    fallback,
    langGroup,
    changeLangGroup,
    start,
    stop,
    finish
  };
}
