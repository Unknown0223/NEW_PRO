/**
 * «Перевод сотрудника» — `/staff-transfers` va `/settings/staff-transfers` uchun RBAC qoidalari.
 * Kim tasdiqlay olishi (ierarxiya zanjiri) servisda alohida tekshiriladi.
 */
type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type StaffTransferRoutePermissionRule = { methods: Method[]; test: RegExp; anyOf: string[] };

function r(methods: Method[], test: RegExp, ...anyOf: string[]): StaffTransferRoutePermissionRule {
  return { methods, test, anyOf };
}

export const STAFF_TRANSFER_ROUTE_PERMISSION_RULES: StaffTransferRoutePermissionRule[] = [
  r(["PUT", "PATCH"], /\/settings\/staff-transfers(\/|$)/, "staff.perevody_nastroyki.update"),
  r(
    ["GET"],
    /\/settings\/staff-transfers(\/|$)/,
    "staff.perevody_nastroyki.view",
    "staff.perevody_nastroyki.update",
    "staff.perevody.create"
  ),
  r(["POST"], /\/staff-transfers\/[^/]+\/(approve|return)$/, "staff.perevody.approve"),
  r(["POST"], /\/staff-transfers\/[^/]+\/(cancel|resubmit)$/, "staff.perevody.update"),
  r(["PUT"], /\/staff-transfers\/managers\/[^/]+$/, "staff.sotrudniki.update", "staff.perevody_nastroyki.update"),
  r(["POST"], /\/staff-transfers(\/preview)?$/, "staff.perevody.create"),
  r(
    ["GET"],
    /\/staff-transfers\/history\/[^/]+$/,
    "staff.perevody.view",
    "staff.perevody.approve",
    "staff.sotrudniki.view"
  ),
  r(
    ["GET"],
    /\/staff-transfers\/options$/,
    "staff.perevody.view",
    "staff.perevody.create",
    "staff.perevody_nastroyki.view",
    "staff.perevody_nastroyki.update",
    "staff.sotrudniki.view",
    "staff.sotrudniki.update"
  ),
  r(["GET"], /\/staff-transfers(\/|$)/, "staff.perevody.view", "staff.perevody.approve")
];
