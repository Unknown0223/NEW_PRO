/**
 * Zakaz tahriri — Доступ (server `order-edit-permissions` bilan mos).
 * `orders.zakaz.update` — to‘liq umbrela; sostav / bonus_skidka — alohida.
 */

export const ORDER_EDIT_LEGACY_PERMISSION = "orders.zakaz.update";
export const ORDER_SOSTAV_UPDATE_PERMISSION = "orders.sostav.update";
export const ORDER_BONUS_SKIDKA_UPDATE_PERMISSION = "orders.bonus_skidka.update";
export const ORDER_BONUS_REFRESH_PERMISSION = "orders.obnovlenie_bonusa.update";

export const ORDER_SOSTAV_EDIT_ANY = [
  ORDER_EDIT_LEGACY_PERMISSION,
  ORDER_SOSTAV_UPDATE_PERMISSION
] as const;

export const ORDER_BONUS_EDIT_ANY = [
  ORDER_EDIT_LEGACY_PERMISSION,
  ORDER_BONUS_SKIDKA_UPDATE_PERMISSION,
  ORDER_BONUS_REFRESH_PERMISSION
] as const;

export const ORDER_META_EDIT_ANY = [
  ORDER_EDIT_LEGACY_PERMISSION,
  ORDER_SOSTAV_UPDATE_PERMISSION,
  ORDER_BONUS_SKIDKA_UPDATE_PERMISSION
] as const;

export function hasAnyPermission(
  has: (key: string) => boolean,
  keys: readonly string[]
): boolean {
  return keys.some((k) => has(k));
}
