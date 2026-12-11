import type { FastifyInstance, FastifyRequest } from "fastify";
import { env } from "../../config/env";
import { prisma } from "../../config/database";
import { sendApiError, zodValidationExtras } from "../../lib/api-error";
import { ensureTenantContext } from "../../lib/tenant-context";
import { actorUserIdOrNull } from "../../lib/request-actor";
import {
  isDirectoryIdAllowed,
  mergeDirectoryAllowedIds,
  resolveActorWarehouseDirectoryIds
} from "../access/access-directory-scope";
import { skipWarehouseActorScopeForTransfer } from "../access/warehouse-transfer-list-scope.pure";
import { ensureAnyPermission } from "../access/ensure-any-permission";
import { resolveUserPermissionKeys } from "../access/rbac.service";
import { getAccessUser, jwtAccessVerify, requireRoles } from "../auth/auth.prehandlers";
import {
  requireRolesOrSkladchikAnyEntitlement,
  SKLADCHIK_ALL_ENTITLEMENT_KEYS,
  WAREHOUSE_DIRECTORY_VIEW_PERMISSIONS
} from "../staff/skladchik-access.prehandler";
import { sanitizeWarehouseStaffEntitlements } from "../staff/skladchik-entitlements";
import { parseSelectedMastersFromQuery, resolveConstraintScope } from "../linkage/linkage.service";
import { catalogRoles } from "./reference.route.shared";
import { createWarehouseBody, patchWarehouseBody } from "./reference.route.schemas";
import {
  createWarehouseRow,
  deleteWarehouseRow,
  getWarehouseDetail,
  listWarehousePickers,
  listWarehousesForTenant,
  listWarehousesTable,
  restoreWarehouseRow,
  updateWarehouseRow
} from "./reference.service";

async function warehouseDirectoryIdsForRequest(
  request: Parameters<typeof getAccessUser>[0],
  tenantId: number
) {
  const viewer = getAccessUser(request);
  return resolveActorWarehouseDirectoryIds(tenantId, {
    userId: actorUserIdOrNull(request),
    role: viewer.role
  });
}

/** Перемещение UI: bog‘lanmagan omborlar ham kerak — actor directory scope ni o‘tkazib yuborish. */
async function resolveWarehousesListActorIds(
  request: FastifyRequest,
  tenantId: number,
  purpose: string | undefined
): Promise<number[] | null> {
  const viewer = getAccessUser(request);
  const userId = actorUserIdOrNull(request);
  let permissionKeys = new Set<string>();
  let skladchikEntitlements: Record<string, boolean> | null = null;
  if (userId != null && viewer.role !== "admin" && env.RBAC_ENFORCE_PERMISSIONS === "1") {
    permissionKeys = await resolveUserPermissionKeys(tenantId, userId, viewer.role);
    if (viewer.role === "skladchik") {
      const row = await prisma.user.findFirst({
        where: { id: userId, tenant_id: tenantId, role: "skladchik", is_active: true },
        select: { warehouse_staff_entitlements: true }
      });
      skladchikEntitlements = sanitizeWarehouseStaffEntitlements(
        (row?.warehouse_staff_entitlements as Record<string, boolean> | null) ?? null
      );
    }
  }
  const skipActor = skipWarehouseActorScopeForTransfer({
    purpose,
    isAdmin: viewer.role === "admin",
    rbacOff: env.RBAC_ENFORCE_PERMISSIONS !== "1",
    permissionKeys,
    skladchikEntitlements
  });
  if (skipActor) return null;
  return warehouseDirectoryIdsForRequest(request, tenantId);
}

/** Faqat `is_active` (ro'yxatdagi tugma) — «Деактивировать» / «Восстановить»; tahrir formasi — «Изменить». */
function warehousePatchPermissions(body: Record<string, unknown>): string[] {
  const onlyActive = Object.keys(body).every((k) => k === "is_active");
  if (onlyActive && body.is_active === false) return ["warehouse.sklady.deactivate"];
  if (onlyActive && body.is_active === true) return ["warehouse.sklady.activate"];
  return ["warehouse.sklady.update"];
}

