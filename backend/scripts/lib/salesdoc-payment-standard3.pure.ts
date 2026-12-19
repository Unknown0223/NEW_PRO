/**
 * SalesDoc baza import: faqat 3 to‘lov usuli katalogda.
 * Ma’lumot: Qarzdorlik 2025 → Перечисление; qolgan hammasi → Naxt.
 */

export const STANDARD_PAYMENT_NAXT = "Naxt";
export const STANDARD_PAYMENT_TERMINAL = "Terminal";
export const STANDARD_PAYMENT_PERECHISLENIYE = "Перечисление";

export const STANDARD_PAYMENT_METHOD_NAMES = [
  STANDARD_PAYMENT_NAXT,
  STANDARD_PAYMENT_TERMINAL,
  STANDARD_PAYMENT_PERECHISLENIYE
] as const;

/** Katalogda o‘chiriladigan ortiqcha SD usullari. */
export const EXTRA_PAYMENT_METHOD_NAMES = [
  "Naxt_B",
  "Pereches",
  "Консигнация",
  "Наличные",
  "Наличка"
] as const;

/**
 * Mavjud payment_type → standart ustun.
 * Перечисление saqlanadi; Terminal/Naxt_B/Pereches/Консигнация/kodlar → Naxt.
 * Noma’lum junk (Excel/SD выравнивание) → null (tegılmaydi).
 */
export function collapsePaymentTypeToStandard3(
  paymentType: string | null | undefined
): "Naxt" | "Перечисление" | null {
  const raw = (paymentType ?? "").trim();
  if (!raw) return null;
  const key = raw
    .toLowerCase()
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (
    key === "перечисление" ||
    key === "perechisleniye" ||
    key === "qarzdorlik 2025" ||
    key === "d0 2" ||
    key === "консигнация 4"
  ) {
    return STANDARD_PAYMENT_PERECHISLENIYE;
  }

  if (
    key === "naxt" ||
    key === "naqd" ||
    key === "наличные" ||
    key === "наличка" ||
    key === "cash" ||
    key === "terminal" ||
    key === "d0 3" ||
    key === "naxt b" ||
    key === "naxt b2" ||
    key === "naxtb" ||
    key === "pereches" ||
    key === "perecheniye" ||
    key === "d0 10" ||
    key === "d0 1" ||
    key === "d0 17" ||
    key === "d0 5" ||
    key === "d0 15" ||
    key === "eski qarz" ||
    key === "ruchnoy" ||
    key === "001" ||
    key === "002" ||
    key === "003" ||
    key === "004" ||
    key.startsWith("консигнация") ||
    key.startsWith("konsignatsiya")
  ) {
    return STANDARD_PAYMENT_NAXT;
  }

  return null;
}

/** payment_method_ref (id/code) → Naxt yoki Перечисление id. */
export function collapsePaymentMethodRefToStandard3(
  ref: string | null | undefined,
  ids: {
    naxtId: string;
    perechisleniyeId: string;
    collapseToNaxtIds: ReadonlySet<string>;
  }
): string | null {
  const raw = (ref ?? "").trim();
  if (!raw) return null;
  if (raw === ids.perechisleniyeId || raw === "pm-perechisleniye") {
    return ids.perechisleniyeId;
  }
  if (raw === ids.naxtId) return ids.naxtId;
  if (ids.collapseToNaxtIds.has(raw)) return ids.naxtId;

  const byName = collapsePaymentTypeToStandard3(raw);
  if (byName === STANDARD_PAYMENT_PERECHISLENIYE) return ids.perechisleniyeId;
  if (byName === STANDARD_PAYMENT_NAXT) return ids.naxtId;
  return null;
}

export function planDeactivateExtraPaymentMethods(
  methods: Array<{ id: string; name: string; active?: boolean }>
): Array<{ id: string; name: string }> {
  const extra = new Set(EXTRA_PAYMENT_METHOD_NAMES.map((n) => n.toLowerCase()));
  const out: Array<{ id: string; name: string }> = [];
  for (const m of methods) {
    if (m.active === false) continue;
    if (!extra.has(m.name.trim().toLowerCase())) continue;
    out.push({ id: m.id, name: m.name });
  }
  return out;
}

/**
 * Zakaz `price_type` → tizim sharti.
 * Faqat «Qarzdorlik 2025» alohida; Naxt_B / Perecheniye / Консигнация / Наличные / …
 * hammasi «Naxt».
 */
export function collapseOrderPriceTypeToNaxtOrQarzdorlik(
  priceType: string | null | undefined
): "Qarzdorlik 2025" | "Naxt" | null {
  const raw = (priceType ?? "").trim();
  if (!raw) return "Naxt";
  const key = raw
    .toLowerCase()
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (
    key === "qarzdorlik 2025" ||
    key === "d0 2" ||
    key === "d0_2" ||
    key === "pt-d0_2" ||
    key === "консигнация 4" ||
    key === "консигнация_4"
  ) {
    return "Qarzdorlik 2025";
  }

  // SD chiqindi / align — tegilmaydi
  if (key.includes("выравнивание") || key.includes("align") || key.startsWith("sd ")) {
    return null;
  }

  return "Naxt";
}
