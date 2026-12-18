/**
 * Ovozli buyruqlar: o'zbekcha (lotin) matn → amal.
 *
 * Ikki qatlam:
 *  1) Aniq buyruq (navigatsiya / amal) — tez bajariladi;
 *  2) Aks holda matn AI yordamchiga savol sifatida yuboriladi.
 *
 * Uy so'zi (wake word): «Salec» → matn qirqiladi va qolgan qismi
 * buyruq sifatida qabul qilinadi (sozlama bilan yoqiladi).
 */

/** Uy so'zi namunalari (kichik harfda, apostrofsiz). */
const WAKE_WORDS = ["salec", "saleck", "saleq", "salom salec", "hey salec"];

/**
 * Uy so'zini ajratish: «Salec, buyurtmalar» → { command: "buyurtmalar", woke: true }.
 * Uy so'zi bo'lmasa — { command: matn, woke: false } (so'zlar o'zgarmaydi).
 */
export function stripWakeWord(raw: string): { command: string; woke: boolean } {
  const n = norm(raw);
  for (const w of WAKE_WORDS) {
    if (n === w) return { command: "", woke: true };
    if (n.startsWith(`${w}, `) || n.startsWith(`${w}. `) || n.startsWith(`${w} `) || n.startsWith(`${w}!`)) {
      const rest = raw.slice(raw.search(new RegExp(w, "i")) + w.length).replace(/^[\s,.!]+/, "");
      return { command: rest, woke: true };
    }
  }
  return { command: raw, woke: false };
}

export type VoiceCommand =
  | { kind: "navigate"; path: string; label: string }
  | { kind: "ask-ai"; text: string; label: string }
  | {
      kind: "action";
      action: "new-chat" | "back" | "export" | "help" | "stop";
      label: string;
    }
  | null;

