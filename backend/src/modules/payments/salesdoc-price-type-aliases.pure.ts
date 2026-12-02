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

/** SalesDoc katalogda d0_2 ba’zan «Консигнация_4» deb keladi — baribir Qarzdorlik 2025. */
const QARZDORLIK_NAME_RE = /qarzdorlik\s*2025|консигнация_4/i;

/** Id yoki allaqachon resolve qilingan nom bo‘yicha Перечисление override. */
export function resolveSalesDocPriceTypePaymentOverride(
  priceTypeIdOrName: string | null | undefined
): SalesDocPriceTypePaymentOverride | null {
  const raw = (priceTypeIdOrName ?? "").trim();
  if (!raw) return null;
  const byId = SALESDOC_PRICE_TYPE_PAYMENT_OVERRIDES[raw];
  if (byId) return byId;
  if (QARZDORLIK_NAME_RE.test(raw)) return SALESDOC_PRICE_TYPE_PAYMENT_OVERRIDES.d0_2;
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

/**
 * SD kassa `currency` / tip/sena nomi → to‘lov usuli **nomi** (1:1).
 * Faqat Qarzdorlik 2025 → Перечисление (konsignatsiya override).
 * Qolganlari: Naxt, Terminal, Naxt_B, Консигнация, Pereches.
 */
export function resolveSalesDocPaymentTypeLabel(
  currencyOrKind: string | null | undefined
): string | null {
  const raw = (currencyOrKind ?? "").trim();
  if (!raw) return null;
  const o = resolveSalesDocPriceTypePaymentOverride(raw);
  if (o) return o.paymentMethodName;

  const key = raw
    .toLowerCase()
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Avval konsignatsiya nomlari (d0_18 katalogda «Консигнация_E» bo‘lishi mumkin)
  if (key.startsWith("консигнация") || key.startsWith("konsignatsiya")) {
    return "Консигнация";
  }
  if (key === "naxt b" || key === "naxt b2" || key === "naxtb") return "Naxt_B";
  if (key === "terminal" || key === "d0 3") return "Terminal";
  if (key === "perecheniye" || key === "pereches" || key === "d0 10") return "Pereches";
  // Naxt oilasi (SD «Naxt» / «NAXT» / «Наличные»)
  if (
    key === "naxt" ||
    key === "naqd" ||
    key === "наличные" ||
    key === "наличка" ||
    key === "cash" ||
    key === "d0 1" ||
    key === "d0 17" ||
    key === "eski qarz" ||
    key === "ruchnoy" ||
    key === "d0 5" ||
    key === "d0 15"
  ) {
    return "Naxt";
  }
  return null;
}

/** Canonical to‘lov nomi bo‘yicha katalogdan id (yo‘q bo‘lsa null). */
export function matchSalesDocPaymentMethodId(
  canonicalName: string | null | undefined,
  methods: ReadonlyArray<{ id: string; name: string; active?: boolean }>
): string | null {
  const want = (canonicalName ?? "").trim().toLowerCase();
  if (!want) return null;
  const active = methods.filter((m) => m.active !== false);
  const pools = [active, methods];
  for (const pool of pools) {
    const hit = pool.find((m) => m.name.trim().toLowerCase() === want);
    if (hit) return hit.id;
  }
  return null;
}
