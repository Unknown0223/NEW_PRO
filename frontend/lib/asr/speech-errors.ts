export const LISTENING_LABEL = "Слушаю…";

export function speechUnsupportedUz(): string {
  return "Этот браузер не поддерживает голосовой вопрос. Напишите вопрос текстом.";
}

export function speechRecognitionErrorUz(code?: string): string {
  if (code === "aborted") return "";
  if (code === "not-allowed" || code === "service-not-allowed") {
    return "Нет доступа к микрофону. Разрешите его в настройках браузера.";
  }
  if (code === "audio-capture") return "Микрофон не найден или занят. Напишите вопрос текстом.";
  if (code === "no-speech") return "Речь не распознана. Повторите или напишите вопрос.";
  if (code === "network") {
    return "Сервис распознавания речи не ответил. Можно написать вопрос текстом.";
  }
  if (code === "language-not-supported") {
    return "Этот язык не поддерживается. Будет попытка на другом языке.";
  }
  return "Не удалось распознать речь. Напишите вопрос текстом.";
}
