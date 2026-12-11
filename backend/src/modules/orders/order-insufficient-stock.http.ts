import type { FastifyReply, FastifyRequest } from "fastify";
import { sendApiError } from "../../lib/api-error";

/** Confirm/create/patch: ombor yetmasa — 400 InsufficientStock. */
export function sendOrderInsufficientStock(
  reply: FastifyReply,
  request: FastifyRequest,
  e: unknown
) {
  const ex = e as Error & { product_id?: number; available?: string; requested?: string };
  return sendApiError(reply, request, 400, "InsufficientStock", "На складе не хватает товара.", {
    product_id: ex.product_id,
    available: ex.available,
    requested: ex.requested
  });
}
