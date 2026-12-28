import { prisma } from "../../config/database";
import { withLockedTenantSettings } from "../tenant-settings/tenant-settings.atomic";
import {
  patchStaffTransferSettings,
  readStaffTransferSettings,
  validateStaffTransferSettings,
  type StaffTransferSettings
} from "./staff-transfer-settings.pure";

export async function getStaffTransferSettings(tenantId: number): Promise<StaffTransferSettings> {
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { settings: true } });
  if (!tenant) throw new Error("NOT_FOUND");
  return readStaffTransferSettings(tenant.settings);
}

export async function saveStaffTransferSettings(
  tenantId: number,
  next: StaffTransferSettings
): Promise<StaffTransferSettings> {
  const err = validateStaffTransferSettings(next);
  if (err) throw new Error(err);
  const clean = readStaffTransferSettings({ staff_transfer: next });
  await withLockedTenantSettings(tenantId, (settings) => patchStaffTransferSettings(settings, clean));
  return clean;
}
