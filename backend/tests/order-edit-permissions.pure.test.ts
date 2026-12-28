import { describe, expect, it } from "vitest";
import {
  ORDER_BONUS_EDIT_ANY_PERMISSIONS,
  ORDER_BONUS_REFRESH_PERMISSION,
  ORDER_BONUS_SKIDKA_UPDATE_PERMISSION,
  ORDER_EDIT_LEGACY_PERMISSION,
  ORDER_LINES_PATCH_ANY_PERMISSIONS,
  ORDER_META_EDIT_ANY_PERMISSIONS,
  ORDER_SOSTAV_UPDATE_PERMISSION,
  assertOrderLinesPatchAllowed,
  canEditOrderBonusSkidka,
  canEditOrderMeta,
  canEditOrderSostav,
  orderLinesPatchTouchesBonus
} from "../src/modules/orders/order-edit-permissions";
import { matchRule } from "../src/modules/access/route-permission-guard";
import { buildAccessOperationsTree } from "../src/modules/access/access-operations-tree";
import { buildStructuredPermissionCatalog } from "../src/modules/access/permission-model";
import { buildRoleDefaultKeys } from "../src/modules/access/role-permission-presets";

const anyOf = (method: string, path: string) => matchRule(method, path)?.anyOf ?? [];

describe("order-edit-permissions — kalitlar", () => {
  it("sostav va bonus/skidka alohida; umbrela ikkalasini beradi", () => {
    expect(canEditOrderSostav([ORDER_SOSTAV_UPDATE_PERMISSION])).toBe(true);
    expect(canEditOrderSostav([ORDER_BONUS_SKIDKA_UPDATE_PERMISSION])).toBe(false);
    expect(canEditOrderBonusSkidka([ORDER_BONUS_SKIDKA_UPDATE_PERMISSION])).toBe(true);
    expect(canEditOrderBonusSkidka([ORDER_BONUS_REFRESH_PERMISSION])).toBe(true);
    expect(canEditOrderBonusSkidka([ORDER_SOSTAV_UPDATE_PERMISSION])).toBe(false);

    expect(canEditOrderSostav([ORDER_EDIT_LEGACY_PERMISSION])).toBe(true);
    expect(canEditOrderBonusSkidka([ORDER_EDIT_LEGACY_PERMISSION])).toBe(true);
    expect(canEditOrderMeta([ORDER_EDIT_LEGACY_PERMISSION])).toBe(true);
    expect(canEditOrderMeta([ORDER_SOSTAV_UPDATE_PERMISSION])).toBe(true);
    expect(canEditOrderMeta([ORDER_BONUS_REFRESH_PERMISSION])).toBe(false);
  });

  it("admin — har doim ruxsat", () => {
    expect(canEditOrderSostav([], "admin")).toBe(true);
    expect(canEditOrderBonusSkidka([], "admin")).toBe(true);
    expect(canEditOrderMeta([], "admin")).toBe(true);
  });

  it("PATCH tanasi bonus maydonlarini aniqlaydi", () => {
    expect(orderLinesPatchTouchesBonus({})).toBe(false);
    expect(orderLinesPatchTouchesBonus({ apply_discount: false })).toBe(true);
    expect(orderLinesPatchTouchesBonus({ apply_bonus: true })).toBe(true);
    expect(orderLinesPatchTouchesBonus({ bonus_gift_overrides: [{ a: 1 }] })).toBe(true);
    expect(orderLinesPatchTouchesBonus({ bonus_gift_lines: [] })).toBe(false);
  });

  it("assert — sostav va bonus alohida rad etiladi", () => {
    expect(() =>
      assertOrderLinesPatchAllowed({
        canEditSostav: false,
        canEditBonus: true,
        paidLinesChanged: true,
        touchesBonus: false
      })
    ).toThrow("FORBIDDEN_ORDER_SOSTAV_EDIT");

    expect(() =>
      assertOrderLinesPatchAllowed({
        canEditSostav: true,
        canEditBonus: false,
        paidLinesChanged: false,
        touchesBonus: true
      })
    ).toThrow("FORBIDDEN_ORDER_BONUS_EDIT");

    expect(() =>
      assertOrderLinesPatchAllowed({
        canEditSostav: false,
        canEditBonus: false,
        paidLinesChanged: false,
        touchesBonus: false
      })
    ).toThrow("FORBIDDEN_ORDER_LINES_EDIT");

    expect(() =>
      assertOrderLinesPatchAllowed({
        canEditSostav: false,
        canEditBonus: true,
        paidLinesChanged: false,
        touchesBonus: true
      })
    ).not.toThrow();
  });
});

