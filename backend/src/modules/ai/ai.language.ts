/**
 * AI Assistant — til aniqlash va ko‘p tilli ovozli iboralar (pure).
 *
 * Yordamchi uch xil tilda boshqariladi: o‘zbek (`uz`), rus (`ru`), ingliz (`en`).
 * Javob **mazmuni** hozircha o‘zbekcha (ma’lumot nomlari shunday), lekin
 * boshqaruv, tasdiqlash va ovozli javob matnlari so‘rov tilida qaytariladi.
 *
 * Modul hech qanday tashqi holatga bog‘liq emas — sof funksiyalar.
 */

export type AiLang = "uz" | "ru" | "en";

export type VoiceLocale = "uz-UZ" | "ru-RU" | "en-US";

/** Boshqaruv kalitlari (ovozli buyruqlar). */
export type ControlKey = "stop" | "repeat" | "cancel" | "new" | "help" | "confirm";

const UZ_MARKERS = [
  "bugun",
  "kecha",
  "savdo",
  "qancha",
  "qarz",
  "ombor",
  "mijoz",
  "xodim",
  "royxat",
  "ro'yxat",
  "royxati",
  "ber",
  "bering",
  "qil",
  "qiling",
  "uchun",
  "bilan",
  "yangi",
  "ochir",
  "o'chir",
  "qosh",
  "qo'sh",
  "tasdiq",
  "tasdiqla",
  "vazifa",
  "hisobot",
  "shu",
  "oy",
  "hafta",
  "yil",
  "kassa",
  "bonus",
  "narx",
  "blokla",
  "faollashtir",
  "dostup",
  "ruxsat",
  "sozlama",
  "holat",
  "korsat",
  "ko'rsat",
  "kerak",
  "menga",
  "hammasi"
];

const RP_MARKERS = [
  "сегодня",
  "вчера",
  "продаж",
  "сколько",
  "долг",
  "склад",
  "клиент",
  "сотрудник",
  "список",
  "покажи",
  "показать",
  "создай",
  "создать",
  "удали",
  "удалить",
  "измени",
  "изменить",
  "подтверди",
  "подтверждаю",
  "задача",
  "отчет",
  "отчёт",
  "касса",
  "бонус",
  "цена",
  "доступ",
  "права",
  "настройки",
  "все",
  "мне",
  "за"
];

const EN_MARKERS = [
  "the",
  "and",
  "show",
  "list",
  "today",
  "yesterday",
  "sales",
  "revenue",
  "users",
  "user",
  "delete",
  "create",
  "update",
  "add",
  "how",
  "many",
  "much",
  "report",
  "warehouse",
  "client",
  "clients",
  "tasks",
  "task",
  "price",
  "settings",
  "access",
  "bonus",
  "please",
  "for",
  "with",
  "stock",
  "order",
  "orders",
  "confirm",
  "yes",
  "cancel",
  "stop",
  "help"
];

/** O‘zbek kirillchasi uchun xos harflar. */
const CYR_UZ_ONLY = /[ўқғҳ]/u;
/**
 * Faqat rus tilida uchraydigan harflar.
 * `ч` ataylab yo‘q — u o‘zbek kirillchasida ham uchraydi («қанча»).
 */
const CYR_RU_ONLY = /[ыъэёюящц]/u;

function countMarkers(text: string, markers: string[]): number {
  let score = 0;
  for (const marker of markers) {
    if (text.includes(marker)) score += 1;
  }
  return score;
}

/**
 * Matn tilini taxminiy aniqlaydi.
 *
 * Qoidalar (arzon va deterministik):
 * 1. Kirillcha va `ў/қ/ғ/ҳ` bor → `uz`.
 * 2. Kirillcha va `ы/ъ/э/ё/ю/я/щ/ц/ч` bor → `ru`.
 * 3. Lotin: o‘zbek va ingliz markerlari soni solishtiriladi.
 * 4. Hech narsa topilmasa — `uz` (standart).
 */
