import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { sendApiError, zodValidationExtras } from "../../lib/api-error";
import { writeApiRateLimitRouteOpts } from "../../lib/rate-limit-config";
import { actorUserIdOrNull } from "../../lib/request-actor";
import { ensureTenantContext } from "../../lib/tenant-context";
import { positiveIntPathIdParamsSchema } from "../../contracts/route-params.schemas";
import { getAccessUser, jwtAccessVerify } from "../auth/auth.prehandlers";
import { approvalErrorStatus, decideStaffTransfer } from "./staff-transfer-approval.service";
import { cancelStaffTransfer, createStaffTransfer, resubmitStaffTransfer } from "./staff-transfer.create";
import { previewStaffTransfer } from "./staff-transfer.preview";
import {
  getStaffTransfer,
  listStaffTransfers,
  staffRoleHistory,
  staffTransferOptions,
  staffTransferReport
} from "./staff-transfer.read";
import {
  managerBodySchema,
  staffTransferCreateSchema,
  staffTransferDecisionSchema,
  staffTransferListQuerySchema,
  staffTransferReportQuerySchema,
  staffTransferSettingsSchema
} from "./staff-transfer.schema";
import { getStaffTransferSettings, saveStaffTransferSettings } from "./staff-transfer-settings.service";
import { setUserManager } from "./staff-hierarchy.service";

const ERRORS: Record<string, [number, string]> = {
  NOT_FOUND: [404, "NotFound"],
  BAD_USER: [400, "BadUser"],
  ADMIN_TARGET: [400, "AdminTargetForbidden"],
  TRANSITION_NOT_ALLOWED: [400, "TransitionNotAllowed"],
  NO_MANAGER: [400, "NoManager"],
  EMPTY_CHAIN: [400, "EmptyApprovalChain"],
  OPEN_REQUEST_EXISTS: [409, "OpenRequestExists"],
  BAD_SLOT: [400, "BadSlot"],
  SLOT_OCCUPIED: [409, "SlotOccupied"],
  CASH_DESK_REQUIRED: [400, "CashDeskRequired"],
  BAD_CASH_DESK: [400, "BadCashDesk"],
  BAD_MANAGER: [400, "BadManager"],
  BAD_DATE: [400, "BadDate"],
  WEB_LOGIN_REQUIRED: [400, "WebLoginRequired"],
  WEB_PASSWORD_REQUIRED: [400, "WebPasswordRequired"],
  LOGIN_TAKEN: [409, "LoginTaken"],
  NOT_OPEN: [409, "RequestNotOpen"],
  NOT_RETURNED: [409, "RequestNotReturned"],
  SELF: [400, "ManagerSelf"],
  CYCLE: [400, "ManagerCycle"],
  INACTIVE: [400, "ManagerInactive"],
  HR_APPROVER: [400, "HrCannotApprove"],
  BAD_PROBATION: [400, "BadProbationDays"],
  BAD_ROLE: [400, "BadRole"],
  MANAGER_REQUIRED: [400, "ManagerRequired"]
};

function fail(reply: FastifyReply, request: FastifyRequest, e: unknown) {
  const code = e instanceof Error ? e.message : "";
  const approval = approvalErrorStatus(code);
  if (approval) return sendApiError(reply, request, approval, code);
  const hit = ERRORS[code];
  if (hit) return sendApiError(reply, request, hit[0], hit[1]);
  throw e;
}

const auth = { preHandler: [jwtAccessVerify] };
const write = { preHandler: [jwtAccessVerify], ...writeApiRateLimitRouteOpts };

