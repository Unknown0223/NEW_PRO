/**
 * Ovozli javob (TTS): AI javobni o'qib berish — browser speechSynthesis.
 * On-device, hech qanday serverga yuborilmaydi.
 */

/** O'zbek tilidagi ovozni tanlash (mavjud bo'lmasa — birinchi ovoz). */
function pickUzVoice(): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis?.getVoices?.() ?? [];
  return (
    voices.find((v) => v.lang?.toLowerCase().startsWith("uz")) ??
    voices.find((v) => v.lang?.toLowerCase().startsWith("ru")) ??
    voices.find((v) => v.lang?.toLowerCase().startsWith("en")) ??
    null
  );
}

/** Matnni o'qishni boshlash. True — o'qish boshlandi. */
export function speak(text: string): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  const clean = text.replace(/\s+/g, " ").trim().slice(0, 2000);
  if (!clean) return false;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(clean);
  const voice = pickUzVoice();
  if (voice) u.voice = voice;
  u.lang = voice?.lang || "uz-UZ";
  u.rate = 1.02;
  u.pitch = 1;
  window.speechSynthesis.speak(u);
  return true;
}

/** O'qishni to'xtatish. */
export function stopSpeaking(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
}

/** Hozir o'qilayotgan bo'lsa true. */
export function isSpeaking(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && window.speechSynthesis.speaking;
}

/** Ovozlar ro'yxati bir marta yuklanishi uchun. */
export function preloadVoices(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  void window.speechSynthesis.getVoices();
  window.speechSynthesis.onvoiceschanged = () => void window.speechSynthesis.getVoices();
}