describe("order-edit-permissions — Доступ katalogi", () => {
  it("Заявки daraxtida sostav va bonus/skidka bor", () => {
    const keys = new Set(buildStructuredPermissionCatalog().map((e) => e.key));
    expect(keys.has(ORDER_SOSTAV_UPDATE_PERMISSION)).toBe(true);
    expect(keys.has(ORDER_BONUS_SKIDKA_UPDATE_PERMISSION)).toBe(true);

    const orders = buildAccessOperationsTree().find((m) => m.sections.some((s) => s.id.startsWith("orders.")));
    const zakaz = orders!.sections.find((s) => s.label === "Заявки")!;
    const opKeys = zakaz.operations.map((o) => o.key);
    expect(opKeys).toContain(ORDER_SOSTAV_UPDATE_PERMISSION);
    expect(opKeys).toContain(ORDER_BONUS_SKIDKA_UPDATE_PERMISSION);
    expect(opKeys.indexOf(ORDER_EDIT_LEGACY_PERMISSION)).toBeLessThan(opKeys.indexOf(ORDER_SOSTAV_UPDATE_PERMISSION));
    expect(opKeys.indexOf(ORDER_SOSTAV_UPDATE_PERMISSION)).toBeLessThan(
      opKeys.indexOf(ORDER_BONUS_SKIDKA_UPDATE_PERMISSION)
    );
  });

  it("operator preset umbrela saqlaydi; yangi kalitlar katalogda", () => {
    const operator = new Set(buildRoleDefaultKeys("operator"));
    expect(operator.has(ORDER_EDIT_LEGACY_PERMISSION)).toBe(true);
    expect(operator.has(ORDER_BONUS_REFRESH_PERMISSION)).toBe(true);
    // Granular — Access orqali beriladi; preset umbrela bilan qoplangan.
    expect(operator.has(ORDER_SOSTAV_UPDATE_PERMISSION)).toBe(true);
    expect(operator.has(ORDER_BONUS_SKIDKA_UPDATE_PERMISSION)).toBe(true);
  });
});

describe("order-edit-permissions — route guard", () => {
  it("PATCH /orders/:id — sostav yoki bonus kaliti yetarli", () => {
    const patch = anyOf("PATCH", "/api/:slug/orders/:id");
    for (const k of ORDER_LINES_PATCH_ANY_PERMISSIONS) {
      expect(patch, k).toContain(k);
    }
  });

  it("PATCH /orders/:id/meta — bonus-refresh kaliti yetarli emas", () => {
    const meta = anyOf("PATCH", "/api/:slug/orders/:id/meta");
    for (const k of ORDER_META_EDIT_ANY_PERMISSIONS) {
      expect(meta, k).toContain(k);
    }
    expect(meta).not.toContain(ORDER_BONUS_REFRESH_PERMISSION);
  });

  it("bonus-refresh — bonus yo‘li kalitlari", () => {
    const refresh = anyOf("POST", "/api/:slug/orders/bulk/bonus-refresh");
    for (const k of ORDER_BONUS_EDIT_ANY_PERMISSIONS) {
      expect(refresh, k).toContain(k);
    }
  });
});