export function detectTextLanguage(text: string): AiLang {
  const raw = String(text ?? "").toLowerCase();
  if (!raw.trim()) return "uz";

  const cyrCount = (raw.match(/[а-яёўқғҳ]/gu) ?? []).length;
  const latCount = (raw.match(/[a-z]/gu) ?? []).length;

  if (cyrCount > 0 && cyrCount >= latCount) {
    if (CYR_UZ_ONLY.test(raw)) return "uz";
    if (CYR_RU_ONLY.test(raw)) return "ru";
    /* Kirillcha, lekin faqat umumiy harflar: markerlar bo‘yicha. */
    return countMarkers(raw, RP_MARKERS) > 0 ? "ru" : "uz";
  }

  const uzScore = countMarkers(raw, UZ_MARKERS);
  const enScore = countMarkers(raw, EN_MARKERS);
  const ruScore = countMarkers(raw, RP_MARKERS);
  if (ruScore > uzScore && ruScore > enScore) return "ru";
  if (enScore > uzScore) return "en";
  return "uz";
}

/** Til kodi → brauzer locale (ASR/TTS uchun). */
export function voiceLocale(lang: AiLang): VoiceLocale {
  if (lang === "ru") return "ru-RU";
  if (lang === "en") return "en-US";
  return "uz-UZ";
}

/** Brauzer locale → til kodi. */
export function langFromLocale(locale?: string): AiLang {
  const raw = String(locale ?? "").toLowerCase();
  if (raw.startsWith("ru")) return "ru";
  if (raw.startsWith("en")) return "en";
  return "uz";
}

/** Ovozli boshqaruv uchun tayyor matnlar (3 til). */
export const CONTROL_SPEECH: Record<ControlKey, Record<AiLang, string>> = {
  stop: {
    uz: "Ovoz to‘xtatildi.",
    ru: "Голос остановлен.",
    en: "Voice stopped."
  },
  repeat: {
    uz: "Javobni takrorlayman.",
    ru: "Повторяю ответ.",
    en: "Repeating the answer."
  },
  cancel: {
    uz: "Bekor qilindi. Hech narsa o‘zgartirilmadi.",
    ru: "Отменено. Ничего не изменено.",
    en: "Cancelled. Nothing changed."
  },
  new: {
    uz: "Yangi suhbat boshlandi.",
    ru: "Начат новый чат.",
    en: "New chat started."
  },
  help: {
    uz: "Savdo, qarz, kassa, ombor, xodimlar va bonuslar bo‘yicha savol bering. Amal kerak bo‘lsa — avval ko‘rsataman, keyin tasdiqlaysiz.",
    ru: "Спросите про продажи, долги, кассу, склад, сотрудников и бонусы. Для изменений покажу предпросмотр и попрошу подтверждение.",
    en: "Ask about sales, debts, cash, stock, staff and bonuses. For changes I show a preview and ask you to confirm."
  },
  confirm: {
    uz: "Tasdiqlandi.",
    ru: "Подтверждено.",
    en: "Confirmed."
  }
};

