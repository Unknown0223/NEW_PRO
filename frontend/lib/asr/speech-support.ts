import type { SpeechRecognitionCtor, SpeechWindowLike } from "@/lib/asr/speech-types";

function asCtor(value: unknown): SpeechRecognitionCtor | null {
  return typeof value === "function" ? (value as SpeechRecognitionCtor) : null;
}

export function getSpeechRecognitionCtor(
  win?: SpeechWindowLike | null
): SpeechRecognitionCtor | null {
  if (!win) return null;
  return asCtor(win.SpeechRecognition) ?? asCtor(win.webkitSpeechRecognition);
}

export function speechRecognitionSupported(win?: SpeechWindowLike | null): boolean {
  return getSpeechRecognitionCtor(win) !== null;
}

export function speechSynthesisSupported(
  win?: { speechSynthesis?: { speak?: unknown } | null } | null
): boolean {
  return typeof win?.speechSynthesis?.speak === "function";
}
