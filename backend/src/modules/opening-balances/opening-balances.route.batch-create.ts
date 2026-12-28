import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { sendApiError, zodValidationExtras } from "../../lib/api-error";
import {
  isDocumentEditPeriodLockedError,
  sendDocumentEditPeriodLocked
} from "../../lib/document-edit-lock.http";
import { assertDocWritableByDate } from "../../lib/document-edit-lock.request";
import { writeApiRateLimitRouteOpts } from "../../lib/rate-limit-config";
import { ensureTenantContext } from "../../lib/tenant-context";
import { actorUserIdOrNull } from "../../lib/request-actor";
import { jwtAccessVerify, requireAnyPermission } from "../auth/auth.prehandlers";
import { createOpeningBalance } from "./opening-balances.service";
import type { OpeningBalanceListRow } from "./opening-balances.types";

const openingWritePre = [
  jwtAccessVerify,
  requireAnyPermission([
    "cash.nachalnye_balansy.create",
    "cash.nachalnye_balansy.update",
    "cash.nachalnye_balansy.void",
    "cash.nachalnye_balansy.restore"
  ])
] as const;

const createItem = z.object({
  client_id: z.number().int().positive(),
  balance_type: z.enum(["debt", "surplus"]),
  amount: z.number().positive(),
  payment_type: z.string().min(1).max(64),
  cash_desk_id: z.number().int().positive().nullable().optional(),
  trade_direction: z.string().max(128).optional().nullable(),
  note: z.string().max(2000).optional().nullable(),
  paid_at: z.string().max(40).optional().nullable()
});

const batchCreateBody = z.object({
  items: z.array(createItem).min(1).max(200)
});

export async function registerOpeningBalanceBatchCreateRoute(app: FastifyInstance) {
  app.post(
    "/api/:slug/opening-balances/batch-create",
    { preHandler: [...openingWritePre], ...writeApiRateLimitRouteOpts },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = batchCreateBody.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
      }
      const created: OpeningBalanceListRow[] = [];
      const failed: Array<{ client_id: number; error: string }> = [];
      for (const item of parsed.data.items) {
        try {
          if (item.paid_at) {
            const paidAt = new Date(item.paid_at);
            if (!Number.isNaN(paidAt.getTime())) {
              await assertDocWritableByDate(request, "opening_balances", paidAt);
            }
          }
          created.push(await createOpeningBalance(request.tenant!.id, item, actorUserIdOrNull(request)));
        } catch (e) {
          if (isDocumentEditPeriodLockedError(e)) return sendDocumentEditPeriodLocked(reply, request, e);
          failed.push({
            client_id: item.client_id,
            error: e instanceof Error ? e.message : "CREATE_FAILED"
          });
        }
      }
      return reply.status(201).send({ created, failed });
    }
  );
}