const warehouseDirectoryPre = requireRolesOrSkladchikAnyEntitlement(
  catalogRoles,
  SKLADCHIK_ALL_ENTITLEMENT_KEYS,
  WAREHOUSE_DIRECTORY_VIEW_PERMISSIONS
);

export async function registerReferenceWarehouseRoutes(app: FastifyInstance) {
  app.get(
    "/api/:slug/warehouses",
    { preHandler: [jwtAccessVerify, warehouseDirectoryPre] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const tenantId = request.tenant!.id;
      const q = request.query as Record<string, string | undefined>;
      const selected = parseSelectedMastersFromQuery(q);
      const scope = await resolveConstraintScope(tenantId, selected);
      const actorIds = await resolveWarehousesListActorIds(request, tenantId, q.purpose);
      const allowed_ids = mergeDirectoryAllowedIds(
        actorIds,
        scope.constrained ? scope.warehouse_ids : undefined
      );
      const data = await listWarehousesForTenant(
        tenantId,
        allowed_ids !== undefined ? { allowed_ids } : undefined
      );
      return reply.send({ data });
    }
  );

  app.get(
    "/api/:slug/warehouses/table",
    { preHandler: [jwtAccessVerify, warehouseDirectoryPre] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const tenantId = request.tenant!.id;
      const q = request.query as Record<string, string | undefined>;
      const archive = q.archive === "true" || q.archive === "1";
      const is_active =
        q.is_active === "true" ? true : q.is_active === "false" ? false : undefined;
      const page = Math.max(1, Number.parseInt(q.page ?? "1", 10) || 1);
      const limit = Math.min(100, Math.max(1, Number.parseInt(q.limit ?? "10", 10) || 10));
      const search = (q.q ?? "").trim();
      const actorIds = await warehouseDirectoryIdsForRequest(request, tenantId);
      const result = await listWarehousesTable(tenantId, {
        is_active,
        archive,
        q: search || undefined,
        page,
        limit,
        allowed_ids: mergeDirectoryAllowedIds(actorIds, undefined)
      });
      return reply.send(result);
    }
  );

  app.get(
    "/api/:slug/warehouses/pickers",
    { preHandler: [jwtAccessVerify, warehouseDirectoryPre] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const viewer = getAccessUser(request);
      const data = await listWarehousePickers(request.tenant!.id, {
        userId: actorUserIdOrNull(request),
        role: viewer.role ?? ""
      });
      return reply.send({ data });
    }
  );

  app.get(
    "/api/:slug/warehouses/:warehouseId",
    { preHandler: [jwtAccessVerify, warehouseDirectoryPre] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const tenantId = request.tenant!.id;
      const id = Number.parseInt((request.params as { warehouseId: string }).warehouseId, 10);
      if (Number.isNaN(id)) {
        return sendApiError(reply, request, 400, "InvalidId");
      }
      const actorIds = await warehouseDirectoryIdsForRequest(request, tenantId);
      if (!isDirectoryIdAllowed(actorIds, id)) {
        return sendApiError(reply, request, 404, "NotFound");
      }
      const row = await getWarehouseDetail(tenantId, id);
      if (!row) return sendApiError(reply, request, 404, "NotFound");
      return reply.send({ data: row });
    }
  );

  app.post(
    "/api/:slug/warehouses",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = createWarehouseBody.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(
          reply,
          request,
          400,
          "ValidationError",
          "Request validation failed",
          zodValidationExtras(parsed.error)
        );
      }
      try {
        const row = await createWarehouseRow(request.tenant!.id, parsed.data, actorUserIdOrNull(request));
        return reply.status(201).send(row);
      } catch (e) {
        const msg = e instanceof Error ? e.message : "";
        if (msg === "EMPTY_NAME") return sendApiError(reply, request, 400, "EmptyName");
        if (msg === "NAME_EXISTS") return sendApiError(reply, request, 409, "WarehouseNameExists");
        if (msg === "UserNotFound") return sendApiError(reply, request, 400, "UserNotFound");
        if (msg === "UserRoleMismatch" || msg === "InvalidLinkRole") {
          return sendApiError(reply, request, 400, msg);
        }
        if (msg === "InvalidStockPurpose") {
          return sendApiError(reply, request, 400, "InvalidStockPurpose");
        }
        throw e;
      }
    }
  );

  app.patch(
    "/api/:slug/warehouses/:warehouseId",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const id = Number.parseInt((request.params as { warehouseId: string }).warehouseId, 10);
      if (Number.isNaN(id)) {
        return sendApiError(reply, request, 400, "InvalidId");
      }
      const parsed = patchWarehouseBody.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(
          reply,
          request,
          400,
          "ValidationError",
          "Request validation failed",
          zodValidationExtras(parsed.error)
        );
      }
      if (!(await ensureAnyPermission(request, reply, warehousePatchPermissions(parsed.data)))) return;
      try {
        const row = await updateWarehouseRow(
          request.tenant!.id,
          id,
          parsed.data,
          actorUserIdOrNull(request)
        );
        return reply.send(row);
      } catch (e) {
        const msg = e instanceof Error ? e.message : "";
        if (msg === "NOT_FOUND") return sendApiError(reply, request, 404, "NotFound");
        if (msg === "EMPTY_NAME") return sendApiError(reply, request, 400, "EmptyName");
        if (msg === "NAME_EXISTS") return sendApiError(reply, request, 409, "WarehouseNameExists");
        if (msg === "EMPTY_PATCH") return sendApiError(reply, request, 400, "EmptyBody");
        if (msg === "UserNotFound") return sendApiError(reply, request, 400, "UserNotFound");
        if (msg === "UserRoleMismatch" || msg === "InvalidLinkRole") {
          return sendApiError(reply, request, 400, msg);
        }
        if (msg === "InvalidStockPurpose") {
          return sendApiError(reply, request, 400, "InvalidStockPurpose");
        }
        throw e;
      }
    }
  );

  app.delete(
    "/api/:slug/warehouses/:warehouseId",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const id = Number.parseInt((request.params as { warehouseId: string }).warehouseId, 10);
      if (Number.isNaN(id)) {
        return sendApiError(reply, request, 400, "InvalidId");
      }
      try {
        await deleteWarehouseRow(request.tenant!.id, id, actorUserIdOrNull(request));
        return reply.status(204).send();
      } catch (e) {
        const msg = e instanceof Error ? e.message : "";
        if (msg === "NOT_FOUND") return sendApiError(reply, request, 404, "NotFound");
        if (msg === "ALREADY_VOIDED") return sendApiError(reply, request, 409, "AlreadyVoided");
        if (msg === "HAS_STOCK") return sendApiError(reply, request, 409, "WarehouseHasStock");
        if (msg === "HAS_ORDERS") return sendApiError(reply, request, 409, "WarehouseHasOrders");
        throw e;
      }
    }
  );

  app.post(
    "/api/:slug/warehouses/:warehouseId/restore",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const id = Number.parseInt((request.params as { warehouseId: string }).warehouseId, 10);
      if (Number.isNaN(id)) {
        return sendApiError(reply, request, 400, "InvalidId");
      }
      try {
        await restoreWarehouseRow(request.tenant!.id, id, actorUserIdOrNull(request));
        return reply.send({ ok: true });
      } catch (e) {
        const msg = e instanceof Error ? e.message : "";
        if (msg === "NOT_FOUND") return sendApiError(reply, request, 404, "NotFound");
        if (msg === "NOT_VOIDED") return sendApiError(reply, request, 409, "NotVoided");
        throw e;
      }
    }
  );
}