/** «Перевод сотрудника»: sozlama, so'rov, tasdiq, tarix, hisobot, rahbar. Ruxsatlar — route guard. */
export async function registerStaffTransferRoutes(app: FastifyInstance) {
  app.get("/api/:slug/settings/staff-transfers", auth, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    return reply.send({ data: await getStaffTransferSettings(request.tenant!.id) });
  });

  app.put("/api/:slug/settings/staff-transfers", write, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const parsed = staffTransferSettingsSchema.safeParse(request.body);
    if (!parsed.success) return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
    try {
      return reply.send({ data: await saveStaffTransferSettings(request.tenant!.id, parsed.data) });
    } catch (e) {
      return fail(reply, request, e);
    }
  });

  app.get("/api/:slug/staff-transfers", auth, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const q = staffTransferListQuerySchema.safeParse(request.query);
    if (!q.success) return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(q.error));
    return reply.send({ data: await listStaffTransfers(request.tenant!.id, q.data) });
  });

  app.get("/api/:slug/staff-transfers/options", auth, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    return reply.send({ data: await staffTransferOptions(request.tenant!.id) });
  });

  app.get("/api/:slug/staff-transfers/report", auth, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const q = staffTransferReportQuerySchema.safeParse(request.query);
    if (!q.success) return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(q.error));
    return reply.send({ data: await staffTransferReport(request.tenant!.id, q.data.from, q.data.to) });
  });

  app.get("/api/:slug/staff-transfers/history/:id", auth, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const p = positiveIntPathIdParamsSchema.safeParse(request.params);
    if (!p.success) return sendApiError(reply, request, 400, "InvalidId");
    return reply.send({ data: await staffRoleHistory(request.tenant!.id, p.data.id) });
  });

  app.get("/api/:slug/staff-transfers/:id", auth, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const p = positiveIntPathIdParamsSchema.safeParse(request.params);
    if (!p.success) return sendApiError(reply, request, 400, "InvalidId");
    try {
      return reply.send({ data: await getStaffTransfer(request.tenant!.id, p.data.id) });
    } catch (e) {
      return fail(reply, request, e);
    }
  });

  app.post("/api/:slug/staff-transfers/preview", write, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const parsed = staffTransferCreateSchema.safeParse(request.body);
    if (!parsed.success) return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
    try {
      if (!parsed.data.user_id || !parsed.data.to_role) return sendApiError(reply, request, 400, "ValidationError");
      return reply.send({
        data: await previewStaffTransfer(request.tenant!.id, {
          user_id: parsed.data.user_id,
          to_role: parsed.data.to_role,
          to_slot_id: parsed.data.to_slot_id,
          to_cash_desk_id: parsed.data.to_cash_desk_id
        })
      });
    } catch (e) {
      return fail(reply, request, e);
    }
  });

  app.post("/api/:slug/staff-transfers", write, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const parsed = staffTransferCreateSchema.safeParse(request.body);
    if (!parsed.success) return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
    const actor = actorUserIdOrNull(request);
    if (!actor) return sendApiError(reply, request, 401, "InvalidAccessUser");
    try {
      return reply.status(201).send({ data: await createStaffTransfer(request.tenant!.id, actor, parsed.data) });
    } catch (e) {
      return fail(reply, request, e);
    }
  });

  app.post("/api/:slug/staff-transfers/:id/cancel", write, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const p = positiveIntPathIdParamsSchema.safeParse(request.params);
    if (!p.success) return sendApiError(reply, request, 400, "InvalidId");
    try {
      return reply.send({ data: await cancelStaffTransfer(request.tenant!.id, p.data.id) });
    } catch (e) {
      return fail(reply, request, e);
    }
  });

  app.post("/api/:slug/staff-transfers/:id/resubmit", write, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const p = positiveIntPathIdParamsSchema.safeParse(request.params);
    if (!p.success) return sendApiError(reply, request, 400, "InvalidId");
    try {
      return reply.send({ data: await resubmitStaffTransfer(request.tenant!.id, p.data.id) });
    } catch (e) {
      return fail(reply, request, e);
    }
  });

  for (const decision of ["approve", "return"] as const) {
    app.post(`/api/:slug/staff-transfers/:id/${decision}`, write, async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const p = positiveIntPathIdParamsSchema.safeParse(request.params);
      if (!p.success) return sendApiError(reply, request, 400, "InvalidId");
      const body = staffTransferDecisionSchema.safeParse(request.body);
      if (!body.success) return sendApiError(reply, request, 400, "CommentRequired");
      const user = getAccessUser(request);
      try {
        const data = await decideStaffTransfer(
          request.tenant!.id,
          p.data.id,
          { id: Number(user.sub), role: user.role },
          decision,
          body.data.comment
        );
        return reply.send({ data });
      } catch (e) {
        return fail(reply, request, e);
      }
    });
  }

  app.put("/api/:slug/staff-transfers/managers/:id", write, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const p = positiveIntPathIdParamsSchema.safeParse(request.params);
    if (!p.success) return sendApiError(reply, request, 400, "InvalidId");
    const body = managerBodySchema.safeParse(request.body);
    if (!body.success) return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(body.error));
    try {
      return reply.send({ data: await setUserManager(request.tenant!.id, p.data.id, body.data.manager_user_id) });
    } catch (e) {
      return fail(reply, request, e);
    }
  });
}
