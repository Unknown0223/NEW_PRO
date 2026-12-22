import type { FastifyInstance, FastifyRequest } from "fastify";
import { positiveIntPathIdParamsSchema } from "../../contracts/route-params.schemas";
import { sendApiError, zodValidationExtras } from "../../lib/api-error";
import {
  isDocumentEditPeriodLockedError,
  sendDocumentEditPeriodLocked
} from "../../lib/document-edit-lock.http";
import { assertDocWritableByDate } from "../../lib/document-edit-lock.request";
import { getErrorCode } from "../../lib/app-error";
import { ensureTenantContext } from "../../lib/tenant-context";
import { getAccessUser } from "../auth/auth.prehandlers";
import { previewMobileOrderBonus } from "./mobile-order-bonus-preview.service";
import {
  mobileCreateOrderBodySchema,
  mobileEnqueueBodySchema,
  mobileOrderBonusPreviewBodySchema,
  mobileOrderStockQuerySchema,
  mobileOrdersHistoryQuerySchema,
  mobileWarehouseStockQuerySchema
} from "./mobile.route.agent.schemas";
import {
  createMobileOrder, enqueueOrder, getMobileAgentOrderDetail, getMobileOrderStock,
  getMobileWarehouseStockView, listMobileAgentOrdersHistory
} from "./mobile.service";
import {
  mobileAgentConfigPreHandler,
  mobileOfflineOrderPreHandler,
  parseDateLike
} from "./mobile.route.shared";
import {
  assertFaceGateForAction,
  bumpOrderFaceActionCount,
  isFaceGateError,
  loadMobileConfigForFaceGate
} from "./mobile-face.guard";
import { CoverError } from "./cover/cover-codes";
import {
  assertAgentNotUnderActiveCover,
  resolveCoverRouteScope
} from "./cover/cover-guard";
import {
  attachOrderVisit,
  isStrictOrderVisitRequest,
  OrderVisitError,
  prepareOrderVisit,
  sendOrderVisitError,
  type PreparedOrderVisit
} from "./mobile-order-visit.guard";

/** Zakaz allaqachon yaratilgan — bog‘lash xatosi qayta yuborish (dublikat zakaz) ga olib kelmasin. */
async function linkOrderVisitSafe(
  request: FastifyRequest,
  userId: number,
  orderId: number,
  visit: PreparedOrderVisit
) {
  try {
    await attachOrderVisit(request.tenant!.id, userId, orderId, visit);
  } catch (err) {
    request.log.warn({ err, orderId }, "order visit link failed");
  }
}

