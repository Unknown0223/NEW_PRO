/**
 * AI Assistant — dostup va bonus qoidalari bo‘yicha o‘qish tool’lari.
 *
 * Bu ikki bo‘lim ilgari yordamchi uchun «ko‘r» edi: foydalanuvchi «kim qanday
 * ruxsatga ega?» yoki «bonus qoidalari qanday?» deb so‘rasa javob yo‘q edi.
 */
import { z } from "zod";
import { pickRows, rawTable } from "./ai.format";
import { qs } from "./ai.tool";
import type { AiToolSpec } from "./ai.tool";

function cell(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  if (value === undefined || value === null || value === "") return "—";
  return String(value);
}

function userName(row: Record<string, unknown>): string {
  const name = row.name ?? row.fio ?? [row.first_name, row.last_name].filter(Boolean).join(" ");
  return String(name ?? row.login ?? `#${row.id ?? "?"}`).trim() || "—";
}

export const READ_TOOLS_ACCESS: AiToolSpec[] = [
  {
    id: "access.users",
    kind: "read",
    domain: "staff",
    title: "Dostup: foydalanuvchilar",
    description: "Kim qanday rol va ruxsatga ega (faol/bloklangan)",
    method: "GET",
    anyOf: [],
    schema: z.object({
      search: z.string().trim().max(120).optional(),
      page: z.coerce.number().int().min(1).max(1000).optional(),
      limit: z.coerce.number().int().min(1).max(100).optional()
    }),
    path: (p) => `/access/users${qs({ ...p, limit: p.limit ?? 30, include_counts: "false" })}`,
    format: (payload) => {
      const rows = pickRows(payload);
      return rawTable({
        title: "Dostup: foydalanuvchilar",
        summary: `${rows.length} ta foydalanuvchi`,
        columns: ["Foydalanuvchi", "Login", "Rol", "Holat"],
        rows: rows.map((row) => [
          userName(row),
          cell(row, "login"),
          cell(row, "role"),
          row.is_active === false ? "Bloklangan" : "Faol"
        ]),
        source: "/access/users"
      });
    }
  },
  {
    id: "bonus.rules",
    kind: "read",
    domain: "staff",
    title: "Bonus qoidalari",
    description: "Bonus qoidalari ro‘yxati: nomi, turi, holati",
    method: "GET",
    anyOf: [],
    schema: z.object({
      search: z.string().trim().max(120).optional(),
      is_active: z.enum(["true", "false"]).optional(),
      page: z.coerce.number().int().min(1).max(1000).optional(),
      limit: z.coerce.number().int().min(1).max(100).optional()
    }),
    path: (p) => `/bonus-rules${qs({ ...p, limit: p.limit ?? 30 })}`,
    format: (payload) => {
      const rows = pickRows(payload);
      return rawTable({
        title: "Bonus qoidalari",
        summary: `${rows.length} ta qoida`,
        columns: ["ID", "Nomi", "Turi", "Holat"],
        rows: rows.map((row) => [
          cell(row, "id"),
          String(row.name ?? "—").slice(0, 60),
          cell(row, "type"),
          row.is_active === false ? "O‘chirilgan" : "Faol"
        ]),
        source: "/bonus-rules"
      });
    }
  }
];
