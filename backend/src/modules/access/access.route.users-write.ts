import type { FastifyInstance } from "fastify";
import { prisma } from "../../config/database";
import { ensureTenantContext } from "../../lib/tenant-context";
import { sendApiError, zodValidationExtras } from "../../lib/api-error";
import { actorUserIdOrNull } from "../../lib/request-actor";
import { appendTenantAuditEvent } from "../../lib/tenant-audit";
import { getUserAccessMatrix } from "./access-matrix.service";
import { loadGrantDelegationOperationKeys, repairNestedGrantDelegationKeys } from "./access-grant-delegation";
import {
  AccessManageRequiredError,
  AccessModuleViewRequiredError
} from "./rbac.service";
import {
  applyAccessUserPatchBody,
  SuperviseePatchError
} from "./access-user-patch.apply";
import { replaceUserScopes } from "./scope.service";
import { actorCanSeeAccessUser, adminOrAccessManager, patchAccessBodySchema } from "./access.route.shared";
import { assertActorCanPatchUser, grantGuardErrorResponse, isAdminActor, loadActorGrantableKeys } from "./access-grant-guard";
import { isTenantAdminRole } from "../../lib/tenant-user-roles";
import { loadActorDimensionBounds, maskScopeForActor, retainHiddenScopeOnPatch } from "./access-dimension-actor";
import { getAccessUser } from "../auth/auth.prehandlers";
import { syncEmploymentAfterActiveChange } from "../staff/staff.employment-sync";

