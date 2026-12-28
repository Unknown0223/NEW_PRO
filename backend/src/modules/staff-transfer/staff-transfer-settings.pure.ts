/** Kadr o'tkazish sozlamasi (`Tenant.settings.staff_transfer`) — o'qish, tekshirish. */

export type StaffTransferTransition = { from: string; to: string };

export type StaffTransferSettings = {
  allowed_transitions: StaffTransferTransition[];
  approver_roles: string[];
  approver_user_ids: number[];
  probation_days_by_role: Record<string, number>;
};

export type StaffTransferSettingsError = "ADMIN_TARGET" | "HR_APPROVER" | "BAD_PROBATION" | "BAD_ROLE";

export const STAFF_TRANSFER_SETTINGS_KEY = "staff_transfer";
export const MAX_PROBATION_DAYS = 365;

/** Standart tasdiqlovchi rollar — presetda `staff.perevody.approve` olgan rahbarlar. */
export const DEFAULT_STAFF_TRANSFER_SETTINGS: StaffTransferSettings = {
  allowed_transitions: [],
  approver_roles: ["supervisor", "manager", "regional_manager", "sales_director", "commercial_director", "director"],
  approver_user_ids: [],
  probation_days_by_role: {}
};

const ROLE_RE = /^[a-z_]{2,40}$/;

function asObj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function roleList(v: unknown, fallback: string[]): string[] {
  if (!Array.isArray(v)) return [...fallback];
  return [...new Set(v.filter((x): x is string => typeof x === "string" && ROLE_RE.test(x)))];
}

export function readStaffTransferSettings(settings: unknown): StaffTransferSettings {
  const raw = asObj(asObj(settings)[STAFF_TRANSFER_SETTINGS_KEY]);
  const transitions = Array.isArray(raw.allowed_transitions)
    ? raw.allowed_transitions
        .map((t) => asObj(t))
        .filter((t) => typeof t.from === "string" && typeof t.to === "string" && ROLE_RE.test(t.from) && ROLE_RE.test(t.to))
        .map((t) => ({ from: t.from as string, to: t.to as string }))
    : [];
  const ids = Array.isArray(raw.approver_user_ids)
    ? [...new Set(raw.approver_user_ids.filter((x): x is number => Number.isInteger(x) && (x as number) > 0))]
    : [];
  const probation: Record<string, number> = {};
  for (const [role, days] of Object.entries(asObj(raw.probation_days_by_role))) {
    if (ROLE_RE.test(role) && Number.isInteger(days) && (days as number) >= 0 && (days as number) <= MAX_PROBATION_DAYS) {
      probation[role] = days as number;
    }
  }
  return {
    allowed_transitions: transitions,
    approver_roles: roleList(raw.approver_roles, DEFAULT_STAFF_TRANSFER_SETTINGS.approver_roles),
    approver_user_ids: ids,
    probation_days_by_role: probation
  };
}

/** Saqlashdan oldin qat'iy tekshiruv (o'qishdan farqli — xatoni yashirmaydi). */
export function validateStaffTransferSettings(s: StaffTransferSettings): StaffTransferSettingsError | null {
  for (const t of s.allowed_transitions) {
    if (!ROLE_RE.test(t.from) || !ROLE_RE.test(t.to)) return "BAD_ROLE";
    if (t.to === "admin" || t.from === "admin") return "ADMIN_TARGET";
  }
  if (s.approver_roles.includes("hr")) return "HR_APPROVER";
  for (const days of Object.values(s.probation_days_by_role)) {
    if (!Number.isInteger(days) || days < 0 || days > MAX_PROBATION_DAYS) return "BAD_PROBATION";
  }
  return null;
}

export function isTransitionAllowed(s: StaffTransferSettings, from: string, to: string): boolean {
  if (from === to || to === "admin") return false;
  return s.allowed_transitions.some((t) => t.from === from && t.to === to);
}

export function probationDaysForRole(s: StaffTransferSettings, role: string): number {
  return s.probation_days_by_role[role] ?? 0;
}

export function patchStaffTransferSettings(settings: unknown, next: StaffTransferSettings): Record<string, unknown> {
  return { ...asObj(settings), [STAFF_TRANSFER_SETTINGS_KEY]: next };
}
