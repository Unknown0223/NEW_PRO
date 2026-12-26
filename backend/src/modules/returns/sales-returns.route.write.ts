import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { sendApiError, zodValidationExtras } from "../../lib/api-error";
import {
  isDocumentEditPeriodLockedError,
  sendDocumentEditPeriodLocked
} from "../../lib/document-edit-lock.http";
import {
  assertDocWritableByDate,
  assertDocWritableById
} from "../../lib/document-edit-lock.request";
import { ensureTenantContext } from "../../lib/tenant-context";
import { actorUserIdOrNull } from "../../lib/request-actor";
import { ADMIN_AND_OPERATOR_LIKE_ROLES } from "../../lib/tenant-user-roles";
import { jwtAccessVerify, requireRoles } from "../auth/auth.prehandlers";
import { parseSelectedMastersFromQuery, resolveConstraintScope } from "../linkage/linkage.service";
import {
  createSalesReturn,
  listSalesReturns,
  listSalesReturnsForOrder,
  getSalesReturnById
} from "./sales-returns.service";
import {
  getClientReturnsData,
  createPeriodReturn,
  createPeriodReturnBatch,
  createFullReturnFromOrder,
  previewPolkiAutoBonusReverse
} from "./returns-enhanced.service";
import { acceptSalesReturn, rejectSalesReturn } from "./returns-enhanced.accept";
import { acceptDailyReturnWaybill } from "./returns-daily-waybills";
import { ensureAnyPermission } from "../access/ensure-any-permission";
import { returnCreatePermission } from "../orders/order-create-permissions";
const catalogRoles = ADMIN_AND_OPERATOR_LIKE_ROLES;

const priceTypeOptional = z.string().trim().min(1).max(128).optional().nullable();

const createBody = z.object({
  warehouse_id: z.number().int().positive(),
  client_id: z.number().int().positive().nullable().optional(),
  order_id: z.number().int().positive().nullable().optional(),
  price_type: priceTypeOptional,
  refund_amount: z.number().positive().nullable().optional(),
  note: z.string().max(2000).optional().nullable(),
  refusal_reason_ref: z.string().trim().max(128).optional().nullable(),
  /** Ixtiyoriy vazvrat ID (har qanday matn); bo‘sh → avto R-… */
  number: z.string().trim().min(1).max(48).optional().nullable(),
  /** Offline/retry UUID — bir xil kalit → mavjud vazvrat */
  client_uuid: z.string().trim().uuid().max(64).optional().nullable(),
  /** Snapshot yo‘nalish; null = Без направления */
  trade_direction_id: z.union([z.number().int().positive(), z.null()]),
  lines: z
    .array(
      z.object({
        product_id: z.number().int().positive(),
        qty: z.number().positive()
      })
    )
    .min(1)
});

const periodReturnLine = z.object({
  product_id: z.number().int().positive(),
  qty: z.number().positive().optional(),
  paid_qty: z.number().min(0).optional(),
  bonus_qty: z.number().min(0).optional(),
  bonus_cash: z.number().min(0).optional(),
  return_qty: z.number().min(0).optional(),
  return_as_product_id: z.number().int().positive().optional()
});

const periodReturnBody = z.object({
  client_id: z.number().int().positive(),
  order_id: z.number().int().positive().optional(),
  warehouse_id: z.number().int().positive().optional(),
  price_type: priceTypeOptional,
  date_from: z.string().optional(),
  date_to: z.string().optional(),
  note: z.string().max(2000).optional().nullable(),
  refusal_reason_ref: z.string().trim().max(128).optional().nullable(),
  bonus_debt_amount: z.number().min(0).optional(),
  lines: z.array(periodReturnLine).min(1)
});

const polkiAutoBonusPreviewBody = z.object({
  client_id: z.number().int().positive(),
  order_id: z.number().int().positive().optional(),
  date_from: z.string().optional(),
  date_to: z.string().optional(),
  price_type: priceTypeOptional,
  category_ids: z.array(z.number().int().positive()).optional(),
  lines: z
    .array(
      z.object({
        product_id: z.number().int().positive(),
        return_qty: z.number().positive()
      })
    )
    .min(1)
    .max(400)
});

