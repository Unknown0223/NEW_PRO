/** Phase 9 — kill-switch, LLM redaction, o‘chirishni rad etish. */
import { AI_CONFIG } from "./ai.config";

export const AI_DISABLED_MESSAGE = "Yordamchi hozir o‘chirilgan.";
export const AI_DELETE_REFUSED = "O‘chirish yordamchi orqali mumkin emas.";

const SECRET_PLACEHOLDER = "[sir]";

/** Umumiy kill-switch: `AI_ASSISTANT_ENABLED=0`. */
export function assistantKillSwitchOn(): boolean {
  return !AI_CONFIG.enabled;
}

/**
 * LLM ga ketadigan savoldan parol, PINFL, JWT/Bearer ni olib tashlaydi.
 * Lokal rules asl savolni ko‘radi — yozish preview uchun parol kerak.
 */
export function redactLlmQuestion(question: string): string {
  let out = question;
  out = out.replace(
    /(^|[^\p{L}\p{N}_])((?:parol|пароль|password)\s*[:=]?\s*)\S+/giu,
    `$1$2${SECRET_PLACEHOLDER}`
  );
  out = out.replace(
    /(^|[^\p{L}\p{N}_])((?:pinfl|пинфл)\s*[:=]?\s*)\d{8,16}/giu,
    `$1$2${SECRET_PLACEHOLDER}`
  );
  out = out.replace(/\b\d{14}\b/g, SECRET_PLACEHOLDER);
  out = out.replace(/\bBearer\s+[A-Za-z0-9._\-+=/]+/gi, `Bearer ${SECRET_PLACEHOLDER}`);
  out = out.replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9._-]+\.[A-Za-z0-9._-]+/g, SECRET_PLACEHOLDER);
  return out;
}

/** DELETE / «o‘chir» so‘rovi — yordamchi o‘chirmaydi. Faolsizlantirish alohida. */
export function isDestructiveDeleteAsk(question: string): boolean {
  const q = question.toLowerCase();
  if (/(o[''`´‘’]?chirilgan|удал[её]нн|deleted)/iu.test(q)) return false;
  return /(?:^|[^\p{L}])(?:o[''`´‘’]?chir(?:ish|ing|ilsin|moq)?|удал(?:ить|и|ение)|delete)(?:$|[^\p{L}])/iu.test(
    q
  );
}
