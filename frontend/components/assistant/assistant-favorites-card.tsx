"use client";

import { Loader2, Play, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { useAssistantFavorites } from "@/components/assistant/use-assistant-favorites";

/**
 * «Sevimli so‘rovlar» kartasi (Faza 3.2).
 *
 * Oxirgi savolni yulduzcha bilan saqlash yoki saqlanganini bir bosishda
 * qayta yuborish. Ro‘yxat shaxsiy — boshqa xodim ko‘rmaydi.
 */
export function AssistantFavoritesCard({
  slug,
  lastQuestion,
  onAsk
}: {
  slug: string | null;
  lastQuestion: string;
  onAsk: (text: string) => void;
}) {
  const favorites = useAssistantFavorites(slug);
  const [message, setMessage] = useState("");

  async function saveLast() {
    if (!lastQuestion.trim()) {
      setMessage("Avval savol bering");
      return;
    }
    const result = await favorites.save(lastQuestion);
    setMessage(result);
    window.setTimeout(() => setMessage(""), 2600);
  }

  return (
    <div className="ai-panel p-4">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Star size={14} className="text-[var(--ai-teal)]" />
          <h3 className="text-[12px] font-bold text-[var(--ai-text)]">Sevimli so‘rovlar</h3>
        </div>
        <span className="rounded-full bg-[var(--ai-teal-soft)] px-2 py-0.5 text-[9px] font-bold text-[var(--ai-teal)]">
          {favorites.items.length} ta
        </span>
      </div>

      <button
        type="button"
        disabled={favorites.busy || !lastQuestion.trim()}
        onClick={() => void saveLast()}
        className="mb-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[var(--ai-line)] px-2 py-1.5 text-[10px] font-semibold text-[var(--ai-muted)] transition hover:border-[#8fd6c9] hover:text-[var(--ai-teal)] disabled:opacity-60"
      >
        {favorites.busy ? <Loader2 size={11} className="animate-spin" /> : <Star size={11} />}
        Oxirgi savolni saqlash
      </button>

      {message ? <p className="mb-1.5 text-[9.5px] text-[var(--ai-teal)]">{message}</p> : null}

      {favorites.items.length === 0 ? (
        <p className="text-[9.5px] leading-relaxed text-[var(--ai-faint)]">
          Tez-tez beradigan savolingizni saqlang — keyingi safar bir bosishda yuboriladi.
        </p>
      ) : (
        <ul className="flex flex-col gap-1">
          {favorites.items.slice(0, 6).map((item) => (
            <li key={item.id} className="group flex items-center gap-1">
              <button
                type="button"
                onClick={() => onAsk(item.question)}
                title={item.question}
                className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg px-1.5 py-1 text-left text-[10px] font-semibold text-[var(--ai-muted)] transition hover:bg-[var(--ai-surface-2)] hover:text-[var(--ai-teal)]"
              >
                <Play size={9} className="shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
              <button
                type="button"
                aria-label="O‘chirish"
                onClick={() => void favorites.remove(item.id)}
                className="shrink-0 rounded p-1 text-[var(--ai-faint)] transition hover:text-red-500"
              >
                <Trash2 size={10} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
