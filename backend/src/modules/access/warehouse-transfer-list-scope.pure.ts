/** Перемещение filtrlari / amaliyot: ombor katalogini Dostup bog‘lovidan ochish. */
export const WAREHOUSE_TRANSFER_LIST_PERMISSIONS = [
  "warehouse.peremeshchenie.view",
  "warehouse.peremeshchenie.create",
  "warehouse.peremeshchenie_filial.view",
  "warehouse.peremeshchenie_filial.create"
] as const;

export const WAREHOUSE_TRANSFER_SKLADCHIK_ENTITLEMENTS = ["transfer_list", "transfer_add"] as const;

/**
 * `purpose=transfer` va kamida bitta peremeshenie huquqi / skladchik entitlement bo‘lsa —
 * actor `warehouse_ids` cheklovi qo‘llanmaydi (bog‘lanmagan omborlar ham ko‘rinadi).
 * Huquq: peremeshchenie(.|_filial) view/create yoki skladchik transfer_list/add.
 */
export function skipWarehouseActorScopeForTransfer(args: {
  purpose: string | undefined;
  isAdmin: boolean;
  rbacOff: boolean;
  permissionKeys: ReadonlySet<string>;
  skladchikEntitlements?: Record<string, boolean> | null;
}): boolean {
  if ((args.purpose ?? "").trim() !== "transfer") return false;
  if (args.isAdmin || args.rbacOff) return true;
  if (WAREHOUSE_TRANSFER_LIST_PERMISSIONS.some((k) => args.permissionKeys.has(k))) return true;
  const ent = args.skladchikEntitlements;
  if (!ent) return false;
  return WAREHOUSE_TRANSFER_SKLADCHIK_ENTITLEMENTS.some((k) => ent[k] === true);
}
