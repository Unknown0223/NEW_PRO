/**
 * Tenant `User.role` qiymatlari — distribusiya rejasi (bosqich A: faqat rollar).
 * Ruxsat matritsasi keyin; marshrutlarda `admin` + operator-like rollar bir xil katalog kirish.
 */

export const TENANT_ADMIN_ROLE = "admin" as const;

/**
 * Distribusiya veb-lavozimlari — `operator` bilan bir xil yaratilish shabloni (panel, max_sessions, …).
 */
export const DISTRIBUTION_WEB_STAFF_ROLES = [
  "director",
  "sales_director",
  "manager",
  "regional_manager",
  "accountant",
  "warehouse_manager",
  "hr"
] as const;

export type DistributionWebStaffRole = (typeof DISTRIBUTION_WEB_STAFF_ROLES)[number];

/** Operator + distribusiya veb-rollari (kassa bog‘lanishi faqat `operator` uchun). */
export const OPERATOR_LIKE_WEB_ROLES = ["operator", ...DISTRIBUTION_WEB_STAFF_ROLES] as const;

export type OperatorLikeWebRole = (typeof OPERATOR_LIKE_WEB_ROLES)[number];

/** Veb-panel + omborchi (sessiya / bulk / filter opsiyalari). */
export const WEB_PANEL_STAFF_ROLES = [...OPERATOR_LIKE_WEB_ROLES, "skladchik"] as const;

/** Marshrutlarda `["admin","operator"]` o‘rniga — hozircha ruxsatsiz kengaytirish. */
export const ADMIN_AND_OPERATOR_LIKE_ROLES = ["admin", ...OPERATOR_LIKE_WEB_ROLES] as const;

/** To‘lov / kassa veb API: operator-like + kassir (veb panelga kira oladi). */
export const PAYMENT_WEB_ROLES = [...ADMIN_AND_OPERATOR_LIKE_ROLES, "cashier"] as const;

/** Buyurtma tasdiqlash zanjirida ishtirok etuvchi rollar (API preHandler). */
export const ORDER_APPROVAL_ROUTE_ROLES = [
  ...ADMIN_AND_OPERATOR_LIKE_ROLES,
  "supervisor",
  "commercial_director"
] as const;

export function isDistributionWebStaffRole(role: string): role is DistributionWebStaffRole {
  return (DISTRIBUTION_WEB_STAFF_ROLES as readonly string[]).includes(role);
}

export function isOperatorLikeWebRole(role: string): role is OperatorLikeWebRole {
  return (OPERATOR_LIKE_WEB_ROLES as readonly string[]).includes(role);
}

export function isWebPanelStaffRole(role: string): boolean {
  return (WEB_PANEL_STAFF_ROLES as readonly string[]).includes(role);
}

/**
 * KOMANDA rollari — faqat mobil ilova (veb «Доступ» ro‘yxatida ko‘rsatilmaydi).
 * Supervisor veb + mobil — ro‘yxatda qoladi.
 */
export const MOBILE_ONLY_KOMANDA_ROLES = ["agent", "expeditor", "collector", "auditor"] as const;

export type MobileOnlyKomandaRole = (typeof MOBILE_ONLY_KOMANDA_ROLES)[number];

export function isMobileOnlyKomandaRole(role: string): boolean {
  return (MOBILE_ONLY_KOMANDA_ROLES as readonly string[]).includes(role.trim());
}

export function isTenantAdminRole(role: string | null | undefined): boolean {
  return (role ?? "").trim().toLowerCase() === TENANT_ADMIN_ROLE;
}

/** «Доступ» ro‘yxatlari / scope / rol filtrlari — admin + mobil-only KOMANDA. */
export const ACCESS_WEB_USERS_EXCLUDED_ROLES = [...MOBILE_ONLY_KOMANDA_ROLES, TENANT_ADMIN_ROLE] as const;

/**
 * Veb-panelga kira olmaydigan maydon rollari (faqat mobil ilova).
 * Van-seller alohida `users.role` emas — odatda `agent`.
 * Supervisor vebda qoladi.
 */
export const WEB_PANEL_DENIED_ROLES = ["agent", "expeditor", "collector"] as const;

export function isWebPanelDeniedRole(role: string | null | undefined): boolean {
  const r = (role ?? "").trim().toLowerCase();
  if (!r) return false;
  if ((WEB_PANEL_DENIED_ROLES as readonly string[]).includes(r)) return true;
  return r === "vansell" || r === "vanseller" || r === "van_seller";
}

/** «Доступ»: mobil-only KOMANDA va admin (admin har doim to‘liq ruxsat, cheklovga tushmaydi). */
export function isExcludedFromAccessWebUsersList(role: string): boolean {
  return isMobileOnlyKomandaRole(role) || isTenantAdminRole(role);
}

/**
 * «Состав ролей по умолчанию» (`ensureTenantRolesForRoleDefaults`) uchun boshlang‘ich rol kalitlari.
 * `StaffKind` / marshrutlar bilan bir qatorda — import yoki maxsus `users.role` uchun (masalan, logist).
 * Yangi doimiy rol qo‘shilsa, shu ro‘yxatga ham qo‘shing (va `rbac.service` dagi RU nomlar xaritasiga).
 */
export const TENANT_USER_ROLE_KEYS_FOR_DEFAULT_COMPOSITION: readonly string[] = [
  TENANT_ADMIN_ROLE,
  "agent",
  "supervisor",
  "expeditor",
  "collector",
  "auditor",
  "gruzchik",
  "cashier",
  "storekeeper",
  "partner",
  "logist",
  "merchandiser",
  "driver",
  "dispatcher",
  ...WEB_PANEL_STAFF_ROLES
];
