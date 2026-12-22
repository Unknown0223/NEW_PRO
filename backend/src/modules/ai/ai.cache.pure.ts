/**
 * AI javob keshi — sof kalit qurish qoidalari (Faza 3.4).
 *
 * Kesh faqat **o‘qish** so‘rovlari uchun va faqat bir xil ruxsat to‘plami
 * bilan ishlatiladi: ikki xodim bir xil savol bersa ham, ruxsatlari har xil
 * bo‘lsa javob almashinmaydi.
 */

/** Kesh umri (sekund). */
export const CACHE_TTL_SEC = 300;

/** Savolni kalit uchun normallashtirish. */
export function normalizeQuestion(question: string): string {
  return String(question ?? "")
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** Ruxsat to‘plamining qisqa imzosi (tartib muhim emas). */
export function scopeSignature(keys: Iterable<string>, unrestricted: boolean): string {
  if (unrestricted) return "all";
  const list = [...keys].sort();
  /* Oddiy hash: kalitlar soni cheklangan, to‘liq ro‘yxat kesh kalitida qoladi. */
  let hash = 0;
  const joined = list.join("|");
  for (let i = 0; i < joined.length; i += 1) {
    hash = (hash * 31 + joined.charCodeAt(i)) | 0;
  }
  return `${list.length}:${(hash >>> 0).toString(36)}`;
}

/** Tool chaqiruvlarining barqaror imzosi. */
export function callsSignature(calls: ReadonlyArray<{ tool: string; params: Record<string, unknown> }>): string {
  return calls
    .map((call) => {
      const params = Object.keys(call.params)
        .sort()
        .map((key) => `${key}=${String(call.params[key] ?? "")}`)
        .join(",");
      return `${call.tool}(${params})`;
    })
    .join(";");
}

/** To‘liq kesh kaliti. */
export function cacheKey(input: {
  tenantId: number;
  day: string;
  scope: string;
  question: string;
  calls: string;
}): string {
  return `salec:ai:cache:${input.tenantId}:${input.day}:${input.scope}:${input.calls}:${normalizeQuestion(
    input.question
  ).slice(0, 160)}`;
}

/**
 * Javob keshlanishi mumkinmi?
 *  - barcha chaqiruvlar o‘qish tool’i;
 *  - amal (tasdiqlash) yoki eksport havolasi yo‘q;
 *  - rad etilgan tool yo‘q;
 *  - savol juda uzun emas.
 */
export function isCacheable(input: {
  allRead: boolean;
  hasActions: boolean;
  hasExport: boolean;
  denied: number;
  questionLength: number;
}): boolean {
  if (!input.allRead) return false;
  if (input.hasActions || input.hasExport) return false;
  if (input.denied > 0) return false;
  return input.questionLength > 0 && input.questionLength <= 400;
}
