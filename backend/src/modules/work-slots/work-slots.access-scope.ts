import type { FastifyRequest } from "fastify";
import type { Prisma } from "@prisma/client";
import { prisma } from "../../config/database";
import { actorUserIdOrNull } from "../../lib/request-actor";
import { getAccessUser } from "../auth/auth.prehandlers";
import { loadAccessDataScope } from "../access/access-agent-scope";
import { actorHasUnrestrictedDataScope } from "../access/access-staff-scope";
import { buildWorkSlotScopeWhere } from "../access/access-work-slot-scope";

/** Admin — null (cheklov yo‘q). Boshqalar — eng kichik chegara where. */
export async function resolveWorkSlotAccessScope(
  request: FastifyRequest,
  tenantId: number
): Promise<Prisma.WorkSlotWhereInput | null> {
  const actorUserId = actorUserIdOrNull(request);
  const role = getAccessUser(request).role ?? "";
  if (actorUserId == null || actorHasUnrestrictedDataScope(role)) return null;
  const [scope, branchLinks] = await Promise.all([
    loadAccessDataScope(tenantId, actorUserId, { includeInactive: true }),
    prisma.userBranchLink.findMany({
      where: { user_id: actorUserId, tenant_id: tenantId },
      select: { branch_code: true }
    })
  ]);
  return buildWorkSlotScopeWhere({
    boundStaffIds: scope.bound_staff_ids,
    branchCodes: branchLinks.map((b) => b.branch_code),
    warehouseIds: scope.warehouse_ids
  });
}

export async function assertWorkSlotInAccessScope(
  request: FastifyRequest,
  tenantId: number,
  slotId: number
): Promise<boolean> {
  const accessScope = await resolveWorkSlotAccessScope(request, tenantId);
  if (accessScope == null) return true;
  const found = await prisma.workSlot.findFirst({
    where: { id: slotId, tenant_id: tenantId, AND: [accessScope] },
    select: { id: true }
  });
  return found != null;
}
