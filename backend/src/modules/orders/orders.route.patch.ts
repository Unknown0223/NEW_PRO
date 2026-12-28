import type { FastifyInstance } from "fastify";
import {
  bulkOrderExpeditorBodySchema,
  bulkOrderNakladnoyBodySchema,
  bulkOrderStatusBodySchema,
  createOrderBodySchema,
  orderBonusPreviewBodySchema,
  ordersListQuerySchema,
  patchOrderLinesBodySchema,
  patchOrderMetaBodySchema,
  patchOrderStatusBodySchema
} from "../../contracts/orders.schemas";
import { positiveIntPathIdParamsSchema } from "../../contracts/route-params.schemas";
import { getErrorCode } from "../../lib/app-error";
import {
  isDocumentEditPeriodLockedError,
  sendDocumentEditPeriodLocked
} from "../../lib/document-edit-lock.http";
import { assertDocWritableById } from "../../lib/document-edit-lock.request";
import { ensureTenantContext } from "../../lib/tenant-context";
import { sendApiError, zodValidationExtras } from "../../lib/api-error";
import { ADMIN_AND_OPERATOR_LIKE_ROLES } from "../../lib/tenant-user-roles";
import { resolveUserPermissionKeys } from "../access/rbac.resolve";
import { getAccessUser, jwtAccessVerify, requireRoles } from "../auth/auth.prehandlers";
import {
  requireIfSkladchikThenAnyEntitlement,
  requireRolesOrSkladchikAnyEntitlement,
  SKLADCHIK_ORDER_FLOW_ANY,
  SKLADCHIK_ORDER_META_ANY
} from "../staff/skladchik-access.prehandler";
import { parseSelectedMastersFromQuery, resolveConstraintScope } from "../linkage/linkage.service";
import { previewMobileOrderBonus } from "../mobile/mobile-order-bonus-preview.service";
import { getExchangeSourceAvailability } from "./exchange-source-limits.service";
import { getOrderCreateCatalogBundle, getOrderCreateContextBundle } from "./order-create-context.service";
import {
  canEditOrderBonusSkidka,
  canEditOrderMeta,
  canEditOrderSostav
} from "./order-edit-permissions";
import { sendOrderInsufficientStock } from "./order-insufficient-stock.http";
import {
  bulkUpdateOrderExpeditor,
  bulkUpdateOrderStatus,
  createOrder,
  getOrderDetail,
  listOrdersPaged,
  requestBulkOrderNakladnoy,
  updateOrderLines,
  updateOrderMeta,
  updateOrderStatus
} from "./orders.service";

const catalogRoles = ADMIN_AND_OPERATOR_LIKE_ROLES;