const periodReturnBatchLine = z.object({
  order_id: z.number().int().positive(),
  product_id: z.number().int().positive(),
  qty: z.number().positive().optional(),
  paid_qty: z.number().min(0).optional(),
  bonus_qty: z.number().min(0).optional(),
  bonus_cash: z.number().min(0).optional(),
  return_qty: z.number().min(0).optional(),
  return_as_product_id: z.number().int().positive().optional()
});

const periodReturnBatchBody = z.object({
  client_id: z.number().int().positive(),
  warehouse_id: z.number().int().positive().optional(),
  price_type: priceTypeOptional,
  note: z.string().max(2000).optional().nullable(),
  refusal_reason_ref: z.string().trim().max(128).optional().nullable(),
  bonus_debt_amount: z.number().min(0).optional(),
  lines: z.array(periodReturnBatchLine).min(1)
});

const fullReturnBody = z.object({
  order_id: z.number().int().positive(),
  warehouse_id: z.number().int().positive().optional(),
  price_type: priceTypeOptional,
  refund_amount: z.number().positive().optional(),
  note: z.string().max(2000).optional().nullable(),
  refusal_reason_ref: z.string().trim().max(128).optional().nullable()
});

function sendReturnNotInterchangeable(reply: FastifyReply, request: FastifyRequest, e: unknown) {
  const pid = (e as Error & { product_id?: number }).product_id;
  return sendApiError(
    reply,
    request,
    400,
    "ReturnNotInterchangeable",
    "Товар не входит в активную группу взаимозаменяемых товаров или выбранный тип цены не соответствует группе. Проверьте группу в каталоге.",
    pid != null ? { product_id: pid } : undefined
  );
}

