import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  batchConfirmReviewPaymentsBodySchema,
  batchCreatePaymentsBodySchema,
  batchPatchPaymentsBodySchema
} from "../../contracts/payments.schemas";
import { sendApiError, zodValidationExtras } from "../../lib/api-error";
import {
  isDocumentEditPeriodLockedError,
  sendDocumentEditPeriodLocked
} from "../../lib/document-edit-lock.http";
import { assertDocWritableByDate, assertDocWritableById } from "../../lib/document-edit-lock.request";
import { writeApiRateLimitRouteOpts } from "../../lib/rate-limit-config";
import { ensureTenantContext } from "../../lib/tenant-context";
import { actorUserIdOrNull } from "../../lib/request-actor";
import { PAYMENT_WEB_ROLES } from "../../lib/tenant-user-roles";
import { getAccessUser, jwtAccessVerify, requireRoles } from "../auth/auth.prehandlers";
import { assertOrderAgentAllowedForActor } from "../access/access-agent-scope";
import {
  confirmPendingPaymentsBatch,
  createPayment,
  updatePayment
} from "./payments.service";

const catalogRoles = PAYMENT_WEB_ROLES;

function paidAtOrNow(raw: string | null | undefined): Date {
  if (raw && String(raw).trim()) {
    const parsed = new Date(String(raw).trim());
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

async function assertLedgerAgent(
  request: FastifyRequest,
  ledgerAgentId: number | null | undefined
): Promise<void> {
  if (ledgerAgentId == null || ledgerAgentId < 1) return;
  const viewer = getAccessUser(request);
  await assertOrderAgentAllowedForActor(request.tenant!.id, ledgerAgentId, {
    userId: actorUserIdOrNull(request),
    role: viewer.role ?? ""
  });
}

export async function registerPaymentBatchWriteRoutes(app: FastifyInstance) {
  app.post(
    "/api/:slug/payments/batch",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)], ...writeApiRateLimitRouteOpts },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = batchCreatePaymentsBodySchema.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(
          reply,
          request,
          400,
          "ValidationError",
          "Некорректные данные запроса",
          zodValidationExtras(parsed.error)
        );
      }
      const created: unknown[] = [];
      const failed: Array<{ index: number; error: string }> = [];
      for (let index = 0; index < parsed.data.items.length; index += 1) {
        const item = parsed.data.items[index]!;
        try {
          await assertDocWritableByDate(request, "payments", paidAtOrNow(item.paid_at));
          await assertLedgerAgent(request, item.ledger_agent_id);
          created.push(await createPayment(request.tenant!.id, item, actorUserIdOrNull(request)));
        } catch (e) {
          if (isDocumentEditPeriodLockedError(e)) return sendDocumentEditPeriodLocked(reply, request, e);
          failed.push({ index, error: e instanceof Error ? e.message : "CREATE_FAILED" });
        }
      }
      return reply.status(201).send({ created, failed });
    }
  );

  app.post(
    "/api/:slug/payments/batch-patch",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)], ...writeApiRateLimitRouteOpts },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = batchPatchPaymentsBodySchema.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(
          reply,
          request,
          400,
          "ValidationError",
          "Некорректные данные запроса",
          zodValidationExtras(parsed.error)
        );
      }
      return reply.send(await patchPaymentItems(request, reply, parsed.data.items));
    }
  );

  app.post(
    "/api/:slug/payments/batch-confirm-review",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)], ...writeApiRateLimitRouteOpts },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = batchConfirmReviewPaymentsBodySchema.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(
          reply,
          request,
          400,
          "ValidationError",
          "Некорректные данные запроса",
          zodValidationExtras(parsed.error)
        );
      }
      const patches = parsed.data.items
        .filter((item) => item.patch && Object.keys(item.patch).length > 0)
        .map((item) => ({ id: item.id, patch: item.patch! }));
      if (patches.length > 0) {
        const patched = await patchPaymentItems(request, reply, patches);
        if (reply.sent) return;
        if (patched.failed.length > 0) {
          return reply.status(409).send({ ok: [], failed: patched.failed, patched: patched.updated });
        }
      }
      try {
        for (const item of parsed.data.items) {
          await assertDocWritableById(request, "payments", item.id);
        }
        const result = await confirmPendingPaymentsBatch(
          request.tenant!.id,
          parsed.data.items.map((item) => item.id),
          actorUserIdOrNull(request)
        );
        return reply.send(result);
      } catch (e) {
        if (isDocumentEditPeriodLockedError(e)) return sendDocumentEditPeriodLocked(reply, request, e);
        throw e;
      }
    }
  );
}

async function patchPaymentItems(
  request: FastifyRequest,
  reply: FastifyReply,
  items: Array<{ id: number; patch: Parameters<typeof updatePayment>[2] }>
): Promise<{ updated: number[]; failed: Array<{ id: number; error: string }> }> {
  const updated: number[] = [];
  const failed: Array<{ id: number; error: string }> = [];
  for (const item of items) {
    try {
      await assertDocWritableById(request, "payments", item.id);
      if (item.patch.paid_at != null && String(item.patch.paid_at).trim()) {
        const paidAt = new Date(String(item.patch.paid_at).trim());
        if (!Number.isNaN(paidAt.getTime())) {
          await assertDocWritableByDate(request, "payments", paidAt, item.id);
        }
      }
      await updatePayment(request.tenant!.id, item.id, item.patch, actorUserIdOrNull(request));
      updated.push(item.id);
    } catch (e) {
      if (isDocumentEditPeriodLockedError(e)) {
        sendDocumentEditPeriodLocked(reply, request, e);
        return { updated, failed };
      }
      failed.push({ id: item.id, error: e instanceof Error ? e.message : "PATCH_FAILED" });
    }
  }
  return { updated, failed };
}
