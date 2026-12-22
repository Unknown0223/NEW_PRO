import type { FastifyInstance } from "fastify";
import { sendApiError, zodValidationExtras } from "../../lib/api-error";
import { writeApiRateLimitRouteOpts } from "../../lib/rate-limit-config";
import { actorUserIdOrNull } from "../../lib/request-actor";
import { ensureTenantContext } from "../../lib/tenant-context";
import { ADMIN_AND_OPERATOR_LIKE_ROLES } from "../../lib/tenant-user-roles";
import { jwtAccessVerify, requireRoles } from "../auth/auth.prehandlers";
import { paymentPlanQuerySchema, savePaymentPlansBodySchema } from "./plans.payment.schema";
import { getPaymentPlans, savePaymentPlans } from "./plans.payment.service";
import { markPayrollDirty } from "../payroll/payroll.dirty";
import { PLAN_APPROVER_ROLES } from "./plans.setup.roles";

const readRoles = [...ADMIN_AND_OPERATOR_LIKE_ROLES, "supervisor", "commercial_director"] as const;
/** Agent o'z oplata rejasini (= o'z KPI) o'zgartira olmaydi. */
const writeRoles = [...PLAN_APPROVER_ROLES] as const;

/** Планы → План оплаты (`/plans/setup/payment` — «Установка планов» ruxsatlari va oylik dirty hook). */
export async function registerPaymentPlanRoutes(app: FastifyInstance) {
  app.get(
    "/api/:slug/plans/setup/payment",
    { preHandler: [jwtAccessVerify, requireRoles(...readRoles)] },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const q = paymentPlanQuerySchema.safeParse(request.query);
      if (!q.success)
        return sendApiError(
          reply,
          request,
          400,
          "ValidationError",
          undefined,
          zodValidationExtras(q.error)
        );
      const data = await getPaymentPlans(request.tenant!.id, q.data);
      return reply.send({ data });
    }
  );

  app.put(
    "/api/:slug/plans/setup/payment",
    { preHandler: [jwtAccessVerify, requireRoles(...writeRoles)], ...writeApiRateLimitRouteOpts },
    async (request, reply) => {
      if (!ensureTenantContext(request, reply)) return;
      const parsed = savePaymentPlansBodySchema.safeParse(request.body);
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
        const data = await savePaymentPlans(
          request.tenant!.id,
          parsed.data,
          actorUserIdOrNull(request)
        );
        const { year, month, rows } = parsed.data;
        void markPayrollDirty(
          request.tenant!.id,
          { userIds: rows.map((r) => r.user_id), year, month },
          "payment_plan"
        );
        return reply.send({ data });
      } catch (e) {
        if (e instanceof Error && e.message === "BAD_USER") {
          return sendApiError(
            reply,
            request,
            400,
            "ValidationError",
            "Сотрудник не найден или не агент"
          );
        }
        throw e;
      }
    }
  );
}