export async function registerMobileAgentOrderRoutes(app: FastifyInstance) {

  app.get(
    "/api/:slug/mobile/orders/stock",
    { preHandler: [...mobileOfflineOrderPreHandler] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      if (getAccessUser(request).role !== "agent") {
        return sendApiError(reply, request, 403, "ForbiddenRole");
      }
      const parsed = mobileOrderStockQuerySchema.safeParse(request.query ?? {});
      if (!parsed.success) {
        return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
      }
      const productIds = parsed.data.product_ids
        .split(/[,;\s]+/)
        .map((s) => Number.parseInt(s.trim(), 10))
        .filter((n) => Number.isFinite(n) && n > 0);
      const data = await getMobileOrderStock(
        request.tenant!.id,
        parsed.data.warehouse_id,
        productIds
      );
      return reply.send({ data });
    }
  );

  app.get(
    "/api/:slug/mobile/warehouse-stock",
    { preHandler: [...mobileOfflineOrderPreHandler] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = mobileWarehouseStockQuerySchema.safeParse(request.query ?? {});
      if (!parsed.success) {
        return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
      }
      const userId = Number(getAccessUser(request).sub);
      const role = getAccessUser(request).role;
      if (role !== "agent") {
        return sendApiError(reply, request, 403, "ForbiddenRole");
      }
      const data = await getMobileWarehouseStockView(
        request.tenant!.id,
        userId,
        parsed.data.warehouse_id
      );
      return reply.send(data);
    }
  );

  app.post(
    "/api/:slug/mobile/orders/bonus-preview",
    { preHandler: [...mobileOfflineOrderPreHandler] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = mobileOrderBonusPreviewBodySchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
      }
      const viewer = getAccessUser(request);
      const userId = Number.parseInt(viewer.sub, 10);
      if (viewer.role !== "agent" || !Number.isFinite(userId) || userId < 1) {
        return sendApiError(reply, request, 403, "ForbiddenRole");
      }
      try {
        const data = await previewMobileOrderBonus(request.tenant!.id, userId, parsed.data);
        return reply.send(data);
      } catch (e) {
        const msg = getErrorCode(e) ?? "";
        if (msg === "CLIENT_INACTIVE") {
          return sendApiError(
            reply,
            request,
            400,
            "ClientInactive",
            "Клиент неактивен — акции и заказы недоступны до подтверждения оператором"
          );
        }
        if (msg === "BAD_CLIENT") return sendApiError(reply, request, 400, "BadClient");
        if (msg === "BAD_WAREHOUSE" || msg === "WAREHOUSE_NOT_ALLOWED_FOR_AGENT") {
          return sendApiError(
            reply,
            request,
            400,
            "BadWarehouse",
            "Ombor topilmadi yoki agent uchun ruxsat yo‘q"
          );
        }
        if (msg === "BAD_AGENT") return sendApiError(reply, request, 400, "BadAgent");
        if (msg === "BAD_PRODUCT") return sendApiError(reply, request, 400, "BadProduct");
        if (msg === "BAD_QTY") return sendApiError(reply, request, 400, "BadQty");
        if (msg === "EMPTY_ITEMS") return sendApiError(reply, request, 400, "EmptyItems");
        if (msg === "DUPLICATE_PRODUCT") return sendApiError(reply, request, 400, "DuplicateProduct");
        if (msg === "BAD_BONUS_GIFT_OVERRIDE") {
          return sendApiError(reply, request, 400, "BadBonusGiftOverride");
        }
        if (msg === "NO_PRICE") {
          const ex = e as Error & { product_id?: number; price_type?: string };
          return sendApiError(
            reply,
            request,
            400,
            "NoPrice",
            "Для выбранного типа цены нет цены на товар в корзине",
            {
              product_id: ex.product_id,
              price_type: ex.price_type ?? "retail"
            }
          );
        }
        throw e;
      }
    }
  );

  app.post(
    "/api/:slug/mobile/orders/create",
    { preHandler: [...mobileOfflineOrderPreHandler] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = mobileCreateOrderBodySchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
      }
      const viewer = getAccessUser(request);
      const scope = await resolveCoverRouteScope(request.tenant!.id, viewer);
      const allowed =
        viewer.role === "agent" || (viewer.role === "supervisor" && scope.viaCover);
      if (!allowed || scope.agentUserId < 1) {
        return sendApiError(reply, request, 403, "ForbiddenRole");
      }
      const userId = scope.agentUserId;
      try {
        if (viewer.role === "agent") {
          await assertAgentNotUnderActiveCover(request.tenant!.id, userId);
        }
        const mc = await loadMobileConfigForFaceGate(request.tenant!.id, userId);
        const faceUserId = scope.viaCover ? scope.executorUserId : userId;
        await assertFaceGateForAction(request.tenant!.id, faceUserId, "order_submit", mc);
        const visit = await prepareOrderVisit(
          request.tenant!.id,
          parsed.data.client_id,
          parsed.data.visit,
          mc,
          isStrictOrderVisitRequest(request)
        );
        const orderRole = scope.viaCover ? "agent" : viewer.role;
        const row = await createMobileOrder(request.tenant!.id, userId, orderRole, parsed.data);
        await linkOrderVisitSafe(request, userId, row.id, visit);
        await bumpOrderFaceActionCount(request.tenant!.id, faceUserId, mc);
        return reply.status(201).send(row);
      } catch (e) {
        if (e instanceof CoverError && e.code === "COVER_AGENT_BLOCKED") {
          return sendApiError(reply, request, 403, e.code, e.message);
        }
        if (isFaceGateError(e)) {
          return sendApiError(reply, request, 403, e.code, e.message);
        }
        if (e instanceof OrderVisitError) return sendOrderVisitError(reply, request, e);
        const msg = getErrorCode(e) ?? "";
        if (msg) {
          request.log.warn(
            {
              errCode: msg,
              actorUserId: userId,
              clientId: parsed.data.client_id
            },
            "mobile_order_create_rejected"
          );
        }
        if (msg === "PHOTO_REPORT_REQUIRED") {
          return sendApiError(reply, request, 400, "PhotoReportRequired");
        }
        if (msg === "STOCK_SNAPSHOT_REQUIRED") {
          return sendApiError(reply, request, 400, "StockSnapshotRequired");
        }
        if (msg === "SHIPMENT_DATE_REQUIRED" || msg === "SHIPMENT_DATE_INVALID") {
          return sendApiError(reply, request, 400, "ShipmentDateRequired");
        }
        if (msg === "CLIENT_INACTIVE") {
          return sendApiError(
            reply,
            request,
            400,
            "ClientInactive",
            "Клиент неактивен — акции и заказы недоступны до подтверждения оператором"
          );
        }
        if (msg === "BAD_CLIENT") return sendApiError(reply, request, 400, "BadClient");
        if (msg === "BAD_WAREHOUSE" || msg === "WAREHOUSE_NOT_ALLOWED_FOR_AGENT") {
          return sendApiError(
            reply,
            request,
            400,
            "BadWarehouse",
            "Ombor topilmadi yoki agent uchun ruxsat yo‘q"
          );
        }
        if (msg === "BAD_AGENT") return sendApiError(reply, request, 400, "BadAgent");
        if (msg === "AGENT_NOT_ON_SLOT") {
          return sendApiError(
            reply,
            request,
            403,
            "AgentNotOnSlot",
            "Агент не на рабочем месте — новый заказ запрещён"
          );
        }
        if (msg === "BAD_PRODUCT") return sendApiError(reply, request, 400, "BadProduct");
        if (msg === "BAD_QTY") return sendApiError(reply, request, 400, "BadQty");
        if (msg === "EMPTY_ITEMS") return sendApiError(reply, request, 400, "EmptyItems");
        if (msg === "BAD_BONUS_GIFT_OVERRIDE") {
          return sendApiError(reply, request, 400, "BadBonusGiftOverride");
        }
        if (msg === "STRATEGY_SELECTION_REQUIRED") {
          return sendApiError(
            reply,
            request,
            400,
            "StrategySelectionRequired",
            "Стратегия бўйича камида 1 та бонус/скидка танланг."
          );
        }
        if (msg === "STRATEGY_SELECTION_TOO_MANY") {
          return sendApiError(
            reply,
            request,
            400,
            "StrategySelectionTooMany",
            "Стратегия шартидан ортиқ қоида танланган."
          );
        }
        if (msg === "NO_PRICE") {
          const ex = e as Error & { product_id?: number; price_type?: string };
          return sendApiError(reply, request, 400, "NoPrice", undefined, {
            product_id: ex.product_id,
            price_type: ex.price_type ?? "retail"
          });
        }
        if (msg === "INSUFFICIENT_STOCK") {
          const ex = e as Error & { product_id?: number; available?: string; requested?: string };
          return sendApiError(reply, request, 400, "InsufficientStock", undefined, {
            product_id: ex.product_id,
            available: ex.available,
            requested: ex.requested
          });
        }
        if (msg === "ORDER_RESTRICTED") {
          const ex = e as Error & { rule_id?: number; rule_name?: string };
          return sendApiError(reply, request, 403, "OrderRestricted", ex.rule_name);
        }
        if (msg === "CREDIT_LIMIT_EXCEEDED") {
          const ex = e as Error & { credit_limit?: string; outstanding?: string; order_total?: string };
          return sendApiError(reply, request, 400, "CreditLimitExceeded", undefined, {
            credit_limit: ex.credit_limit,
            outstanding: ex.outstanding,
            order_total: ex.order_total
          });
        }
        if (msg === "ORDER_BLOCKED_BY_DEBT") {
          return sendApiError(
            reply,
            request,
            400,
            "OrderBlockedByDebt",
            "Заказ запрещён: у клиента есть долг"
          );
        }
        if (msg === "CONSIGNMENT_CLIENT_DISABLED") {
          return sendApiError(
            reply,
            request,
            400,
            "ConsignmentClientDisabled",
            "Консигнационные заказы для этого клиента запрещены"
          );
        }
        if (msg === "CONSIGNMENT_BLOCKED_BY_DEBT") {
          return sendApiError(
            reply,
            request,
            400,
            "ConsignmentBlockedByDebt",
            "Консигнация запрещена: есть долг по консигнации"
          );
        }
        if (msg === "CONSIGNMENT_REQUIRES_AGENT") {
          return sendApiError(reply, request, 400, "ConsignmentRequiresAgent");
        }
        if (msg === "CONSIGNMENT_AGENT_DISABLED") {
          return sendApiError(reply, request, 400, "ConsignmentAgentDisabled");
        }
        if (msg === "CONSIGNMENT_LIMIT_EXCEEDED") {
          const ex = e as Error & {
            consignment_limit?: string;
            outstanding?: string;
            order_total?: string;
          };
          return sendApiError(reply, request, 400, "ConsignmentLimitExceeded", undefined, {
            consignment_limit: ex.consignment_limit,
            outstanding: ex.outstanding,
            order_total: ex.order_total
          });
        }
        if (msg === "BAD_CONSIGNMENT_DUE_DATE") {
          return sendApiError(reply, request, 400, "BadConsignmentDueDate");
        }
        throw e;
      }
    }
  );

  app.post(
    "/api/:slug/mobile/orders/enqueue",
    { preHandler: [...mobileOfflineOrderPreHandler] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = mobileEnqueueBodySchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
      }
      const offlineCreatedAtParsed = parseDateLike(parsed.data.offline_created_at);
      if (offlineCreatedAtParsed === undefined) {
        return sendApiError(reply, request, 400, "ValidationError", "Неверный формат даты", {
          field: "offline_created_at"
        });
      }
      // Offline buyurtma vaqti qurilmadan keladi — kelajakdagi sana har doim
      // qurilma soati aldangani belgisi (offline zakaz kelajakda yaratilmaydi).
      // Server soatidan kichik «skew» bilan oldinga ketganini «hozir»ga
      // qisqartiramiz (forward-dating'ni yopamiz; legitim backdating qoladi).
      const serverNow = new Date();
      const CLOCK_SKEW_MS = 2 * 60 * 1000;
      let offlineCreated = offlineCreatedAtParsed ?? serverNow;
      if (offlineCreated.getTime() > serverNow.getTime() + CLOCK_SKEW_MS) {
        offlineCreated = serverNow;
      }

      const viewer = getAccessUser(request);
      const scope = await resolveCoverRouteScope(request.tenant!.id, viewer);
      const allowed =
        viewer.role === "agent" || (viewer.role === "supervisor" && scope.viaCover);
      if (!allowed || scope.agentUserId < 1) {
        return sendApiError(reply, request, 403, "ForbiddenRole");
      }
      const userId = scope.agentUserId;
      try {
        if (viewer.role === "agent") {
          await assertAgentNotUnderActiveCover(request.tenant!.id, userId);
        }
        await assertDocWritableByDate(request, "orders", offlineCreated);
        const rawClient = parsed.data.client_local_id ?? parsed.data.client_id!;
        const visitClientId = typeof rawClient === "number" ? rawClient : Number.parseInt(String(rawClient), 10);
        if (!Number.isFinite(visitClientId) || visitClientId < 1) {
          return sendApiError(reply, request, 400, "BadClient");
        }
        const visit = await prepareOrderVisit(
          request.tenant!.id,
          visitClientId,
          parsed.data.visit,
          await loadMobileConfigForFaceGate(request.tenant!.id, userId),
          isStrictOrderVisitRequest(request)
        );
        const result = await enqueueOrder(
          request.tenant!.id,
          userId,
          parsed.data.client_local_id ?? parsed.data.client_id!,
          parsed.data.warehouse_id,
          parsed.data.items,
          offlineCreated,
          {
            price_type: parsed.data.price_type,
            comment: parsed.data.comment,
            client_uuid: parsed.data.client_uuid
          }
        );
        await linkOrderVisitSafe(request, userId, result.id, visit);
        return reply.status(201).send(result);
      } catch (e) {
        if (e instanceof CoverError && e.code === "COVER_AGENT_BLOCKED") {
          return sendApiError(reply, request, 403, e.code, e.message);
        }
        if (isDocumentEditPeriodLockedError(e)) return sendDocumentEditPeriodLocked(reply, request, e);
        if (e instanceof OrderVisitError) return sendOrderVisitError(reply, request, e);
        const msg = getErrorCode(e) ?? "";
        if (msg === "PHOTO_REPORT_REQUIRED") {
          return sendApiError(reply, request, 400, "PhotoReportRequired");
        }
        if (msg === "CLIENT_INACTIVE") {
          return sendApiError(
            reply,
            request,
            400,
            "ClientInactive",
            "Клиент неактивен — акции и заказы недоступны до подтверждения оператором"
          );
        }
        if (msg === "BAD_CLIENT") return sendApiError(reply, request, 400, "BadClient");
        if (msg === "BAD_WAREHOUSE" || msg === "WAREHOUSE_NOT_ALLOWED_FOR_AGENT") {
          return sendApiError(
            reply,
            request,
            400,
            "BadWarehouse",
            "Ombor topilmadi yoki agent uchun ruxsat yo‘q"
          );
        }
        throw e;
      }
    },
  );

  app.get(
    "/api/:slug/mobile/orders/history",
    { preHandler: [...mobileAgentConfigPreHandler] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = mobileOrdersHistoryQuerySchema.safeParse(request.query ?? {});
      if (!parsed.success) {
        return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
      }
      const userId = Number(getAccessUser(request).sub);
      const result = await listMobileAgentOrdersHistory(request.tenant!.id, userId, {
        date: parsed.data.date
      });
      return reply.send(result);
    }
  );

  app.get(
    "/api/:slug/mobile/orders/:id/detail",
    { preHandler: [...mobileAgentConfigPreHandler] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const idParsed = positiveIntPathIdParamsSchema.safeParse(request.params);
      if (!idParsed.success) {
        return sendApiError(reply, request, 400, "InvalidId");
      }
      const userId = Number(getAccessUser(request).sub);
      try {
        const data = await getMobileAgentOrderDetail(
          request.tenant!.id,
          userId,
          idParsed.data.id
        );
        return reply.send({ data });
      } catch (e) {
        if (e instanceof Error && e.message === "NOT_FOUND") {
          return sendApiError(reply, request, 404, "NotFound");
        }
        throw e;
      }
    }
  );

}
