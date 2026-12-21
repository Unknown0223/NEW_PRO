/**
 * AI Assistant — yozish (write) planini tuzish (pure).
 *
 * `ai.plan.ts` dan ajratilgan: intent + slotlar → tool + params + missing +
 * resolve. Bu fayl faqat yozish amallari bilan shug‘ullanadi.
 */
import { has } from "./ai.text";
import type { AiParams, AiSlots } from "./ai.types";
import type { AiPlanResult } from "./ai.plan";

export type WriteDraft = {
  tool: string;
  params: AiParams;
  missing: string[];
  resolve?: AiPlanResult["resolve"];
};

export function buildWriteDraft(intent: string, slots: AiSlots, question: string): WriteDraft {
  switch (intent) {
    case "write.set_price": {
      const price = slots.amount ?? slots.price;
      const missing: string[] = [];
      if (!slots.search) missing.push("mahsulot (SKU yoki nom)");
      if (price === undefined) missing.push("yangi narx");
      return {
        tool: "write.set_price",
        params: { price_type: slots.priceType ?? "retail", price },
        missing,
        resolve: slots.search ? { kind: "product", query: slots.search } : undefined
      };
    }
    case "write.create_employee": {
      const missing: string[] = [];
      if (!slots.name) missing.push("xodim ismi");
      if (!slots.login) missing.push("login");
      if (!slots.password) missing.push("parol (kamida 8 belgi)");
      return {
        tool: "write.create_employee",
        params: {
          staffKind: slots.staffKind ?? "agent",
          first_name: slots.name,
          login: slots.login,
          password: slots.password,
          phone: slots.phone
        },
        missing
      };
    }
    case "write.update_employee": {
      const query = slots.search ?? slots.login ?? slots.name ?? "";
      return {
        tool: "write.update_employee",
        params: {
          staffKind: slots.staffKind ?? "agent",
          is_active: slots.active,
          phone: slots.phone
        },
        missing: query ? [] : ["xodim (login yoki F.I.SH)"],
        resolve: query ? { kind: "staff", query } : undefined
      };
    }
    case "write.create_client": {
      const missing: string[] = [];
      if (!slots.name) missing.push("mijoz nomi");
      if (!slots.phone) missing.push("telefon");
      missing.push("hudud (viloyat)");
      missing.push("koordinatalar (lat, long)");
      return {
        tool: "write.create_client",
        params: { name: slots.name, phone: slots.phone },
        missing
      };
    }
    case "write.update_client": {
      return {
        tool: "write.update_client",
        params: { credit_limit: slots.amount, phone: slots.phone },
        missing: slots.search ? [] : ["mijoz (nom yoki telefon)"],
        resolve: slots.search ? { kind: "client", query: slots.search } : undefined
      };
    }
    case "write.create_product": {
      const missing: string[] = [];
      if (!slots.sku && !slots.search) missing.push("SKU");
      if (!slots.name) missing.push("mahsulot nomi");
      missing.push("kategoriya ID");
      return {
        tool: "write.create_product",
        params: { sku: slots.sku ?? slots.search, name: slots.name },
        missing
      };
    }
    case "write.update_settings": {
      return {
        tool: "write.update_settings",
        params: { name: slots.name },
        missing: slots.name ? [] : ["qaysi sozlama va yangi qiymat"]
      };
    }
    case "write.create_task": {
      /* «Vazifa ber: omborni tekshir, kimga aziz» → sarlavha «omborni tekshir». */
      const withoutIntro = question
        .replace(
          /^.*?(?:vazifa|topshiriq|задач\p{L}*)\s*(?:ber|bering|berish|qo'sh|qosh|yarat|создать|поставить)?\s*[:：,\-–]?\s*/iu,
          ""
        )
        .replace(
          /[,;]?\s*(?:kimga|mas'ul|ijrochi|исполнител\p{L}*)\s*[:：-]?\s*[\p{L}\p{N} '-]{2,40}\s*$/iu,
          ""
        )
        .trim();
      const title = (withoutIntro || question.trim()).slice(0, 500);
      return {
        tool: "write.create_task",
        params: { title },
        missing: slots.search ? [] : ["kimga (xodim)"],
        resolve: slots.search ? { kind: "staff", query: slots.search } : undefined
      };
    }
    case "write.update_product": {
      const missing: string[] = [];
      if (!slots.product_id && !slots.sku && !slots.search) missing.push("mahsulot (SKU yoki ID)");
      if (!slots.name && !slots.price && !slots.unit)
        missing.push("qaysi maydonni o'zgartirmoqchisiz (nom, narx, o'lchov va h.k.)");
      return {
        tool: "write.update_product",
        params: {
          product_id: slots.product_id,
          sku: slots.sku,
          name: slots.name,
          unit: slots.unit,
          price: slots.price
        },
        missing,
        resolve: slots.search ? { kind: "product", query: slots.search } : undefined
      };
    }
    case "write.order_status": {
      const missing: string[] = [];
      if (!slots.order_id && !slots.search) missing.push("buyurtma raqami (ID)");
      if (!slots.status)
        missing.push("yangi holat (tasdiqlandi, yuborildi, bekor qilindi va h.k.)");
      return {
        tool: "write.order_status",
        params: {
          order_id: slots.order_id,
          status: slots.status
        },
        missing,
        resolve: slots.search ? { kind: "order", query: slots.search } : undefined
      };
    }
    case "write.update_access": {
      const norm = slots.raw;
      const permissions = extractPermissionKeys(question);
      const activeChange =
        slots.active !== undefined
          ? slots.active
          : has(norm, "blokla", "bloklash", "bloklang", "заблок", "block")
            ? false
            : has(norm, "faollashtir", "aktivlashtir", "разблок", "unblock", "activate")
              ? true
              : undefined;
      const role = extractAccessRole(question);
      /* «Azizga ruxsat ber» — dative shaklidan ism ajratiladi. */
      const userQuery = slots.search ?? extractDativeName(question);
      const missing: string[] = [];
      if (!userQuery) missing.push("foydalanuvchi (ism yoki login)");
      if (activeChange === undefined && !role && !permissions.length) {
        missing.push("nima o'zgartiriladi (rol, ruxsat, bloklash)");
      }
      return {
        tool: "write.update_access",
        params: {
          role,
          is_active: activeChange,
          permissions: permissions.length ? permissions : undefined
        },
        missing,
        resolve: userQuery ? { kind: "staff", query: userQuery } : undefined
      };
    }
    case "write.bonus_rule_active": {
      const norm = slots.raw;
      const ruleId = extractBonusRuleId(question);
      const isActive =
        has(norm, "yoq", "faollashtir", "aktivlashtir", "включи", "активир", "on") &&
        !has(norm, "o'chir", "ochir", "to'xtat", "выключи", "off")
          ? true
          : false;
      return {
        tool: "write.bonus_rule_active",
        params: { bonus_rule_id: ruleId, is_active: isActive },
        missing: ruleId ? [] : ["bonus qoidasi raqami (ID)"]
      };
    }
    case "write.delete_bonus_rule": {
      const norm = slots.raw;
      const ruleId = extractBonusRuleId(question);
      return {
        tool: "write.delete_bonus_rule",
        params: { bonus_rule_id: ruleId },
        missing: ruleId ? [] : ["bonus qoidasi raqami (ID)"]
      };
    }
    case "write.cancel_task": {
      const taskId = extractTaskId(question);
      return {
        tool: "write.cancel_task",
        params: { task_id: taskId },
        missing: taskId ? [] : ["vazifa raqami (ID)"]
      };
    }
    default:
      return { tool: "", params: {}, missing: [] };
  }
}

export type BuiltPlan = {
  intent: string;
  slots: AiSlots;
  plan: AiPlanResult;
  write: boolean;
};

const SLOT_KEYS = new Set([
  "from",
  "to",
  "search",
  "limit",
  "page",
  "status",
  "priceType",
  "staffKind",
  "name",
  "login",
  "password",
  "phone",
  "role",
  "amount",
  "price",
  "quantity",
  "unit",
  "sku",
  "title",
  "active",
  "wantExport",
  "exportFormat",
  "order_id",
  "return_id",
  "product_id",
  "branch_id",
  "year",
  "month"
]);

function slotsFromParams(base: AiSlots, params: Record<string, unknown>): AiSlots {
  const next: AiSlots = { ...base };
  for (const [key, value] of Object.entries(params)) {
    if (!SLOT_KEYS.has(key) || value === undefined || value === null || value === "") continue;
    (next as Record<string, unknown>)[key] = value;
  }
  return next;
}

/**
 * «ruxsat: settings.tovar.view», «settings.tovar.view ruxsatini ber» kabi
 * kalitlarni ajratadi. Ruxsat kalitlari nuqtali (`modul.bo‘lim.amal`).
 */
function extractPermissionKeys(question: string): string[] {
  const dotted = question.match(/\b[a-z][a-z0-9_]*(?:\.[a-z0-9_]{2,})+\b/gi) ?? [];
  const keys = dotted
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length >= 6 && item.includes("."));
  return [...new Set(keys)].slice(0, 20);
}

/** «rol: operator» yoki «rolini supervayzer qil». */
/** «Azizga», «Dilnozaga» — qaratqich shaklidagi ismni ajratadi. */
function extractDativeName(question: string): string | undefined {
  const m = question.match(/(?:^|[\s,:])([\p{L}][\p{L}'-]{2,})ga\b/iu);
  return m?.[1]?.toLowerCase();
}

function extractAccessRole(question: string): string | undefined {
  const m = question.match(/\b(?:rol|роль|role)\s*[:=]?\s*([a-z_]{3,30})/iu);
  return m?.[1]?.toLowerCase();
}

function extractNumberAfterLocal(question: string, prefixes: string[]): number | undefined {
  for (const prefix of prefixes) {
    const m = question.match(new RegExp(`\\b${prefix}\\s*[#№]?\\s*(\\d{1,10})\\b`, "iu"));
    if (m?.[1]) return Number(m[1]);
  }
  return undefined;
}

function extractBonusRuleId(question: string): number | undefined {
  return extractNumberAfterLocal(question, ["bonus", "бонус", "qoida", "правило"]);
}

function extractTaskId(question: string): number | undefined {
  return extractNumberAfterLocal(question, ["vazifa", "topshiriq", "задач", "task"]);
}
