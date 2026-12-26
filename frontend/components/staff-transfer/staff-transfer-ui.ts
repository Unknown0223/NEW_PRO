import { INPUT_SURFACE_CLASS } from "@/lib/ui-input-styles";
import type { StatusBadgeTone } from "@/components/design-system";
import { accessRoleLabel } from "@/lib/access-role-label";
import { WEB_PANEL_ACCESS_ROLE_OPTIONS } from "@/lib/distribution-roles";
import { POSITION_CATALOG_ROLE_OPTIONS } from "@/lib/position-catalog-roles";
import type { TransferRequest } from "./staff-transfer-types";

/** Ko‘p qatorli maydon — tizim input yuzasi bilan bir xil. */
export const STAFF_TRANSFER_TEXTAREA_CLASS = `${INPUT_SURFACE_CLASS} min-h-[72px] h-auto py-2`;

export function formatStaffTransferDate(iso: string | null | undefined): string {
  const t = (iso ?? "").trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (!m) return t || "—";
  return `${m[3]}.${m[2]}.${m[1]}`;
}

export function staffTransferRoleOptions(): { value: string; label: string }[] {
  const seen = new Set<string>();
  const out: { value: string; label: string }[] = [];
  for (const o of [...POSITION_CATALOG_ROLE_OPTIONS, ...WEB_PANEL_ACCESS_ROLE_OPTIONS]) {
    if (seen.has(o.value)) continue;
    seen.add(o.value);
    out.push({ value: o.value, label: accessRoleLabel(o.value) });
  }
  return out;
}

export function staffTransferApproverRoles(people: { role: string }[], roleOrder: string[]): string[] {
  const present = new Set(people.map((u) => u.role).filter((role) => role && role !== "hr"));
  const ordered = roleOrder.filter((role) => present.has(role) && role !== "hr");
  const extra = [...present].filter((role) => !roleOrder.includes(role)).sort((a, b) => a.localeCompare(b, "ru"));
  return [...ordered, ...extra];
}

export function staffTransferApproversForRole<T extends { role: string }>(people: T[], role: string): T[] {
  if (!role || role === "hr") return [];
  return people.filter((u) => u.role === role);
}

export function transferStatusTone(status: TransferRequest["status"]): StatusBadgeTone {
  if (status === "applied") return "success";
  if (status === "pending") return "warning";
  if (status === "approved") return "info";
  if (status === "returned" || status === "cancelled") return "danger";
  return "neutral";
}
