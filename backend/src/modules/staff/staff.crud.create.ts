import { prisma } from "../../config/database";
import { DISTRIBUTION_WEB_STAFF_ROLES } from "../../lib/tenant-user-roles";
import { assertPasswordPolicy } from "../auth/password-policy.pure";
import { uploadFaceReference } from "../mobile/mobile-face.reference";
import { normalizeFullTabelSettings } from "../tabel/tabel-settings.pure";
import type { CreateStaffInput, StaffCreateResult, StaffKind } from "./staff.shared";
import { createFieldStaff } from "./staff.crud.create.field";
import { createSkladchikStaff } from "./staff.crud.create.skladchik";
import { createWebStaff } from "./staff.crud.create.web";
import { staffCreateBlockedWithoutFace } from "./staff-face-enrollment.pure";

async function tenantRequiresFaceEnrollment(tenantId: number): Promise<boolean> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { settings: true }
  });
  const raw =
    tenant?.settings != null && typeof tenant.settings === "object" && !Array.isArray(tenant.settings)
      ? (tenant.settings as Record<string, unknown>).tabel_settings
      : undefined;
  return normalizeFullTabelSettings(raw).faceAntifraud.requireFaceEnrollmentOnStaffCreate === true;
}

export type { SessionRowDto } from "./staff.crud.create.types";

export async function createStaff(
  tenantId: number,
  kind: StaffKind,
  input: CreateStaffInput,
  actorUserId: number | null = null
): Promise<StaffCreateResult> {
  const login = input.login.trim().toLowerCase();
  if (!login) throw new Error("BAD_LOGIN");
  assertPasswordPolicy(input.password);
  const firstName = input.first_name.trim();
  if (!firstName) throw new Error("BAD_FIRST_NAME");

  const exists = await prisma.user.findFirst({ where: { tenant_id: tenantId, login } });
  if (exists) throw new Error("LOGIN_EXISTS");

  const requireEnrollment = await tenantRequiresFaceEnrollment(tenantId);
  if (
    staffCreateBlockedWithoutFace({
      requireEnrollment,
      faceImageBase64: input.face_image_base64
    })
  ) {
    throw new Error("FACE_ENROLLMENT_REQUIRED");
  }

  let created: StaffCreateResult;
  if (kind === "operator" || (DISTRIBUTION_WEB_STAFF_ROLES as readonly string[]).includes(kind)) {
    created = await createWebStaff(tenantId, kind, input, actorUserId, login, firstName);
  } else if (kind === "skladchik") {
    created = await createSkladchikStaff(tenantId, input, actorUserId, login, firstName);
  } else {
    created = await createFieldStaff(tenantId, kind, input, actorUserId, login, firstName);
  }

  const faceImage = input.face_image_base64?.trim();
  if (faceImage) {
    await uploadFaceReference(tenantId, created.id, faceImage);
  }
  return created;
}
