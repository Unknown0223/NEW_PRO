/**
 * AI Assistant — rollar bo‘yicha amaliy yozish tool’lari (2-qism).
 *
 * Operator: zakaz yaratish (`write.create_order`).
 * Kassir: to‘lov qabul qilish (`write.create_payment`), tasdiqlash (`write.confirm_payment`).
 * Menejer: pivot hisobot saqlash (`write.save_pivot_report`).
 *
 * Har biri mavjud backend endpoint’iga foydalanuvchi JWT’si bilan boradi va
 * faqat preview → bir martalik tasdiq tokeni orqali bajariladi.
 */
import { z } from "zod";
import { previewColumns } from "./ai.answer.ux";
import { rawTable } from "./ai.format";
import { money, truncate } from "./ai.text";
import { pNum, pStr, stripInternal, type AiPreview, type AiToolSpec } from "./ai.tool";

function previewRow(label: string, value: string): [string, string] {
  return [label, value];
}

function previewTable(title: string, summary: string, rows: Array<[string, string]>): AiPreview {
  return { title, summary, columns: previewColumns(), rows: rows.map(([a, b]) => [a, b]) };
}

export const WRITE_TOOLS_OPS: AiToolSpec[] = [
  {
    id: "write.create_order",
    kind: "write",
    domain: "orders",
    title: "Buyurtma (zakaz) yaratish",
    description: "Mijoz uchun ombordan yangi buyurtma yaratish (mahsulotlar va miqdor bilan)",
    method: "POST",
    anyOf: ["orders.sozdanie.create"],
    schema: z.object({
      client_id: z.coerce.number().int().positive(),
      warehouse_id: z.coerce.number().int().positive(),
      agent_id: z.coerce.number().int().positive().optional(),
      price_type: z.string().trim().min(1).max(128).optional(),
      payment_method_ref: z.string().trim().max(64).optional(),
      is_consignment: z.boolean().optional(),
      comment: z.string().max(4000).optional(),
      items: z
        .array(
          z.object({
            product_id: z.coerce.number().int().positive(),
            qty: z.coerce.number().positive()
          })
        )
        .min(1)
        .max(300)
    }),
    path: () => "/orders",
    body: (p) => {
      const clean = stripInternal(p);
      return {
        client_id: clean.client_id,
        warehouse_id: clean.warehouse_id,
        agent_id: clean.agent_id ?? null,
        price_type: clean.price_type ?? undefined,
        payment_method_ref: clean.payment_method_ref ?? undefined,
        is_consignment: clean.is_consignment ?? undefined,
        comment: clean.comment ?? undefined,
        items: clean.items
      };
    },
    preview: (p) => {
      const items = Array.isArray(p.items) ? (p.items as Array<{ product_id?: unknown; qty?: unknown }>) : [];
      const itemsText = items
        .slice(0, 5)
        .map((i) => `#${i.product_id} × ${i.qty}`)
        .join(", ");
      const more = items.length > 5 ? ` (+${items.length - 5})` : "";
      const rows: Array<[string, string]> = [
        previewRow("Mijoz", pStr(p, "_client_name") ?? `#${pNum(p, "client_id") ?? "?"}`),
        previewRow("Ombor", pStr(p, "_warehouse_name") ?? `#${pNum(p, "warehouse_id") ?? "?"}`),
        previewRow("Tovarlar", `${items.length} ta: ${itemsText}${more}`)
      ];
      if (pStr(p, "price_type")) rows.push(previewRow("Narx turi", pStr(p, "price_type")!));
      if (pStr(p, "comment")) rows.push(previewRow("Izoh", truncate(pStr(p, "comment")!, 80)));
      return previewTable("Yangi buyurtma", "Tasdiqlangach buyurtma yaratiladi", rows);
    },
    format: (payload) => {
      const row = (payload ?? {}) as Record<string, unknown>;
      return rawTable({
        title: "Buyurtma yaratildi",
        summary: `Buyurtma #${row.number ?? row.id ?? ""} muvaffaqiyatli yaratildi`,
        columns: ["ID", "Raqam", "Holat", "Summa"],
        rows: [
          [
            String(row.id ?? "—"),
            String(row.number ?? "—"),
            String(row.status ?? "—"),
            row.total_amount != null ? money(Number(row.total_amount)) : "—"
          ]
        ]
      });
    }
  },
  {
    id: "write.create_payment",
    kind: "write",
    domain: "payments",
    title: "To‘lov qabul qilish",
    description: "Mijozdan kassa bo‘yicha yangi to‘lov kiritish",
    method: "POST",
    anyOf: ["cash.oplaty_klientov.create"],
    schema: z.object({
      client_id: z.coerce.number().int().positive(),
      amount: z.coerce.number().positive(),
      payment_type: z.string().trim().min(1).max(64).default("cash"),
      cash_desk_id: z.coerce.number().int().positive().optional(),
      order_id: z.coerce.number().int().positive().optional(),
      ledger_agent_id: z.coerce.number().int().positive().optional(),
      paid_at: z.string().trim().max(40).optional(),
      note: z.string().max(2000).optional()
    }),
    path: () => "/payments",
    body: (p) => {
      const clean = stripInternal(p);
      return {
        client_id: clean.client_id,
        amount: clean.amount,
        payment_type: clean.payment_type ?? "cash",
        cash_desk_id: clean.cash_desk_id ?? null,
        order_id: clean.order_id ?? null,
        ledger_agent_id: clean.ledger_agent_id ?? null,
        paid_at: clean.paid_at ?? undefined,
        note: clean.note ?? undefined
      };
    },
    preview: (p) => {
      const rows: Array<[string, string]> = [
        previewRow("Mijoz", pStr(p, "_client_name") ?? `#${pNum(p, "client_id") ?? "?"}`),
        previewRow("Summa", money(pNum(p, "amount"))),
        previewRow("To‘lov turi", pStr(p, "payment_type") ?? "cash")
      ];
      if (pNum(p, "cash_desk_id")) rows.push(previewRow("Kassa", `#${pNum(p, "cash_desk_id")}`));
      if (pNum(p, "order_id")) rows.push(previewRow("Buyurtma", `#${pNum(p, "order_id")}`));
      if (pStr(p, "note")) rows.push(previewRow("Izoh", truncate(pStr(p, "note")!, 80)));
      return previewTable("Yangi to‘lov", "Tasdiqlangach kassa to‘lovi yaratiladi", rows);
    },
    format: (payload) => {
      const row = (payload ?? {}) as Record<string, unknown>;
      return rawTable({
        title: "To‘lov kiritildi",
        summary: `To‘lov #${row.number ?? row.id ?? ""} saqlandi`,
        columns: ["ID", "Summa", "Turi", "Holat"],
        rows: [
          [
            String(row.id ?? "—"),
            row.amount != null ? money(Number(row.amount)) : "—",
            String(row.payment_type ?? "—"),
            String(row.status ?? "—")
          ]
        ]
      });
    }
  },
  {
    id: "write.confirm_payment",
    kind: "write",
    domain: "payments",
    title: "To‘lovni tasdiqlash",
    description: "Kutilayotgan mijoz to‘lovini kassa tomonidan tasdiqlash",
    method: "POST",
    anyOf: ["cash.oplaty_klientov.approve"],
    schema: z.object({
      payment_id: z.coerce.number().int().positive()
    }),
    path: (p) => `/payments/${pNum(p, "payment_id")}/confirm`,
    body: () => ({}),
    preview: (p) =>
      previewTable("To‘lov tasdiqlanadi", "Tasdiqlangach to‘lov kassa hisobiga o‘tadi", [
        previewRow("To‘lov ID", `#${pNum(p, "payment_id") ?? "?"}`)
      ]),
    format: () =>
      rawTable({
        title: "To‘lov tasdiqlandi",
        summary: "To‘lov muvaffaqiyatli tasdiqlandi",
        columns: ["Natija"],
        rows: [["Tasdiqlandi"]]
      })
  },
  {
    id: "write.save_pivot_report",
    kind: "write",
    domain: "sales",
    title: "Pivot hisobot saqlash",
    description: "Hisobot konstruktorida (pivot) yangi hisobot shablonini saqlash",
    method: "POST",
    anyOf: ["reports.pivot.view", "reports.prodazhi.view"],
    schema: z.object({
      name: z.string().trim().min(1).max(160),
      config: z.record(z.unknown())
    }),
    path: () => "/reports/report-builder/saved",
    body: (p) => ({
      name: pStr(p, "name") ?? "Hisobot",
      config: (p.config ?? {}) as Record<string, unknown>
    }),
    preview: (p) =>
      previewTable("Yangi pivot hisobot", "Tasdiqlangach saqlangan hisobotlarga qo‘shiladi", [
        previewRow("Nomi", pStr(p, "name") ?? "")
      ]),
    format: (payload) => {
      const row = (payload ?? {}) as Record<string, unknown>;
      return rawTable({
        title: "Pivot hisobot saqlandi",
        summary: `«${row.name ?? "Hisobot"}» saqlandi`,
        columns: ["ID", "Nomi"],
        rows: [[String(row.id ?? "—"), String(row.name ?? "—")]]
      });
    }
  }
];
