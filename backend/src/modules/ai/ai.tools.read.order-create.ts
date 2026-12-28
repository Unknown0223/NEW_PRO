/**
 * AI Assistant — zakaz yaratish uchun o‘qish tool’lari.
 *
 * `orders.create_context` — omborlar, agentlar, narx turlari (mijoz bo‘yicha kaskad).
 * `orders.create_catalog` — tanlangan mijoz/ombor uchun mahsulotlar.
 * `forLlm` katta javobni modelga kerakli maydonlargacha qisqartiradi.
 */
import { z } from "zod";
import { genericTable } from "./ai.format";
import { pNum, qs, type AiToolSpec } from "./ai.tool";

const ORDER_CREATE_READ_KEYS = [
  "orders.sozdanie.create",
  "orders.obmen.create",
  "orders.vozvrat_polki.create",
  "orders.vozvrat_po_zakazu.create"
];

function asRows(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value)
    ? value.filter((v): v is Record<string, unknown> => v != null && typeof v === "object")
    : [];
}

function pick(row: Record<string, unknown>, keys: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== null && row[k] !== "") out[k] = row[k];
  }
  return out;
}

function selectedQs(p: Record<string, unknown>): string {
  return qs({
    selected_client_id: pNum(p, "client_id"),
    selected_warehouse_id: pNum(p, "warehouse_id"),
    selected_agent_id: pNum(p, "agent_id")
  });
}

export function orderContextForLlm(payload: unknown): unknown {
  const root = (payload ?? {}) as Record<string, unknown>;
  return {
    warehouses: asRows(root.warehouses).map((w) => pick(w, ["id", "name"])),
    agents: asRows(root.users)
      .filter((u) => u.role === "agent")
      .map((u) => pick(u, ["id", "name", "login"])),
    price_types: Array.isArray(root.price_types) ? root.price_types : []
  };
}

export function orderCatalogForLlm(payload: unknown): unknown {
  const root = (payload ?? {}) as Record<string, unknown>;
  const products = asRows(root.products).filter((p) => p.is_blocked !== true);
  return {
    total: products.length,
    products: products.map((p) => pick(p, ["id", "name", "unit"]))
  };
}

export const READ_TOOLS_ORDER_CREATE: AiToolSpec[] = [
  {
    id: "orders.create_context",
    kind: "read",
    domain: "orders",
    title: "Zakaz uchun omborlar va agentlar",
    description:
      "Yangi zakaz yaratishdan oldin: mijozga mos omborlar (warehouses), agentlar va narx turlari. client_id bering.",
    method: "GET",
    anyOf: ORDER_CREATE_READ_KEYS,
    schema: z.object({
      client_id: z.coerce.number().int().positive().optional(),
      agent_id: z.coerce.number().int().positive().optional()
    }),
    path: (p) => `/orders/create-context${selectedQs(p)}`,
    forLlm: orderContextForLlm,
    format: (payload) =>
      genericTable((payload as Record<string, unknown> | null)?.warehouses ?? [], {
        title: "Omborlar",
        preferred: ["name"],
        maxRows: 30,
        source: "/orders/create-context"
      })
  },
  {
    id: "orders.create_catalog",
    kind: "read",
    domain: "orders",
    title: "Zakaz uchun mahsulotlar",
    description:
      "Tanlangan mijoz va ombor uchun zakazga qo‘shish mumkin bo‘lgan mahsulotlar (id, nom). client_id va warehouse_id bering.",
    method: "GET",
    anyOf: ORDER_CREATE_READ_KEYS,
    schema: z.object({
      client_id: z.coerce.number().int().positive().optional(),
      warehouse_id: z.coerce.number().int().positive().optional(),
      agent_id: z.coerce.number().int().positive().optional()
    }),
    path: (p) => `/orders/create-catalog${selectedQs(p)}`,
    forLlm: orderCatalogForLlm,
    format: (payload) =>
      genericTable((payload as Record<string, unknown> | null)?.products ?? [], {
        title: "Zakaz uchun mahsulotlar",
        preferred: ["sku", "name", "unit"],
        maxRows: 50,
        source: "/orders/create-catalog"
      })
  }
];