export async function registerOrderPatchRoutes(app: FastifyInstance) {
  app.post(
    "/api/:slug/orders/bonus-preview",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = orderBonusPreviewBodySchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
      }
      try {
        const data = await previewMobileOrderBonus(
          request.tenant!.id,
          parsed.data.agent_id,
          {
            client_id: parsed.data.client_id,
            warehouse_id: parsed.data.warehouse_id,
            price_type: parsed.data.price_type,
            items: parsed.data.items,
            bonus_gift_overrides: parsed.data.bonus_gift_overrides,
            is_consignment: parsed.data.is_consignment,
            bonus_strategy_selections: parsed.data.bonus_strategy_selections,
            exclude_order_id: parsed.data.exclude_order_id
          }
        );
        return reply.send(data);
      } catch (e) {
        const msg = getErrorCode(e) ?? "";
        if (msg === "BAD_CLIENT") return sendApiError(reply, request, 400, "BadClient");
        if (msg === "BAD_WAREHOUSE") return sendApiError(reply, request, 400, "BadWarehouse");
        if (msg === "BAD_AGENT") return sendApiError(reply, request, 400, "BadAgent");
        if (msg === "BAD_PRODUCT") return sendApiError(reply, request, 400, "BadProduct");
        if (msg === "BAD_QTY") return sendApiError(reply, request, 400, "BadQty");
        if (msg === "DUPLICATE_PRODUCT") return sendApiError(reply, request, 400, "DuplicateProduct");
        if (msg === "NO_PRICE") {
          const ex = e as Error & { product_id?: number; price_type?: string };
          return sendApiError(reply, request, 400, "NoPrice", undefined, {
            product_id: ex.product_id,
            price_type: ex.price_type ?? "retail"
          });
        }
        if (msg === "BAD_BONUS_GIFT_OVERRIDE") {
          return sendApiError(reply, request, 400, "BadBonusGiftOverride");
        }
        if (msg === "STRATEGY_SELECTION_REQUIRED") {
          return sendApiError(reply, request, 400, "StrategySelectionRequired");
        }
        if (msg === "STRATEGY_SELECTION_TOO_MANY") {
          return sendApiError(reply, request, 400, "StrategySelectionTooMany");
        }
        throw e;
      }
    }
  );

  app.patch(
    "/api/:slug/orders/:id(\\d+)/meta",
    {
      preHandler: [
        jwtAccessVerify,
        requireRolesOrSkladchikAnyEntitlement(catalogRoles, SKLADCHIK_ORDER_META_ANY)
      ]
    },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const id = Number.parseInt((request.params as { id: string }).id, 10);
      if (Number.isNaN(id)) {
        return sendApiError(reply, request, 400, "InvalidId");
      }
      const parsed = patchOrderMetaBodySchema.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
      }
      try {
        await assertDocWritableById(request, "orders", id);
        const viewer = getAccessUser(request);
        const sub = Number.parseInt(viewer.sub, 10);
        const actorUserId = Number.isFinite(sub) && sub > 0 ? sub : null;
        const permKeys =
          actorUserId != null
            ? await resolveUserPermissionKeys(request.tenant!.id, actorUserId, viewer.role)
            : new Set<string>();
        if (!canEditOrderMeta(permKeys, viewer.role)) {
          return sendApiError(reply, request, 403, "ForbiddenOrderMetaEdit");
        }
        const row = await updateOrderMeta(
          request.tenant!.id,
          id,
          parsed.data,
          viewer.role,
          actorUserId
        );
        return reply.send(row);
      } catch (e) {
        if (isDocumentEditPeriodLockedError(e)) return sendDocumentEditPeriodLocked(reply, request, e);
        const msg = getErrorCode(e) ?? "";
        if (msg === "NOT_FOUND") return sendApiError(reply, request, 404, "NotFound");
        if (msg === "ORDER_NOT_EDITABLE") {
          return sendApiError(reply, request, 400, "OrderNotEditable");
        }
        if (msg === "ORDER_HEADER_LOCKED") {
          return sendApiError(reply, request, 400, "OrderHeaderLocked");
        }
        if (msg === "BAD_WAREHOUSE") return sendApiError(reply, request, 400, "BadWarehouse");
        if (msg === "BAD_AGENT") return sendApiError(reply, request, 400, "BadAgent");
        if (msg === "ORDER_REQUIRES_AGENT") {
          return sendApiError(reply, request, 400, "OrderRequiresAgent");
        }
        if (msg === "ORDER_REQUIRES_WAREHOUSE") {
          return sendApiError(reply, request, 400, "OrderRequiresWarehouse");
        }
        if (msg === "ORDER_REQUIRES_PAYMENT_METHOD") {
          return sendApiError(reply, request, 400, "OrderRequiresPaymentMethod");
        }
        if (msg === "BAD_EXPEDITOR") return sendApiError(reply, request, 400, "BadExpeditor");
        if (msg === "EXPEDITOR_NOT_ON_SLOT") {
          return sendApiError(
            reply,
            request,
            403,
            "ExpeditorNotOnSlot",
            "Экспедитор не назначен на рабочее место — назначение на заказ запрещено"
          );
        }
        if (msg === "ORDER_REQUIRES_WAREHOUSE_FOR_BLOCK") {
          return sendApiError(reply, request, 400, "OrderRequiresWarehouseForBlock");
        }
        if (msg === "BAD_WAREHOUSE_BLOCK") return sendApiError(reply, request, 400, "BadWarehouseBlock");
        if (msg === "WAREHOUSE_BLOCK_WRONG_WAREHOUSE") {
          return sendApiError(reply, request, 400, "WarehouseBlockWrongWarehouse");
        }
        if (msg === "WAREHOUSE_BLOCK_NO_DRIVER") {
          return sendApiError(reply, request, 400, "WarehouseBlockNoDriver");
        }
        if (msg === "WAREHOUSE_BLOCK_AMBIGUOUS_DRIVER") {
          return sendApiError(reply, request, 400, "WarehouseBlockAmbiguousDriver");
        }
        if (msg === "ORDER_BLOCK_EXPEDITOR_MISMATCH") {
          return sendApiError(reply, request, 400, "OrderBlockExpeditorMismatch");
        }
        if (msg === "EMPTY_META_PATCH") {
          return sendApiError(reply, request, 400, "ValidationError");
        }
        throw e;
      }
    }
  );

  app.patch(
    "/api/:slug/orders/:id(\\d+)",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const id = Number.parseInt((request.params as { id: string }).id, 10);
      if (Number.isNaN(id)) {
        return sendApiError(reply, request, 400, "InvalidId");
      }
      const parsed = patchOrderLinesBodySchema.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
      }
      try {
        await assertDocWritableById(request, "orders", id);
        const viewer = getAccessUser(request);
        const sub = Number.parseInt(viewer.sub, 10);
        const actorUserId = Number.isFinite(sub) && sub > 0 ? sub : null;
        const permKeys =
          actorUserId != null
            ? await resolveUserPermissionKeys(request.tenant!.id, actorUserId, viewer.role)
            : new Set<string>();
        const canEditPaidLines =
          viewer.role !== "operator" && canEditOrderSostav(permKeys, viewer.role);
        const canEditBonusLines = canEditOrderBonusSkidka(permKeys, viewer.role);
        const row = await updateOrderLines(
          request.tenant!.id,
          id,
          parsed.data,
          viewer.role,
          actorUserId,
          canEditPaidLines,
          canEditBonusLines
        );
        return reply.send(row);
      } catch (e) {
        if (isDocumentEditPeriodLockedError(e)) return sendDocumentEditPeriodLocked(reply, request, e);
        const msg = getErrorCode(e) ?? "";
        if (msg === "NOT_FOUND") return sendApiError(reply, request, 404, "NotFound");
        if (msg === "ORDER_NOT_EDITABLE") {
          return sendApiError(reply, request, 400, "OrderNotEditable");
        }
        if (msg === "ORDER_HEADER_LOCKED") {
          return sendApiError(reply, request, 400, "OrderHeaderLocked");
        }
        if (msg === "FORBIDDEN_OPERATOR_ORDER_LINES_EDIT" || msg === "FORBIDDEN_ORDER_SOSTAV_EDIT") {
          return sendApiError(reply, request, 403, "ForbiddenOperatorOrderLinesEdit");
        }
        if (msg === "FORBIDDEN_ORDER_BONUS_EDIT") {
          return sendApiError(reply, request, 403, "ForbiddenOrderBonusEdit");
        }
        if (msg === "FORBIDDEN_ORDER_LINES_EDIT") {
          return sendApiError(reply, request, 403, "ForbiddenOrderLinesEdit");
        }
        if (msg === "BAD_CLIENT") return sendApiError(reply, request, 400, "BadClient");
        if (msg === "BAD_WAREHOUSE") return sendApiError(reply, request, 400, "BadWarehouse");
        if (msg === "BAD_AGENT") return sendApiError(reply, request, 400, "BadAgent");
        if (msg === "CONTRACT_AGENT_MISMATCH") {
          return sendApiError(reply, request, 409, "ContractAgentMismatch");
        }
        if (msg === "ORDER_REQUIRES_AGENT") {
          return sendApiError(reply, request, 400, "OrderRequiresAgent");
        }
        if (msg === "ORDER_REQUIRES_WAREHOUSE") {
          return sendApiError(reply, request, 400, "OrderRequiresWarehouse");
        }
        if (msg === "ORDER_REQUIRES_PAYMENT_METHOD") {
          return sendApiError(reply, request, 400, "OrderRequiresPaymentMethod");
        }
        if (msg === "BAD_PRODUCT") return sendApiError(reply, request, 400, "BadProduct");
        if (msg === "BAD_QTY") return sendApiError(reply, request, 400, "BadQty");
        if (msg === "DUPLICATE_PRODUCT") return sendApiError(reply, request, 400, "DuplicateProduct");
        if (msg === "EMPTY_ITEMS") return sendApiError(reply, request, 400, "EmptyItems");
        if (msg === "NO_PRICE") {
          const ex = e as Error & { product_id?: number; price_type?: string };
          return sendApiError(reply, request, 400, "NoPrice", undefined, {
            product_id: ex.product_id,
            price_type: ex.price_type ?? "retail"
          });
        }
        if (msg === "CREDIT_LIMIT_EXCEEDED") {
          const ex = e as Error & { credit_limit?: string; outstanding?: string; order_total?: string };
          return sendApiError(reply, request, 400, "CreditLimitExceeded", undefined, {
            credit_limit: ex.credit_limit,
            outstanding: ex.outstanding,
            order_total: ex.order_total
          });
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
        if (msg === "BAD_BONUS_GIFT_OVERRIDE") {
          return sendApiError(reply, request, 400, "BadBonusGiftOverride");
        }
        if (msg === "STRATEGY_SELECTION_REQUIRED") {
          return sendApiError(reply, request, 400, "StrategySelectionRequired");
        }
        if (msg === "STRATEGY_SELECTION_TOO_MANY") {
          return sendApiError(reply, request, 400, "StrategySelectionTooMany");
        }
        if (msg === "INSUFFICIENT_STOCK") return sendOrderInsufficientStock(reply, request, e);
        if (msg === "ORDER_TOTAL_BELOW_ALLOCATED") {
          const ex = e as Error & { allocated?: string; order_total?: string };
          return sendApiError(reply, request, 400, "OrderTotalBelowAllocated", undefined, {
            allocated: ex.allocated,
            order_total: ex.order_total
          });
        }
        throw e;
      }
    }
  );
}