export async function registerAccessUsersWriteRoutes(app: FastifyInstance) {
  app.get("/api/:slug/access/users/:id/detail", { preHandler: [...adminOrAccessManager] }, async (request, reply) => {
    const ok = ensureTenantContext(request, reply);
    if (!ok) return;
    const tenantId = request.tenant!.id;
    const id = Number((request.params as { id: string }).id);
    if (!Number.isInteger(id) || id < 1) return sendApiError(reply, request, 400, "InvalidId", "Некорректный ID пользователя");
    if (!(await actorCanSeeAccessUser(request, tenantId, id))) {
      return sendApiError(reply, request, 404, "UserNotFound");
    }
    const user = await prisma.user.findFirst({
      where: { id, tenant_id: tenantId },
      select: {
        id: true,
        login: true,
        name: true,
        code: true,
        role: true,
        is_active: true,
        branch: true,
        supervisor_user_id: true,
        failed_login_count: true,
        locked_until: true
      }
    });
    if (!user) return sendApiError(reply, request, 404, "UserNotFound");
    const nowMs = Date.now();
    const lockedUntilMs = user.locked_until ? user.locked_until.getTime() : null;
    const loginLocked = lockedUntilMs != null && lockedUntilMs > nowMs;
    await repairNestedGrantDelegationKeys(tenantId, user.id);
    const actor = { userId: actorUserIdOrNull(request), role: getAccessUser(request)?.role };
    const actorIsAdmin = isAdminActor(actor);
    const actorGrantable = actorIsAdmin ? null : await loadActorGrantableKeys(tenantId, actor);
    const [matrix, grantDelegationOperationKeys, extraRoleRows, supervisees, branch_links, warehouse_links, cash_links, pm_links, td_links, territoryIds] = await Promise.all([
      getUserAccessMatrix(tenantId, user.id, user.role),
      loadGrantDelegationOperationKeys(tenantId, user.id),
      prisma.userRole.findMany({
        where: { user_id: id, role: { tenant_id: tenantId } },
        select: { role: { select: { key: true } } }
      }),
      prisma.user.findMany({
        where: {
          tenant_id: tenantId,
          OR: [{ supervisor_user_id: id }, { staff_links_as_staff: { some: { user_id: id } } }]
        },
        select: { id: true, login: true, name: true, code: true, role: true, is_active: true },
        orderBy: { name: "asc" },
        take: 500
      }),
      prisma.userBranchLink.findMany({ where: { user_id: id, tenant_id: tenantId }, select: { branch_code: true } }),
      prisma.warehouseUserLink.findMany({ where: { user_id: id }, select: { warehouse_id: true, link_role: true } }),
      prisma.cashDeskUserLink.findMany({ where: { user_id: id }, select: { cash_desk_id: true } }),
      prisma.userPaymentMethodLink.findMany({ where: { user_id: id, tenant_id: tenantId }, select: { payment_method: true } }),
      prisma.userTradeDirectionLink.findMany({ where: { user_id: id, tenant_id: tenantId }, select: { trade_direction_id: true } }),
      prisma.territoryUserLink.findMany({
        where: { user_id: id, territory: { tenant_id: tenantId } },
        select: { territory_id: true }
      })
    ]);
    return reply.send({
      data: {
        user: {
          id: user.id,
          login: user.login,
          full_name: user.name,
          code: user.code,
          role: user.role,
          status: user.is_active ? "active" : "inactive",
          branch: user.branch,
          supervisor_user_id: user.supervisor_user_id,
          failed_login_count: user.failed_login_count ?? 0,
          locked_until: user.locked_until ? user.locked_until.toISOString() : null,
          login_locked: loginLocked
        },
        matrix,
        grant_delegation_operation_keys: grantDelegationOperationKeys,
        /** Kim tahrirlayapti: admin hammasini beradi, boshqalar faqat `actor_grantable_keys`. */
        actor: {
          is_admin: actorIsAdmin,
          can_edit_user: !isTenantAdminRole(user.role),
          grantable_keys: actorGrantable ? [...actorGrantable] : null
        },
        extra_role_keys: extraRoleRows.map((r) => r.role.key).filter((k) => k !== user.role && !isTenantAdminRole(k)),
        supervisees: supervisees.filter((s) => !isTenantAdminRole(s.role)),
        scope: maskScopeForActor(await loadActorDimensionBounds(request, tenantId), {
          branches: branch_links.map((b) => b.branch_code),
          warehouses: warehouse_links.map((w) => w.warehouse_id),
          warehouse_delegate_ids: warehouse_links.filter((w) => w.link_role === "manager").map((w) => w.warehouse_id),
          cash_desks: cash_links.map((c) => c.cash_desk_id),
          payment_methods: pm_links.map((p) => p.payment_method),
          territories: territoryIds.map((t) => t.territory_id),
          trade_directions: td_links.map((d) => d.trade_direction_id)
        })
      }
    });
  });

  /** Admin / access manager: login qulfini ochish (failed_login_count + locked_until). */
  app.post("/api/:slug/access/users/:id/unlock-login", { preHandler: [...adminOrAccessManager] }, async (request, reply) => {
    const ok = ensureTenantContext(request, reply);
    if (!ok) return;
    const tenantId = request.tenant!.id;
    const id = Number((request.params as { id: string }).id);
    if (!Number.isInteger(id) || id < 1) {
      return sendApiError(reply, request, 400, "InvalidId", "Некорректный ID пользователя");
    }
    if (!(await actorCanSeeAccessUser(request, tenantId, id))) {
      return sendApiError(reply, request, 404, "UserNotFound");
    }
    const existing = await prisma.user.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true, role: true, failed_login_count: true, locked_until: true }
    });
    if (!existing) return sendApiError(reply, request, 404, "UserNotFound");
    if (isTenantAdminRole(existing.role) && !isAdminActor({ userId: actorUserIdOrNull(request), role: getAccessUser(request)?.role })) {
      return sendApiError(reply, request, 403, "FORBIDDEN", "Нельзя снять блокировку у администратора");
    }
    const { clearFailedLogin } = await import("../auth/login-credentials");
    await clearFailedLogin(existing.id);
    const actorId = actorUserIdOrNull(request);
    await prisma.accessLog.create({
      data: {
        tenant_id: tenantId,
        actor_user_id: actorId,
        target_user_id: id,
        action_type: "user.login_unlock",
        entity_type: "user",
        entity_id: String(id),
        old_value: {
          failed_login_count: existing.failed_login_count,
          locked_until: existing.locked_until?.toISOString() ?? null
        },
        new_value: { failed_login_count: 0, locked_until: null },
        ip_address: request.ip ?? null,
        device: String(request.headers["user-agent"] ?? "").slice(0, 255) || null
      }
    });
    await appendTenantAuditEvent({
      tenantId,
      actorUserId: actorId,
      entityType: "user",
      entityId: id,
      action: "user.login_unlock",
      payload: { unlocked: true }
    });
    return reply.send({
      ok: true,
      data: { id, failed_login_count: 0, locked_until: null, login_locked: false }
    });
  });

  app.patch("/api/:slug/access/users/:id", { preHandler: [...adminOrAccessManager] }, async (request, reply) => {
    const ok = ensureTenantContext(request, reply);
    if (!ok) return;
    const tenantId = request.tenant!.id;
    const id = Number((request.params as { id: string }).id);
    if (!Number.isInteger(id) || id < 1) return sendApiError(reply, request, 400, "InvalidId", "Некорректный ID пользователя");
    if (!(await actorCanSeeAccessUser(request, tenantId, id))) {
      return sendApiError(reply, request, 404, "UserNotFound");
    }
    const parsed = patchAccessBodySchema.safeParse(request.body ?? {});
    if (!parsed.success)
      return sendApiError(reply, request, 400, "ValidationError", "Некорректные данные запроса", zodValidationExtras(parsed.error));
    const body = parsed.data;

    const existing = await prisma.user.findFirst({ where: { id, tenant_id: tenantId }, select: { id: true, role: true, is_active: true } });
    if (!existing) return sendApiError(reply, request, 404, "UserNotFound");
    const actorId = actorUserIdOrNull(request);
    try {
      await assertActorCanPatchUser(tenantId, { userId: actorId, role: getAccessUser(request)?.role }, existing, body);
    } catch (e) {
      const res = grantGuardErrorResponse(e);
      if (res) return sendApiError(reply, request, 403, res.code, res.message, res.keys ? { keys: res.keys } : undefined);
      throw e;
    }
    const scopeBlock = await retainHiddenScopeOnPatch(
      tenantId,
      id,
      body,
      await loadActorDimensionBounds(request, tenantId)
    );
    if (scopeBlock) return sendApiError(reply, request, 403, "ACCESS_SCOPE_FORBIDDEN", scopeBlock);

    const permDefined = body.permissions !== undefined || body.denied_permissions !== undefined;
    const scopeTouched =
      body.branch_codes !== undefined ||
      body.warehouse_ids !== undefined ||
      body.warehouse_delegate !== undefined ||
      body.cash_desk_ids !== undefined ||
      body.payment_methods !== undefined ||
      body.territory_ids !== undefined ||
      body.trade_direction_ids !== undefined;
    const superviseeTouched = body.supervisee_user_ids !== undefined;

    const extraRoleTouched = body.extra_role_keys !== undefined;
    try {
      await applyAccessUserPatchBody(tenantId, id, body, existing);
      if (body.is_active != null && body.is_active !== existing.is_active) {
        await syncEmploymentAfterActiveChange(tenantId, [id], actorId);
      }
    } catch (e) {
      if (e instanceof AccessManageRequiredError) {
        return sendApiError(
          reply,
          request,
          403,
          e.code,
          "Чтобы выдавать этому пользователю другие операции или право выдавать склад другим, сначала включите «Доступ: управление» (access.manage)."
        );
      }
      if (e instanceof AccessModuleViewRequiredError) {
        return sendApiError(
          reply,
          request,
          403,
          e.code,
          "Чтобы разрешить выдавать доступ другим, сначала включите доступ к разделу «Доступ» (access.upravlenie.view) для этого пользователя."
        );
      }
      if (e instanceof SuperviseePatchError) {
        return sendApiError(reply, request, 400, "SUPERVISEE_PATCH", e.message);
      }
      throw e;
    }

    const actionTypes: string[] = [];
    if (body.role?.trim() || body.is_active != null) actionTypes.push("user.profile.updated");
    if (body.remove_permission_keys?.length || permDefined || body.grant_delegation_allow?.length || body.grant_delegation_revoke?.length || extraRoleTouched) actionTypes.push("permissions.updated");
    if (scopeTouched) actionTypes.push("scope.updated");
    if (superviseeTouched) actionTypes.push("supervisees.updated");
    const action_type = actionTypes.length ? actionTypes.join("+") : "access.updated";

    await prisma.accessLog.create({
      data: {
        tenant_id: tenantId,
        actor_user_id: actorId,
        target_user_id: id,
        action_type,
        entity_type: "user",
        entity_id: String(id),
        old_value: { role: existing.role, is_active: existing.is_active },
        new_value: body,
        ip_address: request.ip ?? null,
        device: String(request.headers["user-agent"] ?? "").slice(0, 255) || null
      }
    });
    await appendTenantAuditEvent({
      tenantId: tenantId,
      actorUserId: actorId,
      entityType: "user",
      entityId: id,
      action: action_type,
      payload: body
    });
    return reply.send({ ok: true });
  });

  app.post("/api/:slug/access/users/:id/clone", { preHandler: [...adminOrAccessManager] }, async (request, reply) => {
    const ok = ensureTenantContext(request, reply);
    if (!ok) return;
    const tenantId = request.tenant!.id;
    const targetId = Number((request.params as { id: string }).id);
    const sourceId = Number((request.body as { source_user_id?: number })?.source_user_id);
    if (!Number.isInteger(targetId) || !Number.isInteger(sourceId)) {
      return sendApiError(reply, request, 400, "InvalidId", "Некорректный ID пользователя");
    }
    if (
      !(await actorCanSeeAccessUser(request, tenantId, targetId)) ||
      !(await actorCanSeeAccessUser(request, tenantId, sourceId))
    ) {
      return sendApiError(reply, request, 404, "UserNotFound");
    }
    const [sourceUser, targetUser] = await Promise.all([
      prisma.user.findFirst({ where: { id: sourceId, tenant_id: tenantId } }),
      prisma.user.findFirst({ where: { id: targetId, tenant_id: tenantId } })
    ]);
    if (!sourceUser || !targetUser) return sendApiError(reply, request, 404, "UserNotFound");
    const actorId = actorUserIdOrNull(request);
    if (!isAdminActor({ userId: actorId, role: getAccessUser(request)?.role })) {
      return sendApiError(reply, request, 403, "ACCESS_ADMIN_ONLY", "Копировать доступ может только администратор.");
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: targetId }, data: { role: sourceUser.role, is_active: sourceUser.is_active } });
      await tx.userRole.deleteMany({ where: { user_id: targetId } });
      const sourceRoles = await tx.userRole.findMany({ where: { user_id: sourceId } });
      if (sourceRoles.length > 0) {
        await tx.userRole.createMany({
          data: sourceRoles.map((r) => ({ user_id: targetId, role_id: r.role_id })),
          skipDuplicates: true
        });
      }
      await tx.userPermission.deleteMany({ where: { user_id: targetId } });
      const sourcePerms = await tx.userPermission.findMany({ where: { user_id: sourceId } });
      if (sourcePerms.length > 0) {
        await tx.userPermission.createMany({
          data: sourcePerms.map((p) => ({ user_id: targetId, permission_id: p.permission_id, effect: p.effect })),
          skipDuplicates: true
        });
      }
    });

    await replaceUserScopes(tenantId, targetId, {
      branch_codes: (await prisma.userBranchLink.findMany({ where: { user_id: sourceId, tenant_id: tenantId }, select: { branch_code: true } })).map((x) => x.branch_code),
      warehouse_ids: (await prisma.warehouseUserLink.findMany({ where: { user_id: sourceId }, select: { warehouse_id: true } })).map((x) => x.warehouse_id),
      cash_desk_ids: (await prisma.cashDeskUserLink.findMany({ where: { user_id: sourceId }, select: { cash_desk_id: true } })).map((x) => x.cash_desk_id),
      payment_methods: (await prisma.userPaymentMethodLink.findMany({ where: { user_id: sourceId, tenant_id: tenantId }, select: { payment_method: true } })).map((x) => x.payment_method),
      territory_ids: (
        await prisma.territoryUserLink.findMany({
          where: { user_id: sourceId, territory: { tenant_id: tenantId } },
          select: { territory_id: true }
        })
      ).map((x) => x.territory_id),
      trade_direction_ids: (
        await prisma.userTradeDirectionLink.findMany({
          where: { user_id: sourceId, tenant_id: tenantId },
          select: { trade_direction_id: true }
        })
      ).map((x) => x.trade_direction_id)
    });
    const srcWhLinks = await prisma.warehouseUserLink.findMany({
      where: { user_id: sourceId },
      select: { warehouse_id: true, link_role: true }
    });
    for (const l of srcWhLinks) {
      await prisma.warehouseUserLink.updateMany({
        where: { user_id: targetId, warehouse_id: l.warehouse_id },
        data: { link_role: l.link_role }
      });
    }
    await prisma.accessLog.create({
      data: {
        tenant_id: tenantId,
        actor_user_id: actorId,
        target_user_id: targetId,
        action_type: "access.cloned",
        entity_type: "user",
        entity_id: String(targetId),
        old_value: {},
        new_value: { source_user_id: sourceId }
      }
    });
    return reply.send({ ok: true });
  });
}
