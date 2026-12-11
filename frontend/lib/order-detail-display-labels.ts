import {
  buildPriceTypeLabelMap,
  priceTypeDisplayLabel,
  type PriceTypeEntryLike
} from "@/lib/price-type-label";

export type OrderDetailLabelItem = {
  is_bonus?: boolean;
  discount_pct?: string | null;
  product_id?: number;
  qty?: string | null;
  total?: string | null;
  name?: string | null;
};

export type OrderDetailLabelSource = {
  price_type?: string | null;
  payment_method_label?: string | null;
  discount_sum?: string | null;
  discount_alert?: string | null;
  apply_bonus?: boolean;
  bonus_sum?: string | null;
  bonus_qty?: string | null;
  applied_bonus_rules_snapshot?: Array<{ name?: string | null; type?: string | null }> | null;
  items?: OrderDetailLabelItem[] | null;
  agent_name?: string | null;
  agent_display?: string | null;
  agent_code?: string | null;
};

function parseDec(s: string | null | undefined): number {
  if (s == null || s === "") return 0;
  const n = Number.parseFloat(String(s).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

/** «Тип цены» — katalogdagi nom (id/kod/raqam emas). */
export function orderDetailPriceTypeName(
  data: OrderDetailLabelSource,
  priceTypeEntries?: PriceTypeEntryLike[] | null
): string {
  const map = buildPriceTypeLabelMap(priceTypeEntries);
  const raw = (data.price_type ?? "").trim();
  const fromPrice = priceTypeDisplayLabel(raw, map).trim();
  const fromPm = (data.payment_method_label ?? "").trim();
  if (fromPrice && fromPrice !== raw) return fromPrice;
  if (fromPm) return fromPm;
  if (fromPrice && !/^\d+$/.test(fromPrice)) return fromPrice;
  return "—";
}

function hasAutoDiscountRule(
  snapshot: OrderDetailLabelSource["applied_bonus_rules_snapshot"]
): boolean {
  return (snapshot ?? []).some((r) => (r.type ?? "").toLowerCase() === "discount");
}

function hasLineDiscount(items: OrderDetailLabelItem[] | null | undefined): boolean {
  return (items ?? []).some((i) => !i.is_bonus && parseDec(i.discount_pct) > 0);
}

/**
 * Скидка: «Авто» / «Ручной» / «Без скидки».
 * `not_applied` — agent skidkani o‘chirgan (Без).
 */
export function orderDetailDiscountModeLabel(data: OrderDetailLabelSource): string {
  const alert = (data.discount_alert ?? "").trim();
  if (alert === "not_applied") return "Без скидки";
  if (hasAutoDiscountRule(data.applied_bonus_rules_snapshot)) return "Авто";
  if (parseDec(data.discount_sum) > 0) return "Авто";
  if (hasLineDiscount(data.items)) return "Ручной";
  // kassa/bonus to‘siq — avto urinilgan
  if (alert) return "Авто";
  return "Без скидки";
}

function hasAutoBonusRule(
  snapshot: OrderDetailLabelSource["applied_bonus_rules_snapshot"]
): boolean {
  return (snapshot ?? []).some((r) => {
    const t = (r.type ?? "").toLowerCase();
    return t === "qty" || t === "sum" || t === "bonus";
  });
}

/**
 * Бонус: «Авто» / «Ручной» / «Без бонуса» (qoida nomi emas).
 */
export function orderDetailBonusModeLabel(data: OrderDetailLabelSource): string {
  const hasBonusLines = (data.items ?? []).some((i) => Boolean(i.is_bonus));
  if (hasAutoBonusRule(data.applied_bonus_rules_snapshot)) return "Авто";
  if (data.apply_bonus && (parseDec(data.bonus_sum) > 0 || parseDec(data.bonus_qty) > 0)) {
    return "Авто";
  }
  if (data.apply_bonus && hasBonusLines) return "Авто";
  if (hasBonusLines) return "Ручной";
  if (data.apply_bonus) return "Авто";
  return "Без бонуса";
}

/** Agent — faqat nom (picker-labels). */
export function orderDetailAgentName(data: OrderDetailLabelSource): string {
  const name = (data.agent_name ?? "").trim();
  if (name) return name;
  const display = (data.agent_display ?? "").trim();
  if (display) return display;
  return "—";
}

export type OrderSummaryProductRow = {
  key: string;
  productId: number | null;
  name: string;
  qty: number;
  total: number;
};

/** O‘ng «Итог» — bir xil mahsulot qatorlarini birlashtirib ko‘rsatish. */
export function buildOrderSummaryProductRows(
  items: OrderDetailLabelItem[] | null | undefined
): OrderSummaryProductRow[] {
  const map = new Map<string, OrderSummaryProductRow>();
  for (const item of items ?? []) {
    if (item.is_bonus) continue;
    const productId = item.product_id ?? null;
    const name = (item.name ?? "").trim() || "—";
    const key = productId != null ? `p:${productId}` : `n:${name}`;
    const qty = parseDec(item.qty);
    const total = parseDec(item.total);
    const prev = map.get(key);
    if (!prev) {
      map.set(key, { key, productId, name, qty, total });
    } else {
      prev.qty += qty;
      prev.total += total;
    }
  }
  return [...map.values()];
}
