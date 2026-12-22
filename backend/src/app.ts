import multipart from "@fastify/multipart";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import Fastify from "fastify";
import { ZodError } from "zod";
import { getAccessUser, jwtAccessVerify } from "./modules/auth/auth.prehandlers";
import { registerRoutePermissionGuard } from "./modules/access/route-permission-guard";
import { env } from "./config/env";
import { loggerOptions } from "./config/logger";
import { jwtPlugin } from "./plugins/jwt.plugin";
import { tenantPlugin } from "./plugins/tenant.plugin";
import { requestObservabilityPlugin } from "./plugins/request-observability.plugin";
import { metricsPlugin } from "./plugins/metrics.plugin";
import { sentryPlugin } from "./plugins/sentry.plugin";
import { telemetryPlugin } from "./plugins/telemetry.plugin";
import { registerBusinessMetricsRoutes } from "./modules/health/business-metrics.route";
import { registerWebVitalsRoutes } from "./modules/health/web-vitals.route";
import { ExcelImportBadTypeError, ExcelImportTooLargeError } from "./lib/multipart-limits";
import { checkReadiness } from "./modules/health/health.service";
import { buildCorsOrigin } from "./lib/cors-options";
import { GLOBAL_HTTP_BODY_LIMIT_BYTES } from "./lib/constants";
import { helmetOptions } from "./lib/helmet-options";
import { sendApiError, zodValidationExtras } from "./lib/api-error";
import { mapPrismaToUserFacingError } from "./lib/prisma-user-facing-error";
import { registerAllRoutes } from "./route-registry";
import { registerPayrollMutationHook } from "./modules/payroll/payroll.auto-hooks";
import { createRateLimitRedis } from "./lib/rate-limit-redis";
import { resolveTrustProxy } from "./lib/trust-proxy";

