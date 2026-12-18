"use client";

/**
 * Ovozli boshqaruv sozlamalari: til, avto-o'qish, uy so'zi (wake word).
 * Hammasi localStorage'da saqlanadi (foydalanuvchi qurilmasi).
 */
import { useEffect, useState } from "react";
import { Mic, Volume2 } from "lucide-react";
import {
  ASR_MODELS,
  getAsrLangGroup,
  getAutoRead,
  getWakeWordEnabled,
  setAsrLangGroup,
  setAutoRead,
  setWakeWordEnabled
} from "@/lib/asr/asr-config";
import { speak, stopSpeaking } from "@/lib/asr/speak";
import { Button } from "@/components/ui/button";

export function VoiceSettingsSection() {
  const [lang, setLang] = useState("uz");
  const [autoRead, setAutoReadState] = useState(false);
  const [wake, setWakeState] = useState(true);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    setLang(getAsrLangGroup());
    setAutoReadState(getAutoRead());
    setWakeState(getWakeWordEnabled());
  }, []);

  const changeLang = (group: string) => {
    setLang(group);
    setAsrLangGroup(group);
    // Model faylini ham almashtirish (uz ↔ en-ru-uk)
    const file = group === "en" ? ASR_MODELS[1]!.file : ASR_MODELS[0]!.file;
    try {
      localStorage.setItem("salec-asr.model", file);
    } catch {
      /* private mode */
    }
  };

  const toggleAutoRead = () => {
    const next = !autoRead;
    setAutoReadState(next);
    setAutoRead(next);
    if (!next) stopSpeaking();
  };

  const toggleWake = () => {
    const next = !wake;
    setWakeState(next);
    setWakeWordEnabled(next);
  };

  const testVoice = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    if (speak("Salom! Men SALEC AI yordamchisiman. Ovozli boshqaruv tayyor.")) setSpeaking(true);
  };

  return (
    <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
      <h2 className="flex items-center gap-1.5 text-sm font-semibold">
        <Mic className="h-4 w-4 text-[#0f9d89]" />
        Ovozli boshqaruv
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Mikrofon bilan sahifalarni boshqarish (Ctrl+Shift+Space) va AI javoblarini ovozda o‘qish.
        Audio qurilmadan chiqmaydi.
      </p>

      <div className="mt-3 space-y-3">
        {/* Til */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium">Til</span>
          <div className="flex gap-1.5">
            {[
              { id: "uz", label: "O‘zbekcha" },
              { id: "en", label: "English / Русский" }
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => changeLang(t.id)}
                className={`rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                  lang === t.id
                    ? "border-[#0f9d89] bg-[#0f9d89] text-white"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <span className="ml-auto text-[10px] text-muted-foreground">
            {lang === "en" ? "en-ru-uk modeli (~33 MB)" : "uz modeli (~34 MB, birinchi safar yuklanadi)"}
          </span>
        </div>

        {/* Avto-o'qish */}
        <label className="flex cursor-pointer items-start gap-2.5">
          <input
            type="checkbox"
            checked={autoRead}
            onChange={toggleAutoRead}
            className="mt-0.5 h-4 w-4 rounded border-border accent-[#0f9d89]"
          />
          <span className="min-w-0">
            <span className="flex items-center gap-1.5 text-xs font-medium">
              <Volume2 className="h-3.5 w-3.5" /> AI javobni avtomatik ovozda o‘qish
            </span>
            <span className="block text-[11px] text-muted-foreground">
              Har yangi javob ovozda o‘qiladi (browser ovozi, on-device).
            </span>
          </span>
        </label>

        {/* Wake word */}
        <label className="flex cursor-pointer items-start gap-2.5">
          <input
            type="checkbox"
            checked={wake}
            onChange={toggleWake}
            className="mt-0.5 h-4 w-4 rounded border-border accent-[#0f9d89]"
          />
          <span className="min-w-0">
            <span className="text-xs font-medium">Uy so‘zi: «Salec»</span>
            <span className="block text-[11px] text-muted-foreground">
              «Salec, buyurtmalar» — «Salec» qirqiladi, qolgan qismi buyruq bo‘ladi. O‘chirilsa ham
              buyruqlar ishlaydi.
            </span>
          </span>
        </label>

        {/* Sinash */}
        <Button type="button" size="sm" variant="outline" onClick={testVoice}>
          {speaking ? "O‘qishni to‘xtatish" : "Ovozni sinash"}
        </Button>
      </div>
    </section>
  );
}
