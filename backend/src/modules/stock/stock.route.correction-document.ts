import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { actorUserIdOrNull } from "../../lib/request-actor";
import { sendApiError, zodValidationExtras } from "../../lib/api-error";
import {
  isDocumentEditPeriodLockedError,
  sendDocumentEditPeriodLocked
} from "../../lib/document-edit-lock.http";
import { assertDocWritableById } from "../../lib/document-edit-lock.request";
import { ensureTenantContext } from "../../lib/tenant-context";
import { jwtAccessVerify } from "../auth/auth.prehandlers";
import { requireRolesOrSkladchikEntitlement } from "../staff/skladchik-access.prehandler";
import { adminRoles } from "./stock.route.shared";
import { correctionUpdateBodySchema } from "./stock.route.schemas";
import { correctionFailure } from "./warehouse-correction.notice.pure";
import {
  getWarehouseCorrectionDetail,
  listWarehouseCorrectionHistory,
  updateWarehouseCorrection
} from "./warehouse-correction.service";

function parseDocumentId(raw: unknown): number | null {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) return null;
  return id;
}

function sendCorrectionError(reply: FastifyReply, request: FastifyRequest, error: unknown) {
  if (isDocumentEditPeriodLockedError(error)) return sendDocumentEditPeriodLocked(reply, request, error);
  const failure = correctionFailure(error);
  if (failure) return sendApiError(reply, request, failure.status, failure.code, failure.message);
  throw error;
}

export async function registerStockCorrectionDocumentRoutes(app: FastifyInstance) {
  app.get(
    "/api/:slug/stock/corrections/:id",
    {
      preHandler: [
        jwtAccessVerify,
        requireRolesOrSkladchikEntitlement(adminRoles, "correction_list", ["warehouse.korrektirovka.view"])
      ]
    },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const id = parseDocumentId((request.params as { id?: string }).id);
      if (id == null) return sendApiError(reply, request, 400, "ValidationError");
      try {
        const data = await getWarehouseCorrectionDetail(request.tenant!.id, id);
        return reply.send(data);
      } catch (error) {
        return sendCorrectionError(reply, request, error);
      }
    }
  );

  app.get(
    "/api/:slug/stock/corrections/:id/history",
    {
      preHandler: [
        jwtAccessVerify,
        requireRolesOrSkladchikEntitlement(adminRoles, "correction_list", ["warehouse.korrektirovka.history"])
      ]
    },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const id = parseDocumentId((request.params as { id?: string }).id);
      if (id == null) return sendApiError(reply, request, 400, "ValidationError");
      try {
        const data = await listWarehouseCorrectionHistory(request.tenant!.id, id);
        return reply.send(data);
      } catch (error) {
        return sendCorrectionError(reply, request, error);
      }
    }
  );

  app.patch(
    "/api/:slug/stock/corrections/:id",
    {
      preHandler: [
        jwtAccessVerify,
        requireRolesOrSkladchikEntitlement(adminRoles, "correction_add", ["warehouse.korrektirovka.update"])
      ]
    },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const id = parseDocumentId((request.params as { id?: string }).id);
      if (id == null) return sendApiError(reply, request, 400, "ValidationError");
      const parsed = correctionUpdateBodySchema.safeParse(request.body);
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
        await assertDocWritableById(request, "stock", id, "correction");
        const result = await updateWarehouseCorrection(
          request.tenant!.id,
          id,
          parsed.data,
          actorUserIdOrNull(request)
        );
        return reply.send(result);
      } catch (error) {
        return sendCorrectionError(reply, request, error);
      }
    }
  );
}