export function buildApp() {
  const app = Fastify({
    logger: loggerOptions,
    disableRequestLogging: true,
    requestIdHeader: "x-request-id",
    /** Standart JSON body; foto marshrutlari alohida kattaroq limit oladi. */
    bodyLimit: GLOBAL_HTTP_BODY_LIMIT_BYTES,
    pluginTimeout: 120_000,
    trustProxy: resolveTrustProxy(),
    /** HMAC ulashish tokeni (`v1.<body>.<sig>`) 100 belgidan uzun. */
    maxParamLength: 512
  });

  app.register(cors, { origin: buildCorsOrigin(), credentials: true });
  app.register(helmet, helmetOptions);
  app.register(multipart, {
    limits: {
      /**
       * Oddiy yuklashlar — 32 MB (env). APK/migratsiya marshrutlari
       * `request.file` / `parts({ limits })` orqali alohida oshiradi.
       * Hardcoded 512 MB floor olib tashlandi (audit P1-6).
       */
      fileSize: env.MULTIPART_MAX_FILE_BYTES
    }
  });
  app.register(sentryPlugin);
  app.register(telemetryPlugin);
  app.register(jwtPlugin);
  /**
   * Faqat `config.rateLimit` berilgan marshrutlar (login/write) uchun — global: false.
   * Redis store: PM2 cluster’da limit umumiy; Redis xato bo‘lsa skipOnError.
   */
  app.register(rateLimit, {
    global: false,
    redis: createRateLimitRedis(),
    nameSpace: "salec-rl-",
    skipOnError: true
  });
  app.register(tenantPlugin);
  app.register(requestObservabilityPlugin);
  app.register(metricsPlugin);
  void registerBusinessMetricsRoutes(app);
  void registerWebVitalsRoutes(app);
  /** Strukturali ruxsat tekshiruvi (RBAC_ENFORCE_PERMISSIONS=1 bo‘lganda faol). */
  registerRoutePermissionGuard(app);
  registerPayrollMutationHook(app);
  registerAllRoutes(app);

  /** Mobil ServerClock uchun ishonchli UTC (HTTP Date ba'zan proxy’da chalkashadi). */
  app.addHook("onSend", async (_request, reply, payload) => {
    reply.header("X-Server-Time", new Date().toISOString());
    return payload;
  });

  app.get("/health", async () => {
    const now = new Date();
    return {
      status: "ok",
      time: now.toISOString(),
      timezone: process.env.TZ?.trim() || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      time_local: now.toLocaleString("sv-SE", { timeZone: "Asia/Tashkent", hour12: false })
    };
  });

  app.get("/ready", async (request, reply) => {
    const expectedToken = env.INTERNAL_HEALTH_TOKEN?.trim();
    if (expectedToken) {
      const provided = request.headers["x-internal-token"];
      const token = Array.isArray(provided) ? provided[0] : provided;
      if (token !== expectedToken) {
        return reply.status(401).send({ error: "Unauthorized" });
      }
    }

    const report = await checkReadiness();
    if (report.status === "ready") {
      return reply.send(report);
    }
    return sendApiError(reply, request, 503, "NotReady", "Database or readiness check failed", report);
  });

  app.get("/api/:slug/protected", {
    preHandler: [jwtAccessVerify]
  }, async (request, reply) => {
    if (!request.tenant) {
      return sendApiError(reply, request, 404, "TenantNotFound");
    }
    const jwtUser = getAccessUser(request);
    if (Number(jwtUser.tenantId) !== request.tenant.id) {
      return sendApiError(reply, request, 403, "CrossTenantDenied");
    }

    return reply.send({
      ok: true,
      tenant: request.tenant.slug,
      userId: jwtUser.sub
    });
  });

  app.setErrorHandler((error, request, reply) => {
    const requestId = request.id;
    app.log.error({ err: error, requestId }, error.message);
    const code = (error as { code?: string }).code;
    if (code === "FST_REQ_FILE_TOO_LARGE") {
      return sendApiError(
        reply,
        request,
        413,
        "PayloadTooLarge",
        `Файл слишком большой. Общий лимит загрузки: ${Math.round(env.MULTIPART_MAX_FILE_BYTES / (1024 * 1024))} МБ. Для импорта Excel проверьте MULTIPART_EXCEL_MAX_BYTES, для APK — MULTIPART_APK_MAX_BYTES.`,
        { maxBytes: env.MULTIPART_MAX_FILE_BYTES }
      );
    }
    if (error instanceof ExcelImportTooLargeError) {
      return sendApiError(reply, request, 413, "PayloadTooLarge", error.message, {
        maxBytes: env.MULTIPART_EXCEL_MAX_BYTES
      });
    }
    if (error instanceof ExcelImportBadTypeError) {
      return sendApiError(reply, request, 400, "BadFileType", error.message);
    }
    if (error instanceof ZodError) {
      return sendApiError(
        reply,
        request,
        400,
        "ValidationError",
        "Request validation failed",
        zodValidationExtras(error)
      );
    }
    const sc = (error as { statusCode?: number }).statusCode;
    if (sc) {
      if (sc === 429) {
        return sendApiError(reply, request, 429, "TooManyRequests", error.message || "Слишком много запросов. Повторите позже.");
      }
      return sendApiError(reply, request, sc, error.name, error.message);
    }
    const prismaCode =
      error !== null &&
      typeof error === "object" &&
      (error as { name?: string }).name === "PrismaClientKnownRequestError" &&
      typeof (error as { code?: unknown }).code === "string"
        ? (error as { code: string }).code
        : undefined;
    if (prismaCode === "P2022" || prismaCode === "P2021") {
      return sendApiError(
        reply,
        request,
        503,
        "DatabaseSchemaMismatch",
        "Миграции базы данных применены не полностью (не хватает таблицы/столбца). В папке backend выполните: npm run db:deploy",
        { prismaCode }
      );
    }
    const errName = (error as { name?: string }).name;
    if (errName === "PrismaClientValidationError") {
      return sendApiError(reply, request, 400, "DatabaseValidationError", (error as Error).message);
    }
    const mapped = mapPrismaToUserFacingError(error);
    if (mapped) {
      return sendApiError(reply, request, mapped.statusCode, mapped.error, mapped.message);
    }
    return sendApiError(
      reply,
      request,
      500,
      "InternalServerError",
      "Не удалось выполнить. Повторите или обратитесь в поддержку."
    );
  });

  return app;
}
