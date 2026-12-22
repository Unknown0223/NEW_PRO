import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { sendApiError, zodValidationExtras } from "../../lib/api-error";
import { actorUserIdOrNull } from "../../lib/request-actor";
import { ensureTenantContext } from "../../lib/tenant-context";
import { ADMIN_AND_OPERATOR_LIKE_ROLES } from "../../lib/tenant-user-roles";
import {
  mergeDirectoryAllowedIds,
  resolveActorTradeDirectionDirectoryIds
} from "../access/access-directory-scope";
import { getAccessUser, jwtAccessVerify, requireAnyPermission, requireRoles } from "../auth/auth.prehandlers";
import { TRADE_DIRECTION_PICKER_VIEW_KEYS } from "../access/route-permission-guard";
import { KpiProductConflictError } from "./sales-directions.kpi-conflict";
import {
  createKpiGroup,
  createSalesChannelRef,
  createTradeDirection,
  getKpiGroupDetail,
  listKpiGroups,
  listKpiMemberOptions,
  listSalesChannelRefs,
  listTradeDirections,
  patchKpiGroup,
  patchSalesChannelRef,
  patchTradeDirection
} from "./sales-directions.service";
import { bulkPatchKpiGroups } from "./sales-directions.kpi-bulk";

const catalogRoles = ADMIN_AND_OPERATOR_LIKE_ROLES;

const boolQuery = z
  .enum(["true", "false"])
  .optional()
  .transform((v) => (v === "true" ? true : v === "false" ? false : undefined));

function mapSalesDirError(err: unknown, reply: FastifyReply, request: FastifyRequest) {
  if (err instanceof KpiProductConflictError) {
    return sendApiError(reply, request, 409, "KpiProductConflict", err.detail);
  }
  const msg = err instanceof Error ? err.message : String(err);
  if (msg === "NOT_FOUND") return sendApiError(reply, request, 404, "NotFound");
  if (msg === "DUPLICATE_CODE") return sendApiError(reply, request, 409, "DuplicateCode");
  if (msg === "BAD_PRODUCT_IDS") return sendApiError(reply, request, 400, "BadProductIds");
  if (msg === "BAD_AGENT_IDS") return sendApiError(reply, request, 400, "BadAgentIds");
  if (msg === "BAD_BRANCH_KEYS") return sendApiError(reply, request, 400, "BadBranchKeys");
  throw err;
}

const tradeCreateBody = z.object({
  name: z.string().min(1).max(500),
  sort_order: z.number().int().optional(),
  code: z.string().max(20).nullable().optional(),
  comment: z.string().max(8000).nullable().optional(),
  is_active: z.boolean().optional(),
  use_in_order_proposal: z.boolean().optional()
});

const tradePatchBody = tradeCreateBody.partial().refine((o) => Object.keys(o).length > 0, { message: "empty" });

const channelCreateBody = z.object({
  name: z.string().min(1).max(500),
  code: z.string().max(20).nullable().optional(),
  comment: z.string().max(8000).nullable().optional(),
  sort_order: z.number().int().optional(),
  is_active: z.boolean().optional()
});

const channelPatchBody = channelCreateBody.partial().refine((o) => Object.keys(o).length > 0, { message: "empty" });

const kpiCreateBody = z.object({
  name: z.string().min(1).max(500),
  code: z.string().max(20).nullable().optional(),
  sort_order: z.number().int().optional(),
  comment: z.string().max(8000).nullable().optional(),
  is_active: z.boolean().optional(),
  product_ids: z.array(z.number().int().positive()).optional(),
  agent_user_ids: z.array(z.number().int().positive()).optional(),
  branch_keys: z.array(z.string().min(1).max(120)).max(200).optional()
});

const kpiPatchBody = kpiCreateBody.partial().refine((o) => Object.keys(o).length > 0, { message: "empty" });

const kpiBulkBody = z
  .object({
    ids: z.array(z.number().int().positive()).min(1).max(200),
    is_active: z.boolean().optional(),
    add_agent_user_ids: z.array(z.number().int().positive()).max(500).optional(),
    add_product_ids: z.array(z.number().int().positive()).max(2000).optional(),
    add_branch_keys: z.array(z.string().min(1).max(120)).max(200).optional()
  })
  .refine(
    (o) =>
      o.is_active !== undefined ||
      (o.add_agent_user_ids?.length ?? 0) > 0 ||
      (o.add_product_ids?.length ?? 0) > 0 ||
      (o.add_branch_keys?.length ?? 0) > 0,
    { message: "empty" }
  );

