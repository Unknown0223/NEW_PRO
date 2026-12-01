/**
 * SalesDoc buyPrices da yo‘q, lekin sale-lines da uchraydigan tip/sena.
 * Andijon / Namangan / Qoqon kassa kartasi ustunlari bilan moslash.
 */
export const SALESDOC_PRICE_TYPE_ALIASES: Readonly<Record<string, string>> = {
  d0_2: "Qarzdorlik 2025",
  d0_10: "Perecheniye",
  d0_18: "Naxt B2"
};

/** Перечисление to‘lov usuli (konsignatsiya / bank). */
export const SALESDOC_PERECHISLENIYE_PAYMENT_ID = "pm-perechisleniye";
export const SALESDOC_PERECHISLENIYE_PAYMENT_NAME = "Перечисление";

export type SalesDocPriceTypePaymentOverride = {
  /** Tip/sena ko‘rinadigan nom (kassa kartasi). */
  priceTypeName: string;
  paymentMethodId: string;
  paymentMethodName: string;
  /** Order + spravochnik comment. */
  comment: string;
  isConsignment: boolean;
};

/**
 * Qarzdorlik 2025 — faqat konsignatsiya → Перечисление holati.
 * Naxt/terminal katalogiga qo‘shilmaydi.
 */
export const SALESDOC_PRICE_TYPE_PAYMENT_OVERRIDES: Readonly<
  Record<string, SalesDocPriceTypePaymentOverride>
> = {
  d0_2: {
    priceTypeName: "Qarzdorlik 2025",
    paymentMethodId: SALESDOC_PERECHISLENIYE_PAYMENT_ID,
    paymentMethodName: SALESDOC_PERECHISLENIYE_PAYMENT_NAME,
    comment: "Qarzdorlik 2025",
    isConsignment: true
  }
};

export function resolveSalesDocPriceTypeName(
  id: string,
  known: ReadonlyMap<string, string> | Readonly<Record<string, string>>
): string {
  const key = id.trim();
  if (!key) return key;
  if (known instanceof Map) {
    const hit = known.get(key);
    if (hit) return hit;
  } else {
    const hit = Object.prototype.hasOwnProperty.call(known, key)
      ? (known as Record<string, string>)[key]
      : undefined;
    if (hit) return hit;
  }
  return SALESDOC_PRICE_TYPE_ALIASES[key] ?? key;
}

/** Id yoki allaqachon resolve qilingan nom bo‘yicha Перечисление override. */
export function resolveSalesDocPriceTypePaymentOverride(
  priceTypeIdOrName: string | null | undefined
): SalesDocPriceTypePaymentOverride | null {
  const raw = (priceTypeIdOrName ?? "").trim();
  if (!raw) return null;
  const byId = SALESDOC_PRICE_TYPE_PAYMENT_OVERRIDES[raw];
  if (byId) return byId;
  const aliasName = SALESDOC_PRICE_TYPE_ALIASES[raw];
  if (aliasName) {
    const hit = Object.values(SALESDOC_PRICE_TYPE_PAYMENT_OVERRIDES).find(
      (o) => o.priceTypeName === aliasName
    );
    if (hit) return hit;
  }
  const byName = Object.values(SALESDOC_PRICE_TYPE_PAYMENT_OVERRIDES).find(
    (o) => o.priceTypeName === raw || o.comment === raw
  );
  return byName ?? null;
}

/** Import/repair: tip/sena → price_type + to‘lov + konsignatsiya + comment. */
export function salesDocOrderPaymentFieldsFromPriceType(input: {
  priceTypeId?: string | null;
  resolvedPriceTypeName?: string | null;
  fallbackComment?: string | null;
  defaultPaymentMethodId?: string;
}): {
  priceType: string | null;
  paymentMethodRef: string;
  isConsignment: boolean;
  comment: string | null;
} {
  const defaultPay = input.defaultPaymentMethodId ?? "pm-naxt";
  const resolvedName = (input.resolvedPriceTypeName ?? "").trim() || null;
  const override =
    resolveSalesDocPriceTypePaymentOverride(input.priceTypeId) ??
    resolveSalesDocPriceTypePaymentOverride(resolvedName);
  if (!override) {
    return {
      priceType: resolvedName,
      paymentMethodRef: defaultPay,
      isConsignment: false,
      comment: (input.fallbackComment ?? "").trim() || null
    };
  }
  return {
    priceType: override.priceTypeName,
    paymentMethodRef: override.paymentMethodId,
    isConsignment: override.isConsignment,
    comment: override.comment
  };
}
