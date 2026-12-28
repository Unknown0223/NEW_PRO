"use client";

import { getUserFacingError } from "@/lib/error-utils";

export function CorrectionErrorNotice({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <div
      role="alert"
      className="border-destructive/40 bg-destructive/10 text-destructive rounded-md border px-3 py-2 text-sm leading-relaxed"
    >
      {text}
    </div>
  );
}

export function correctionApiMessage(error: unknown): string {
  const data = (error as { response?: { status?: number; data?: { error?: string; message?: string } } })
    .response?.data;
  const status = (error as { response?: { status?: number } }).response?.status;
  const message = data?.message?.trim() ?? "";
  if (message && message !== "Request validation failed") return message;
  if (status === 403 && data?.error === "DOCUMENT_EDIT_PERIOD_LOCKED") {
    return "Период закрыт. Администратор может временно открыть доступ.";
  }
  if (status === 403) return "Нет права изменять корректировку.";
  return getUserFacingError(error);
}
