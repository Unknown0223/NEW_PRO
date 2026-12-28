import type { HistorySection } from "@/lib/client-assignment-history-api";

export type ChangeLine = { label: string; from: string; to: string };

const EMPTY = "—";
const UNKNOWN = "неизвестно";

const DAY_LABELS: Record<number, string> = {
  1: "Пн",
  2: "Вт",
  3: "Ср",
  4: "Чт",
  5: "Пт",
  6: "Сб",
  7: "Вс"
};

const FIELD_LABELS: Record<string, string> = {
  region: "Область",
  district: "Район",
  city: "Город",
  neighborhood: "Махалля",
  zone: "Зона",
  category: "Категория",
  client_type_code: "Код типа",
  client_format: "Формат",
  sales_channel: "Канал продаж",
  warehouse_id: "Склад",
  cash_desk_id: "Касса",
  allow_order_with_debt: "Заказ в долг",
  allow_consignment: "Реализация",
  allow_consignment_with_debt: "Реализация в долг",
  product_category_ref: "Категория товара",
  credit_limit: "Кредитный лимит",
  price_type: "Тип цены",
  is_active: "Активен"
};

type Names = Record<string, string>;
type Slot = {
  slot: number;
  agent_id: number | null;
  expeditor_user_id: number | null;
  visit_weekdays: number[];
};

function personName(id: number | null | undefined, names: Names): string {
  if (id == null) return EMPTY;
  return names[`user:${id}`]?.trim() || `#${id}`;
}

function days(list: number[] | undefined): string {
  if (!list?.length) return EMPTY;
  return list.map((d) => DAY_LABELS[d] ?? String(d)).join(", ");
}

function asSlots(v: unknown): Slot[] {
  return Array.isArray(v) ? (v as Slot[]) : [];
}

/** Komanda: har bir slot uchun faqat o'zgargan agent / ekspeditor / kunlar. */
function teamLines(before: unknown | null, after: unknown, names: Names): ChangeLine[] {
  const b = new Map(asSlots(before).map((x) => [x.slot, x]));
  const a = new Map(asSlots(after).map((x) => [x.slot, x]));
  const slots = [...new Set([...b.keys(), ...a.keys()])].sort((x, y) => x - y);
  const out: ChangeLine[] = [];
  for (const slot of slots) {
    const prev = b.get(slot);
    const next = a.get(slot);
    const fields: Array<[string, string, string]> = [
      ["Агент", personName(prev?.agent_id, names), personName(next?.agent_id, names)],
      [
        "Экспедитор",
        personName(prev?.expeditor_user_id, names),
        personName(next?.expeditor_user_id, names)
      ],
      ["Дни визита", days(prev?.visit_weekdays), days(next?.visit_weekdays)]
    ];
    for (const [field, from, to] of fields) {
      if (before == null) {
        if (to !== EMPTY) out.push({ label: `Напр. ${slot} · ${field}`, from: UNKNOWN, to });
      } else if (from !== to) {
        out.push({ label: `Напр. ${slot} · ${field}`, from, to });
      }
    }
  }
  return out;
}

function tagNames(ids: unknown, names: Names): string {
  if (!Array.isArray(ids) || ids.length === 0) return EMPTY;
  return ids.map((id) => names[`tag:${id}`] ?? `#${id}`).join(", ");
}

function tagLines(before: unknown | null, after: unknown, names: Names): ChangeLine[] {
  const from = before == null ? UNKNOWN : tagNames(before, names);
  const to = tagNames(after, names);
  return from === to ? [] : [{ label: "Теги", from, to }];
}

function valueText(field: string, v: unknown, names: Names): string {
  if (v == null || v === "") return EMPTY;
  if (typeof v === "boolean") return v ? "Да" : "Нет";
  if (field === "warehouse_id" && typeof v === "number") {
    return names[`warehouse:${v}`] ?? `#${v}`;
  }
  if (field === "cash_desk_id" && typeof v === "number") {
    return names[`cash_desk:${v}`] ?? `#${v}`;
  }
  if (typeof v === "number") return v.toLocaleString("ru-RU");
  return String(v);
}

/** Skalyar bo'limlar (territoriya, kategoriya, ...): faqat o'zgargan maydonlar. */
function scalarLines(before: unknown | null, after: unknown, names: Names): ChangeLine[] {
  const b = (before ?? {}) as Record<string, unknown>;
  const a = (after ?? {}) as Record<string, unknown>;
  const fields = [...new Set([...Object.keys(b), ...Object.keys(a)])];
  const out: ChangeLine[] = [];
  for (const field of fields) {
    const label = FIELD_LABELS[field] ?? field;
    if (before == null) {
      out.push({ label, from: UNKNOWN, to: valueText(field, a[field], names) });
      continue;
    }
    const from = valueText(field, b[field], names);
    const to = valueText(field, a[field], names);
    if (from !== to) out.push({ label, from, to });
  }
  return out;
}

/**
 * «было → стало» qatorlari bo'lim bo'yicha. `before == null` — oldingi holat noma'lum (eski yozuv).
 */
export function describeSectionChange(
  section: HistorySection,
  before: unknown | null,
  after: unknown,
  names: Names
): ChangeLine[] {
  if (section === "team") return teamLines(before, after, names);
  if (section === "tags") return tagLines(before, after, names);
  return scalarLines(before, after, names);
}
