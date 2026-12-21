"use client";

/**
 * AI Assistant — ovozli rejim hook’i.
 *
 * Imkoniyatlar:
 *  - doimiy tinglash va uyg‘otish so‘zi («Salec») bilan aktivlashish;
 *  - buyruqni matnga aylantirib yuborish (`onCommand`);
 *  - javobni ovoz bilan o‘qish (TTS), «to‘xta»/«takrorla» buyruqlari;
 *  - til tanlash (o‘zbek / rus / ingliz) va sozlamalarni eslab qolish.
 *
 * Brauzer API’lariga bog‘liq bo‘lgani uchun barcha chaqiruvlar faqat klient
 * tomonida, effekt yoki foydalanuvchi harakati ichida bajariladi.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { VOICE_LANGS, VOICE_WAKE_WORDS, type MinimalVoice, type VoiceLang } from "./voice-utils";
import {
  createVoiceCommandPipeline,
  type VoiceCommandPipeline,
  type VoiceMode
} from "./voice-command-pipeline";
import {
  createRecognition,
  DEFAULT_SETTINGS,
  getRecognitionCtor,
  isSpeechSupported,
  listVoices,
  loadSettings,
  saveSettings,
  type Recognition,
  type StoredSettings
} from "./voice-runtime";
import { cancelSpeech, speakText } from "./voice-speech";

export type UseVoiceAssistantOptions = {
  /** Aniqlangan buyruq matni (uyg‘otish so‘zi olib tashlanmaydi — backend ham tekshiradi). */
  onCommand: (text: string) => void;
  onNewChat?: () => void;
  /** Oxirgi javobning ovozli matni (takrorlash uchun). */
  getLastAnswer?: () => string | null;
  /** Yordamchi band — yangi buyruq qabul qilinmaydi. */
  busy?: boolean;
  /** Ochiq tasdiqlash kartasi bormi («tasdiqlayman» ishlashi uchun). */
  hasPendingConfirm?: boolean;
  /** Ovozli «tasdiqlayman». */
  onConfirmVoice?: () => void;
  /** Ovozli «bekor qil» (ochiq kartani yopadi). */
  onCancelVoice?: () => void;
  /** Ruxsat bo‘lmasa ovozli rejim ishlamaydi. */
  enabled?: boolean;
};

export type VoiceAssistantApi = {
  supported: boolean;
  ttsSupported: boolean;
  listening: boolean;
  mode: VoiceMode;
  interim: string;
  heard: string;
  error: string;
  speaking: boolean;
  wakeEnabled: boolean;
  autoSpeak: boolean;
  lang: VoiceLang;
  wakeWord: string;
  voices: MinimalVoice[];
  wakeWords: readonly string[];
  startListening: () => void;
  stopListening: () => void;
  toggleListening: () => void;
  speak: (text: string, lang?: VoiceLang) => void;
  speakLast: () => void;
  stopSpeaking: () => void;
  setWakeEnabled: (value: boolean) => void;
  setAutoSpeak: (value: boolean) => void;
  setLang: (value: VoiceLang) => void;
  setWakeWord: (value: string) => void;
};