/** So'zlarni birlashtirish uchun normalizatsiya: o'/g'/n' → o/g/n, kichik harf. */
function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ʻ'’`´]/g, "")
    .replace(/o['ʼ]/g, "o")
    .replace(/g['ʼ]/g, "g")
    .replace(/n['ʼ]/g, "n")
    .replace(/\s+/g, " ")
    .trim();
}

type Route = { path: string; label: string; words: string[] };

/** Dashboard yo'llari (app/(dashboard)). */
const ROUTES: Route[] = [
  { path: "/dashboard", label: "Bosh panel", words: ["bosh panel", "boshqaruv paneli", "dashboard", "bosh sahifa", "asosiy sahifa"] },
  { path: "/assistant", label: "AI yordamchi", words: ["ai yordamchi", "yordamchi", "ai", "assistant", "chat", "suhbat"] },
  { path: "/orders", label: "Buyurtmalar", words: ["buyurtmalar", "buyurtma", "orders"] },
  { path: "/payments", label: "To'lovlar", words: ["tolovlar", "tolov", "payments", "tulovlar"] },
  { path: "/clients", label: "Mijozlar", words: ["mijozlar", "mijoz", "clients", "xaridorlar", "xaridor"] },
  { path: "/stock", label: "Ombor", words: ["ombor", "ombordagi", "stock", "omborxona", "ombor qoldig"] },
  { path: "/finance", label: "Moliya", words: ["moliya", "finance", "moliyaviy"] },
  { path: "/reports", label: "Hisobotlar", words: ["hisobotlar", "hisobot", "reports", "otchet"] },
  { path: "/expenses", label: "Rasxodlar", words: ["rasxodlar", "rasxod", "expenses", "xarajatlar", "xarajat"] },
  { path: "/returns", label: "Qaytarishlar", words: ["qaytarishlar", "qaytarish", "returns", "qaytgan"] },
  { path: "/suppliers", label: "Yetkazib beruvchilar", words: ["yetkazib beruvchilar", "yetkazib beruvchi", "suppliers", "taminotchilar"] },
  { path: "/invoices", label: "Hujjatlar", words: ["hujjatlar", "hujjat", "invoices", "fakturalar", "faktura"] },
  { path: "/settings", label: "Sozlamalar", words: ["sozlamalar", "sozlama", "settings", "settings sahifasi"] },
  { path: "/audit", label: "Audit jurnali", words: ["audit", "audit jurnali", "jurnal"] },
  { path: "/notifications", label: "Bildirishnomalar", words: ["bildirishnomalar", "bildirishnoma", "notifications", "xabarnomalar"] },
  { path: "/activity", label: "Faoliyat", words: ["faoliyat", "activity"] },
  { path: "/access", label: "Ruxsatlar", words: ["ruxsatlar", "ruxsat", "access", "foydalanuvchilar"] },
  { path: "/bank-transfers", label: "Bank o'tkazmalari", words: ["bank", "bank ot-kazmalari", "bank ot-kazmasi", "bank transfers"] },
  { path: "/currency-rates", label: "Valyuta kurslari", words: ["valyuta", "valyuta kurslari", "kurslar", "currency"] },
  { path: "/plans", label: "Rejalar", words: ["rejalar", "reja", "plans"] },
  { path: "/day-off", label: "Dam olish kuni", words: ["dam olish", "dam olis"] }
];

const ACTIONS: Array<{ action: "new-chat" | "back" | "export" | "help" | "stop"; label: string; words: string[] }> = [
  { action: "new-chat", label: "Yangi suhbat", words: ["yangi suhbat", "yangi chat", "suhbatni boshlash", "yangi savol"] },
  { action: "back", label: "Orqaga", words: ["orqaga", "qaytish", "back"] },
  { action: "export", label: "Yuklab olish", words: ["yuklab olish", "eksport", "excel", "yuklab ber", "faylni yuklab"] },
  { action: "help", label: "Yordam", words: ["yordam", "yordam ber", "nima qila olasan", "yordamchi nima"] },
  { action: "stop", label: "To'xtatish", words: ["toxtatish", "toxtat", "yetarli", "chiqish", "bekor qil"] }
];

/**
 * Ovozli matnni buyruqga aylantirish.
 * Birinchi mos kelgan aniq buyruq oladi; aks holda — AI savoli.
 */
export function parseVoiceCommand(raw: string, opts: { inChat?: boolean } = {}): VoiceCommand {
  const text = raw.trim();
  if (!text) return null;
  const n = norm(text);

  // To'xtatish doim ustunlik qiladi.
  for (const a of ACTIONS) {
    if (a.action === "stop" && a.words.some((w) => n === w || n.startsWith(`${w} `) || n.startsWith(`${w}!`))) {
      return { kind: "action", action: "stop", label: a.label };
    }
  }

  // Navigatsiya: "och", "go", "ket", "sahifa" prefikslari bilan yoki to'g'ridan-to'g'ri.
  const NAV_PREFIX = /^(och |ochib |oching |ochamiz |ut |o't |oting |go to |navigate to |sahifani |sahifa )?/;
  const bare = n.replace(NAV_PREFIX, "");
  for (const r of ROUTES) {
    for (const w of r.words) {
      if (bare === w || bare === `${w} ni` || bare.startsWith(`${w} `) || bare.startsWith(`${w}ga`) || bare.startsWith(`${w}ni`) || bare.startsWith(`${w}sa`)) {
        // Chat ichida "suhbat" → navigatsiya emas, qolsin.
        if (opts.inChat && (w === "chat" || w === "suhbat" || w === "yordamchi")) break;
        return { kind: "navigate", path: r.path, label: r.label };
      }
    }
  }

  // Amallar.
  for (const a of ACTIONS) {
    if (a.action === "stop") continue;
    for (const w of a.words) {
      if (n === w || n.startsWith(`${w} `) || n.startsWith(`${w}!`) || n.startsWith(`${w}.`)) {
        if (opts.inChat && a.action === "new-chat") break;
        return { kind: "action", action: a.action, label: a.label };
      }
    }
  }

  // Aniq buyruq emas → AI yordamchiga savol.
  return { kind: "ask-ai", text, label: text };
}

/** Buyruq qisqacha izohi (overlay uchun). */
export function commandHint(cmd: VoiceCommand): string {
  if (!cmd) return "Eshitmoqda…";
  if (cmd.kind === "navigate") return `→ ${cmd.label}`;
  if (cmd.kind === "action") return `▶ ${cmd.label}`;
  return `AI: «${cmd.text}»`;
}
