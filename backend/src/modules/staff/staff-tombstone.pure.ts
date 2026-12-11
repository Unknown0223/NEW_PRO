/** Merge/cleanup tomonga surilgan hodim — slot/login qayta ochilmasin. */
export function isTombstonedStaffIdentity(input: {
  code?: string | null;
  login?: string | null;
}): boolean {
  const code = (input.code ?? "").trim().toUpperCase();
  const login = (input.login ?? "").trim().toLowerCase();
  if (code.startsWith("DEL-")) return true;
  if (login.startsWith("deleted_")) return true;
  return false;
}

export type AssigneeCodeResolveOk = { code: string; revived: boolean };
export type AssigneeCodeResolveErr = { error: "TOMBSTONED_USER" };

/**
 * Tombstone (DEL- / deleted_) hodimni bo‘sh slot smart-kodiga qayta ochish.
 * Slot kodi boshqa userga tegishli bo‘lsa — rad.
 */
export function resolveAssigneeCodeForSlotAssign(input: {
  assigneeCode: string | null | undefined;
  assigneeLogin: string | null | undefined;
  slotCode: string | null | undefined;
  slotCodeOwnedByOtherUser: boolean;
}): AssigneeCodeResolveOk | AssigneeCodeResolveErr {
  const current = (input.assigneeCode ?? "").trim();
  if (!isTombstonedStaffIdentity({ code: current, login: input.assigneeLogin })) {
    return { code: current, revived: false };
  }
  const slot = (input.slotCode ?? "").trim().toUpperCase();
  if (!slot) return { error: "TOMBSTONED_USER" };
  if (input.slotCodeOwnedByOtherUser) return { error: "TOMBSTONED_USER" };
  return { code: slot, revived: true };
}

export type TombstoneRepairMode =
  | "safe"
  | "deactivate-active-tombstones"
  | "revive-active-tombstones";

export type TombstoneRepairAction = "skip" | "deactivate" | "revive";

/**
 * Faol + DEL- yozuvlar: default `safe` — slotdan yechmaydi / o‘chirmaydi
 * (eski repair skript «o‘zini o‘zi» yechib yuborgan edi).
 */
export function planTombstoneRepairAction(input: {
  isActive: boolean;
  isTombstoned: boolean;
  hasDismissedAt: boolean;
  mode: TombstoneRepairMode;
}): TombstoneRepairAction {
  if (input.isActive && input.isTombstoned) {
    if (input.mode === "revive-active-tombstones") return "revive";
    if (input.mode === "deactivate-active-tombstones") return "deactivate";
    return "skip";
  }
  if (input.isActive && input.hasDismissedAt) {
    if (input.mode === "deactivate-active-tombstones") return "deactivate";
    return "skip";
  }
  return "skip";
}
