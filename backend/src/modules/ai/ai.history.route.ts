/**
 * AI foydalanish tarixi — HTTP marshrutlar.
 *
 * GET /api/:slug/ai/history           — sahifalangan ro‘yxat (filtrlar bilan)
 * GET /api/:slug/ai/history/export    — o‘z tarixini xlsx/csv ga chiqarish
 *
 * Oddiy foydalanuvchi faqat o‘z akkaunti yozuvlarini ko‘radi;
 * `assistant.history.view` bo‘lsa — butun jamoaniki.
 */
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { ensureTenantContext } from "../../lib/tenant-context";
import { sendApiError } from "../../lib/api-error";
import { jwtAccessVerify, getAccessUser } from "../../modules/auth/auth.prehandlers";
import { listAiHistory, listAiHistoryForExport, type AiHistoryFilters } from "./ai.history";
import { parseHistoryFilters } from "./ai.history.filter.pure";
import { detectAnomalies } from "./ai.anomaly";
import { buildCsv, buildXlsx, exportFilename } from "./ai.export";
import { loadPermissionState } from "./ai.guard";
import { hasAssistantChat } from "./ai.assistant-access.pure";
import { registerAiConversationRoutes } from "./ai.conversations.route";
import type { AiActor, AiTableResult } from "./ai.types";

function actorOf(request: FastifyRequest): AiActor | null {
  const user = getAccessUser(request);
  const sub = Number(user.sub);
  if (!Number.isFinite(sub) || sub < 1) return null;
  return {
    userId: sub,
    tenantId: user.tenantId,
    tenantSlug: user.tenantSlug ?? (request.params as { slug: string }).slug,
    role: user.role,
    login: user.login,
    authorization: (request.headers.authorization as string) ?? ""
  };
}

function bad(reply: FastifyReply, request: FastifyRequest, status: number, code: string, message?: string) {
  return sendApiError(reply, request, status, code, message);
}

export async function registerAiHistoryRoutes(app: FastifyInstance): Promise<void> {
  await registerAiConversationRoutes(app);

  app.get("/api/:slug/ai/history", { preHandler: [jwtAccessVerify] }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const actor = actorOf(request);
    if (!actor) return bad(reply, request, 401, "InvalidAccessUser");
    const state = await loadPermissionState(actor);
    const seeAll = state.unrestricted || state.keys.has("assistant.history.view");
    const query = request.query as Record<string, string>;
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 30;
    const filters: AiHistoryFilters = parseHistoryFilters(query);
    if (!seeAll && !actor.userId) {
      return reply.send({ items: [], total: 0, page, limit, scope: "mine" });
    }
    const result = await listAiHistory({
      tenantId: actor.tenantId,
      actorUserId: seeAll ? undefined : (actor.userId ?? undefined),
      page,
      limit,
      filters
    });
    /* Anomaliya faqat jamoa miqyosida ma’noga ega. */
    const anomalies = seeAll
      ? detectAnomalies(
          result.items.map((item) => ({
            id: item.id,
            actorId: item.actor.id,
            login: item.actor.login,
            createdAt: item.createdAt
          }))
        )
      : [];
    return reply.send({ ...result, scope: seeAll ? "all" : "mine", anomalies });
  });

  app.get("/api/:slug/ai/history/export", { preHandler: [jwtAccessVerify] }, async (request, reply) => {
    if (!ensureTenantContext(request, reply)) return;
    const actor = actorOf(request);
    if (!actor) return bad(reply, request, 401, "InvalidAccessUser");
    const state = await loadPermissionState(actor);
    if (!hasAssistantChat(state)) {
      return bad(reply, request, 403, "ForbiddenPermission", "Yordamchi ruxsati yo‘q");
    }
    const seeAll = state.unrestricted || state.keys.has("assistant.history.view");
    const query = request.query as Record<string, string>;
    const format = query.format === "csv" ? "csv" : "xlsx";
    const { items, total, truncated } = await listAiHistoryForExport({
      tenantId: actor.tenantId,
      actorUserId: seeAll && query.scope === "all" ? undefined : (actor.userId ?? undefined),
      filters: parseHistoryFilters(query)
    });
    const columns = ["Vaqt", "Kim", "Amal", "Savol / tool", "Qatorlar"];
    const rows = items.map((item) => [
      new Date(item.createdAt).toLocaleString("uz-UZ"),
      item.actor.login ?? (item.actor.id ? `#${item.actor.id}` : "tizim"),
      item.label,
      item.question ?? item.tools.join(", ") ?? "",
      item.rows === undefined ? "" : String(item.rows)
    ]);
    const groups: AiTableResult[] = [{ title: "AI foydalanish tarixi", summary: `${total} ta yozuv`, columns, rows }];
    const filename = exportFilename("ai tarix", format);
    reply
      .header(
        "Content-Type",
        format === "csv"
          ? "text/csv; charset=utf-8"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      )
      .header("Content-Disposition", `attachment; filename="${filename}"`);
    if (truncated) reply.header("X-AI-Export-Truncated", "1");
    if (format === "csv") {
      const out = buildCsv(groups, "AI foydalanish tarixi");
      return reply.send(out.content);
    }
    return reply.send(await buildXlsx(groups, "AI foydalanish tarixi", [`${total} ta yozuv`]));
  });
}