/** Tasdiqlash iboralari (ASR xatolariga chidamli). */
const CONFIRM_WORDS: Record<AiLang, RegExp> = {
  uz: /^(ha|xa|ok|okay|mayli|xo'p|xop|tasdiq|tasdiqla|tasdiqlang|tasdiqlayman|tasdiqlamoqchiman|bajar|bajaring|bajarilsin)$/u,
  ru: /^(да|ок|окей|подтверди|подтвердите|подтверждаю|подтвердить|выполни|выполните|согласен)$/u,
  en: /^(yes|yeah|yep|ok|okay|confirm|confirmed|approve|approved|do it)$/u
};

/** Bekor qilish iboralari. */
const CANCEL_WORDS: Record<AiLang, RegExp> = {
  uz: /^(yo'q|yoq|bekor|bekor qil|bekor qiling|bekor qilinsin|kerak emas|to'xta)$/u,
  ru: /^(нет|отмена|отмени|отмените|не надо|не нужно|стоп)$/u,
  en: /^(no|nope|cancel|stop|never mind|abort)$/u
};

function normalizePhrase(text: string): string {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[‘’ʻʼ`]/g, "'")
    .replace(/[.,!?;:()[\]{}«»""„”]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** «Tasdiqlayman», «да», «confirm» — tasdiqlash iborasimi? */
export function isConfirmPhrase(text: string): boolean {
  const phrase = normalizePhrase(text);
  if (!phrase) return false;
  if (phrase.split(" ").length > 4) return false;
  return (Object.keys(CONFIRM_WORDS) as AiLang[]).some((lang) => CONFIRM_WORDS[lang].test(phrase));
}

/** «Bekor qil», «нет», «cancel» — bekor qilish iborasimi? */
export function isCancelPhrase(text: string): boolean {
  const phrase = normalizePhrase(text);
  if (!phrase) return false;
  if (phrase.split(" ").length > 4) return false;
  return (Object.keys(CANCEL_WORDS) as AiLang[]).some((lang) => CANCEL_WORDS[lang].test(phrase));
}

/** Uyg‘otish so‘zi eshitilganda aytiladigan matn. */
export function wakeSpeech(lang: AiLang): string {
  const text: Record<AiLang, string> = {
    uz: "Eshitaman, buyruq bering.",
    ru: "Слушаю, говорите команду.",
    en: "Listening, give a command."
  };
  return text[lang];
}

/** Buyruq eshitilmaganda aytiladigan matn. */
export function emptySpeech(lang: AiLang): string {
  const text: Record<AiLang, string> = {
    uz: "Buyruq eshitilmadi. Iltimos, qaytadan ayting.",
    ru: "Команда не распознана. Повторите, пожалуйста.",
    en: "I did not catch that. Please say it again."
  };
  return text[lang];
}

/** Tasdiqlash so‘ralganini aytadigan ovozli matn. */
export function confirmPrompt(lang: AiLang, title?: string): string {
  const cleanTitle = String(title ?? "").trim();
  const tail: Record<AiLang, string> = {
    uz: "Tasdiqlash uchun «tasdiqlayman» deng yoki ekrandagi tugmani bosing.",
    ru: "Чтобы подтвердить, скажите «подтверждаю» или нажмите кнопку на экране.",
    en: "To confirm, say “confirm” or press the button on screen."
  };
  const head: Record<AiLang, string> = {
    uz: "Diqqat: bu o‘zgartirish hali saqlanmadi.",
    ru: "Внимание: изменение ещё не сохранено.",
    en: "Note: the change is not saved yet."
  };
  const titlePart = cleanTitle ? `${cleanTitle}. ` : "";
  return `${titlePart}${head[lang]} ${tail[lang]}`.trim();
}

/** Amal bajarilgandan keyingi ovozli matn. */
export function confirmedSpeech(lang: AiLang, title?: string): string {
  const cleanTitle = String(title ?? "").trim();
  const text: Record<AiLang, string> = {
    uz: cleanTitle ? `Bajarildi: ${cleanTitle}.` : "Amal bajarildi.",
    ru: cleanTitle ? `Готово: ${cleanTitle}.` : "Действие выполнено.",
    en: cleanTitle ? `Done: ${cleanTitle}.` : "Action completed."
  };
  return text[lang];
}

/** Amal bekor qilingandagi ovozli matn. */
export function canceledSpeech(lang: AiLang): string {
  const text: Record<AiLang, string> = {
    uz: "Amal bekor qilindi. Hech narsa saqlanmadi.",
    ru: "Действие отменено. Ничего не сохранено.",
    en: "Action cancelled. Nothing was saved."
  };
  return text[lang];
}

/** Ruxsat yo‘qligi haqidagi ovozli matn. */
export function deniedSpeech(lang: AiLang): string {
  const text: Record<AiLang, string> = {
    uz: "Bu amal uchun ruxsat yetarli emas.",
    ru: "Недостаточно прав для этого действия.",
    en: "You do not have permission for this action."
  };
  return text[lang];
}
