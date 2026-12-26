import type { FastifyInstance } from "fastify";
import fp from "fastify-plugin";
import { z } from "zod";
import { sendApiError, zodValidationExtras } from "../../lib/api-error";
import {
  isDocumentEditPeriodLockedError,
  sendDocumentEditPeriodLocked
} from "../../lib/document-edit-lock.http";
import {
  assertDocWritableByDate,
  assertDocWritableById,
  assertDocsWritableByIds
} from "../../lib/document-edit-lock.request";
import { writeApiRateLimitRouteOpts } from "../../lib/rate-limit-config";
import { ensureTenantContext } from "../../lib/tenant-context";
import { actorUserIdOrNull } from "../../lib/request-actor";
import { getAccessUser, jwtAccessVerify, requireAnyPermission } from "../auth/auth.prehandlers";
import { enrichScopedReportActor } from "../access/access-agent-scope";
import {
  createOpeningBalance,
  deleteOpeningBalance,
  deleteOpeningBalancesBatch,
  listOpeningBalances,
  restoreOpeningBalance,
  restoreOpeningBalancesBatch,
  type OpeningBalanceListQuery
} from "./opening-balances.service";
import { registerOpeningBalanceBatchCreateRoute } from "./opening-balances.route.batch-create";
import {
  buildOpeningBalanceImportTemplateBuffer,
  importOpeningBalancesFromBuffer
} from "./opening-balances.import.xlsx";

async function readOpeningBalanceImportBuffer(
  request: import("fastify").FastifyRequest
): Promise<{ ok: true; buf: Buffer } | { ok: false; error: "NoFile" | "EmptyFile" }> {
  const file = await request.file();
  if (!file) return { ok: false, error: "NoFile" };
  const buf = await file.toBuffer();
  if (buf.length === 0) return { ok: false, error: "EmptyFile" };
  return { ok: true, buf };
}

/** Ko‘rish — Access kaliti (SVR ham). */
const openingViewPre = [
  jwtAccessVerify,
  requireAnyPermission([
    "cash.nachalnye_balansy.view",
    "cash.nachalnye_balansy_klientov.view",
    "cash.nachalnye_balansy_klientov.spisok_nachalnye_balansy"
  ])
] as const;
const openingWritePre = [
  jwtAccessVerify,
  requireAnyPermission([
    "cash.nachalnye_balansy.create",
    "cash.nachalnye_balansy.update",
    "cash.nachalnye_balansy.void",
    "cash.nachalnye_balansy.restore"
  ])
] as const;
const openingImportPre = [
  jwtAccessVerify,
  requireAnyPermission(["cash.nachalnye_balansy.create", "cash.nachalnye_balansy.update"])
] as const;

const createBody = z.object({
  client_id: z.number().int().positive(),
  balance_type: z.enum(["debt", "surplus"]),
  amount: z.number().positive(),
  payment_type: z.string().min(1).max(64),
  cash_desk_id: z.number().int().positive().nullable().optional(),
  trade_direction: z.string().max(128).optional().nullable(),
  note: z.string().max(2000).optional().nullable(),
  paid_at: z.string().max(40).optional().nullable()
});

