/**
 * Sotish tip/sena katalogi: faqat 4 ta.
 * Naxt / Terminal / Перечисление / Qarzdorlik 2025.
 * SD import d0_* va konsignatsiya nusxalari o‘chiriladi (active=false).
 */

export const STANDARD_SALE_PRICE_NAXT = "Naxt";
export const STANDARD_SALE_PRICE_TERMINAL = "Terminal";
export const STANDARD_SALE_PRICE_PERECHISLENIYE = "Перечисление";
export const STANDARD_SALE_PRICE_QARZDORLIK = "Qarzdorlik 2025";

export const STANDARD_SALE_PRICE_TYPE_NAMES = [
  STANDARD_SALE_PRICE_NAXT,
  STANDARD_SALE_PRICE_TERMINAL,
  STANDARD_SALE_PRICE_PERECHISLENIYE,
  STANDARD_SALE_PRICE_QARZDORLIK
] as const;

export type StandardSalePriceCanonical =
  (typeof STANDARD_SALE_PRICE_TYPE_NAMES)[number];

export type PriceTypeEntryLike = {
  id: string;
  name: string;
  code?: string | null;
  kind?: string | null;
  active?: boolean;
  payment_method_id?: string | null;
};

function normKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Id/code/name → 4 ta standart dan biri, aks holda null (o‘chiriladi).
 */
export function classifySalePriceTypeCanonical(
  entry: Pick<PriceTypeEntryLike, "id" | "name" | "code">
): StandardSalePriceCanonical | null {
  const id = String(entry.id ?? "").trim();
  const code = String(entry.code ?? "").trim();
  const name = String(entry.name ?? "").trim();
  const blobs = [id, code, name].filter(Boolean).map(normKey);

  for (const key of blobs) {
    if (
      key === "qarzdorlik 2025" ||
      key === "d0 2" ||
      key === "d0_2" ||
      key === "pt-d0_2" ||
      key === "pt d0 2" ||
      key === "консигнация 4" ||
      key === "консигнация_4"
    ) {
      return STANDARD_SALE_PRICE_QARZDORLIK;
    }
  }

  for (const key of blobs) {
    if (
      key === "перечисление" ||
      key === "perechisleniye" ||
      key === "perechisleniya" ||
      key === "perecheniye" ||
      key === "pereches" ||
      key === "d0 10" ||
      key === "d0_10" ||
      key === "pt-d0_10"
    ) {
      return STANDARD_SALE_PRICE_PERECHISLENIYE;
    }
  }

  for (const key of blobs) {
    if (key === "terminal" || key === "d0 3" || key === "d0_3" || key === "pt-d0_3") {
      return STANDARD_SALE_PRICE_TERMINAL;
    }
  }

  for (const key of blobs) {
    if (
      key === "naxt" ||
      key === "naqd" ||
      key === "наличные" ||
      key === "наличка" ||
      key === "cash" ||
      key === "naxt b" ||
      key === "naxtb" ||
      key === "naxt b2" ||
      key === "накд 4" ||
      key === "нақд 4" ||
      key === "d0 1" ||
      key === "d0_1" ||
      key === "d0 17" ||
      key === "d0_17" ||
      key === "d0 6" ||
      key === "d0_6" ||
      key === "pt-d0_1" ||
      key === "pt-d0_17" ||
      key === "pt-d0_6"
    ) {
      return STANDARD_SALE_PRICE_NAXT;
    }
  }

  return null;
}

export type Standard4PricePlan = {
  /** Active qoldiriladigan 4 ta (yoki kamroq) id. */
  keepIds: string[];
  /** active=false qilinadigan sale qatorlar. */
  deactivateIds: string[];
  /** Nom/payment_method_id ni standartga keltirish. */
  normalize: Array<{
    id: string;
    name: StandardSalePriceCanonical;
    payment_method_id?: string;
  }>;
};

/**
 * Sale tip/senalarni 4 ta standartga yig‘adi.
 * Har bir canonical uchun bitta eng yaxshi yozuv saqlanadi; qolganlari o‘chiriladi.
 */
export function planStandard4SalePriceTypes(
  entries: ReadonlyArray<PriceTypeEntryLike>,
  paymentIds: {
    naxtId: string;
    terminalId: string;
    perechisleniyeId: string;
  }
): Standard4PricePlan {
  const sale = entries.filter((e) => {
    const kind = String(e.kind ?? "sale").toLowerCase();
    return kind === "sale" || kind === "";
  });

  const byCanon = new Map<StandardSalePriceCanonical, PriceTypeEntryLike[]>();
  const deactivateIds: string[] = [];

  for (const e of sale) {
    if (!e.id) continue;
    const canon = classifySalePriceTypeCanonical(e);
    if (!canon) {
      if (e.active !== false) deactivateIds.push(e.id);
      continue;
    }
    const list = byCanon.get(canon) ?? [];
    list.push(e);
    byCanon.set(canon, list);
  }

  const preferScore = (e: PriceTypeEntryLike, canon: StandardSalePriceCanonical): number => {
    let s = 0;
    if (e.active !== false) s += 10;
    const n = normKey(e.name);
    if (n === normKey(canon)) s += 5;
    // SD pt-d0_* nusxalaridan ko‘ra asl UUID afzal (Qarzdorlik bundan mustasno).
    if (canon === STANDARD_SALE_PRICE_QARZDORLIK) {
      if (e.id === "pt-d0_2" || normKey(e.code ?? "") === "d0_2") s += 8;
    } else if (!e.id.startsWith("pt-d0_")) {
      s += 4;
    }
    return s;
  };

  const payFor = (canon: StandardSalePriceCanonical): string => {
    if (canon === STANDARD_SALE_PRICE_TERMINAL) return paymentIds.terminalId;
    if (canon === STANDARD_SALE_PRICE_PERECHISLENIYE) return paymentIds.perechisleniyeId;
    if (canon === STANDARD_SALE_PRICE_QARZDORLIK) return paymentIds.perechisleniyeId;
    return paymentIds.naxtId;
  };

  const keepIds: string[] = [];
  const normalize: Standard4PricePlan["normalize"] = [];

  for (const canon of STANDARD_SALE_PRICE_TYPE_NAMES) {
    const list = byCanon.get(canon) ?? [];
    if (list.length === 0) continue;
    const sorted = [...list].sort(
      (a, b) => preferScore(b, canon) - preferScore(a, canon)
    );
    const winner = sorted[0];
    keepIds.push(winner.id);
    const wantPay = payFor(canon);
    const needName = winner.name.trim() !== canon;
    const needPay = String(winner.payment_method_id ?? "") !== wantPay;
    const needActive = winner.active === false;
    // Qarzdorlik comment har doim normalize orqali yoziladi (bo‘sh qolmasin).
    const needQarzComment = canon === STANDARD_SALE_PRICE_QARZDORLIK;
    if (needName || needPay || needActive || needQarzComment) {
      normalize.push({
        id: winner.id,
        name: canon,
        payment_method_id: wantPay
      });
    }
    for (const dup of sorted.slice(1)) {
      if (dup.active !== false) deactivateIds.push(dup.id);
    }
  }

  return { keepIds, deactivateIds: [...new Set(deactivateIds)], normalize };
}
