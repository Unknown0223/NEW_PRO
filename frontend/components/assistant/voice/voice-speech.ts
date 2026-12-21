/**
 * AI Assistant — javobni ovoz bilan o‘qish (TTS).
 *
 * Uzun matn bo‘laklarga bo‘linadi (Chrome uzun utterance’ni to‘xtatadi),
 * har bir bo‘lak navbat bilan o‘qiladi. Yangi o‘qish boshlanganda oldingisi
 * bekor qilinadi — buning uchun ichki `token` ishlatiladi.
 */
import { chunkSpeech, pickVoice } from "./voice-utils";
import { isSpeechSupported } from "./voice-runtime";

let token = 0;

/** Joriy o‘qishni to‘xtatadi. */
export function cancelSpeech(): void {
  token += 1;
  if (!isSpeechSupported()) return;
  window.speechSynthesis.cancel();
}

/**
 * Matnni ovoz bilan o‘qiydi.
 * @returns `true` — o‘qish boshlandi, `false` — TTS mavjud emas yoki matn bo‘sh.
 */
export function speakText(input: { text: string; lang: string; onEnd?: () => void }): boolean {
  if (!isSpeechSupported()) return false;
  const chunks = chunkSpeech(input.text ?? "");
  if (!chunks.length) return false;

  token += 1;
  const current = token;
  const synth = window.speechSynthesis;
  synth.cancel();
  synth.resume();

  const voices = synth.getVoices();
  const chosen = pickVoice(
    voices.map((voice) => ({ name: voice.name, lang: voice.lang })),
    input.lang
  );
  const matched = chosen ? voices.find((voice) => voice.name === chosen.name) : undefined;

  let finished = 0;
  for (const chunk of chunks) {
    const utterance = new SpeechSynthesisUtterance(chunk);
    utterance.lang = chosen?.lang ?? input.lang;
    if (matched) utterance.voice = matched;
    utterance.rate = 1;
    utterance.pitch = 1;
    utterance.volume = 1;

    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      if (token !== current) return;
      finished += 1;
      if (finished === chunks.length) input.onEnd?.();
    };
    utterance.onend = done;
    utterance.onerror = done;
    synth.speak(utterance);
  }
  return true;
}