function parseOptPositiveInt(raw: string | undefined): number | undefined {
  if (raw == null || raw.trim() === "") return undefined;
  const n = Number.parseInt(raw.trim(), 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function parseOptAmount(raw: string | undefined): number | undefined {
  if (raw == null || raw.trim() === "") return undefined;
  const n = Number.parseFloat(raw.trim().replace(/\s/g, "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : undefined;
}

function parseClientIds(raw: string | undefined): number[] | undefined {
  if (raw == null || raw.trim() === "") return undefined;
  const ids = raw
    .split(/[,]+/)
    .map((s) => Number.parseInt(s.trim(), 10))
    .filter((n) => Number.isFinite(n) && n > 0);
  return ids.length > 0 ? ids : undefined;
}

function parseCashDeskIds(raw: string | undefined): number[] | undefined {
  if (raw == null || raw.trim() === "") return undefined;
  const ids = raw
    .split(/[,]+/)
    .map((s) => Number.parseInt(s.trim(), 10))
    .filter((n) => Number.isFinite(n) && n > 0);
  return ids.length > 0 ? ids : undefined;
}

function parseListQuery(q: Record<string, string | undefined>): OpeningBalanceListQuery {
  const page = Math.max(1, Number.parseInt(q.page ?? "1", 10) || 1);
  const limit = Math.min(200, Math.max(1, Number.parseInt(q.limit ?? "30", 10) || 30));

  const client_ids = parseClientIds(q.client_ids);
  const agent_id = parseOptPositiveInt(q.agent_id);
  const cash_desk_ids = parseCashDeskIds(q.cash_desk_ids);
  const amount_min = parseOptAmount(q.amount_min);
  const amount_max = parseOptAmount(q.amount_max);

  const payment_type = q.payment_type?.trim() || undefined;
  const trade_direction = q.trade_direction?.trim() || undefined;
  const search = q.search?.trim() || undefined;
  const territory_region = q.territory_region?.trim() || undefined;
  const date_from = q.date_from?.trim() || undefined;
  const date_to = q.date_to?.trim() || undefined;

  const df = q.date_field?.trim();
  let date_field: OpeningBalanceListQuery["date_field"];
  if (df === "paid_at" || df === "created_at") date_field = df;

  const bt = q.balance_type?.trim();
  let balance_type: OpeningBalanceListQuery["balance_type"];
  if (bt === "debt" || bt === "surplus") balance_type = bt;

  const archiveRaw = q.archive?.trim().toLowerCase();
  const archive = archiveRaw === "true" || archiveRaw === "1" || archiveRaw === "yes";

  return {
    page,
    limit,
    ...(archive ? { archive: true } : {}),
    ...(date_from ? { date_from } : {}),
    ...(date_to ? { date_to } : {}),
    ...(date_field ? { date_field } : {}),
    ...(client_ids ? { client_ids } : {}),
    ...(payment_type && payment_type !== "__all__" ? { payment_type } : {}),
    ...(trade_direction && trade_direction !== "__all__" ? { trade_direction } : {}),
    ...(agent_id !== undefined ? { agent_id } : {}),
    ...(cash_desk_ids ? { cash_desk_ids } : {}),
    ...(balance_type ? { balance_type } : {}),
    ...(amount_min !== undefined ? { amount_min } : {}),
    ...(amount_max !== undefined ? { amount_max } : {}),
    ...(search ? { search } : {}),
    ...(territory_region ? { territory_region } : {})
  };
}

export async function openingBalanceRoutes(app: FastifyInstance) {
  await registerOpeningBalanceBatchCreateRoute(app);
  app.get(
    "/api/:slug/opening-balances",
    { preHandler: [...openingViewPre] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const q = request.query as Record<string, string | undefined>;
      const viewer = getAccessUser(request);
      const actor = await enrichScopedReportActor(request.tenant!.id, {
        userId: actorUserIdOrNull(request),
        role: viewer.role ?? ""
      });
      const result = await listOpeningBalances(request.tenant!.id, parseListQuery(q), actor);
      return reply.send(result);
    }
  );

  app.post(
    "/api/:slug/opening-balances",
    { preHandler: [...openingWritePre] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = createBody.safeParse(request.body);
      if (!parsed.success) {
        return sendApiError(reply, request, 400, "ValidationError", undefined, zodValidationExtras(parsed.error));
      }
      try {
        if (parsed.data.paid_at) {
          const paidAt = new Date(parsed.data.paid_at);
          if (!Number.isNaN(paidAt.getTime())) {
            await assertDocWritableByDate(request, "opening_balances", paidAt);
          }
        }
        const row = await createOpeningBalance(
          request.tenant!.id,
          parsed.data,
          actorUserIdOrNull(request)
        );
        return reply.status(201).send(row);
      } catch (e) {
        if (isDocumentEditPeriodLockedError(e)) return sendDocumentEditPeriodLocked(reply, request, e);
        const msg = e instanceof Error ? e.message : "";
        if (msg === "BAD_CLIENT") return sendApiError(reply, request, 400, "BadClient");
        if (msg === "BAD_CLIENT_AGENT") return sendApiError(reply, request, 400, "BadClientAgent");
        if (msg === "BAD_AMOUNT") return sendApiError(reply, request, 400, "BadAmount");
        if (msg === "BAD_PAYMENT_TYPE") return sendApiError(reply, request, 400, "BadPaymentType");
        if (msg === "BAD_BALANCE_TYPE") return sendApiError(reply, request, 400, "BadBalanceType");
        if (msg === "BAD_CASH_DESK") return sendApiError(reply, request, 400, "BadCashDesk");
        throw e;
      }
    }
  );

  app.post(
    "/api/:slug/opening-balances/bulk",
    { preHandler: [...openingWritePre], ...writeApiRateLimitRouteOpts },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = z
        .object({
          ids: z.array(z.number().int().positive()).min(1).max(200),
          action: z.enum(["archive", "restore"]),
          delete_reason_ref: z.string().max(128).optional().nullable()
        })
        .safeParse(request.body ?? {});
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
      try {
        await assertDocsWritableByIds(request, "opening_balances", parsed.data.ids);
        const result =
          parsed.data.action === "archive"
            ? await deleteOpeningBalancesBatch(
                request.tenant!.id,
                parsed.data.ids,
                actorUserIdOrNull(request),
                parsed.data.delete_reason_ref?.trim() || "Удаление выбранных"
              )
            : await restoreOpeningBalancesBatch(
                request.tenant!.id,
                parsed.data.ids,
                actorUserIdOrNull(request)
              );
        return reply.send({ data: result });
      } catch (e) {
        if (isDocumentEditPeriodLockedError(e)) return sendDocumentEditPeriodLocked(reply, request, e);
        throw e;
      }
    }
  );

  app.get(
    "/api/:slug/opening-balances/import-template",
    { preHandler: [...openingImportPre] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const buf = buildOpeningBalanceImportTemplateBuffer();
      reply.header("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      reply.header(
        "Content-Disposition",
        'attachment; filename="nachalnye-balansy-shablon.xlsx"'
      );
      return reply.send(buf);
    }
  );

  app.post(
    "/api/:slug/opening-balances/import.xlsx",
    { preHandler: [...openingImportPre] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const read = await readOpeningBalanceImportBuffer(request);
      if (!read.ok) {
        if (read.error === "NoFile") return sendApiError(reply, request, 400, "NoFile");
        return sendApiError(reply, request, 400, "EmptyFile");
      }
      const q = request.query as Record<string, string | undefined>;
      const defaultPay = (q.payment_type?.trim() || "Наличные").slice(0, 64);
      try {
        const result = await importOpeningBalancesFromBuffer(
          request.tenant!.id,
          read.buf,
          actorUserIdOrNull(request),
          defaultPay
        );
        return reply.send({ data: result });
      } catch (e) {
        if (isDocumentEditPeriodLockedError(e)) return sendDocumentEditPeriodLocked(reply, request, e);
        const msg = e instanceof Error ? e.message : "";
        if (msg === "EMPTY_FILE") return sendApiError(reply, request, 400, "EmptyFile");
        if (msg === "BAD_HEADERS") return sendApiError(reply, request, 400, "BadHeaders");
        if (msg === "EMPTY_ROWS") return sendApiError(reply, request, 400, "EmptyRows");
        if (msg === "TOO_MANY_ROWS") return sendApiError(reply, request, 400, "TooManyRows");
        throw e;
      }
    }
  );

  app.delete(
    "/api/:slug/opening-balances/:id(\\d+)",
    { preHandler: [...openingWritePre] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const id = Number.parseInt((request.params as { id: string }).id, 10);
      if (Number.isNaN(id) || id < 1) {
        return sendApiError(reply, request, 400, "InvalidId");
      }
      const dq = z
        .object({ delete_reason_ref: z.string().max(128).optional() })
        .parse((request.query as Record<string, unknown>) ?? {});
      try {
        await assertDocWritableById(request, "opening_balances", id);
        await deleteOpeningBalance(
          request.tenant!.id,
          id,
          actorUserIdOrNull(request),
          dq.delete_reason_ref?.trim() || null
        );
        return reply.status(204).send();
      } catch (e) {
        if (isDocumentEditPeriodLockedError(e)) return sendDocumentEditPeriodLocked(reply, request, e);
        const msg = e instanceof Error ? e.message : "";
        if (msg === "NOT_FOUND") return sendApiError(reply, request, 404, "NotFound");
        if (msg === "ALREADY_VOIDED") return sendApiError(reply, request, 409, "AlreadyVoided");
        throw e;
      }
    }
  );

  app.post(
    "/api/:slug/opening-balances/:id(\\d+)/restore",
    { preHandler: [...openingWritePre] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const id = Number.parseInt((request.params as { id: string }).id, 10);
      if (Number.isNaN(id) || id < 1) {
        return sendApiError(reply, request, 400, "InvalidId");
      }
      try {
        await assertDocWritableById(request, "opening_balances", id);
        const row = await restoreOpeningBalance(request.tenant!.id, id, actorUserIdOrNull(request));
        return reply.send(row);
      } catch (e) {
        if (isDocumentEditPeriodLockedError(e)) return sendDocumentEditPeriodLocked(reply, request, e);
        const msg = e instanceof Error ? e.message : "";
        if (msg === "NOT_FOUND") return sendApiError(reply, request, 404, "NotFound");
        if (msg === "NOT_VOIDED") return sendApiError(reply, request, 409, "NotVoided");
        throw e;
      }
    }
  );
}

export const registerOpeningBalanceRoutes = fp(openingBalanceRoutes, {
  name: "opening-balances-routes"
});
