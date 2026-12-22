import request from "supertest";
import type { FastifyInstance } from "fastify";
import { prisma } from "../src/config/database";
import { isWebPanelDeniedRole } from "../src/lib/tenant-user-roles";

const INTEGRATION_DEVICE_ID = "vitest-integration";
const INTEGRATION_APK_VERSION = "3.1.0";

export function integrationLoginPayload(
  input: { slug: string; login: string; password: string },
  role?: string | null
) {
  const body = { ...input, device_id: INTEGRATION_DEVICE_ID };
  if (isWebPanelDeniedRole(role)) {
    return { ...body, apk_version: INTEGRATION_APK_VERSION };
  }
  return body;
}

/** Integratsiya testlari: sessiya limiti (max_sessions=1) bilan to‘qnashmaslik uchun. */
export async function loginForIntegrationTest(
  app: FastifyInstance,
  input: { slug: string; login: string; password: string }
) {
  const tenant = await prisma.tenant.findUnique({ where: { slug: input.slug } });
  let role: string | null = null;
  if (tenant) {
    const user = await prisma.user.findFirst({
      where: { tenant_id: tenant.id, login: input.login }
    });
    if (user) {
      role = user.role;
      await prisma.refreshToken.updateMany({
        where: { tenant_id: tenant.id, user_id: user.id, revoked_at: null },
        data: { revoked_at: new Date() }
      });
    }
  }
  return request(app.server).post("/api/auth/login").send(integrationLoginPayload(input, role));
}
