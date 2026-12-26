import type { FastifyInstance } from "fastify";
import { registerPaymentReadRoutes } from "./payments.route.read";
import { registerPaymentWriteRoutes } from "./payments.route.write";
import { registerPaymentBatchWriteRoutes } from "./payments.route.write.batch";

export async function registerPaymentRoutes(app: FastifyInstance) {
  await registerPaymentReadRoutes(app);
  await registerPaymentWriteRoutes(app);
  await registerPaymentBatchWriteRoutes(app);
}
