/**
 * AI Assistant — dostup, bonus va vazifa holati uchun yozish tool’lari.
 *
 * Hamma tool bir xil qoidaga bo‘ysunadi: **preview → tasdiqlash → bajarish**.
 * `DELETE` faqat soft-delete (bonus qoidasi `is_active=false`) — yordamchi
 * hujjatni butunlay o‘chirmaydi, lekin foydalanuvchi buni aniq ko‘radi.
 */
import { z } from "zod";
import { rawTable } from "./ai.format";
import { pNum, pStr, stripInternal, type AiPreview, type AiToolSpec } from "./ai.tool";

function previewTable(title: string, summary: string, rows: Array<[string, string]>): AiPreview {
  return { title, summary, columns: ["Maydon", "Qiymat"], rows: rows.map(([a, b]) => [a, b]) };
}

export const WRITE_TOOLS_ACCESS: AiToolSpec[] = [
  {
    id: "write.update_access",
    kind: "write",
    domain: "staff",
    title: "Dostupni o‘zgartirish",
    description: "Foydalanuvchining roli, ruxsatlari yoki faolligini o‘zgartirish",
    method: "PATCH",
    anyOf: ["access.manage"],
    schema: z.object({
      user_id: z.coerce.number().int().positive(),
      role: z.string().trim().min(1).max(60).optional(),
      is_active: z.boolean().optional(),
      extra_role_keys: z.array(z.string().trim().min(1).max(80)).max(24).optional(),
      /** Beriladigan qo‘shimcha ruxsat kalitlari. */
      permissions: z.array(z.string().trim().min(1).max(180)).max(200).optional(),
      /** Olib tashlanadigan ruxsat kalitlari. */
      remove_permission_keys: z.array(z.string().trim().min(1).max(180)).max(200).optional()
    }),
    path: (p) => `/access/users/${pNum(p, "user_id")}`,
    body: (p) => {
      const clean = stripInternal(p);
      const body: Record<string, unknown> = {};
      for (const key of [
        "role",
        "is_active",
        "extra_role_keys",
        "permissions",
        "remove_permission_keys"
      ]) {
        if (clean[key] !== undefined) body[key] = clean[key];
      }
      return body;
    },
    preview: (p) => {
      const rows: Array<[string, string]> = [
        ["Foydalanuvchi", pStr(p, "_resolved_name") ?? `#${pNum(p, "user_id") ?? "?"}`]
      ];
      const role = pStr(p, "role");
      if (role) rows.push(["Yangi rol", role]);
      const active = p["is_active"];
      if (typeof active === "boolean")
        rows.push(["Holat", active ? "Faollashtiriladi" : "Bloklanadi"]);
      const permissions = Array.isArray(p.permissions) ? (p.permissions as string[]) : [];
      if (permissions.length) rows.push(["Beriladigan ruxsat", permissions.slice(0, 8).join(", ")]);
      const removed = Array.isArray(p.remove_permission_keys)
        ? (p.remove_permission_keys as string[])
        : [];
      if (removed.length) rows.push(["Olib tashlanadi", removed.slice(0, 8).join(", ")]);
      const extra = Array.isArray(p.extra_role_keys) ? (p.extra_role_keys as string[]) : [];
      if (extra.length) rows.push(["Qo‘shimcha rollar", extra.join(", ")]);
      return previewTable(
        "Dostup o‘zgarishi",
        "Tasdiqlangach ruxsatlar yangilanadi (auditga yoziladi)",
        rows
      );
    },
    format: () =>
      rawTable({
        title: "Dostup yangilandi",
        summary: "Ruxsatlar saqlandi va auditga yozildi",
        columns: ["Natija"],
        rows: [["Bajarildi"]]
      })
  },
  {
    id: "write.bonus_rule_active",
    kind: "write",
    domain: "staff",
    title: "Bonus qoidasini yoqish/o‘chirish",
    description: "Bonus qoidasini faollashtirish yoki vaqtincha to‘xtatish",
    method: "PATCH",
    anyOf: [],
    schema: z.object({
      bonus_rule_id: z.coerce.number().int().positive(),
      is_active: z.boolean(),
      title: z.string().trim().max(160).optional()
    }),
    path: (p) => `/bonus-rules/${pNum(p, "bonus_rule_id")}/active`,
    body: (p) => ({ is_active: Boolean(p.is_active) }),
    preview: (p) =>
      previewTable(
        "Bonus qoidasi",
        p.is_active === false ? "Qoida vaqtincha to‘xtatiladi" : "Qoida faollashtiriladi",
        [
          ["Qoida", pStr(p, "title") ?? `#${pNum(p, "bonus_rule_id") ?? "?"}`],
          ["Yangi holat", p.is_active === false ? "O‘chirilgan" : "Faol"]
        ]
      ),
    format: () =>
      rawTable({
        title: "Bonus qoidasi yangilandi",
        summary: "Holat o‘zgartirildi",
        columns: ["Natija"],
        rows: [["Bajarildi"]]
      })
  },
  {
    id: "write.delete_bonus_rule",
    kind: "write",
    domain: "staff",
    title: "Bonus qoidasini o‘chirish",
    description: "Bonus qoidasini arxivga o‘tkazish (soft-delete, tarix saqlanadi)",
    method: "DELETE",
    anyOf: [],
    schema: z.object({
      bonus_rule_id: z.coerce.number().int().positive(),
      title: z.string().trim().max(160).optional()
    }),
    path: (p) => `/bonus-rules/${pNum(p, "bonus_rule_id")}`,
    preview: (p) =>
      previewTable("Bonus qoidasini o‘chirish", "Qoida arxivga o‘tkaziladi", [
        ["Qoida", pStr(p, "title") ?? `#${pNum(p, "bonus_rule_id") ?? "?"}`],
        ["Natija", "Faol ro‘yxatdan chiqadi, tarix saqlanadi"],
        ["Qaytarish", "Keyinroq qayta faollashtirish mumkin"]
      ]),
    format: () =>
      rawTable({
        title: "Bonus qoidasi o‘chirildi",
        summary: "Qoida arxivga o‘tkazildi",
        columns: ["Natija"],
        rows: [["Bajarildi"]]
      })
  },
  {
    id: "write.cancel_task",
    kind: "write",
    domain: "tasks",
    title: "Vazifani bekor qilish",
    description: "Topshiriqni bekor qilish (web; bajarish mobil ilovada)",
    method: "POST",
    anyOf: ["staff.zadachi_spisok.delete"],
    schema: z.object({
      task_id: z.coerce.number().int().positive(),
      title: z.string().trim().max(200).optional()
    }),
    path: (p) => `/tasks/${pNum(p, "task_id")}/cancel`,
    preview: (p) =>
      previewTable("Vazifani bekor qilish", "Tasdiqlangach topshiriq bekor qilinadi", [
        ["Vazifa", pStr(p, "title") ?? `#${pNum(p, "task_id") ?? "?"}`],
        ["Natija", "Holat «Bekor qilindi» bo‘ladi"],
        ["Eslatma", "Bajarilgan vazifani bekor qilib bo‘lmaydi"]
      ]),
    format: () =>
      rawTable({
        title: "Vazifa bekor qilindi",
        summary: "Topshiriq holati yangilandi",
        columns: ["Natija"],
        rows: [["Bajarildi"]]
      })
  }
];