export async function registerSalesReturnWriteRoutes(app: FastifyInstance) {
  app.post(
    "/api/:slug/returns/polki-auto-bonus/preview",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = polkiAutoBonusPreviewBody.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(
          reply,
          request,
          400,
          "ValidationError",
          undefined,
          zodValidationExtras(parsed.error)
        );
      }
      try {
        const data = await previewPolkiAutoBonusReverse(request.tenant!.id, parsed.data);
        return reply.send(data);
      } catch (e) {
        const code = e instanceof Error ? e.message : "";
        if (code === "BAD_CLIENT") return sendApiError(reply, request, 400, "BadClient");
        throw e;
      }
    }
  );

  app.post(
    "/api/:slug/returns/period",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = periodReturnBody.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(
          reply,
          request,
          400,
          "ValidationError",
          undefined,
          zodValidationExtras(parsed.error)
        );
      }
      if (!(await ensureAnyPermission(request, reply, [returnCreatePermission(parsed.data.order_id)]))) return;
      try {
        await assertDocWritableByDate(request, "returns", new Date());
        const data = await createPeriodReturn(request.tenant!.id, parsed.data, actorUserIdOrNull(request));
        return reply.status(201).send(data);
      } catch (e) {
        if (isDocumentEditPeriodLockedError(e)) return sendDocumentEditPeriodLocked(reply, request, e);
        const code = e instanceof Error ? e.message : "";
        if (code === "BAD_CLIENT") return sendApiError(reply, request, 400, "BadClient");
        if (code === "BAD_PRODUCT") return sendApiError(reply, request, 400, "BadProduct");
        if (code === "EMPTY_LINES") return sendApiError(reply, request, 400, "EmptyLines");
        if (code === "RETURN_QTY_EXCEEDS_ORDERED")
          return sendApiError(reply, request, 400, "QtyExceedsOrdered");
        if (code === "NOTHING_TO_RETURN")
          return sendApiError(reply, request, 400, "NothingToReturn");
        if (code === "ORDER_FULLY_RETURNED")
          return sendApiError(
            reply,
            request,
            400,
            "OrderFullyReturned",
            "По этому заказу возврат уже полностью оформлен."
          );
        if (code === "REFUND_EXCEEDS_ORDER_REMAINING")
          return sendApiError(
            reply,
            request,
            400,
            "RefundExceedsOrderRemaining",
            "Сумма возврата превышает остаток по этому заказу."
          );
        if (code === "BAD_ORDER") return sendApiError(reply, request, 400, "BadOrder");
        if (code === "RETURN_FILTER_EMPTY")
          return sendApiError(
            reply,
            request,
            400,
            "ReturnFilterEmpty",
            "По настройкам возврата нет подходящих заказов (проверьте период и баланс 0)."
          );
        if (code === "RETURN_ORDER_OUT_OF_FILTER")
          return sendApiError(
            reply,
            request,
            400,
            "ReturnOrderOutOfFilter",
            "Заказ не попадает в период или правило баланса 0."
          );
        if (code === "ORDER_NOT_DELIVERED")
          return sendApiError(
            reply,
            request,
            400,
            "OrderNotDelivered",
            "Возврат с полки доступен только для заказов со статусом «Доставлен»."
          );
        if (code === "NO_WAREHOUSE") return sendApiError(reply, request, 400, "NoWarehouse");
        if (code === "BONUS_CASH_EXCEEDS")
          return sendApiError(reply, request, 400, "BonusCashExceeds");
        if (code === "MIXED_LINE_MODES" || code === "MIXED_LINE_FIELDS")
          return sendApiError(reply, request, 400, "BadLineMode");
        if (code === "EMPTY_LINE") return sendApiError(reply, request, 400, "EmptyLine");
        if (code === "RETURN_NOT_INTERCHANGEABLE") return sendReturnNotInterchangeable(reply, request, e);
        throw e;
      }
    }
  );

  // ─── Create period return — bir nechta zakaz (polki po zakaz) ───────────
  app.post(
    "/api/:slug/returns/period-batch",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = periodReturnBatchBody.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(
          reply,
          request,
          400,
          "ValidationError",
          undefined,
          zodValidationExtras(parsed.error)
        );
      }
      try {
        await assertDocWritableByDate(request, "returns", new Date());
        const data = await createPeriodReturnBatch(
          request.tenant!.id,
          parsed.data,
          actorUserIdOrNull(request)
        );
        return reply.status(201).send(data);
      } catch (e) {
        if (isDocumentEditPeriodLockedError(e)) return sendDocumentEditPeriodLocked(reply, request, e);
        const code = e instanceof Error ? e.message : "";
        if (code === "BAD_CLIENT") return sendApiError(reply, request, 400, "BadClient");
        if (code === "BAD_PRODUCT") return sendApiError(reply, request, 400, "BadProduct");
        if (code === "EMPTY_LINES") return sendApiError(reply, request, 400, "EmptyLines");
        if (code === "RETURN_QTY_EXCEEDS_ORDERED")
          return sendApiError(reply, request, 400, "QtyExceedsOrdered");
        if (code === "NOTHING_TO_RETURN")
          return sendApiError(reply, request, 400, "NothingToReturn");
        if (code === "ORDER_FULLY_RETURNED")
          return sendApiError(
            reply,
            request,
            400,
            "OrderFullyReturned",
            "По этому заказу возврат уже полностью оформлен."
          );
        if (code === "REFUND_EXCEEDS_ORDER_REMAINING")
          return sendApiError(
            reply,
            request,
            400,
            "RefundExceedsOrderRemaining",
            "Сумма возврата превышает остаток по этому заказу."
          );
        if (code === "BAD_ORDER") return sendApiError(reply, request, 400, "BadOrder");
        if (code === "RETURN_FILTER_EMPTY")
          return sendApiError(
            reply,
            request,
            400,
            "ReturnFilterEmpty",
            "По настройкам возврата нет подходящих заказов (проверьте период и баланс 0)."
          );
        if (code === "RETURN_ORDER_OUT_OF_FILTER")
          return sendApiError(
            reply,
            request,
            400,
            "ReturnOrderOutOfFilter",
            "Заказ не попадает в период или правило баланса 0."
          );
        if (code === "ORDER_NOT_DELIVERED")
          return sendApiError(
            reply,
            request,
            400,
            "OrderNotDelivered",
            "Возврат с полки доступен только для заказов со статусом «Доставлен»."
          );
        if (code === "NO_WAREHOUSE") return sendApiError(reply, request, 400, "NoWarehouse");
        if (code === "BONUS_CASH_EXCEEDS")
          return sendApiError(reply, request, 400, "BonusCashExceeds");
        if (code === "MIXED_LINE_MODES" || code === "MIXED_LINE_FIELDS")
          return sendApiError(reply, request, 400, "BadLineMode");
        if (code === "EMPTY_LINE") return sendApiError(reply, request, 400, "EmptyLine");
        if (code === "RETURN_NOT_INTERCHANGEABLE") return sendReturnNotInterchangeable(reply, request, e);
        throw e;
      }
    }
  );

  // ─── Full order return ─────────────────────────────────────────────────
  app.post(
    "/api/:slug/returns/full-order",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = fullReturnBody.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(
          reply,
          request,
          400,
          "ValidationError",
          undefined,
          zodValidationExtras(parsed.error)
        );
      }
      try {
        await assertDocWritableByDate(request, "returns", new Date());
        const data = await createFullReturnFromOrder(request.tenant!.id, parsed.data, actorUserIdOrNull(request));
        return reply.status(201).send(data);
      } catch (e) {
        if (isDocumentEditPeriodLockedError(e)) return sendDocumentEditPeriodLocked(reply, request, e);
        const code = e instanceof Error ? e.message : "";
        if (code === "BAD_ORDER") return sendApiError(reply, request, 400, "BadOrder");
        if (code === "ORDER_NOT_RETURNABLE")
          return sendApiError(reply, request, 400, "OrderNotReturnable");
        if (code === "ORDER_ALREADY_FULLY_RETURNED")
          return sendApiError(reply, request, 409, "OrderAlreadyFullyReturned");
        if (code === "NO_WAREHOUSE") return sendApiError(reply, request, 400, "NoWarehouse");
        if (code === "RETURN_NOT_INTERCHANGEABLE") return sendReturnNotInterchangeable(reply, request, e);
        throw e;
      }
    }
  );

  // ─── Basic create return (backward compat) ─────────────────────────────
  app.post(
    "/api/:slug/returns",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = createBody.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(
          reply,
          request,
          400,
          "ValidationError",
          undefined,
          zodValidationExtras(parsed.error)
        );
      }
      if (!(await ensureAnyPermission(request, reply, [returnCreatePermission(parsed.data.order_id)]))) return;
      try {
        await assertDocWritableByDate(request, "returns", new Date());
        const row = await createSalesReturn(request.tenant!.id, parsed.data, actorUserIdOrNull(request));
        return reply.status(201).send(row);
      } catch (e) {
        if (isDocumentEditPeriodLockedError(e)) return sendDocumentEditPeriodLocked(reply, request, e);
        const msg = e instanceof Error ? e.message : "";
        if (msg === "BAD_WAREHOUSE") return sendApiError(reply, request, 400, "BadWarehouse");
        if (msg === "BAD_CLIENT") return sendApiError(reply, request, 400, "BadClient");
        if (msg === "BAD_ORDER") return sendApiError(reply, request, 400, "BadOrder");
        if (msg === "BAD_ORDER_CLIENT") return sendApiError(reply, request, 400, "BadOrderClient");
        if (msg === "BAD_PRODUCT") return sendApiError(reply, request, 400, "BadProduct");
        if (msg === "BAD_QTY") return sendApiError(reply, request, 400, "BadQty");
        if (msg === "EMPTY_LINES") return sendApiError(reply, request, 400, "EmptyLines");
        if (msg === "TradeDirectionRequired") {
          return sendApiError(reply, request, 400, "TradeDirectionRequired", "Выберите направление");
        }
        if (msg === "BadTradeDirection") {
          return sendApiError(reply, request, 400, "BadTradeDirection", "Направление не найдено");
        }
        if (msg === "REFUND_NEEDS_CLIENT") return sendApiError(reply, request, 400, "RefundNeedsClient");
        if (msg === "RETURN_NOT_INTERCHANGEABLE") return sendReturnNotInterchangeable(reply, request, e);
        if (
          typeof e === "object" &&
          e != null &&
          "code" in e &&
          (e as { code?: string }).code === "P2002"
        ) {
          return sendApiError(reply, request, 409, "DuplicateReturnNumber");
        }
        throw e;
      }
    }
  );

  // ─── Zavsklad: vazvratni qabul qilish ──────────────────────────────────
  app.post(
    "/api/:slug/returns/:id/accept",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const id = Number((request.params as { id?: string }).id);
      if (!Number.isInteger(id) || id < 1) {
        return sendApiError(reply, request, 400, "BadId");
      }
      try {
        await assertDocWritableById(request, "returns", id);
        const data = await acceptSalesReturn(request.tenant!.id, id, actorUserIdOrNull(request));
        return reply.send(data);
      } catch (e) {
        if (isDocumentEditPeriodLockedError(e)) return sendDocumentEditPeriodLocked(reply, request, e);
        const code = e instanceof Error ? e.message : "";
        if (code === "RETURN_NOT_FOUND") return sendApiError(reply, request, 404, "ReturnNotFound");
        if (code === "RETURN_ALREADY_ACCEPTED")
          return sendApiError(reply, request, 409, "ReturnAlreadyAccepted", "Возврат уже принят.");
        if (code === "RETURN_CANCELLED")
          return sendApiError(reply, request, 409, "ReturnCancelled", "Возврат отменён.");
        if (code === "RETURN_NOT_PENDING")
          return sendApiError(reply, request, 409, "ReturnNotPending", "Возврат не в статусе ожидания.");
        throw e;
      }
    }
  );

  // ─── Zavsklad: kunlik yaxlit nakladnoyni qabul qilish ──────────────────
  app.post(
    "/api/:slug/returns/daily-waybills/:courierId/:date/accept",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const p = request.params as { courierId?: string; date?: string };
      const courierId = Number.parseInt(p.courierId ?? "", 10);
      const date = (p.date ?? "").trim();
      if (!Number.isInteger(courierId) || courierId < 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return sendApiError(reply, request, 400, "BadParams");
      }
      try {
        await assertDocWritableByDate(request, "returns", new Date(`${date}T00:00:00.000Z`));
        const data = await acceptDailyReturnWaybill(
          request.tenant!.id,
          courierId,
          date,
          actorUserIdOrNull(request)
        );
        return reply.send(data);
      } catch (e) {
        if (isDocumentEditPeriodLockedError(e)) return sendDocumentEditPeriodLocked(reply, request, e);
        const code = e instanceof Error ? e.message : "";
        if (code === "WAYBILL_NOT_FOUND") return sendApiError(reply, request, 404, "WaybillNotFound");
        if (code === "WAYBILL_NOTHING_PENDING")
          return sendApiError(reply, request, 409, "NothingPending", "Накладная уже принята.");
        throw e;
      }
    }
  );

  // ─── Zavsklad: vazvratni rad etish ─────────────────────────────────────
  app.post(
    "/api/:slug/returns/:id/reject",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const id = Number((request.params as { id?: string }).id);
      if (!Number.isInteger(id) || id < 1) {
        return sendApiError(reply, request, 400, "BadId");
      }
      const reason =
        typeof (request.body as { reason?: unknown })?.reason === "string"
          ? (request.body as { reason: string }).reason
          : null;
      try {
        await assertDocWritableById(request, "returns", id);
        const data = await rejectSalesReturn(request.tenant!.id, id, actorUserIdOrNull(request), reason);
        return reply.send(data);
      } catch (e) {
        if (isDocumentEditPeriodLockedError(e)) return sendDocumentEditPeriodLocked(reply, request, e);
        const code = e instanceof Error ? e.message : "";
        if (code === "RETURN_NOT_FOUND") return sendApiError(reply, request, 404, "ReturnNotFound");
        if (code === "RETURN_ALREADY_ACCEPTED")
          return sendApiError(reply, request, 409, "ReturnAlreadyAccepted", "Возврат уже принят.");
        if (code === "RETURN_CANCELLED")
          return sendApiError(reply, request, 409, "ReturnCancelled", "Возврат уже отменён.");
        if (code === "RETURN_NOT_PENDING")
          return sendApiError(reply, request, 409, "ReturnNotPending", "Возврат не в статусе ожидания.");
        throw e;
      }
    }
  );
}
