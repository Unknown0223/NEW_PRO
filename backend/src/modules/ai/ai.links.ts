/**
 * AI Assistant — javobdan sahifaga havolalar (pure).
 *
 * Maqsad: javob «osilib» qolmasin. Vazifa yaratildi → «Vazifalar» sahifasi;
 * dostup o‘zgardi → «Dostup»; bonus qoidasi → «Bonus qoidalari».
 * Havolalar faqat mavjud sahifalarga ishora qiladi.
 */
import type { AiAnswerLink } from "./ai.types";

type LinkDef = { label: string; href: string; hint?: string };

const TASKS_LINK: LinkDef = {
  label: "Vazifalar sahifasida ochish",
  href: "/reports/tasks",
  hint: "Yaratilgan topshiriq va holati"
};

const ACCESS_LINK: LinkDef = {
  label: "Dostup bo‘limini ochish",
  href: "/access",
  hint: "Rol, ruxsatlar va bloklash"
};

const BONUS_LINK: LinkDef = {
  label: "Bonus qoidalarini ochish",
  href: "/settings/bonus-rules",
  hint: "Qoidalar, shartlar va faollik"
};

const SETTINGS_LINK: LinkDef = {
  label: "Kompaniya sozlamalarini ochish",
  href: "/settings/company",
  hint: "Kompaniya ma’lumotlari"
};

const STAFF_LINK: LinkDef = {
  label: "Xodimlar bo‘limini ochish",
  href: "/users",
  hint: "Xodim kartochkalari va rollar"
};

const PRODUCT_LINK: LinkDef = {
  label: "Ombor bo‘limini ochish",
  href: "/stock",
  hint: "Narxlar va SKU"
};

const CLIENT_LINK: LinkDef = {
  label: "Mijozlarni ochish",
  href: "/clients",
  hint: "Mijoz kartochkalari"
};

const ORDER_LINK: LinkDef = {
  label: "Buyurtmalarni ochish",
  href: "/orders",
  hint: "Buyurtmalar ro‘yxati"
};

const BY_TOOL: Record<string, LinkDef> = {
  "tasks.list": TASKS_LINK,
  "write.create_task": TASKS_LINK,
  "write.cancel_task": TASKS_LINK,
  "access.users": ACCESS_LINK,
  "write.update_access": ACCESS_LINK,
  "bonus.rules": BONUS_LINK,
  "write.bonus_rule_active": BONUS_LINK,
  "write.delete_bonus_rule": BONUS_LINK,
  "write.update_settings": SETTINGS_LINK,
  "staff.list": STAFF_LINK,
  "write.create_employee": STAFF_LINK,
  "write.update_employee": STAFF_LINK,
  "products.list": PRODUCT_LINK,
  "write.create_product": PRODUCT_LINK,
  "write.update_product": PRODUCT_LINK,
  "write.set_price": PRODUCT_LINK,
  "clients.list": CLIENT_LINK,
  "write.create_client": CLIENT_LINK,
  "write.update_client": CLIENT_LINK,
  "orders.list": ORDER_LINK,
  "write.order_status": ORDER_LINK
};

/** Tool ro‘yxatidan noyob havolalar (maksimum 3 ta). */
export function linksForTools(tools: ReadonlyArray<string> | undefined): AiAnswerLink[] {
  const out: AiAnswerLink[] = [];
  const seen = new Set<string>();
  for (const tool of tools ?? []) {
    const def = BY_TOOL[tool];
    if (!def || seen.has(def.href)) continue;
    seen.add(def.href);
    out.push({ label: def.label, href: def.href, hint: def.hint });
    if (out.length >= 3) break;
  }
  return out;
}

/** Mavjud havolalarni saqlab, yangilarini qo‘shadi (dublikatlar olib tashlanadi). */
export function mergeLinks(
  existing: ReadonlyArray<AiAnswerLink> | undefined,
  extra: ReadonlyArray<AiAnswerLink>
): AiAnswerLink[] {
  const out: AiAnswerLink[] = [];
  const seen = new Set<string>();
  for (const link of [...(existing ?? []), ...extra]) {
    if (!link?.href || seen.has(link.href)) continue;
    seen.add(link.href);
    out.push(link);
  }
  return out.slice(0, 3);
}
