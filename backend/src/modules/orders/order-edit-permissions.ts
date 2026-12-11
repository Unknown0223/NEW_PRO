/**
 * Zakaz tahriri — Доступ kalitlari.
 * `orders.zakaz.update` — eski «to‘liq» umbrela (sostav + bonus/skidka + izoh).
 * Yangi kalitlar alohida: mahsulot (sostav) va bonus/chegirma.
 */

export const ORDER_EDIT_LEGACY_PERMISSION = "orders.zakaz.update";
export const ORDER_SOSTAV_UPDATE_PERMISSION = "orders.sostav.update";
export const ORDER_BONUS_SKIDKA_UPDATE_PERMISSION = "orders.bonus_skidka.update";
export const ORDER_BONUS_REFRESH_PERMISSION = "orders.obnovlenie_bonusa.update";

/** PATCH `/orders/:id` (lines) — sostav yoki bonus yo‘li. */
export const ORDER_LINES_PATCH_ANY_PERMISSIONS = [
  ORDER_EDIT_LEGACY_PERMISSION,
  ORDER_SOSTAV_UPDATE_PERMISSION,
  ORDER_BONUS_SKIDKA_UPDATE_PERMISSION,
  ORDER_BONUS_REFRESH_PERMISSION
] as const;

/** PATCH `/orders/:id/meta` — izoh va boshqa meta (bonus-refresh emas). */
export const ORDER_META_EDIT_ANY_PERMISSIONS = [
  ORDER_EDIT_LEGACY_PERMISSION,
  ORDER_SOSTAV_UPDATE_PERMISSION,
  ORDER_BONUS_SKIDKA_UPDATE_PERMISSION
] as const;

/** Bulk bonus-refresh / bonus-preview — bonus yo‘li. */
export const ORDER_BONUS_EDIT_ANY_PERMISSIONS = [
  ORDER_EDIT_LEGACY_PERMISSION,
  ORDER_BONUS_SKIDKA_UPDATE_PERMISSION,
  ORDER_BONUS_REFRESH_PERMISSION
] as const;

function asKeySet(keys: ReadonlySet<string> | Iterable<string>): ReadonlySet<string> {
  return keys instanceof Set ? keys : new Set(keys);
}

/** Mahsulot / miqdor (to‘lov qatorlari). */
export function canEditOrderSostav(
  keys: ReadonlySet<string> | Iterable<string>,
  role?: string | null
): boolean {
  if (role === "admin") return true;
  const s = asKeySet(keys);
  return s.has(ORDER_EDIT_LEGACY_PERMISSION) || s.has(ORDER_SOSTAV_UPDATE_PERMISSION);
}

/** Bonus, chegirma, sovg‘a tanlash. */
export function canEditOrderBonusSkidka(
  keys: ReadonlySet<string> | Iterable<string>,
  role?: string | null
): boolean {
  if (role === "admin") return true;
  const s = asKeySet(keys);
  return (
    s.has(ORDER_EDIT_LEGACY_PERMISSION) ||
    s.has(ORDER_BONUS_SKIDKA_UPDATE_PERMISSION) ||
    s.has(ORDER_BONUS_REFRESH_PERMISSION)
  );
}

/** Izoh / umumiy meta — umbrela yoki har qanday tahrir kaliti. */
export function canEditOrderMeta(
  keys: ReadonlySet<string> | Iterable<string>,
  role?: string | null
): boolean {
  if (role === "admin") return true;
  const s = asKeySet(keys);
  return (
    s.has(ORDER_EDIT_LEGACY_PERMISSION) ||
    s.has(ORDER_SOSTAV_UPDATE_PERMISSION) ||
    s.has(ORDER_BONUS_SKIDKA_UPDATE_PERMISSION)
  );
}

export type OrderLinesPatchBonusFields = {
  apply_bonus?: boolean;
  apply_discount?: boolean;
  bonus_gift_overrides?: unknown[] | null;
  bonus_gift_lines?: unknown[] | null;
  bonus_strategy_selections?: unknown[] | null;
};

/** PATCH tanasi bonus/chegirma maydonlarini o‘zgartiradimi. */
export function orderLinesPatchTouchesBonus(input: OrderLinesPatchBonusFields): boolean {
  if (input.apply_bonus !== undefined) return true;
  if (input.apply_discount !== undefined) return true;
  if ((input.bonus_gift_overrides?.length ?? 0) > 0) return true;
  if ((input.bonus_gift_lines?.length ?? 0) > 0) return true;
  if ((input.bonus_strategy_selections?.length ?? 0) > 0) return true;
  return false;
}

/**
 * Sostav o‘zgarsa — `canEditSostav`; bonus maydonlari — `canEditBonus`.
 * Ikkalasi ham o‘zgarmasa (faqat qayta yuborish) — kamida bitta ruxsat kerak.
 */
export function assertOrderLinesPatchAllowed(input: {
  canEditSostav: boolean;
  canEditBonus: boolean;
  paidLinesChanged: boolean;
  touchesBonus: boolean;
}): void {
  if (input.paidLinesChanged && !input.canEditSostav) {
    throw new Error("FORBIDDEN_ORDER_SOSTAV_EDIT");
  }
  if (input.touchesBonus && !input.canEditBonus) {
    throw new Error("FORBIDDEN_ORDER_BONUS_EDIT");
  }
  if (!input.paidLinesChanged && !input.touchesBonus) {
    if (!input.canEditSostav && !input.canEditBonus) {
      throw new Error("FORBIDDEN_ORDER_LINES_EDIT");
    }
  }
}