/** Ovozli rejim hook’i. */
export function useVoiceAssistant(options: UseVoiceAssistantOptions): VoiceAssistantApi {
  const {
    onCommand,
    onNewChat,
    getLastAnswer,
    busy = false,
    enabled = true,
    hasPendingConfirm = false,
    onConfirmVoice,
    onCancelVoice
  } = options;

  const [supported, setSupported] = useState(false);
  const [ttsSupported, setTtsSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [mode, setMode] = useState<VoiceMode>("idle");
  const [interim, setInterim] = useState("");
  const [heard, setHeard] = useState("");
  const [error, setError] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [voices, setVoices] = useState<MinimalVoice[]>([]);
  const [settings, setSettings] = useState<StoredSettings>(DEFAULT_SETTINGS);

  const recognitionRef = useRef<Recognition | null>(null);
  const listeningRef = useRef(false);
  const modeRef = useRef<VoiceMode>("idle");
  const wakeEnabledRef = useRef(settings.wakeEnabled);
  const langRef = useRef<VoiceLang>(settings.lang);
  const busyRef = useRef(busy);
  const speakingRef = useRef(false);
  const enabledRef = useRef(enabled);
  const pendingRef = useRef<number | null>(null);
  const onCommandRef = useRef(onCommand);
  const onNewChatRef = useRef(onNewChat);
  const getLastAnswerRef = useRef(getLastAnswer);
  const pendingActionRef = useRef(hasPendingConfirm);
  const confirmVoiceRef = useRef(onConfirmVoice);
  const cancelVoiceRef = useRef(onCancelVoice);

  const wakeWords = useMemo(() => {
    const custom = settings.wakeWord.trim().toLowerCase();
    const list = new Set<string>();
    if (custom) list.add(custom);
    for (const word of VOICE_WAKE_WORDS) list.add(word);
    return Array.from(list);
  }, [settings.wakeWord]);
  const wakeWordsRef = useRef(wakeWords);

  useEffect(() => {
    wakeWordsRef.current = wakeWords;
  }, [wakeWords]);
  useEffect(() => {
    onCommandRef.current = onCommand;
  }, [onCommand]);
  useEffect(() => {
    onNewChatRef.current = onNewChat;
  }, [onNewChat]);
  useEffect(() => {
    getLastAnswerRef.current = getLastAnswer;
  }, [getLastAnswer]);
  useEffect(() => {
    pendingActionRef.current = hasPendingConfirm;
  }, [hasPendingConfirm]);
  useEffect(() => {
    confirmVoiceRef.current = onConfirmVoice;
  }, [onConfirmVoice]);
  useEffect(() => {
    cancelVoiceRef.current = onCancelVoice;
  }, [onCancelVoice]);
  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);
  useEffect(() => {
    speakingRef.current = speaking;
  }, [speaking]);
  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  useEffect(() => {
    wakeEnabledRef.current = settings.wakeEnabled;
    langRef.current = settings.lang;
    if (recognitionRef.current) recognitionRef.current.lang = settings.lang;
    setMode((prev) => {
      if (!listeningRef.current) return prev;
      return settings.wakeEnabled ? "wake" : "command";
    });
  }, [settings.wakeEnabled, settings.lang]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  /* Sozlamalarni yuklash + brauzer imkoniyatlarini aniqlash. */
  useEffect(() => {
    setSupported(Boolean(getRecognitionCtor()));
    setTtsSupported(isSpeechSupported());
    const stored = loadSettings();
    setSettings(stored);
    wakeEnabledRef.current = stored.wakeEnabled;
    langRef.current = stored.lang;
    if (!isSpeechSupported()) return;
    const syncVoices = () => setVoices(listVoices());
    syncVoices();
    window.speechSynthesis.addEventListener("voiceschanged", syncVoices);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", syncVoices);
  }, []);

  /* Sozlamalarni saqlash. */
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const stopSpeaking = useCallback(() => {
    cancelSpeech();
    setSpeaking(false);
  }, []);

  const speak = useCallback((text: string, lang?: VoiceLang) => {
    const started = speakText({
      text: text ?? "",
      /* Javob tili berilgan bo‘lsa — o‘sha tilda o‘qiladi (ru/en javoblar). */
      lang: lang ?? langRef.current,
      onEnd: () => setSpeaking(false)
    });
    setSpeaking(started);
  }, []);

  const speakLast = useCallback(() => {
    const last = getLastAnswerRef.current?.() ?? "";
    if (last) speak(last);
  }, [speak]);

  /* Buyruq mantiqi alohida modulda — bu yerda faqat holat. */
  const pipeline = useMemo<VoiceCommandPipeline>(
    () =>
      createVoiceCommandPipeline({
        onCommand: (text) => onCommandRef.current(text),
        onNewChat: () => onNewChatRef.current?.(),
        getLastAnswer: () => getLastAnswerRef.current?.() ?? "",
        speak,
        stopSpeaking,
        isBusy: () => busyRef.current,
        isSpeaking: () => speakingRef.current,
        isEnabled: () => enabledRef.current,
        isWakeEnabled: () => wakeEnabledRef.current,
        getMode: () => modeRef.current,
        getWakeWords: () => wakeWordsRef.current,
        hasPendingAction: () => pendingActionRef.current,
        onConfirm: () => confirmVoiceRef.current?.(),
        onCancelAction: () => cancelVoiceRef.current?.(),
        setMode,
        setHeard,
        setError
      }),
    [speak, stopSpeaking]
  );

  const stopListening = useCallback(() => {
    listeningRef.current = false;
    setListening(false);
    setMode("idle");
    setInterim("");
    pipeline.clearPending();
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    try {
      recognition?.abort();
      recognition?.stop();
    } catch {
      /* allaqachon to‘xtagan */
    }
  }, [pipeline]);

  const startListening = useCallback(() => {
    if (!enabledRef.current) {
      setError("Ovozli rejim uchun yordamchi ruxsati kerak.");
      return;
    }
    if (recognitionRef.current) return;
    if (!getRecognitionCtor()) {
      setError("Brauzer ovozni aniqlashni qo‘llamaydi. Chrome yoki Edge’dan foydalaning.");
      return;
    }
    setError("");
    let active: Recognition | null = null;
    active = createRecognition({
      lang: langRef.current,
      onStart: () => {
        setListening(true);
        setMode(wakeEnabledRef.current ? "wake" : "command");
      },
      onInterim: (text) => setInterim(text),
      onFinal: (text) => {
        setInterim("");
        pipeline.handleTranscript(text);
      },
      onError: (code) => {
        if (code === "aborted" || code === "no-speech") return;
        if (code === "not-allowed" || code === "service-not-allowed") {
          setError("Mikrofon ruxsati berilmadi. Brauzer sozlamalarida ruxsat bering.");
          listeningRef.current = false;
          setListening(false);
          setMode("idle");
          return;
        }
        if (code === "audio-capture") {
          setError("Mikrofon topilmadi. Qurilmani tekshiring.");
          return;
        }
        setError(`Ovoz xatosi: ${code}`);
      },
      onEnd: () => {
        if (!listeningRef.current) {
          setListening(false);
          return;
        }
        /* Brauzer tinglashni o‘zi to‘xtatadi — qayta ishga tushiramiz. */
        window.setTimeout(() => {
          if (!listeningRef.current) return;
          try {
            active?.start();
          } catch {
            /* allaqachon ishlayapti */
          }
        }, 400);
      }
    });
    if (!active) {
      setError("Mikrofonni ishga tushirib bo‘lmadi.");
      return;
    }
    listeningRef.current = true;
    try {
      active.start();
      recognitionRef.current = active;
    } catch {
      listeningRef.current = false;
      setError("Mikrofonni ishga tushirib bo‘lmadi.");
    }
  }, [pipeline]);

  const toggleListening = useCallback(() => {
    if (listeningRef.current) stopListening();
    else startListening();
  }, [startListening, stopListening]);

  /* Komponent yopilganda mikrofon va ovozni to‘xtatamiz. */
  useEffect(() => {
    return () => {
      listeningRef.current = false;
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      try {
        recognition?.abort();
      } catch {
        /* e’tiborsiz */
      }
      pipeline.dispose();
      cancelSpeech();
    };
  }, [pipeline]);

  const setWakeEnabled = useCallback((value: boolean) => {
    setSettings((prev) => ({ ...prev, wakeEnabled: value }));
  }, []);
  const setAutoSpeak = useCallback((value: boolean) => {
    setSettings((prev) => ({ ...prev, autoSpeak: value }));
  }, []);
  const setLang = useCallback((value: VoiceLang) => {
    setSettings((prev) => ({ ...prev, lang: value }));
  }, []);
  const setWakeWord = useCallback((value: string) => {
    setSettings((prev) => ({ ...prev, wakeWord: value.slice(0, 24) }));
  }, []);

  return {
    supported,
    ttsSupported,
    listening,
    mode,
    interim,
    heard,
    error,
    speaking,
    wakeEnabled: settings.wakeEnabled,
    autoSpeak: settings.autoSpeak,
    lang: settings.lang,
    wakeWord: settings.wakeWord,
    voices,
    wakeWords,
    startListening,
    stopListening,
    toggleListening,
    speak,
    speakLast,
    stopSpeaking,
    setWakeEnabled,
    setAutoSpeak,
    setLang,
    setWakeWord
  };
}
