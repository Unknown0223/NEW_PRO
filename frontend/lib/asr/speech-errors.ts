export const LISTENING_LABEL = "Tinglanmoqda…";

export function speechUnsupportedUz(): string {
  return "Bu brauzer ovozli savolni qo‘llab-quvvatlamaydi. Savolni yozib yuboring.";
}

export function speechRecognitionErrorUz(code?: string): string {
  if (code === "aborted") return "";
  if (code === "not-allowed" || code === "service-not-allowed") {
    return "Mikrofon ruxsati berilmadi. Brauzer sozlamalaridan ruxsat bering.";
  }
  if (code === "audio-capture") return "Mikrofon topilmadi yoki band. Savolni yozib yuboring.";
  if (code === "no-speech") return "Ovoz eshitilmadi. Qayta urinib ko‘ring yoki savolni yozing.";
  if (code === "network") {
    return "Nutqni tanish xizmati javob bermadi. Savolni yozib yuborishingiz mumkin.";
  }
  if (code === "language-not-supported") {
    return "Bu til qo‘llab-quvvatlanmadi. Boshqa til bilan urinib ko‘riladi.";
  }
  return "Ovozni tanib bo‘lmadi. Savolni yozib yuboring.";
}
