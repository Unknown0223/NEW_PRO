import type { FastifyRequest } from "fastify";
import { getAccessUser } from "../auth/auth.prehandlers";
import { resolveUserPermissionKeys } from "../access/rbac.resolve";

export async function actorHasAnyTabelPermission(
  request: FastifyRequest,
  keys: string[]
): Promise<boolean> {
  const user = getAccessUser(request);
  if (user.role === "admin") return true;
  const userId = Number(user.sub);
  if (!Number.isInteger(userId) || userId < 1) return false;
  const effective = await resolveUserPermissionKeys(user.tenantId, userId, user.role);
  return keys.some((k) => effective.has(k));
}
