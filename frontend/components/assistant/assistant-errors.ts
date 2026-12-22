import { isAxiosError } from "axios";
import { isApiUnreachable } from "@/lib/error-utils";

export type AssistantErrorHint = {
  status?: number;
  network?: boolean;
  message?: string;
};

export function hintFromUnknown(error: unknown): AssistantErrorHint {
  if (isApiUnreachable(error)) return { network: true };
  if (isAxiosError(error)) {
    const data = error.response?.data as { message?: string; error?: string } | undefined;
    return {
      status: error.response?.status,
      message: data?.message || data?.error
    };
  }
  if (error && typeof error === "object") {
    const hint = error as AssistantErrorHint;
    return {
      status: hint.status,
      network: hint.network,
      message: hint.message
    };
  }
  return {};
}

export function assistantAskError(hint: AssistantErrorHint): string {
  if (hint.network) return "Serverga ulanib bo‘lmadi. Qayta urinib ko‘ring.";
  if (hint.status === 401) return "Sessiya tugagan. Qayta kiring.";
  if (hint.status === 403) return "Bu savol uchun ruxsat yo‘q.";
  if (hint.status === 429) return "Juda ko‘p so‘rov. Biroz kuting.";
  if (hint.status === 503) return "Yordamchi hozir o‘chirilgan.";
  return "Javob olinmadi. Qayta urinib ko‘ring.";
}

export function assistantConfirmError(hint: AssistantErrorHint): string {
  if (hint.network) return "Serverga ulanib bo‘lmadi. Qayta urinib ko‘ring.";
  if (hint.status === 401) return "Sessiya tugagan. Qayta kiring.";
  if (hint.status === 403) return "Bu amal uchun ruxsat yo‘q.";
  if (hint.status === 409 || hint.status === 410) {
    return "Tasdiqlash tokeni ishlatilgan yoki muddati tugagan.";
  }
  return "Tasdiqlash bajarilmadi. Qaytadan urinib ko‘ring.";
}

export function assistantExportError(hint: AssistantErrorHint): string {
  if (hint.network) return "Eksport yuklanmadi. Serverga ulanib bo‘lmadi.";
  if (hint.status === 401) return "Sessiya tugagan. Qayta kiring.";
  if (hint.status === 403) return "Eksport uchun ruxsat yo‘q.";
  if (hint.status === 400 || hint.status === 404 || hint.status === 410) {
    return "Eksport muddati tugagan yoki token noto‘g‘ri. Savolni qayta yuboring.";
  }
  return "Eksport yuklanmadi. Qayta urinib ko‘ring.";
}

export function confirmAnswerFailed(answer: {
  title?: string;
  summary?: string[];
  lines?: string[];
  denied?: unknown[];
}): boolean {
  if (answer.denied?.length) return true;
  const title = (answer.title ?? "").trim();
  return title === "Xatolik" || title === "Ruxsat yo‘q" || title === "Ruxsat yo'q";
}

export function confirmAnswerErrorText(answer: {
  title?: string;
  summary?: string[];
  lines?: string[];
}): string {
  const parts = [answer.title, ...(answer.summary ?? []), ...(answer.lines ?? [])].filter(Boolean);
  return parts.join(" ") || "Tasdiqlash bajarilmadi. Qaytadan urinib ko‘ring.";
}
