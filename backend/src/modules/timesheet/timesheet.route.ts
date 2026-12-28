import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { sendApiError, zodValidationExtras } from "../../lib/api-error";
import { actorUserIdOrNull } from "../../lib/request-actor";
import { ensureTenantContext } from "../../lib/tenant-context";
import { ADMIN_AND_OPERATOR_LIKE_ROLES, TENANT_ADMIN_ROLE } from "../../lib/tenant-user-roles";
import { jwtAccessVerify, requireRoles } from "../auth/auth.prehandlers";
import { accessStaffDirectoryWhere } from "../staff/staff.route.shared";
import { listTimesheetFilters, listTimesheetMatrix, patchAttendanceCell, patchAttendanceCells } from "./timesheet.service";
import { ALL_ATTENDANCE_SOURCES, ALL_ATTENDANCE_STATUSES } from "../tabel/tabel-engine.pure";
import { registerTimesheetNormRoutes, timesheetActorLabel } from "./timesheet.route.norm";

const readRoles = [
  ...ADMIN_AND_OPERATOR_LIKE_ROLES,
  "supervisor",
  "commercial_director",
  "dispatcher",
  "logist"
] as const;
const writeRoles = ADMIN_AND_OPERATOR_LIKE_ROLES;

const statusEnum = z.enum(ALL_ATTENDANCE_STATUSES);
const sourceEnum = z.enum(ALL_ATTENDANCE_SOURCES);

const patchBody = z.object({
  status: statusEnum,
  source: sourceEnum.optional(),
  comment: z.string().max(500).optional()
});

const batchBody = z.object({
  entries: z
    .array(
      z.object({
        userId: z.number().int().positive(),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        status: statusEnum,
        source: sourceEnum.optional(),
        comment: z.string().max(500).optional()
      })
    )
    .min(1)
    .max(2000)
});

function mapPatchError(reply: Parameters<typeof sendApiError>[0], request: Parameters<typeof sendApiError>[1], e: unknown): boolean {
  const msg = e instanceof Error ? e.message : "";
  if (msg === "BAD_DATE") return void sendApiError(reply, request, 400, "BadDate"), true;
  if (msg === "FUTURE_DATE_DENIED") return void sendApiError(reply, request, 400, "FutureDateDenied"), true;
  if (msg === "PAYROLL_PERIOD_LOCKED") return void sendApiError(reply, request, 409, "PayrollPeriodLocked"), true;
  if (msg === "USER_NOT_FOUND") return void sendApiError(reply, request, 404, "UserNotFound"), true;
  if (msg === "SLOT_LEFT_DAY_LOCKED") return void sendApiError(reply, request, 403, "SlotLeftDayLocked"), true;
  return false;
}

function actorIsAdmin(request: { user?: unknown }): boolean {
  const role = (request.user as { role?: string } | undefined)?.role?.trim();
  return role === TENANT_ADMIN_ROLE;
}

/** `roles=a,b` yoki `roles=a&roles=b` (Fastify array) → unique list. */
function parseCsvOrList(raw: unknown): string[] | undefined {
  if (raw == null) return undefined;
  if (Array.isArray(raw)) {
    const list = raw
      .flatMap((x) => String(x).split(","))
      .map((s) => s.trim())
      .filter(Boolean);
    return list.length ? [...new Set(list)] : undefined;
  }
  const s = String(raw).trim();
  if (!s) return undefined;
  const list = s.split(",").map((x) => x.trim()).filter(Boolean);
  return list.length ? [...new Set(list)] : undefined;
}

export async function registerTimesheetRoutes(app: FastifyInstance) {
  await registerTimesheetNormRoutes(app);

  app.get(
    "/api/:slug/timesheet/filters",
    { preHandler: [jwtAccessVerify, requireRoles(...readRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const staffScope = await accessStaffDirectoryWhere(request, request.tenant!.id);
      const data = await listTimesheetFilters(request.tenant!.id, staffScope);
      return reply.send({ data });
    }
  );

  app.get(
    "/api/:slug/timesheet",
    { preHandler: [jwtAccessVerify, requireRoles(...readRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const q = request.query as Record<string, unknown>;
      const month = String(q.month ?? "").trim();
      if (!month) return sendApiError(reply, request, 400, "BadMonth");
      const userIdRaw = q.user_id != null ? String(q.user_id).trim() : "";
      const user_id = userIdRaw ? Number.parseInt(userIdRaw, 10) : undefined;
      if (userIdRaw && Number.isNaN(user_id)) return sendApiError(reply, request, 400, "BadUserId");
      try {
        const roles = parseCsvOrList(q.roles) ?? parseCsvOrList(q.role);
        const branches = parseCsvOrList(q.branches) ?? parseCsvOrList(q.branch);
        const directionRaw = String(q.direction_id ?? q.direction ?? "").trim();
        const direction_id = directionRaw ? Number.parseInt(directionRaw, 10) : undefined;
        const staffScope = await accessStaffDirectoryWhere(request, request.tenant!.id);
        const data = await listTimesheetMatrix(
          request.tenant!.id,
          {
            month,
            roles,
            branches,
            branch: branches?.length === 1 ? branches[0] : undefined,
            direction_id: Number.isFinite(direction_id) ? direction_id : undefined,
            user_id
          },
          staffScope
        );
        return reply.send({ data });
      } catch (e) {
        const msg = e instanceof Error ? e.message : "";
        if (msg === "BAD_MONTH") return sendApiError(reply, request, 400, "BadMonth");
        throw e;
      }
    }
  );

  // Массовая правка табеля одним запросом (paint-режим, диапазон дней, «Сохранить»).
  app.patch(
    "/api/:slug/timesheet/batch",
    { preHandler: [jwtAccessVerify, requireRoles(...writeRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = batchBody.safeParse(request.body);
      if (!parsed.success)
        return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
      try {
        const staffScope = await accessStaffDirectoryWhere(request, request.tenant!.id);
        const data = await patchAttendanceCells(
          request.tenant!.id,
          actorUserIdOrNull(request),
          parsed.data.entries,
          await timesheetActorLabel(request),
          { actorIsAdmin: actorIsAdmin(request), staffScope }
        );
        return reply.send(data);
      } catch (e) {
        if (mapPatchError(reply, request, e)) return;
        throw e;
      }
    }
  );

  app.patch(
    "/api/:slug/timesheet/:userId/:date",
    { preHandler: [jwtAccessVerify, requireRoles(...writeRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const p = request.params as { userId: string; date: string };
      const userId = Number.parseInt(p.userId, 10);
      if (Number.isNaN(userId)) return sendApiError(reply, request, 400, "BadUserId");
      const parsed = patchBody.safeParse(request.body);
      if (!parsed.success)
        return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
      try {
        const data = await patchAttendanceCell(
          request.tenant!.id,
          actorUserIdOrNull(request),
          {
            userId,
            date: p.date,
            status: parsed.data.status,
            source: parsed.data.source,
            comment: parsed.data.comment,
            changedBy: await timesheetActorLabel(request)
          },
          {
            actorIsAdmin: actorIsAdmin(request),
            staffScope: await accessStaffDirectoryWhere(request, request.tenant!.id)
          }
        );
        return reply.send(data);
      } catch (e) {
        if (mapPatchError(reply, request, e)) return;
        throw e;
      }
    }
  );
}
