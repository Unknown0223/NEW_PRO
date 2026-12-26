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
  if (hint.network) return "Не удалось связаться с сервером. Попробуйте ещё раз.";
  if (hint.status === 401) return "Сессия истекла. Войдите снова.";
  if (hint.status === 403) return "Нет доступа для этого вопроса.";
  if (hint.status === 429) return "Слишком много запросов. Подождите немного.";
  if (hint.status === 503) return "Помощник сейчас выключен.";
  return "Ответ не получен. Попробуйте ещё раз.";
}

export function assistantConfirmError(hint: AssistantErrorHint): string {
  if (hint.network) return "Не удалось связаться с сервером. Попробуйте ещё раз.";
  if (hint.status === 401) return "Сессия истекла. Войдите снова.";
  if (hint.status === 403) return "Нет доступа для этого действия.";
  if (hint.status === 409 || hint.status === 410) {
    return "Токен подтверждения уже использован или срок его действия истёк.";
  }
  return "Подтверждение не выполнено. Попробуйте ещё раз.";
}

export function assistantExportError(hint: AssistantErrorHint): string {
  if (hint.network) return "Экспорт не загрузился. Не удалось связаться с сервером.";
  if (hint.status === 401) return "Сессия истекла. Войдите снова.";
  if (hint.status === 403) return "Нет доступа для экспорта.";
  if (hint.status === 400 || hint.status === 404 || hint.status === 410) {
    return "Срок экспорта истёк или токен неверный. Отправьте вопрос снова.";
  }
  return "Экспорт не загрузился. Попробуйте ещё раз.";
}

export function confirmAnswerFailed(answer: {
  title?: string;
  summary?: string[];
  lines?: string[];
  denied?: unknown[];
}): boolean {
  if (answer.denied?.length) return true;
  const title = (answer.title ?? "").trim();
  return (
    title === "Ошибка" ||
    title === "Нет доступа" ||
    title === "Xatolik" ||
    title === "Ruxsat yo‘q" ||
    title === "Ruxsat yo'q"
  );
}

export function confirmAnswerErrorText(answer: {
  title?: string;
  summary?: string[];
  lines?: string[];
}): string {
  const parts = [answer.title, ...(answer.summary ?? []), ...(answer.lines ?? [])].filter(Boolean);
  return parts.join(" ") || "Подтверждение не выполнено. Попробуйте ещё раз.";
}
