import {
  buildPriceTypeLabelMap,
  priceTypeDisplayLabel,
  type PriceTypeEntryLike
} from "@/lib/price-type-label";

export type OrderDetailLabelSource = {
  price_type?: string | null;
  payment_method_label?: string | null;
  discount_sum?: string | null;
  discount_alert?: string | null;
  apply_bonus?: boolean;
  bonus_sum?: string | null;
  bonus_qty?: string | null;
  applied_bonus_rules_snapshot?: Array<{ name?: string | null }> | null;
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
  // Katalog/static nom topildi
  if (fromPrice && fromPrice !== raw) return fromPrice;
  if (fromPm) return fromPm;
  // Allaqachon odam o‘qiydigan nom (raqam emas)
  if (fromPrice && !/^\d+$/.test(fromPrice)) return fromPrice;
  return "—";
}

/**
 * Скидка maydoni: shablondagi kabi «Авто» / «Без скидки» (summa emas).
 * Qoida nomi API da yo‘q — rejim nomi.
 */
export function orderDetailDiscountModeLabel(data: OrderDetailLabelSource): string {
  if (parseDec(data.discount_sum) > 0) return "Авто";
  if ((data.discount_alert ?? "").trim()) return "Авто";
  return "Без скидки";
}

/**
 * Бонус maydoni: qoida nomlari yoki «Авто» / «Без бонуса».
 */
export function orderDetailBonusModeLabel(data: OrderDetailLabelSource): string {
  const names = (data.applied_bonus_rules_snapshot ?? [])
    .map((r) => (r.name ?? "").trim())
    .filter(Boolean);
  if (names.length > 0) return names.join(", ");
  if (data.apply_bonus || parseDec(data.bonus_sum) > 0 || parseDec(data.bonus_qty) > 0) {
    return "Авто";
  }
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