export async function registerSalesDirectionRoutes(app: FastifyInstance) {
  app.get(
    "/api/:slug/trade-directions",
    { preHandler: [jwtAccessVerify, requireAnyPermission([...TRADE_DIRECTION_PICKER_VIEW_KEYS])] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const tenantId = request.tenant!.id;
      const q = request.query as Record<string, string | undefined>;
      const is_active = boolQuery.safeParse(q.is_active).data;
      const useProp = boolQuery.safeParse(q.use_in_order_proposal).data;
      const search = q.search?.trim() || q.q?.trim();
      try {
        const viewer = getAccessUser(request);
        const actorIds = await resolveActorTradeDirectionDirectoryIds(tenantId, {
          userId: actorUserIdOrNull(request),
          role: viewer.role
        });
        const allowed_ids = mergeDirectoryAllowedIds(actorIds, undefined);
        const data = await listTradeDirections(tenantId, {
          is_active,
          search,
          use_in_order_proposal: useProp === true ? true : undefined,
          ...(allowed_ids !== undefined ? { allowed_ids } : {})
        });
        return reply.send({ data });
      } catch (e) {
        return mapSalesDirError(e, reply, request);
      }
    }
  );

  app.post(
    "/api/:slug/trade-directions",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = tradeCreateBody.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
      }
      try {
        const row = await createTradeDirection(request.tenant!.id, parsed.data, actorUserIdOrNull(request));
        return reply.status(201).send({ data: row });
      } catch (e) {
        return mapSalesDirError(e, reply, request);
      }
    }
  );

  app.patch(
    "/api/:slug/trade-directions/:id",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const id = Number.parseInt((request.params as { id: string }).id, 10);
      if (!Number.isFinite(id) || id < 1) {
        return sendApiError(reply, request, 400, "ValidationError");
      }
      const parsed = tradePatchBody.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
      }
      try {
        const row = await patchTradeDirection(request.tenant!.id, id, parsed.data, actorUserIdOrNull(request));
        return reply.send({ data: row });
      } catch (e) {
        return mapSalesDirError(e, reply, request);
      }
    }
  );

  app.get(
    "/api/:slug/sales-channels",
    {
      preHandler: [
        jwtAccessVerify,
        requireAnyPermission([
          "settings.kanal_sbyta.view",
          "orders.zakaz.view",
          "settings.tovar.view",
          "settings.initial_setup.view"
        ])
      ]
    },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const q = request.query as Record<string, string | undefined>;
      const is_active = boolQuery.safeParse(q.is_active).data;
      const search = q.search?.trim() || q.q?.trim();
      try {
        const data = await listSalesChannelRefs(request.tenant!.id, { is_active, search });
        return reply.send({ data });
      } catch (e) {
        return mapSalesDirError(e, reply, request);
      }
    }
  );

  app.post(
    "/api/:slug/sales-channels",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = channelCreateBody.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
      }
      try {
        const row = await createSalesChannelRef(request.tenant!.id, parsed.data, actorUserIdOrNull(request));
        return reply.status(201).send({ data: row });
      } catch (e) {
        return mapSalesDirError(e, reply, request);
      }
    }
  );

  app.patch(
    "/api/:slug/sales-channels/:id",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const id = Number.parseInt((request.params as { id: string }).id, 10);
      if (!Number.isFinite(id) || id < 1) {
        return sendApiError(reply, request, 400, "ValidationError");
      }
      const parsed = channelPatchBody.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
      }
      try {
        const row = await patchSalesChannelRef(request.tenant!.id, id, parsed.data, actorUserIdOrNull(request));
        return reply.send({ data: row });
      } catch (e) {
        return mapSalesDirError(e, reply, request);
      }
    }
  );

  app.get(
    "/api/:slug/kpi-groups",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const q = request.query as Record<string, string | undefined>;
      const is_active = boolQuery.safeParse(q.is_active).data;
      const search = q.search?.trim() || q.q?.trim();
      try {
        const data = await listKpiGroups(request.tenant!.id, { is_active, search });
        return reply.send({ data });
      } catch (e) {
        return mapSalesDirError(e, reply, request);
      }
    }
  );

  app.get(
    "/api/:slug/kpi-groups/members",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const data = await listKpiMemberOptions(request.tenant!.id);
      return reply.send({ data });
    }
  );

  app.post(
    "/api/:slug/kpi-groups/bulk",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = kpiBulkBody.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
      }
      try {
        const data = await bulkPatchKpiGroups(request.tenant!.id, parsed.data, actorUserIdOrNull(request));
        return reply.send({ data });
      } catch (e) {
        return mapSalesDirError(e, reply, request);
      }
    }
  );

  app.get(
    "/api/:slug/kpi-groups/:id",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const id = Number.parseInt((request.params as { id: string }).id, 10);
      if (!Number.isFinite(id) || id < 1) {
        return sendApiError(reply, request, 400, "ValidationError");
      }
      const row = await getKpiGroupDetail(request.tenant!.id, id);
      if (!row) return sendApiError(reply, request, 404, "NotFound");
      return reply.send({ data: row });
    }
  );

  app.post(
    "/api/:slug/kpi-groups",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = kpiCreateBody.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
      }
      try {
        const row = await createKpiGroup(request.tenant!.id, parsed.data, actorUserIdOrNull(request));
        return reply.status(201).send({ data: row });
      } catch (e) {
        return mapSalesDirError(e, reply, request);
      }
    }
  );

  app.patch(
    "/api/:slug/kpi-groups/:id",
    { preHandler: [jwtAccessVerify, requireRoles(...catalogRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const id = Number.parseInt((request.params as { id: string }).id, 10);
      if (!Number.isFinite(id) || id < 1) {
        return sendApiError(reply, request, 400, "ValidationError");
      }
      const parsed = kpiPatchBody.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
      }
      try {
        const row = await patchKpiGroup(request.tenant!.id, id, parsed.data, actorUserIdOrNull(request));
        return reply.send({ data: row });
      } catch (e) {
        return mapSalesDirError(e, reply, request);
      }
    }
  );
}
