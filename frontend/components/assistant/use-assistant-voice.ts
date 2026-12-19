"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  applyRecognizedText,
  getSpeechRecognitionCtor,
  initialRecognitionLang,
  nextRecognitionLang,
  pickTtsVoice,
  speechRecognitionErrorUz,
  speechRecognitionSupported,
  speechSynthesisSupported,
  speechUnsupportedUz,
  type SpeechRecognitionLike,
  type SpeechWindowLike
} from "@/lib/asr";

function speechWindow(): SpeechWindowLike | null {
  if (typeof window === "undefined") return null;
  return window as unknown as SpeechWindowLike;
}

function subscribeNoop() {
  return () => undefined;
}

function asrSnapshot() {
  return speechRecognitionSupported(speechWindow());
}

function ttsSnapshot() {
  return speechSynthesisSupported(speechWindow());
}

function serverFalse() {
  return false;
}

function collectFinalTranscript(ev: SpeechRecognitionEvent): string {
  let finals = "";
  for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
    const piece = ev.results[i]?.[0]?.transcript ?? "";
    if (piece && ev.results[i].isFinal) finals += piece;
  }
  return finals;
}

export function useAssistantVoice(input: string, setInput: (v: string) => void) {
  const asrSupported = useSyncExternalStore(subscribeNoop, asrSnapshot, serverFalse);
  const ttsSupported = useSyncExternalStore(subscribeNoop, ttsSnapshot, serverFalse);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState("");

  const inputRef = useRef(input);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const langRef = useRef(initialRecognitionLang());
  const retryLangRef = useRef<string | null>(null);
  const stopRequestedRef = useRef(false);

  inputRef.current = input;

  const stopSpeaking = useCallback(() => {
    if (typeof window === "undefined") return;
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }, []);

  const stopListening = useCallback(() => {
    stopRequestedRef.current = true;
    retryLangRef.current = null;
    recRef.current?.stop();
    setListening(false);
  }, []);

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor(speechWindow());
    if (!Ctor) {
      setVoiceError(speechUnsupportedUz());
      return;
    }
    stopSpeaking();
    stopRequestedRef.current = false;
    retryLangRef.current = null;
    setVoiceError("");

    const launch = (lang: string) => {
      const rec = new Ctor();
      rec.lang = lang;
      rec.continuous = false;
      rec.interimResults = true;
      rec.onresult = (ev) => {
        const finals = collectFinalTranscript(ev);
        if (finals.trim()) {
          const next = applyRecognizedText(inputRef.current, finals);
          inputRef.current = next;
          setInput(next);
        }
      };
      rec.onerror = (ev) => {
        if (ev.error === "language-not-supported") {
          const next = nextRecognitionLang(lang);
          retryLangRef.current = next;
          if (next === null) setVoiceError(speechRecognitionErrorUz(ev.error));
          return;
        }
        const text = speechRecognitionErrorUz(ev.error);
        if (text) setVoiceError(text);
      };
      rec.onend = () => {
        recRef.current = null;
        const retry = retryLangRef.current;
        retryLangRef.current = null;
        if (!stopRequestedRef.current && retry !== null) {
          langRef.current = retry;
          launch(retry);
          return;
        }
        setListening(false);
      };
      recRef.current = rec;
      try {
        rec.start();
        langRef.current = lang;
        setListening(true);
      } catch {
        const next = nextRecognitionLang(lang);
        if (next !== null) {
          launch(next);
          return;
        }
        setListening(false);
        setVoiceError(speechRecognitionErrorUz("language-not-supported"));
      }
    };

    launch(langRef.current);
  }, [setInput, stopSpeaking]);

  const speakText = useCallback(
    (text: string) => {
      const clean = text.replace(/\s+/g, " ").trim();
      if (!clean || typeof window === "undefined" || !window.speechSynthesis) return;
      stopListening();
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      const voices = window.speechSynthesis.getVoices();
      const picked = pickTtsVoice(voices);
      if (picked) {
        const match =
          voices.find((v) => v.lang === picked.lang && v.name === picked.name) ??
          voices.find((v) => v.lang === picked.lang);
        if (match) utter.voice = match;
        utter.lang = picked.lang;
      } else {
        utter.lang = "uz-UZ";
      }
      utter.onend = () => setSpeaking(false);
      utter.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(utter);
    },
    [stopListening]
  );

  useEffect(() => {
    return () => {
      recRef.current?.abort();
      window.speechSynthesis?.cancel();
    };
  }, []);

  return {
    asrSupported,
    ttsSupported,
    listening,
    speaking,
    voiceError,
    startListening,
    stopListening,
    speakText,
    stopSpeaking
  };
}
