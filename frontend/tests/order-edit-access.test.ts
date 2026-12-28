import { describe, expect, it } from "vitest";
import {
  ORDER_BONUS_EDIT_ANY,
  ORDER_BONUS_REFRESH_PERMISSION,
  ORDER_BONUS_SKIDKA_UPDATE_PERMISSION,
  ORDER_EDIT_LEGACY_PERMISSION,
  ORDER_META_EDIT_ANY,
  ORDER_SOSTAV_EDIT_ANY,
  ORDER_SOSTAV_UPDATE_PERMISSION,
  hasAnyPermission
} from "@/lib/order-edit-access";
import { orderCreatePageAccess } from "@/lib/order-create-access";

describe("order-edit-access", () => {
  it("sostav va bonus kalitlari ajratilgan", () => {
    const has = (k: string) => k === ORDER_SOSTAV_UPDATE_PERMISSION;
    expect(hasAnyPermission(has, ORDER_SOSTAV_EDIT_ANY)).toBe(true);
    expect(hasAnyPermission(has, ORDER_BONUS_EDIT_ANY)).toBe(false);
    expect(hasAnyPermission(has, ORDER_META_EDIT_ANY)).toBe(true);

    const bonusOnly = (k: string) => k === ORDER_BONUS_SKIDKA_UPDATE_PERMISSION;
    expect(hasAnyPermission(bonusOnly, ORDER_BONUS_EDIT_ANY)).toBe(true);
    expect(hasAnyPermission(bonusOnly, ORDER_SOSTAV_EDIT_ANY)).toBe(false);

    const refresh = (k: string) => k === ORDER_BONUS_REFRESH_PERMISSION;
    expect(hasAnyPermission(refresh, ORDER_BONUS_EDIT_ANY)).toBe(true);
    expect(hasAnyPermission(refresh, ORDER_META_EDIT_ANY)).toBe(false);

    const legacy = (k: string) => k === ORDER_EDIT_LEGACY_PERMISSION;
    expect(hasAnyPermission(legacy, ORDER_SOSTAV_EDIT_ANY)).toBe(true);
    expect(hasAnyPermission(legacy, ORDER_BONUS_EDIT_ANY)).toBe(true);
  });

  it("tahrir sahifasi — sostav yoki umbrela", () => {
    const access = orderCreatePageAccess("order", 42);
    expect(access.anyOf).toEqual([...ORDER_SOSTAV_EDIT_ANY]);
  });
});
