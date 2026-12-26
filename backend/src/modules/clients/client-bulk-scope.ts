import type { FastifyRequest } from "fastify";
import { prisma } from "../../config/database";
import { actorUserIdOrNull } from "../../lib/request-actor";
import { buildClientAccessScopeWhereForActor } from "../access/access-client-scope.resolve";
import { enrichScopedReportActor } from "../access/access-agent-scope";
import type { ScopedReportActor } from "../access/access-staff-scope";
import { getAccessUser } from "../auth/auth.prehandlers";

export const OUT_OF_SCOPE_ERROR = "Нет доступа к клиенту (другой филиал)";

/** Ommaviy tahrir: aktor ro'yxatida ko'rmaydigan klientlar (filial / agent doirasi). Admin — cheklovsiz. */
export async function clientIdsOutsideActorScope(
  request: FastifyRequest,
  clientIds: number[]
): Promise<Set<number>> {
  if (clientIds.length === 0) return new Set();
  const tenantId = request.tenant!.id;
  const actor = await enrichScopedReportActor(tenantId, {
    userId: actorUserIdOrNull(request),
    role: getAccessUser(request).role ?? ""
  });
  return clientIdsOutsideScope(tenantId, clientIds, actor);
}

export async function clientIdsOutsideScope(
  tenantId: number,
  clientIds: number[],
  actor: ScopedReportActor
): Promise<Set<number>> {
  if (clientIds.length === 0) return new Set();
  const accessWhere = await buildClientAccessScopeWhereForActor(tenantId, actor);
  if (accessWhere == null) return new Set();
  const visible = await prisma.client.findMany({
    where: { AND: [{ tenant_id: tenantId, id: { in: clientIds } }, accessWhere] },
    select: { id: true }
  });
  const ok = new Set(visible.map((c) => c.id));
  return new Set(clientIds.filter((id) => !ok.has(id)));
}
