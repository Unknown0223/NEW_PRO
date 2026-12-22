"use client";

import { useState } from "react";
import { ArrowUpCircle, Loader2, Send } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  quotaKindLabel,
  type QuotaKind,
  type QuotaLang
} from "@/components/assistant/quota-format.pure";

/**
 * «Chegara ko‘tarish» so‘rovi (Faza 2.2).
 *
 * Xodim yangi kunlik chegara so‘raydi; admin «AI jurnali → So‘rovlar»
 * bo‘limida tasdiqlaydi. Bir vaqtda bitta kutilayotgan so‘rov bo‘ladi.
 */
export function QuotaRequestButton({
  slug,
  kind,
  currentLimit,
  lang = "uz"
}: {
  slug: string | null;
  kind: QuotaKind;
  currentLimit: number;
  lang?: QuotaLang;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(String(Math.min(100000, Math.max(currentLimit * 2, 10))));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit() {
    if (!slug || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api.post(`/api/${slug}/ai/quota-requests`, {
        kind,
        requestedLimit: Number(value)
      });
      setMessage(lang === "ru" ? "Запрос отправлен администратору" : "So‘rov administratorga yuborildi");
      setOpen(false);
    } catch (err) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 409) {
        setError(lang === "ru" ? "У вас уже есть ожидающий запрос" : "Sizda allaqachon kutilayotgan so‘rov bor");
      } else {
        setError(lang === "ru" ? "Не удалось отправить запрос" : "So‘rovni yuborib bo‘lmadi");
      }
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <div className="mt-1">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1 rounded-full border border-[var(--ai-line)] px-2 py-1 text-[9.5px] font-semibold text-[var(--ai-muted)] transition hover:border-[#8fd6c9] hover:text-[var(--ai-teal)]"
        >
          <ArrowUpCircle size={10} />
          {lang === "ru" ? "Поднять лимит" : "Chegara ko‘tarish"}
        </button>
        {message ? <p className="mt-1 text-[9.5px] text-[var(--ai-teal)]">{message}</p> : null}
        {error ? <p className="mt-1 text-[9.5px] text-red-600">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="mt-1.5 rounded-lg border border-[var(--ai-line)] bg-[var(--ai-surface-2)] p-2">
      <p className="mb-1 text-[9.5px] font-semibold text-[var(--ai-muted)]">
        {quotaKindLabel(kind, lang)} · {lang === "ru" ? "новый лимит" : "yangi chegara"}
      </p>
      <div className="flex items-center gap-1.5">
        <Input
          type="number"
          value={value}
          min={currentLimit + 1}
          max={100000}
          onChange={(e) => setValue(e.target.value)}
          className="h-7 w-20 text-[11px]"
        />
        <Button type="button" size="sm" className="h-7 px-2 text-[10px]" disabled={busy} onClick={() => void submit()}>
          {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="mr-1 h-3 w-3" />}
          {lang === "ru" ? "Отправить" : "Yuborish"}
        </Button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-[9.5px] text-[var(--ai-faint)] underline-offset-2 hover:underline"
        >
          {lang === "ru" ? "Отмена" : "Bekor qilish"}
        </button>
      </div>
      {error ? <p className="mt-1 text-[9px] text-red-600">{error}</p> : null}
    </div>
  );
}
