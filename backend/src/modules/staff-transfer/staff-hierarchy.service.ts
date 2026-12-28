import { prisma } from "../../config/database";
import {
  buildManagerChain,
  validateManagerAssignment,
  type HierarchyUser
} from "./staff-hierarchy.pure";
import { managerRequiredForRole } from "./staff-transfer-lifecycle.pure";

const SELECT = {
  id: true,
  role: true,
  manager_user_id: true,
  supervisor_user_id: true,
  is_active: true
} as const;

export async function loadHierarchyUsers(tenantId: number): Promise<HierarchyUser[]> {
  return prisma.user.findMany({ where: { tenant_id: tenantId }, select: SELECT });
}

export async function managerChainFor(tenantId: number, userId: number): Promise<number[]> {
  return buildManagerChain(userId, await loadHierarchyUsers(tenantId));
}

/** Bevosita rahbarni o'rnatish yoki tozalash (`null`). Xatolar: SELF, CYCLE, NOT_FOUND, INACTIVE, BAD_USER. */
export async function setUserManager(
  tenantId: number,
  userId: number,
  managerId: number | null
): Promise<{ user_id: number; manager_user_id: number | null }> {
  const users = await loadHierarchyUsers(tenantId);
  const user = users.find((u) => u.id === userId);
  if (!user) throw new Error("BAD_USER");
  if (managerId == null && managerRequiredForRole(user.role)) throw new Error("MANAGER_REQUIRED");
  const err = validateManagerAssignment(userId, managerId, users);
  if (err) throw new Error(err);
  await prisma.user.updateMany({ where: { id: userId, tenant_id: tenantId }, data: { manager_user_id: managerId } });
  return { user_id: userId, manager_user_id: managerId };
}
